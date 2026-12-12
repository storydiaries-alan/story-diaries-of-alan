<?php
declare(strict_types=1);

const MAX_CONTENT_BYTES = 200000;
const MAX_TEXT_LENGTH = 5000;
const MIN_PASSWORD_LENGTH = 10;
const MAX_FAILED_LOGINS = 5;
const LOCKOUT_SECONDS = 900;
const RESET_TTL = 3600;
const RESET_COOLDOWN = 120;
const STORE_GUARD = "<?php exit; ?>\n"; // stored files print nothing if requested over HTTP

function config(string $key): mixed
{
    static $config;
    $config ??= require __DIR__ . '/config.php';
    return $config[$key];
}

function respond(mixed $data, int $status = 200): never
{
    http_response_code($status);
    header('Content-Type: application/json; charset=utf-8');
    header('Cache-Control: no-store');
    echo json_encode($data, JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES);
    exit;
}

function fail(int $status, string $message): never
{
    respond(['error' => $message], $status);
}

function data_dir(): string
{
    static $dir;
    if ($dir) {
        return $dir;
    }
    foreach ([config('data_dir'), __DIR__ . '/private'] as $candidate) {
        if ((is_dir($candidate) || @mkdir($candidate, 0750, true)) && is_writable($candidate)) {
            return $dir = $candidate;
        }
    }
    fail(500, 'The server has no writable data folder.');
}

function read_store(string $name): ?array
{
    $file = data_dir() . "/$name.php";
    if (!is_file($file)) {
        return null;
    }
    $data = json_decode(substr((string) file_get_contents($file), strlen(STORE_GUARD)), true);
    return is_array($data) ? $data : null;
}

function write_store(string $name, array $data): void
{
    $file = data_dir() . "/$name.php";
    $tmp = "$file." . bin2hex(random_bytes(4));
    $json = json_encode($data, JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES | JSON_PRETTY_PRINT);
    if (file_put_contents($tmp, STORE_GUARD . $json, LOCK_EX) === false || !rename($tmp, $file)) {
        @unlink($tmp);
        fail(500, 'Could not save. Please try again.');
    }
}

function start_session(): void
{
    session_name('sda_admin');
    session_set_cookie_params([
        'path' => '/',
        'httponly' => true,
        'samesite' => 'Strict',
        'secure' => ($_SERVER['HTTPS'] ?? 'off') !== 'off',
    ]);
    session_start();
    $_SESSION['csrf'] ??= bin2hex(random_bytes(32));
}

function require_csrf(): void
{
    if (!hash_equals($_SESSION['csrf'], $_SERVER['HTTP_X_CSRF_TOKEN'] ?? '')) {
        fail(403, 'Your session has expired. Please reload the page.');
    }
}

function require_login(): void
{
    if (empty($_SESSION['auth'])) {
        fail(401, 'Your session has expired. Please log in again.');
    }
}

function input(): array
{
    $data = json_decode((string) file_get_contents('php://input'), true);
    return is_array($data) ? $data : [];
}
