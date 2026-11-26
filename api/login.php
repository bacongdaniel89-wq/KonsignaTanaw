
<?php

require_once __DIR__ . '/_auth.php';
require_once __DIR__ . '/_rules.php';

if ($_SERVER['REQUEST_METHOD'] !== 'POST') {
    header('Allow: POST');
    json_out(['error' => 'Method not allowed'], 405);
}

$data = json_in();

$email = rule_email($data);
$password = (string)($data['password'] ?? '');

if ($password === '') {
    json_out(['error' => 'Password is required'], 422);
}

$stmt = db()->prepare(
    'SELECT id, full_name, email, password_hash, role
     FROM users
     WHERE email = ?
     LIMIT 1'
);

$stmt->execute([$email]);
$user = $stmt->fetch();

if (!$user || !password_verify($password, $user['password_hash'])) {
    json_out(['error' => 'Invalid email or password'], 401);
}

login_user($user);

json_out([
    'message' => 'Login successful',
    'user' => current_user()
]);
