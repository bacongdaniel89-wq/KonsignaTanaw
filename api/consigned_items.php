
<?php
require_once __DIR__ . '/_auth.php';
require_once __DIR__ . '/_rules.php';

$user = require_login();
$method = $_SERVER['REQUEST_METHOD'];

if ($method === 'GET') {

    $pdo = db();

    if ($user['role'] === 'shop_staff') {
        $stmt = $pdo->query(
            'SELECT * FROM consigned_items ORDER BY id DESC'
        );
    } else {
        $stmt = $pdo->prepare(
            'SELECT * FROM consigned_items
             WHERE consignor_id = (
                 SELECT id FROM consignors WHERE user_id = ?
             )
             ORDER BY id DESC'
        );
        $stmt->execute([$user['id']]);
    }

    $items = $stmt->fetchAll();

    foreach ($items as &$item) {
        $item['needs_return_review'] =
            $item['status'] === 'available' &&
            item_is_over_60_days($item['date_received']);
    }

    json_out([
        'message' => 'Consigned items retrieved successfully',
        'count' => count($items),
        'data' => $items
    ]);
}

if ($method === 'POST') {

    require_role('shop_staff');

    $data = json_in();

    $consignorId = (int)($data['consignor_id'] ?? 0);
    $itemName = rule_text($data, 'item_name', 150);
    $price = rule_positive_amount($data, 'price');
    $dateReceived = rule_date($data, 'date_received');

    if ($consignorId <= 0) {
        json_out(['error' => 'Valid consignor ID is required'], 422);
    }

    $pdo = db();

    $stmt = $pdo->prepare(
        'SELECT id FROM consignors WHERE id = ?'
    );
    $stmt->execute([$consignorId]);

    if (!$stmt->fetch()) {
        json_out(['error' => 'Consignor not found'], 404);
    }

    $description = $data['description'] ?? null;
    $category = $data['category'] ?? null;

    if ($description !== null && !is_string($description)) {
        json_out(['error' => 'Description must be text'], 422);
    }

    if ($category !== null && !is_string($category)) {
        json_out(['error' => 'Category must be text'], 422);
    }

    if ($category !== null && strlen($category) > 100) {
        json_out(['error' => 'Category must not exceed 100 characters'], 422);
    }

    $stmt = $pdo->prepare(
        'INSERT INTO consigned_items
        (consignor_id, item_name, description, category, price, date_received, status)
        VALUES (?, ?, ?, ?, ?, ?, "available")'
    );

    $stmt->execute([
        $consignorId,
        $itemName,
        $description,
        $category,
        $price,
        $dateReceived
    ]);

    $itemId = (int)$pdo->lastInsertId();

    json_out([
        'message' => 'Consigned item created successfully',
        'id' => $itemId
    ], 201);
}

if ($method === 'PUT') {

    require_role('shop_staff');

    $data = json_in();

    $id = (int)($data['id'] ?? 0);

    if ($id <= 0) {
        json_out(['error' => 'Valid item ID is required'], 422);
    }

    $pdo = db();

    $stmt = $pdo->prepare(
        'SELECT id, status FROM consigned_items WHERE id = ?'
    );
    $stmt->execute([$id]);
    $existingItem = $stmt->fetch();

    if (!$existingItem) {
        json_out(['error' => 'Consigned item not found'], 404);
    }

    $itemName = rule_text($data, 'item_name', 150);
    $price = rule_positive_amount($data, 'price');
    $dateReceived = rule_date($data, 'date_received');

    $consignorId = (int)($data['consignor_id'] ?? 0);

    if ($consignorId <= 0) {
        json_out(['error' => 'Valid consignor ID is required'], 422);
    }

    $stmt = $pdo->prepare(
        'SELECT id FROM consignors WHERE id = ?'
    );
    $stmt->execute([$consignorId]);

    if (!$stmt->fetch()) {
        json_out(['error' => 'Consignor not found'], 404);
    }

    $description = $data['description'] ?? null;
    $category = $data['category'] ?? null;
    $status = $data['status'] ?? $existingItem['status'];

    if (!in_array($status, ['available', 'sold', 'returned'], true)) {
        json_out(['error' => 'Invalid item status'], 422);
    }

    // Check if this item already has a sale record
    $stmt = $pdo->prepare(
        'SELECT COUNT(*) FROM sales WHERE item_id = ?'
    );
    $stmt->execute([$id]);
    $salesCount = (int)$stmt->fetchColumn();

    // Sales must be recorded through sales.php
    if ($salesCount === 0 && $status === 'sold') {
        json_out([
            'error' => 'Cannot set item to sold without a sale record. Record the sale first.'
        ], 409);
    }

    // An item with an existing sale must remain sold
    if ($salesCount > 0 && $status !== 'sold') {
        json_out([
            'error' => 'Cannot change the status of an item with an existing sale'
        ], 409);
    }

    if ($description !== null && !is_string($description)) {
        json_out(['error' => 'Description must be text'], 422);
    }

    if ($category !== null && (!is_string($category) || strlen($category) > 100)) {
        json_out(['error' => 'Category must be text with maximum 100 characters'], 422);
    }

    $stmt = $pdo->prepare(
        'UPDATE consigned_items
         SET consignor_id = ?,
             item_name = ?,
             description = ?,
             category = ?,
             price = ?,
             date_received = ?,
             status = ?
         WHERE id = ?'
    );

    $stmt->execute([
        $consignorId,
        $itemName,
        $description,
        $category,
        $price,
        $dateReceived,
        $status,
        $id
    ]);

    json_out([
        'message' => 'Consigned item updated successfully',
        'id' => $id
    ]);
}

if ($method === 'DELETE') {

    require_role('shop_staff');

    $id = (int)($_GET['id'] ?? 0);

    if ($id <= 0) {
        json_out(['error' => 'Valid item ID is required'], 422);
    }

    $pdo = db();

    $stmt = $pdo->prepare(
        'SELECT id FROM consigned_items WHERE id = ?'
    );
    $stmt->execute([$id]);

    if (!$stmt->fetch()) {
        json_out(['error' => 'Consigned item not found'], 404);
    }

    $stmt = $pdo->prepare(
        'SELECT COUNT(*) FROM sales WHERE item_id = ?'
    );
    $stmt->execute([$id]);
    $salesCount = (int)$stmt->fetchColumn();

    if ($salesCount > 0) {
        json_out([
            'error' => 'Cannot delete item with existing sales',
            'sales_count' => $salesCount
        ], 409);
    }

    $stmt = $pdo->prepare(
        'DELETE FROM consigned_items WHERE id = ?'
    );
    $stmt->execute([$id]);

    json_out([
        'message' => 'Consigned item deleted successfully',
        'id' => $id
    ]);
}

header('Allow: GET, POST, PUT, DELETE');
json_out(['error' => 'Method not allowed'], 405);
