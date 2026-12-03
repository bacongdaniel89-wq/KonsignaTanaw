
<?php
require_once __DIR__ . '/_auth.php';
require_once __DIR__ . '/_rules.php';

$user = require_login();
$pdo = db();

$method = $_SERVER['REQUEST_METHOD'];

if ($method === 'GET') {
    $sql = "
        SELECT
            s.*,
            ci.item_name,
            u.full_name AS consignor_name
        FROM sales s
        JOIN consigned_items ci ON ci.id = s.item_id
        JOIN consignors c ON c.id = s.consignor_id
        JOIN users u ON u.id = c.user_id
    ";

    if ($user['role'] === 'consignor') {
        $sql .= " WHERE c.user_id = ?";
    }

    $sql .= " ORDER BY s.sale_date DESC";

    $stmt = $pdo->prepare($sql);

    if ($user['role'] === 'consignor') {
        $stmt->execute([$user['id']]);
    } else {
        $stmt->execute();
    }

    json_out($stmt->fetchAll());
}

if ($method === 'POST') {
    // Only shop staff can record sales
    require_role('shop_staff');

    $data = json_in();

    $itemId = filter_var($data['item_id'] ?? null, FILTER_VALIDATE_INT);
    if (!$itemId || $itemId < 1) {
        json_out(['error' => 'Valid item_id is required'], 422);
    }

    if (!rule_positive_amount($data, 'selling_price')) {
        json_out(['error' => 'selling_price must be greater than zero'], 422);
    }

    if (!rule_date($data, 'sale_date')) {
        json_out(['error' => 'Valid sale_date is required'], 422);
    }

    $stmt = $pdo->prepare("
        SELECT ci.id, ci.consignor_id, ci.status, c.commission_rate
        FROM consigned_items ci
        JOIN consignors c ON c.id = ci.consignor_id
        WHERE ci.id = ?
    ");
    $stmt->execute([$itemId]);
    $item = $stmt->fetch();

    if (!$item) {
        json_out(['error' => 'Consigned item not found'], 404);
    }

    if ($item['status'] !== 'available') {
        json_out(['error' => 'Item is not available for sale'], 409);
    }

    $sellingPrice = (float) $data['selling_price'];
    $commissionRate = (float) $item['commission_rate'];

    $shopCommission = round($sellingPrice * ($commissionRate / 100), 2);
    $consignorPayout = round($sellingPrice - $shopCommission, 2);

    try {
        $pdo->beginTransaction();

        $stmt = $pdo->prepare("
            INSERT INTO sales
            (item_id, consignor_id, selling_price, sale_date, shop_commission, consignor_payout)
            VALUES (?, ?, ?, ?, ?, ?)
        ");

        $stmt->execute([
            $itemId,
            $item['consignor_id'],
            $sellingPrice,
            $data['sale_date'],
            $shopCommission,
            $consignorPayout
        ]);

        $saleId = (int) $pdo->lastInsertId();

        $stmt = $pdo->prepare("
            UPDATE consigned_items
            SET status = 'sold'
            WHERE id = ?
        ");
        $stmt->execute([$itemId]);

        $pdo->commit();

        json_out([
            'message' => 'Sale recorded successfully',
            'sale_id' => $saleId,
            'selling_price' => $sellingPrice,
            'shop_commission' => $shopCommission,
            'consignor_payout' => $consignorPayout
        ], 201);

    } catch (PDOException $e) {
        if ($pdo->inTransaction()) {
            $pdo->rollBack();
        }

        if ($e->getCode() === '23000') {
            json_out(['error' => 'This item already has a sale record'], 409);
        }

        throw $e;
    }
}

// PUT: Update an existing sale
if ($method === 'PUT') {
    require_role('shop_staff');

    $data = json_in();

    $saleId = filter_var($data['id'] ?? null, FILTER_VALIDATE_INT);

    if (!$saleId || $saleId < 1) {
        json_out(['error' => 'Valid sale id is required'], 422);
    }

    if (!rule_positive_amount($data, 'selling_price')) {
        json_out(['error' => 'selling_price must be greater than zero'], 422);
    }

    if (!rule_date($data, 'sale_date')) {
        json_out(['error' => 'Valid sale_date is required'], 422);
    }

    $stmt = $pdo->prepare("
        SELECT s.*, c.commission_rate
        FROM sales s
        JOIN consignors c ON c.id = s.consignor_id
        WHERE s.id = ?
    ");
    $stmt->execute([$saleId]);
    $sale = $stmt->fetch();

    if (!$sale) {
        json_out(['error' => 'Sale not found'], 404);
    }

    // Prevent changing a sale already included in a payout
    $stmt = $pdo->prepare("
        SELECT id FROM payouts
        WHERE consignor_id = ?
        AND payout_month IN (
            DATE_FORMAT(?, '%Y-%m-01'),
            DATE_FORMAT(?, '%Y-%m-01')
        )
    ");
    $stmt->execute([
        $sale['consignor_id'],
        $sale['sale_date'],
        $data['sale_date']
    ]);

    if ($stmt->fetch()) {
        json_out(['error' => 'Cannot update sale included in an existing payout'], 409);
    }

    $sellingPrice = (float) $data['selling_price'];
    $commissionRate = (float) $sale['commission_rate'];

    $shopCommission = round($sellingPrice * ($commissionRate / 100), 2);
    $consignorPayout = round($sellingPrice - $shopCommission, 2);

    $stmt = $pdo->prepare("
        UPDATE sales
        SET selling_price = ?,
            sale_date = ?,
            shop_commission = ?,
            consignor_payout = ?
        WHERE id = ?
    ");

    $stmt->execute([
        $sellingPrice,
        $data['sale_date'],
        $shopCommission,
        $consignorPayout,
        $saleId
    ]);

    json_out([
        'message' => 'Sale updated successfully',
        'sale_id' => $saleId,
        'shop_commission' => $shopCommission,
        'consignor_payout' => $consignorPayout
    ]);
}

// DELETE: Delete a sale
if ($method === 'DELETE') {
    require_role('shop_staff');

    $saleId = filter_var(
        $_GET['id'] ?? null,
        FILTER_VALIDATE_INT
    );

    if (!$saleId || $saleId < 1) {
        json_out(['error' => 'Valid sale id is required'], 422);
    }

    $stmt = $pdo->prepare("
        SELECT * FROM sales WHERE id = ?
    ");
    $stmt->execute([$saleId]);
    $sale = $stmt->fetch();

    if (!$sale) {
        json_out(['error' => 'Sale not found'], 404);
    }

    // Prevent deleting a sale included in an existing payout
    $stmt = $pdo->prepare("
        SELECT id FROM payouts
        WHERE consignor_id = ?
        AND payout_month = DATE_FORMAT(?, '%Y-%m-01')
    ");
    $stmt->execute([
        $sale['consignor_id'],
        $sale['sale_date']
    ]);

    if ($stmt->fetch()) {
        json_out(['error' => 'Cannot delete sale included in an existing payout'], 409);
    }

    try {
        $pdo->beginTransaction();

        $stmt = $pdo->prepare("
            DELETE FROM sales WHERE id = ?
        ");
        $stmt->execute([$saleId]);

        $stmt = $pdo->prepare("
            UPDATE consigned_items
            SET status = 'available'
            WHERE id = ?
        ");
        $stmt->execute([$sale['item_id']]);

        $pdo->commit();

        json_out([
            'message' => 'Sale deleted successfully',
            'sale_id' => $saleId
        ]);

    } catch (PDOException $e) {
        if ($pdo->inTransaction()) {
            $pdo->rollBack();
        }
        throw $e;
    }
}

header('Allow: GET, POST, PUT, DELETE');
json_out(['error' => 'Method not allowed'], 405);
