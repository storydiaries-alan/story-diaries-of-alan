<?php
require __DIR__ . '/lib.php';

start_session();

if ($_SERVER['REQUEST_METHOD'] === 'GET') {
    respond([
        'loggedIn' => !empty($_SESSION['auth']),
        'mustChange' => !empty($_SESSION['mustChange']),
        'csrf' => $_SESSION['csrf'],
    ]);
}

require_csrf();
$in = input();
$auth = read_store('auth') ?? [
    'hash' => config('initial_password_hash'),
    'mustChange' => true,
    'failed' => 0,
    'lockedUntil' => 0,
    'reset' => null,
    'resetSentAt' => 0,
];
$email = trim((string) ($in['email'] ?? ''));
$password = (string) ($in['password'] ?? '');
$isAdminEmail = strcasecmp($email, config('admin_email')) === 0;

function check_new_password(string $password): void
{
    if (mb_strlen($password) < MIN_PASSWORD_LENGTH) {
        fail(400, 'Use at least ' . MIN_PASSWORD_LENGTH . ' characters.');
    }
}

function set_password(array $auth, string $password): array
{
    return array_merge($auth, [
        'hash' => password_hash($password, PASSWORD_DEFAULT),
        'mustChange' => false,
        'reset' => null,
        'failed' => 0,
        'lockedUntil' => 0,
    ]);
}

function send_reset_mail(string $to, string $token): void
{
    $base = rtrim(config('site_url') ?: (($_SERVER['HTTPS'] ?? 'off') !== 'off' ? 'https' : 'http') . '://' . $_SERVER['SERVER_NAME'], '/');
    $link = $base . rtrim(dirname($_SERVER['SCRIPT_NAME'], 2), '/') . '/admin/?reset=' . $token;
    $body = "Hello,\n\nUse this link to choose a new password for the Story Diaries of Alan admin panel:\n\n$link\n\n"
        . 'The link works once and expires in ' . (RESET_TTL / 60) . " minutes. If you did not ask for this, ignore this email.\n";
    $headers = 'From: Story Diaries of Alan <no-reply@' . preg_replace('/^www\./', '', $_SERVER['SERVER_NAME']) . ">\r\n"
        . "Content-Type: text/plain; charset=UTF-8";
    if (!mail($to, 'Reset your admin password', $body, $headers)) {
        error_log('Story Diaries admin: password reset email could not be sent.');
    }
}

switch ($in['action'] ?? '') {
    case 'login':
        if ($auth['lockedUntil'] > time()) {
            fail(429, 'Too many attempts. Try again in ' . ceil(($auth['lockedUntil'] - time()) / 60) . ' minutes.');
        }
        if (!$isAdminEmail || !password_verify($password, $auth['hash'])) {
            if (++$auth['failed'] >= MAX_FAILED_LOGINS) {
                $auth['failed'] = 0;
                $auth['lockedUntil'] = time() + LOCKOUT_SECONDS;
            }
            write_store('auth', $auth);
            fail(401, 'Email or password is incorrect.');
        }
        $auth['failed'] = 0;
        $auth['lockedUntil'] = 0;
        write_store('auth', $auth);
        session_regenerate_id(true);
        $_SESSION['auth'] = true;
        $_SESSION['mustChange'] = $auth['mustChange'];
        respond(['mustChange' => $auth['mustChange']]);

    case 'logout':
        $_SESSION = [];
        session_destroy();
        respond(['ok' => true]);

    case 'forgot':
        if ($isAdminEmail && time() - $auth['resetSentAt'] > RESET_COOLDOWN) {
            $token = bin2hex(random_bytes(32));
            $auth['reset'] = ['hash' => hash('sha256', $token), 'expires' => time() + RESET_TTL];
            $auth['resetSentAt'] = time();
            write_store('auth', $auth);
            send_reset_mail(config('admin_email'), $token);
        }
        // Same answer either way, so the form does not reveal the admin email.
        respond(['ok' => true]);

    case 'reset':
        $reset = $auth['reset'];
        if (!$reset || $reset['expires'] < time() || !hash_equals($reset['hash'], hash('sha256', (string) ($in['token'] ?? '')))) {
            fail(400, 'This reset link is invalid or has expired. Please request a new one.');
        }
        check_new_password($password);
        write_store('auth', set_password($auth, $password));
        respond(['ok' => true]);

    case 'password':
        require_login();
        if (!password_verify((string) ($in['current'] ?? ''), $auth['hash'])) {
            fail(400, 'Current password is incorrect.');
        }
        check_new_password($password);
        if (password_verify($password, $auth['hash'])) {
            fail(400, 'Choose a password different from the current one.');
        }
        write_store('auth', set_password($auth, $password));
        $_SESSION['mustChange'] = false;
        respond(['ok' => true]);

    default:
        fail(400, 'Unknown request.');
}
