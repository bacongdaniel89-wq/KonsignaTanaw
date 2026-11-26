
<?php

require_once __DIR__ . '/_db.php';

if (session_status() === PHP_SESSION_NONE) {
    session_start();
}

// Get the currently logged-in user
function current_user(): ?array {
    return $_SESSION['user'] ?? null;
}

// Save user information after successful login
function login_user(array $user): void {
    session_regenerate_id(true);

    $_SESSION['user'] = [
        'id' => (int) $user['id'],
        'full_name' => $user['full_name'],
        'email' => $user['email'],
        'role' => $user['role']
    ];
}

// Log out the current user
function logout_user(): void {
    $_SESSION = [];
    session_destroy();
}

// Require the user to be logged in
function require_login(): array {
    $user = current_user();

    if (!$user) {
        json_out(['error' => 'Please log in first'], 401);
    }

    return $user;
}

// Require a specific role
function require_role(string ...$roles): array {
    $user = require_login();

    if (!in_array($user['role'], $roles, true)) {
        json_out(['error' => 'Access denied'], 403);
    }

    return $user;
}
