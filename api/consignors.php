
<?php
require_once __DIR__ . '/_auth.php';
require_once __DIR__ . '/_rules.php';

$method = $_SERVER['REQUEST_METHOD'];

if ($method === 'GET') {
    $user = require_role('shop_staff');

    $stmt = db()->query(
        'SELECT c.id, u.full_name, u.email,
                c.contact_number, c.commission_rate, c.created_at
         FROM consignors c
         JOIN users u ON u.id = c.user_id
         ORDER BY c.id DESC'
    );

    json_out([
        'message' => 'Consignors retrieved successfully',
        'data' => $stmt->fetchAll()
    ]);
}

if ($method === 'POST') {
    require_role('shop_staff');
    $data = json_in();

    $fullName = rule_text($data, 'full_name', 100);
    $email = rule_email($data);
    $password = (string)($data['password'] ?? '');
    $contact = trim((string)($data['contact_number'] ?? ''));
    $rate = isset($data['commission_rate'])
        ? (float)$data['commission_rate'] : 10.00;

    if (strlen($password) < 8) {
        json_out(['error' => 'Password must be at least 8 characters'], 422);
    }

    if ($rate < 0 || $rate > 100) {
        json_out(['error' => 'Invalid commission rate'], 422);
    }

    $pdo = db();
    $pdo->beginTransaction();

    try {
        $stmt = $pdo->prepare(
            "INSERT INTO users (full_name, email, password_hash, role)
             VALUES (?, ?, ?, 'consignor')"
        );
        $stmt->execute([
            $fullName,
            $email,
            password_hash($password, PASSWORD_DEFAULT)
        ]);

        $userId = (int)$pdo->lastInsertId();

        $stmt = $pdo->prepare(
            'INSERT INTO consignors (user_id, contact_number, commission_rate)
             VALUES (?, ?, ?)'
        );
        $stmt->execute([$userId, $contact, $rate]);

$consignorId = (int)$pdo->lastInsertId();

$pdo->commit();

json_out([
    'message' => 'Consignor created successfully',
    'id' => $consignorId
], 201);

    } catch (Throwable $e) {
        $pdo->rollBack();

        if ($e instanceof PDOException && $e->getCode() === '23000') {
            json_out(['error' => 'Email already exists'], 409);
        }

        throw $e;
    }
}


if ($method === 'PUT') {
    require_role('shop_staff');
    $data = json_in();

    $id = (int)($data['id'] ?? 0);

    if ($id <= 0) {
        json_out(['error' => 'Valid consignor ID is required'], 422);
    }

    $fullName = rule_text($data, 'full_name', 100);
    $email = rule_email($data);
    $contact = trim((string)($data['contact_number'] ?? ''));
    $rate = isset($data['commission_rate'])
        ? (float)$data['commission_rate'] : 10.00;

    if ($rate < 0 || $rate > 100) {
        json_out(['error' => 'Invalid commission rate'], 422);
    }

    $stmt = db()->prepare(
        'SELECT user_id FROM consignors WHERE id = ?'
    );
    $stmt->execute([$id]);
    $consignor = $stmt->fetch();

    if (!$consignor) {
        json_out(['error' => 'Consignor not found'], 404);
    }

    $pdo = db();

    $stmt = $pdo->prepare(
        'SELECT id FROM users WHERE email = ? AND id != ?'
    );
    $stmt->execute([$email, $consignor['user_id']]);

    if ($stmt->fetch()) {
        json_out(['error' => 'Email already exists'], 409);
    }

    $pdo->beginTransaction();

    try {
        $stmt = $pdo->prepare(
            'UPDATE users SET full_name = ?, email = ? WHERE id = ?'
        );
        $stmt->execute([
            $fullName,
            $email,
            $consignor['user_id']
        ]);

        $stmt = $pdo->prepare(
            'UPDATE consignors
             SET contact_number = ?, commission_rate = ?
             WHERE id = ?'
        );
        $stmt->execute([$contact, $rate, $id]);

        $pdo->commit();

        json_out([
            'message' => 'Consignor updated successfully',
            'id' => $id
        ]);

    } catch (Throwable $e) {
        $pdo->rollBack();
        throw $e;
    }
}


//delete

if ($method === 'DELETE') {
    require_role('shop_staff');

    $id = (int)($_GET['id'] ?? 0);

    if ($id <= 0) {
        json_out(['error' => 'Valid consignor ID is required'], 422);
    }

    $pdo = db();

    $stmt = $pdo->prepare(
        'SELECT user_id FROM consignors WHERE id = ?'
    );
    $stmt->execute([$id]);
    $consignor = $stmt->fetch();

    if (!$consignor) {
        json_out(['error' => 'Consignor not found'], 404);
    }

    $stmt = $pdo->prepare(
        'SELECT
            (SELECT COUNT(*) FROM consigned_items WHERE consignor_id = ?) AS items,
            (SELECT COUNT(*) FROM sales WHERE consignor_id = ?) AS sales,
            (SELECT COUNT(*) FROM payouts WHERE consignor_id = ?) AS payouts'
    );
    $stmt->execute([$id, $id, $id]);
    $related = $stmt->fetch();

    if ($related['items'] > 0 ||
        $related['sales'] > 0 ||
        $related['payouts'] > 0) {
        json_out([
            'error' => 'Cannot delete consignor with existing records',
            'related_records' => $related
        ], 409);
    }

    $pdo->beginTransaction();

    try {
        $stmt = $pdo->prepare(
            'DELETE FROM consignors WHERE id = ?'
        );
        $stmt->execute([$id]);

        $stmt = $pdo->prepare(
            'DELETE FROM users WHERE id = ?'
        );
        $stmt->execute([$consignor['user_id']]);

        $pdo->commit();

        json_out([
            'message' => 'Consignor deleted successfully',
            'id' => $id
        ]);

    } catch (Throwable $e) {
        $pdo->rollBack();
        throw $e;
    }
}


header('Allow: GET, POST');
json_out(['error' => 'Method not allowed'], 405);
