<?php
declare(strict_types=1);
// Home page with the SEO tags set in Admin → SEO. Also answers robots.txt and sitemap.xml (see .htaccess).
require __DIR__ . '/api/seo.php';

$content = site_content();
$base = site_base($content['seo']);

switch ($_GET['seo'] ?? '') {
    case 'robots':
        header('Content-Type: text/plain; charset=utf-8');
        echo robots($content['seo'], $base);
        break;
    case 'sitemap':
        header('Content-Type: application/xml; charset=utf-8');
        echo sitemap($content, $base);
        break;
    default:
        header('Content-Type: text/html; charset=utf-8');
        echo preg_replace_callback('#<!--SEO-->.*?<!--/SEO-->#s', fn () => seo_head($content, $base), (string) file_get_contents(__DIR__ . '/index.html'), 1);
}
