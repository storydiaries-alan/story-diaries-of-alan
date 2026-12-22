<?php
declare(strict_types=1);
// Booking requests. Customers ask for one or more events (what for, date, time);
// the admin confirms or declines them in Admin → Bookings and the customer is emailed.
require __DIR__ . '/lib.php';

const MAX_SESSIONS = 10;
const REQUESTS_PER_HOUR = 5;
date_default_timezone_set('Asia/Dubai');

function bookings(): array
{
    return read_store('bookings') ?? [];
}

// Dates and times taken by confirmed bookings, without personal details.
function booked_slots(array $bookings): array
{
    $slots = [];
    foreach ($bookings as $booking) {
        foreach ($booking['status'] === 'confirmed' ? $booking['sessions'] : [] as $s) {
            if ($s['date'] >= date('Y-m-d')) {
                $slots[] = ['date' => $s['date'], 'time' => $s['time']];
            }
        }
    }
    return $slots;
}

// Plain text without control characters (new lines kept only where allowed).
function clean(mixed $value, int $max, bool $multiline = false): string
{
    if (!is_string($value)) {
        return '';
    }
    $value = preg_replace($multiline ? '/[^\P{C}\n]/u' : '/\p{C}/u', ' ', $value) ?? '';
    return mb_substr(trim($value), 0, $max);
}

function read_request(array $in): array
{
    $sessions = [];
    $latest = date('Y-m-d', strtotime('+3 years'));
    foreach (is_array($in['sessions'] ?? null) ? array_slice($in['sessions'], 0, MAX_SESSIONS) : [] as $s) {
        $s = is_array($s) ? $s : [];
        $service = clean($s['service'] ?? '', 120);
        $date = clean($s['date'] ?? '', 10);
        $time = clean($s['time'] ?? '', 5);
        $day = DateTimeImmutable::createFromFormat('!Y-m-d', $date);
        if ($service === '' || !$day || $day->format('Y-m-d') !== $date || $date < date('Y-m-d') || $date > $latest
            || !preg_match('/^([01]\d|2[0-3]):[0-5]\d$/', $time)) {
            fail(400, 'Please give each event what it is for, a date from today on, and a time.');
        }
        $sessions[] = ['service' => $service, 'date' => $date, 'time' => $time];
    }
    if (!$sessions) {
        fail(400, 'Please add at least one event.');
    }
    $name = clean($in['name'] ?? '', 100);
    $phone = clean($in['phone'] ?? '', 30);
    $email = clean($in['email'] ?? '', 200);
    if ($name === '' || !preg_match('/^\+?[\d\s().-]{7,25}$/', $phone) || !filter_var($email, FILTER_VALIDATE_EMAIL)) {
        fail(400, 'Please add your name, a valid phone number and a valid email.');
    }
    return [
        'id' => bin2hex(random_bytes(8)),
        'status' => 'pending',
        'created' => date('c'),
        'name' => $name,
        'phone' => $phone,
        'email' => $email,
        'message' => clean($in['message'] ?? '', 2000, true),
        'sessions' => $sessions,
    ];
}

// At most REQUESTS_PER_HOUR requests per visitor (IP stored only as a hash).
function check_rate_limit(): void
{
    $key = hash('sha256', $_SERVER['REMOTE_ADDR'] ?? '');
    $now = time();
    $limits = [];
    foreach (read_store('booking-limits') ?? [] as $k => $times) {
        $recent = array_values(array_filter($times, fn ($t) => $t > $now - 3600));
        if ($recent) {
            $limits[$k] = $recent;
        }
    }
    if (count($limits[$key] ?? []) >= REQUESTS_PER_HOUR) {
        fail(429, 'Too many requests. Please try again later or message us on WhatsApp.');
    }
    $limits[$key][] = $now;
    write_store('booking-limits', $limits);
}

function sessions_text(array $sessions): string
{
    return implode("\n", array_map(
        fn ($s) => '- ' . date('D j M Y', strtotime($s['date'])) . " at {$s['time']}: {$s['service']}",
        $sessions
    ));
}

function email_customer(array $booking, string $subject, string $intro): void
{
    $contact = site_content()['contact'];
    $body = "Hi {$booking['name']},\n\n$intro\n\n" . sessions_text($booking['sessions'])
        . "\n\nQuestions? Reply to this email or WhatsApp {$contact['phone']}.\n\nStory Diaries of Alan\n";
    send_mail($booking['email'], $subject, $body, config('admin_email'));
}

$method = $_SERVER['REQUEST_METHOD'];
$in = input();

// Public: confirmed slots, and new requests
if ($method === 'GET' && !isset($_GET['all'])) {
    respond(['booked' => booked_slots(bookings())]);
}
if ($method === 'POST' && ($in['action'] ?? '') === 'request') {
    if (($in['website'] ?? '') !== '') {
        respond(['ok' => true]); // hidden field filled in: a bot, ignore quietly
    }
    $booking = read_request($in);
    check_rate_limit();
    $all = bookings();
    $taken = booked_slots($all);
    foreach ($booking['sessions'] as $s) {
        if (in_array(['date' => $s['date'], 'time' => $s['time']], $taken, true)) {
            fail(409, "{$s['date']} at {$s['time']} is already booked. Please choose another time.");
        }
    }
    $all[] = $booking;
    write_store('bookings', $all);

    $message = $booking['message'] !== '' ? "\nMessage:\n{$booking['message']}\n" : '';
    send_mail(
        config('admin_email'),
        "New booking request: {$booking['name']}",
        "New booking request\n\nName: {$booking['name']}\nPhone: {$booking['phone']}\nEmail: {$booking['email']}\n\nEvents:\n"
            . sessions_text($booking['sessions']) . "\n$message\nConfirm or decline it here: " . site_root_url() . "admin/\n",
        $booking['email']
    );
    email_customer($booking, 'We received your booking request', 'Thank you for your booking request. Alan will check the date and time and call or WhatsApp you to confirm:');
    respond(['ok' => true]);
}

// Admin: list, confirm, decline, delete
start_session();
require_login();
if (!empty($_SESSION['mustChange'])) {
    fail(403, 'Please set a new password first.');
}
$all = bookings();
if ($method === 'POST') {
    require_csrf();
    $i = array_search($in['id'] ?? '', array_column($all, 'id'), true);
    if ($i === false) {
        fail(404, 'This booking no longer exists. Refresh the list.');
    }
    switch ($in['action'] ?? '') {
        case 'confirm':
            $all[$i]['status'] = 'confirmed';
            email_customer($all[$i], 'Your booking is confirmed', 'Good news: your booking with Story Diaries of Alan is confirmed.');
            break;
        case 'decline':
            $all[$i]['status'] = 'declined';
            email_customer($all[$i], 'About your booking request', 'Sorry, Alan is not available for the time you asked for. Reply to this email to find another date:');
            break;
        case 'delete':
            array_splice($all, $i, 1);
            break;
        default:
            fail(400, 'Unknown action.');
    }
    write_store('bookings', $all);
}
respond(['bookings' => array_reverse($all)]);
