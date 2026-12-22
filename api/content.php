<?php
require __DIR__ . '/lib.php';

const MEDIA_KEYS = ['image' => PHOTO_PATTERN, 'poster' => PHOTO_PATTERN, 'video' => VIDEO_PATTERN];
const MAX_STORY_PHOTOS = 5;
const REEL_PATTERN = '#^https://(www\.)?instagram\.com/([\w.]+/)?(reels?|p|tv)/[\w-]+#';
const PROFILE_PATTERN = '#^https://[^\s"\'<>]{4,300}$#';

// Allows only nested arrays and short strings; photos and videos must be existing media files.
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
    if (isset(MEDIA_KEYS[$key]) && (!preg_match(MEDIA_KEYS[$key], $value) || !is_file(SITE_ROOT . "/$value"))) {
        fail(400, $key === 'video' ? 'Please choose a video for the showreel.' : 'Please choose a photo for every item.');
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
foreach ((array) ($content['stories']['items'] ?? []) as $story) {
    $count = is_array($story) ? count((array) ($story['photos'] ?? [])) : 0;
    if ($count < 1 || $count > MAX_STORY_PHOTOS) {
        fail(400, 'Stories: every story needs 1 to 5 photos.');
    }
}
write_store('content', $content);
respond(['ok' => true]);
