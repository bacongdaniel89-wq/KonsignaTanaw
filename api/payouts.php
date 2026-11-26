
<?php
require_once __DIR__ . '/_auth.php';
require_once __DIR__ . '/_rules.php';

$user = require_login();
$pdo = db();

if (!in_array($user['role'], ['shop_staff', 'consignor'], true)) {
    json_out(['error' => 'Access denied'], 403);
}

$method = $_SERVER['REQUEST_METHOD'];

// GET: View payout records
if ($method === 'GET') {
    $sql = "
        SELECT
            p.*,
            u.full_name AS consignor_name
        FROM payouts p
        JOIN consignors c ON c.id = p.consignor_id
        JOIN users u ON u.id = c.user_id
    ";

    if ($user['role'] === 'consignor') {
        $sql .= " WHERE c.user_id = ?";
    }

    $sql .= " ORDER BY p.payout_month DESC";

    $stmt = $pdo->prepare($sql);

    if ($user['role'] === 'consignor') {
        $stmt->execute([$user['id']]);
    } else {
        $stmt->execute();
    }

    json_out($stmt->fetchAll());
}

// POST: Create monthly payout
if ($method === 'POST') {
    require_role('shop_staff');

    $data = json_in();

    $consignorId = filter_var(
        $data['consignor_id'] ?? null,
        FILTER_VALIDATE_INT
    );

    if (!$consignorId || $consignorId < 1) {
        json_out(['error' => 'Valid consignor_id is required'], 422);
    }

    if (!rule_date($data, 'payout_month')) {
        json_out(['error' => 'Valid payout_month is required'], 422);
    }

    $month = new DateTimeImmutable($data['payout_month']);
    $monthStart = $month->modify('first day of this month')->format('Y-m-d');
    $nextMonth = $month->modify('first day of next month')->format('Y-m-d');

    // Check if consignor exists
    $stmt = $pdo->prepare("
        SELECT id FROM consignors WHERE id = ?
    ");
    $stmt->execute([$consignorId]);

    if (!$stmt->fetch()) {
        json_out(['error' => 'Consignor not found'], 404);
    }

    // Prevent duplicate monthly payouts
    $stmt = $pdo->prepare("
        SELECT id FROM payouts
        WHERE consignor_id = ? AND payout_month = ?
    ");
    $stmt->execute([$consignorId, $monthStart]);

    if ($stmt->fetch()) {
        json_out(['error' => 'Payout for this month already exists'], 409);
    }

    // Calculate totals from sales
    $stmt = $pdo->prepare("
        SELECT
            COALESCE(SUM(selling_price), 0) AS total_sales,
            COALESCE(SUM(shop_commission), 0) AS total_commission,
            COALESCE(SUM(consignor_payout), 0) AS total_payout
        FROM sales
        WHERE consignor_id = ?
        AND sale_date >= ?
        AND sale_date < ?
    ");

    $stmt->execute([$consignorId, $monthStart, $nextMonth]);
    $totals = $stmt->fetch();

    if ((float) $totals['total_sales'] <= 0) {
        json_out(['error' => 'No sales found for this consignor and month'], 409);
    }

    // Save payout as pending
    $stmt = $pdo->prepare("
        INSERT INTO payouts
        (consignor_id, payout_month, total_sales,
         total_commission, total_payout, payout_status)
        VALUES (?, ?, ?, ?, ?, 'pending')
    ");

    $stmt->execute([
        $consignorId,
        $monthStart,
        $totals['total_sales'],
        $totals['total_commission'],
        $totals['total_payout']
    ]);

    json_out([
        'message' => 'Payout created successfully',
        'payout_id' => (int) $pdo->lastInsertId(),
        'consignor_id' => $consignorId,
        'payout_month' => $monthStart,
        'total_sales' => $totals['total_sales'],
        'total_commission' => $totals['total_commission'],
        'total_payout' => $totals['total_payout'],
        'payout_status' => 'pending'
    ], 201);
}

// PUT: Mark payout as paid
if ($method === 'PUT') {
    require_role('shop_staff');

    $data = json_in();

    $payoutId = filter_var(
        $data['id'] ?? null,
        FILTER_VALIDATE_INT
    );

    if (!$payoutId || $payoutId < 1) {
        json_out(['error' => 'Valid payout id is required'], 422);
    }

    $stmt = $pdo->prepare("
        SELECT id, payout_status
        FROM payouts
        WHERE id = ?
    ");
    $stmt->execute([$payoutId]);
    $payout = $stmt->fetch();

    if (!$payout) {
        json_out(['error' => 'Payout not found'], 404);
    }

    if ($payout['payout_status'] === 'paid') {
        json_out(['error' => 'Payout is already paid'], 409);
    }

    $stmt = $pdo->prepare("
        UPDATE payouts
        SET payout_status = 'paid', paid_at = NOW()
        WHERE id = ?
    ");
    $stmt->execute([$payoutId]);

    json_out([
        'message' => 'Payout marked as paid successfully',
        'payout_id' => $payoutId,
        'payout_status' => 'paid'
    ]);
}

header('Allow: GET, POST, PUT');
json_out(['error' => 'Method not allowed'], 405);
