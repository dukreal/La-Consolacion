<?php
// Change the password while logged in (My Account > Password). Customers and admins use the same page.
// POST JSON: current_password, new_password, confirm_password
// The new password follows the same rule as registration (at least 6 characters) and must differ from the
// current one. A wrong current password counts as a wrong try for this email (helpers/login-limit.php: 5 wrong
// passwords, then wait 15 minutes), so this form cannot be used to guess a password.
// After the change: the user stays logged in (with a new session ID), old password reset links stop working,
// and an email tells them their password was changed (so they notice if it was not them).
// Answers { success, message } or { success: false, errors: [...] } (or 429 with error when locked).
session_start();
require_once __DIR__ . '/../../config/db.php';
require_once __DIR__ . '/../../helpers/json.php';
require_once __DIR__ . '/../../helpers/login-limit.php';
require_once __DIR__ . '/../../helpers/mailer.php';

if ($_SERVER['REQUEST_METHOD'] !== 'POST') {
    json_response(['success' => false, 'errors' => ['Invalid request method.']], 405);
}
if (!isset($_SESSION['user_id'])) {
    json_response(['success' => false, 'errors' => ['Please log in again.']], 401);
}
$user_id = (int) $_SESSION['user_id'];

$input = json_decode(file_get_contents('php://input'), true) ?: [];
$current = is_string($input['current_password'] ?? null) ? $input['current_password'] : '';
$new = is_string($input['new_password'] ?? null) ? $input['new_password'] : '';
$confirm = is_string($input['confirm_password'] ?? null) ? $input['confirm_password'] : '';

try {
    $stmt = $pdo->prepare('SELECT id, email, first_name, username, password FROM users WHERE id = ? AND deleted = 0');
    $stmt->execute([$user_id]);
    $user = $stmt->fetch(PDO::FETCH_ASSOC);
    if (!$user) {
        json_response(['success' => false, 'errors' => ['Please log in again.']], 401);
    }

    // Too many wrong passwords for this email: the current password is not even checked until the time is up
    $locked = login_locked_minutes($pdo, $user['email']);
    if ($locked) {
        login_locked_response($locked);
    }

    $errors = [];
    if ($current === '') {
        $errors[] = 'Please enter your current password.';
    }
    if (strlen($new) < 6) {
        $errors[] = 'Your new password must be at least 6 characters.';
    }
    if ($new !== $confirm) {
        $errors[] = 'The new passwords do not match.';
    }
    if ($new !== '' && $new === $current) {
        $errors[] = 'Your new password must be different from your current password.';
    }
    if ($errors) {
        json_response(['success' => false, 'errors' => $errors], 422);
    }

    if (!password_verify($current, $user['password'])) {
        $locked = login_failed($pdo, $user['email']);
        if ($locked) {
            login_locked_response($locked);
        }
        json_response(['success' => false, 'errors' => ['Your current password is not correct.']], 401);
    }

    // The new password; reset links asked for before this stop working
    $pdo->prepare('UPDATE users SET password = ?, password_reset_token = NULL, token_expiry = NULL WHERE id = ?')
        ->execute([password_hash($new, PASSWORD_DEFAULT), $user_id]);
    login_succeeded($pdo, $user['email']);
    session_regenerate_id(true); // stays logged in, with a new session ID
    log_action($pdo, $user['username'], 'Change Password', "{$user['username']} changed their password");
} catch (PDOException $e) {
    error_log('change-password.php database error: ' . $e->getMessage());
    json_response(['success' => false, 'errors' => ['Database error. Please try again.']], 500);
}

// "Your password was changed": if it was not them, they know at once (the password is already saved)
$config = require __DIR__ . '/../../config/app.php';
$sent = send_mail(
    $user['email'],
    'Your Password Was Changed - LA Consolacion Jewelry',
    "Dear {$user['first_name']},\n\nThe password of your LA Consolacion Jewelry account was changed on "
        . date('F j, Y \a\t g:i A') . ".\n\n"
        . "If you did this, there is nothing else to do.\n\n"
        . "If you did not, reset your password right away:\n" . rtrim($config['frontend_url'], '/') . "/forgot-password\n"
        . "and contact us at {$config['admin_email']}.\n\n"
        . "Best regards,\nThe LA Consolacion Jewelry Team",
    '/send-order-notification'
);
if (!$sent) {
    log_action($pdo, $user['username'], 'Email Notification Failed', "Failed to send password changed notification to {$user['email']}");
}

json_response(['success' => true, 'message' => 'Your password has been changed.']);
