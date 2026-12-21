<?php
require __DIR__ . '/lib.php';

const PHOTO_DIR = 'assets/img/photos';
const PHOTO_PATTERN = '#^assets/img/photos/[\w-]+\.(webp|jpe?g|png)$#';
const REEL_PATTERN = '#^https://(www\.)?instagram\.com/([\w.]+/)?(reels?|p|tv)/[\w-]+#';
const PROFILE_PATTERN = '#^https://[^\s"\'<>]{4,300}$#';

// Allows only nested arrays and short strings; photos must be files in assets/img/photos.
function validate(mixed $value, string $key = '', int $depth = 0): void
{
    if ($depth > 6) {
        fail(400, 'Content is nested too deeply.');
    }
    if (is_array($value)) {
        foreach ($value as $k => $v) {
            validate($v, (string) $k, $depth + 1);
        }
        return;
    }
    if (!is_string($value) || mb_strlen($value) > MAX_TEXT_LENGTH) {
        fail(400, 'Some text is too long or invalid.');
    }
    if ($key === 'image' && (!preg_match(PHOTO_PATTERN, $value) || !is_file(__DIR__ . "/../$value"))) {
        fail(400, 'Please choose a photo for every item.');
    }
}

function validate_seo(mixed &$seo): void
{
    if (!is_array($seo)) {
        fail(400, 'SEO settings are missing. Please reload the page and try again.');
    }
    if (($seo['siteUrl'] ?? '') !== '') {
        $seo['siteUrl'] = rtrim($seo['siteUrl'], '/') . '/';
    }
    foreach (SEO_RULES as $path => [$pattern, $message]) {
        $value = array_reduce(explode('.', $path), fn ($v, $k) => is_array($v) ? ($v[$k] ?? null) : null, $seo);
        if (!is_string($value) || !preg_match($pattern, $value)) {
            fail(400, "SEO: $message");
        }
    }
    foreach ((array) ($seo['profiles'] ?? []) as $profile) {
        $url = is_array($profile) ? ($profile['url'] ?? null) : null;
        if (!is_string($url) || !preg_match(PROFILE_PATTERN, $url)) {
            fail(400, 'SEO: every profile link must start with https://');
        }
    }
}

if ($_SERVER['REQUEST_METHOD'] === 'GET') {
    if (isset($_GET['photos'])) {
        $photos = array_values(array_filter(
            array_map('basename', glob(__DIR__ . '/../' . PHOTO_DIR . '/*') ?: []),
            fn ($name) => preg_match(PHOTO_PATTERN, PHOTO_DIR . "/$name")
        ));
        respond(array_map(fn ($name) => PHOTO_DIR . "/$name", $photos));
    }
    respond(site_content());
}

start_session();
require_csrf();
require_login();
if (!empty($_SESSION['mustChange'])) {
    fail(403, 'Please set a new password first.');
}

$raw = (string) file_get_contents('php://input');
if (strlen($raw) > MAX_CONTENT_BYTES) {
    fail(413, 'Content is too large.');
}
$content = json_decode($raw, true);
if (!is_array($content) || array_diff_key(default_content(), $content)) {
    fail(400, 'Content is incomplete. Please reload the page and try again.');
}
validate($content);
validate_seo($content['seo']);
foreach ((array) ($content['reels']['items'] ?? []) as $reel) {
    if (!is_array($reel) || !preg_match(REEL_PATTERN, (string) ($reel['url'] ?? ''))) {
        fail(400, 'Reels: paste the full Instagram reel link, e.g. https://www.instagram.com/reel/ABC123/');
    }
}
write_store('content', $content);
respond(['ok' => true]);
