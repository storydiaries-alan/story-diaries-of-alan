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
const DEFAULT_CONTENT = __DIR__ . '/../data/content.default.json';
const SITE_ROOT = __DIR__ . '/..';
// Media the content may point to: built-in files from Git or files uploaded in the admin.
const PHOTO_PATTERN = '#^(assets/img/photos|uploads)/[\w-]+\.(webp|jpe?g|png)$#';
const VIDEO_PATTERN = '#^(assets/video|uploads)/[\w-]+\.mp4$#';
// SEO values go into page tags and scripts, so each must have an exact shape.
const SEO_RULES = [
    'siteUrl' => ['#^(https?://[a-z0-9.-]+(:\d+)?(/[\w.~-]+)*/)?$#i', 'Website address should look like https://storydiariesofalan.com/'],
    'index' => ['#^(yes|no)$#', 'Choose whether Google may show the site.'],
    'twitter' => ['#^(@?\w{1,15})?$#', 'X (Twitter) username should look like @storydiaries.'],
    'business.country' => ['#^[A-Z]{2}$#', 'Country should be a 2-letter code, e.g. AE.'],
    'business.lat' => ['#^(-?\d{1,2}(\.\d{1,8})?)?$#', 'Latitude should be a number like 25.2048.'],
    'business.lng' => ['#^(-?\d{1,3}(\.\d{1,8})?)?$#', 'Longitude should be a number like 55.2708.'],
    'business.days' => ['#^(|Mo-Su|Mo-Sa|Mo-Fr|Su-Th)$#', 'Choose the working days from the list.'],
    'business.opens' => ['#^(([01]\d|2[0-3]):[0-5]\d)?$#', 'Opening time should look like 09:00.'],
    'business.closes' => ['#^(([01]\d|2[0-3]):[0-5]\d)?$#', 'Closing time should look like 21:00.'],
    'google' => ['#^[\w-]{0,100}$#', 'Google verification: paste only the code from content="...".'],
    'bing' => ['#^[\w-]{0,100}$#', 'Bing verification: paste only the code from content="...".'],
    'ga4' => ['#^(G-[A-Z0-9]{4,15})?$#', 'Google Analytics ID should look like G-XXXXXXXXXX.'],
    'pixel' => ['#^(\d{6,20})?$#', 'Meta Pixel ID should contain only digits.'],
];

function config(string $key): mixed
{
    static $config;
    $config ??= require __DIR__ . '/config.php';
    return $config[$key];
}

function default_content(): array
{
    return json_decode((string) file_get_contents(DEFAULT_CONTENT), true);
}

// Saved content over the defaults, so sections added later always exist.
function site_content(): array
{
    return array_replace(default_content(), read_store('content') ?? []);
}

// Public address of the site root, ending in "/", for links in emails.
function site_root_url(): string
{
    $https = ($_SERVER['HTTPS'] ?? 'off') !== 'off';
    $base = rtrim(config('site_url') ?: ($https ? 'https' : 'http') . '://' . $_SERVER['SERVER_NAME'], '/');
    return $base . rtrim(str_replace('\\', '/', dirname($_SERVER['SCRIPT_NAME'], 2)), '/') . '/';
}

// Plain-text email via PHP mail(). Callers pass only validated addresses.
function send_mail(string $to, string $subject, string $body, string $replyTo = ''): void
{
    $headers = 'From: Story Diaries of Alan <no-reply@' . preg_replace('/^www\./', '', $_SERVER['SERVER_NAME']) . ">\r\n"
        . ($replyTo !== '' ? "Reply-To: $replyTo\r\n" : '')
        . "Content-Type: text/plain; charset=UTF-8";
    if (!mail($to, '=?UTF-8?B?' . base64_encode($subject) . '?=', $body, $headers)) {
        error_log("Story Diaries: email \"$subject\" could not be sent.");
    }
}

function respond(mixed $data, int $status = 200): never
{
    http_response_code($status);
    header('Content-Type: application/json; charset=utf-8');
    header('Cache-Control: no-store');
    header('X-Robots-Tag: noindex');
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
