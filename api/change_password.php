
<?php

require_once __DIR__ . '/_auth.php';

$user = require_login();

if ($_SERVER['REQUEST_METHOD'] !== 'POST') {
    header('Allow: POST');
    json_out(['error' => 'Method not allowed'], 405);
}

$data = json_in();

$currentPassword = (string)($data['current_password'] ?? '');
$newPassword = (string)($data['new_password'] ?? '');
$confirmPassword = (string)($data['confirm_password'] ?? '');

if ($currentPassword === '' || $newPassword === '' || $confirmPassword === '') {
    json_out(['error' => 'All password fields are required'], 422);
}

if (strlen($newPassword) < 8) {
    json_out(['error' => 'New password must be at least 8 characters'], 422);
}

if ($newPassword !== $confirmPassword) {
    json_out(['error' => 'New password and confirmation do not match'], 422);
}

if ($currentPassword === $newPassword) {
    json_out(['error' => 'New password must be different from current password'], 422);
}

$stmt = db()->prepare(
    'SELECT password_hash FROM users WHERE id = ? LIMIT 1'
);

$stmt->execute([$user['id']]);
$account = $stmt->fetch();

if (!$account || !password_verify($currentPassword, $account['password_hash'])) {
    json_out(['error' => 'Current password is incorrect'], 401);
}

$newPasswordHash = password_hash($newPassword, PASSWORD_DEFAULT);

$update = db()->prepare(
    'UPDATE users SET password_hash = ? WHERE id = ?'
);

$update->execute([$newPasswordHash, $user['id']]);

json_out([
    'message' => 'Password changed successfully'
]);
