<?php
// Media library for the admin: list, upload (already compressed in the browser) and delete.
require __DIR__ . '/lib.php';

const UPLOAD_DIR = 'uploads';
const MEDIA_DIRS = ['assets/img/photos', 'assets/video', UPLOAD_DIR];
const MAX_PHOTO_BYTES = 10_000_000;
const MAX_PHOTO_SIDE = 4000;
const MAX_VIDEO_BYTES = 300_000_000;
const PHOTO_TYPES = [IMAGETYPE_WEBP => 'webp', IMAGETYPE_JPEG => 'jpg', IMAGETYPE_PNG => 'png'];

function media_list(): array
{
    $items = [];
    foreach (MEDIA_DIRS as $dir) {
        foreach (glob(SITE_ROOT . "/$dir/*") ?: [] as $file) {
            $path = "$dir/" . basename($file);
            $type = preg_match(PHOTO_PATTERN, $path) ? 'photo' : (preg_match(VIDEO_PATTERN, $path) ? 'video' : null);
            if ($type) {
                $items[] = ['path' => $path, 'type' => $type, 'size' => filesize($file), 'time' => filemtime($file), 'builtIn' => $dir !== UPLOAD_DIR];
            }
        }
    }
    usort($items, fn ($a, $b) => [$a['builtIn'], $b['time']] <=> [$b['builtIn'], $a['time']]);
    return $items;
}

// Paths used anywhere in the saved content.
function used_paths(): array
{
    $used = [];
    $content = site_content();
    array_walk_recursive($content, function ($value) use (&$used) {
        $used[$value] = true;
    });
    return $used;
}

function respond_list(array $extra = []): never
{
    respond(['items' => media_list(), 'free' => @disk_free_space(SITE_ROOT) ?: null] + $extra);
}

function upload(array $file): never
{
    if (!is_int($file['error'])) {
        fail(400, 'Upload one file at a time.');
    }
    if (in_array($file['error'], [UPLOAD_ERR_INI_SIZE, UPLOAD_ERR_FORM_SIZE], true)) {
        fail(413, 'This file is bigger than the server allows (' . ini_get('upload_max_filesize') . '). Raise the PHP upload limit in Hostinger, or use a shorter video.');
    }
    if ($file['error'] !== UPLOAD_ERR_OK || !is_uploaded_file($file['tmp_name'])) {
        fail(400, 'The upload did not finish. Please try again.');
    }
    $tmp = $file['tmp_name'];
    $size = filesize($tmp);
    $image = @getimagesize($tmp);
    if ($image && isset(PHOTO_TYPES[$image[2]])) {
        if ($size > MAX_PHOTO_BYTES || max($image[0], $image[1]) > MAX_PHOTO_SIDE) {
            fail(413, 'This photo is too large. Please upload it again from the admin (it is resized automatically).');
        }
        $ext = PHOTO_TYPES[$image[2]];
    } elseif (substr((string) file_get_contents($tmp, false, null, 4, 4), 0, 4) === 'ftyp') {
        if ($size > MAX_VIDEO_BYTES) {
            fail(413, 'This video is too large (over 300 MB). Please use a shorter clip.');
        }
        $ext = 'mp4';
    } else {
        fail(415, 'Only photos (JPG, PNG, WebP) and MP4 videos can be uploaded.');
    }

    $name = trim(preg_replace('/[^a-z0-9]+/', '-', strtolower(pathinfo((string) $file['name'], PATHINFO_FILENAME))), '-');
    $path = UPLOAD_DIR . '/' . substr($name ?: 'file', 0, 40) . '-' . bin2hex(random_bytes(3)) . ".$ext";
    $dir = SITE_ROOT . '/' . UPLOAD_DIR;
    if ((!is_dir($dir) && !@mkdir($dir, 0755)) || !move_uploaded_file($tmp, SITE_ROOT . "/$path")) {
        fail(500, 'The server could not store the file. Check that the uploads folder is writable.');
    }
    chmod(SITE_ROOT . "/$path", 0644);
    respond_list(['path' => $path]);
}

// Deletes uploaded files for good (built-in files belong to the site code in Git).
function delete_files(array $paths): never
{
    $used = used_paths();
    $deleted = 0;
    foreach ($paths as $path) {
        if (!is_string($path) || !str_starts_with($path, UPLOAD_DIR . '/') || !(preg_match(PHOTO_PATTERN, $path) || preg_match(VIDEO_PATTERN, $path)) || !is_file(SITE_ROOT . "/$path")) {
            fail(400, 'Only uploaded files can be deleted.');
        }
        if (isset($used[$path])) {
            fail(409, 'This file is still used on the website. Choose another one there, save, then delete it.');
        }
        $deleted += (int) unlink(SITE_ROOT . "/$path");
    }
    respond_list(['deleted' => $deleted]);
}

start_session();
require_login();
if (!empty($_SESSION['mustChange'])) {
    fail(403, 'Please set a new password first.');
}
if ($_SERVER['REQUEST_METHOD'] === 'GET') {
    respond_list();
}
require_csrf();
if (isset($_FILES['file'])) {
    upload($_FILES['file']);
}
$body = input();
if (($body['action'] ?? '') === 'cleanup') {
    $used = used_paths();
    $unused = array_column(array_filter(media_list(), fn ($m) => !$m['builtIn'] && !isset($used[$m['path']])), 'path');
    delete_files($unused);
}
delete_files([$body['path'] ?? null]);
