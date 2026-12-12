<?php
// Admin settings. Edit these on the server if anything changes.
return [
    // Login email for the admin panel. Password reset links are sent here.
    'admin_email' => 'storydiariesofalan@gmail.com',

    // Hash of the temporary first-login password. The admin must choose a new
    // password after the first login; the new one is stored in the data folder.
    'initial_password_hash' => '$2y$10$biFDTnREVyh.jLFJRDlJm.njRFQDp4lUheEUf7u1RwJazxyRVYEEW',

    // Public address of the site, used in reset emails (e.g. https://storydiariesofalan.com).
    // Leave empty to use the server's own name.
    'site_url' => '',

    // Saved content and the password live outside the web root (next to
    // public_html on Hostinger), so Git deploys never overwrite them.
    // If that folder cannot be created, api/private is used instead.
    'data_dir' => dirname(__DIR__, 2) . '/storydiaries-data',
];
