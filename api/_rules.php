
<?php

require_once __DIR__ . '/_db.php';

// Check required text fields
function rule_text(array $data, string $field, int $max): string {
    $value = trim((string)($data[$field] ?? ''));

    if ($value === '' || mb_strlen($value) > $max) {
        json_out(['error' => "$field is required (maximum $max characters)"], 422);
    }

    return $value;
}

// Check email format
function rule_email(array $data, string $field = 'email'): string {
    $email = trim((string)($data[$field] ?? ''));

    if (!filter_var($email, FILTER_VALIDATE_EMAIL)) {
        json_out(['error' => 'A valid email is required'], 422);
    }

    return $email;
}

// Check positive amounts
function rule_positive_amount(array $data, string $field): float {
    $value = $data[$field] ?? null;

    if (!is_numeric($value) || (float)$value <= 0) {
        json_out(['error' => "$field must be greater than zero"], 422);
    }

    return (float)$value;
}

// Check date format (YYYY-MM-DD)
function rule_date(array $data, string $field): string {
    $value = trim((string)($data[$field] ?? ''));

    $date = DateTime::createFromFormat('!Y-m-d', $value);

    if (!$date || $date->format('Y-m-d') !== $value) {
        json_out(['error' => "$field must be a valid date (YYYY-MM-DD)"], 422);
    }

    return $value;
}

// Check if an unsold item is older than 60 days
function item_is_over_60_days(string $dateReceived): bool {
    $received = new DateTimeImmutable($dateReceived);
    $limit = (new DateTimeImmutable('today'))->modify('-60 days');

    return $received < $limit;
}
