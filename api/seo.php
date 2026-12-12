<?php
declare(strict_types=1);
// Builds the SEO output from Admin → SEO: head tags + structured data, robots.txt and sitemap.xml (served by index.php).
require __DIR__ . '/lib.php';

const DAYS = [
    'Mo-Su' => ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday'],
    'Mo-Sa' => ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'],
    'Mo-Fr' => ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday'],
    'Su-Th' => ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday'],
];

function h(string $text): string
{
    return htmlspecialchars($text, ENT_QUOTES | ENT_SUBSTITUTE, 'UTF-8');
}

// Public address of the site root, ending in "/".
function site_base(array $seo): string
{
    if ($seo['siteUrl'] !== '') {
        return $seo['siteUrl'];
    }
    $https = ($_SERVER['HTTPS'] ?? 'off') !== 'off';
    $port = (int) $_SERVER['SERVER_PORT'];
    $host = $_SERVER['SERVER_NAME'] . (in_array($port, [80, 443], true) ? '' : ":$port");
    return ($https ? 'https' : 'http') . "://$host" . rtrim(str_replace('\\', '/', dirname($_SERVER['SCRIPT_NAME'])), '/') . '/';
}

// Drops empty values so the structured data only states what is known.
function prune(array $data): array
{
    $list = array_is_list($data);
    foreach ($data as $key => $value) {
        if (is_array($value)) {
            $value = $data[$key] = prune($value);
        }
        if ($value === '' || $value === []) {
            unset($data[$key]);
        }
    }
    return $list ? array_values($data) : $data;
}

function structured_data(array $c, string $base): array
{
    $seo = $c['seo'];
    $b = $seo['business'];
    $catalog = array_map(fn ($s) => [
        '@type' => 'OfferCatalog',
        'name' => $s['title'],
        'itemListElement' => array_map(fn ($item) => [
            '@type' => 'Offer',
            'itemOffered' => ['@type' => 'Service', 'name' => $item['title'], 'description' => $item['text']],
        ], ($s['subs'] ?? []) ?: [$s]),
    ], $c['services']['items']);
    $instagram = $c['contact']['instagram'] !== '' ? "https://www.instagram.com/{$c['contact']['instagram']}/" : '';

    return prune([
        '@context' => 'https://schema.org',
        '@graph' => [
            [
                '@type' => 'WebSite',
                '@id' => "{$base}#website",
                'url' => $base,
                'name' => $b['name'],
                'inLanguage' => 'en',
                'publisher' => ['@id' => "{$base}#business"],
            ],
            [
                '@type' => 'LocalBusiness',
                '@id' => "{$base}#business",
                'name' => $b['name'],
                'alternateName' => $b['alternateName'],
                'description' => $seo['description'],
                'url' => $base,
                'image' => $base . $seo['image'],
                'telephone' => $c['contact']['phone'],
                'email' => $c['contact']['email'],
                'founder' => $b['founder'] !== '' ? ['@type' => 'Person', 'name' => $b['founder']] : '',
                'address' => [
                    '@type' => 'PostalAddress',
                    'streetAddress' => $b['street'],
                    'addressLocality' => $b['city'],
                    'addressRegion' => $b['region'],
                    'postalCode' => $b['postalCode'],
                    'addressCountry' => $b['country'],
                ],
                'geo' => $b['lat'] !== '' && $b['lng'] !== ''
                    ? ['@type' => 'GeoCoordinates', 'latitude' => (float) $b['lat'], 'longitude' => (float) $b['lng']] : '',
                'areaServed' => array_map('trim', explode(',', $b['areaServed'])),
                'priceRange' => $b['priceRange'],
                'openingHoursSpecification' => isset(DAYS[$b['days']]) && $b['opens'] !== '' && $b['closes'] !== ''
                    ? [['@type' => 'OpeningHoursSpecification', 'dayOfWeek' => DAYS[$b['days']], 'opens' => $b['opens'], 'closes' => $b['closes']]] : '',
                'sameAs' => [$instagram, ...array_column($seo['profiles'], 'url')],
                'hasOfferCatalog' => ['@type' => 'OfferCatalog', 'name' => $c['services']['label'], 'itemListElement' => $catalog],
            ],
        ],
    ]);
}

function seo_head(array $c, string $base): string
{
    $seo = $c['seo'];
    $id = fn (string $key) => preg_match(SEO_RULES[$key][0], $seo[$key]) ? $seo[$key] : '';
    $meta = fn (string $attr, string $name, string $value) => $value === '' ? null : "<meta $attr=\"$name\" content=\"" . h($value) . '">';
    $twitter = ltrim($seo['twitter'], '@');
    $ga4 = $id('ga4');
    $pixel = $id('pixel');

    $tags = [
        '<title>' . h($seo['title']) . '</title>',
        $meta('name', 'description', $seo['description']),
        $meta('name', 'robots', $seo['index'] === 'yes' ? 'index, follow, max-image-preview:large' : 'noindex, nofollow'),
        '<link rel="canonical" href="' . h($base) . '">',
        $meta('property', 'og:type', 'website'),
        $meta('property', 'og:site_name', $seo['business']['name']),
        $meta('property', 'og:locale', 'en_AE'),
        $meta('property', 'og:title', $seo['shareTitle'] ?: $seo['title']),
        $meta('property', 'og:description', $seo['shareText'] ?: $seo['description']),
        $meta('property', 'og:url', $base),
        $meta('property', 'og:image', $base . $seo['image']),
        $meta('name', 'twitter:card', 'summary_large_image'),
        $meta('name', 'twitter:site', $twitter === '' ? '' : "@$twitter"),
        $meta('name', 'google-site-verification', $id('google')),
        $meta('name', 'msvalidate.01', $id('bing')),
        '<script type="application/ld+json">'
            . json_encode(structured_data($c, $base), JSON_UNESCAPED_SLASHES | JSON_UNESCAPED_UNICODE | JSON_HEX_TAG | JSON_HEX_AMP)
            . '</script>',
    ];
    if ($ga4 !== '') {
        $tags[] = "<script async src=\"https://www.googletagmanager.com/gtag/js?id=$ga4\"></script>";
        $tags[] = "<script>window.dataLayer=window.dataLayer||[];function gtag(){dataLayer.push(arguments)}gtag('js',new Date());gtag('config','$ga4');</script>";
    }
    if ($pixel !== '') {
        $tags[] = "<script>!function(f,b,e,v,n,t,s){if(f.fbq)return;n=f.fbq=function(){n.callMethod?n.callMethod.apply(n,arguments):n.queue.push(arguments)};if(!f._fbq)f._fbq=n;n.push=n;n.loaded=!0;n.version='2.0';n.queue=[];t=b.createElement(e);t.async=!0;t.src=v;s=b.getElementsByTagName(e)[0];s.parentNode.insertBefore(t,s)}(window,document,'script','https://connect.facebook.net/en_US/fbevents.js');fbq('init','$pixel');fbq('track','PageView');</script>";
    }
    return implode("\n  ", array_filter($tags));
}

function robots(array $seo, string $base): string
{
    return "User-agent: *\nAllow: /\n" . ($seo['index'] === 'yes' ? "\nSitemap: {$base}sitemap.xml\n" : '');
}

// One page site: the home page plus its photos (image sitemap).
function sitemap(array $c, string $base): string
{
    $xml = "<?xml version=\"1.0\" encoding=\"UTF-8\"?>\n"
        . "<urlset xmlns=\"http://www.sitemaps.org/schemas/sitemap/0.9\" xmlns:image=\"http://www.google.com/schemas/sitemap-image/1.1\">\n";
    if ($c['seo']['index'] === 'yes') {
        $images = [];
        array_walk_recursive($c, function ($value, $key) use (&$images) {
            if ($key === 'image') {
                $images[$value] = true;
            }
        });
        $saved = data_dir() . '/content.php';
        $updated = filemtime(is_file($saved) ? $saved : __DIR__ . '/../index.html');
        $xml .= "  <url>\n    <loc>" . h($base) . "</loc>\n    <lastmod>" . date('Y-m-d', $updated) . "</lastmod>\n";
        foreach (array_keys($images) as $image) {
            $xml .= '    <image:image><image:loc>' . h($base . $image) . "</image:loc></image:image>\n";
        }
        $xml .= "  </url>\n";
    }
    return $xml . "</urlset>\n";
}
