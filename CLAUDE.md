# Story Diaries of Alan — Project Guide

This file is the single source of truth for this project. Any AI assistant or
developer taking over must read it first and keep it updated.

## Project
- Website: **Story Diaries of Alan**
- Repo: `storydiaries-alan/story-diaries-of-alan` (GitHub)
- Owner communicates in Malayalam; reply in Malayalam unless asked otherwise.

## Hosting plan
1. Now: preview inside Claude (Chrome / artifact preview).
2. Next: GitHub Pages for public preview links.
3. Final: connect this repo to **Hostinger** (hPanel → Git) and go live.

Keep the site deployable as-is on all three (static files, relative paths).
PHP (admin, SEO output) is optional extra on Hostinger; the site must still
work without it.

## Working rules (apply to every task)
- **Browser-only workflow.** Never connect to or use the owner's computer,
  local folders or system. Only GitHub, Claude and Hostinger via the browser.
- **Save every change to GitHub**, and update this `CLAUDE.md` in the same
  commit when the change affects structure, decisions or progress.
- **Token-efficient.** Be brief, do only what is asked, avoid re-reading or
  re-generating unchanged work.
- **Clean code only.** No unused code, dead CSS, debug logs or speculative
  features. Small, readable, well-named files.
- **Test before committing.** Load pages in a headless browser, check the
  console for errors, check desktop and mobile layouts, fix bugs found.
- **Design quality.** Aim for award-level UX (Awwwards-style references):
  strong typography, purposeful motion, smooth interactions, accessibility
  (contrast, keyboard, `prefers-reduced-motion`) and fast loading.
- **References.** When the owner shares a reference site, analyse its layout,
  typography, colour, motion and interactions, then adapt (not copy) the
  ideas for this site.

## Brand
- Story Diaries of Alan: photography & content brand of **Alan Ramesh**,
  Dubai-based Mallu (Malayali) photographer and digital marketer. Site copy
  says "Mallu photographer" (owner's wording).
- Categories (editable in admin): Photography (Prewedding or Postwedding
  shoot, Maternity or Valakappu Shoot, Prebday or Cakesmash Shoot, Event
  Shoot, Corporate Shoot: owner's wording), Videography (Corporate
  Videography, Event and Live coverage, Reel for Social Media, Mobile
  Videography), Content editing and Ai Video
  editing (owner's wording; delivered within hours), Digital Marketing (briefly
  renamed Social Growth, owner switched back). Photo/video source files are delivered.
- Contact: +971 52 162 8585 (WhatsApp) · storydiariesofalan@gmail.com ·
  instagram.com/story_diaries_of_alan
- Colours: black base `#070707`, red text `#e3262f`, white `#f4f1ea`.
- Fonts (Google Fonts): **Poiret One** for all display text (owner asked for
  Instagram's "Deco" font; it is not downloadable, Poiret One is the closest
  free Art Deco match; no italics, it has none), Mrs Saint Delafield
  (signature, "of Alan"), Inter Tight (body).

## Structure
No build step. Needs a web server (fetch + ES modules), not file://.
- `index.html`: layout only, in order: loader, nav, hero, quick booking bar,
  intro, film strip, services, promises, stories, showreel, Instagram reels,
  edit (phone), booking section, footer, booking dialog, form templates.
  Text comes from the content file: `data-c="path"` elements and `<template>`
  lists, filled by `assets/js/render.js` (always via textContent).
- `data/content.default.json`: all site text, categories, sub-categories and
  photo choices. Default/fallback content; the admin saves edits elsewhere.
- `assets/css/style.css`: all styles. Breakpoints 900px (tablet), 700px
  (services stack) and 560px (phone).
- `assets/js/main.js` (module): loads + renders content, active states,
  showreel, GSAP + Lenis motion. `assets/js/booking.js`: booking form (see
  Booking below). `assets/js/stories.js`: Stories tiles. `render.js` also
  builds the reels (Instagram embeds).
- `admin/`, `api/`: admin panel (see below). `admin/media.js` compresses
  uploads in the browser; `admin/vendor/mediabunny.min.mjs` (Mediabunny
  1.66.8, MPL-2.0, loaded only when a video is uploaded) does the video part.
- `uploads/`: files uploaded in the admin (Hostinger only, git-ignored;
  `uploads/.htaccess` serves only photos/MP4 and never runs scripts).
- `index.php` + `.htaccess` (Hostinger only): serves `index.html` with the
  `<!--SEO-->…<!--/SEO-->` head block replaced by tags from Admin → SEO, and
  answers `robots.txt` / `sitemap.xml`. Static hosts use the block as-is.
- `assets/vendor/`: GSAP 3.15.1, ScrollTrigger, Lenis 1.3.30 (vendored).
- `assets/img/`: hero cut-out, promise SVGs, favicon; `assets/video/`: showreel.
- `.nojekyll`: tells GitHub Pages to serve files as-is (no Jekyll build).

Design reference: Snapa template (snapa.sites.uprock.pro), decoded from the
owner's screen recording. Patterns used: wordmark preloader → hero, red
statement with scroll reveal, sticky media + numbered list, pinned full-bleed
wipe slides, crossfading frames with vertical labels, sticky phone mockup with
alternating text, full-bleed footer with large headline.

## Photos & media
Real photos live in `assets/img/photos/*.webp` (full size, q78) and
`assets/img/thumbs/*.webp` (520px tall, film strip). To swap one, replace the
file with the same name or change the path in `index.html`.
| Where | File(s) |
|---|---|
| Hero portrait: Alan, background removed (rembg `u2net_human_seg`, table edge erased, 1px edge erode), transparent WebP 859×1034, shown in natural colour | `assets/img/hero-portrait.webp` |
| Film strip after intro | `thumbs/*` (all 11) |
| Services: Photography / Videography / Reels / Marketing | `couple-laugh`, `couple-arches`, `baby-smile`, `baby-burj` |
| Promise slides (instant-print frames over abstract bg) | `baby-birthday`, `maternity-scan`, `couple-flowers`, `couple-laugh` (4th: Editing based on client selection) + `promise-*.svg` |
| Stories tiles (photos of the Photography sub-categories) | Prewedding: `couple-canal`, `couple-laugh`, `couple-arches`, `couple-flowers`; Maternity: `maternity-walk`, `maternity-portrait`, `maternity-scan`; Prebday: `baby-birthday`, `baby-smile`, `baby-bike`, `baby-burj`; Event/Corporate: none yet |
| Showreel (content `showreel.video` / `showreel.poster`) | `assets/video/showreel.mp4` (temporary: full 15.7 s crane/commercial clip, 720p 50fps H.264 CRF 28, ~0.8 MB, no audio: source audio was near-silent) + `photos/showreel-poster.webp` |
| Phone screen / Footer | `baby-smile` / `couple-flowers` |

`maternity-scan`: text on the ultrasound print is blurred for privacy.

## Admin panel (`/admin/`)
PHP 8 + flat files, no database. Works on Hostinger only (not GitHub Pages or
the Claude preview, which show the default content).
- Login email: `admin_email` in `api/config.php`. First login uses a temporary
  password (only its bcrypt hash is in config) and forces a new password.
- Forgot password: emails a one-time link (1 h) via PHP `mail()`. Set
  `site_url` in `api/config.php` once the domain is live.
- Security: sessions (HttpOnly, SameSite=Strict), CSRF token header, lockout
  after 5 failed logins (15 min), server-side content validation (strings
  only; `image`/`poster`/`video` values must be existing files matching
  `PHOTO_PATTERN`/`VIDEO_PATTERN` in `api/lib.php`; nesting depth max 8).
- Runtime data (`content.php`, `auth.php`, JSON behind an `exit` guard) is
  stored in `storydiaries-data/` next to the web root, so Git deploys never
  overwrite it; fallback `api/private/` (git-ignored, `.htaccess` deny).
- Site loads `api/content.php` (saved content) and falls back to
  `data/content.default.json`.
- Photos & videos tab (`api/media.php`): library of built-in files (Git:
  `assets/img/photos`, `assets/video`) and uploads (`uploads/`), with size,
  "Used in …" per tab, upload, Delete and "Delete unused uploads". Every
  photo field also has "Upload new photo"; the showreel field takes a video.
- Compression happens in the admin's browser before upload: photos to max
  2400 px WebP q0.8 (JPEG if the browser has no WebP encoder; also strips
  EXIF/GPS), videos to 720p (short side) H.264 MP4 with AAC (Opus where the
  browser has no AAC encoder, e.g. Chrome on Linux) plus an automatic cover
  image. Browsers without WebCodecs video encoding are asked whether to
  upload the original MP4 as-is.
- Server checks: logged in + CSRF, real image (getimagesize, max 4000 px,
  10 MB) or MP4 (`ftyp`, 300 MB), random file name. Delete removes the file
  from disk for good; only uploads can be deleted (built-in files live in
  Git) and only when no saved content uses them (409 otherwise; the admin
  asks to save first). Hostinger: PHP `upload_max_filesize` and
  `post_max_size` must allow the video size (hPanel → PHP options).
- Editor: sections from `SCHEMA` in `admin/admin.js`; add fields there and in
  the default content to make more text editable.
- Tested locally with `php -S` + Playwright: login, forced change, edit,
  add/remove/undo/reorder, save, reset link (one-time), lockout.

## SEO (Admin → SEO tab, content key `seo`)
Output built in `api/seo.php`, served by `index.php` (Hostinger only):
- Title (60-char counter), meta description (160), robots index/noindex,
  canonical + `og:url` from "Website address" (falls back to the server name).
- Open Graph + Twitter card (share title/text/image, `en_AE`).
- JSON-LD `@graph`: `WebSite` + `LocalBusiness` (name, founder, address,
  geo, areaServed, priceRange, opening hours, sameAs = Instagram + profiles,
  phone/email from Contact, `hasOfferCatalog` generated from Categories and
  sub-categories). Empty values are left out.
- Google / Bing verification codes, GA4 and Meta Pixel IDs.
- `robots.txt` (Sitemap line only when indexing is on), `sitemap.xml` with
  lastmod (last save) and an image sitemap of all chosen photos.
- Safety: every SEO value has a strict pattern (`SEO_RULES` in `api/lib.php`,
  checked on save, IDs re-checked on output); all output escaped, JSON-LD
  with `JSON_HEX_TAG`. API responses send `X-Robots-Tag: noindex`.
- Admin shows a live Google result preview and, once the address is set,
  links to Google's Rich Results Test and the sitemap.
- After go-live: set Website address, add the site in Google Search Console
  (paste the code), submit `sitemap.xml`, create a Google Business Profile
  and add its link under Other profiles.

## Booking (`api/booking.php`, `assets/js/booking.js`)
- One form (template `#t-booking`) is built into the popup and the section
  above the footer. A request has 1–10 events (what for: dropdown of shoots
  from Admin → Booking form `enquiry.options`, plus "Other" which shows a
  text field; date; time) + name, phone, email, message. "+ Add another event" covers eve / wedding / reception.
- Quick bar after the hero (what for + date) opens the popup pre-filled.
  Popup also opens 6 s after load (Admin → Booking form: on/off); once a
  visitor closes it, it rests for a day (localStorage).
- Hostinger: request is saved (store `bookings`), admin gets an email, the
  customer gets "received". Admin → Bookings: Confirm / Decline (customer
  is emailed) / Delete, WhatsApp link, pending count on the tab. Confirmed
  date+time slots show as "already booked" in the form and are refused.
- Safety: server validation, hidden honeypot field, 5 requests/hour per IP
  (hashed), personal data only via the logged-in admin API.
- Static hosts (GitHub Pages, preview): no API, so the button becomes
  "Send on WhatsApp" with the request text.
- Mail uses PHP `mail()` (`send_mail()` in `api/lib.php`); set `site_url`
  in `api/config.php` so links in emails use the real domain.

## Instagram reels
Admin → Showreel & reels: paste reel links (newest first). The site shows
them with Instagram's official embed (`embed.js`, loaded only when the
section is near). Links are validated (site and server). Automatic "latest
reels" would need a Meta app + Instagram API token: owner chose manual links.

## Stories section (`assets/js/stories.js`)
5 square tiles (one large 2×2 + four small; on phones the large one spans
the width) inside a camera viewfinder frame (white REC dot, no red square).
Every 2.6 s one tile (scattered order) cross-fades with a slow zoom to the
next photo; its caption is the sub-category name. Photos come from every
sub-category's `photos` list (Admin → Categories → sub-category → Photos,
each with crop focus), taken in turn from each sub-category; any number
works. Runs only while on screen and the tab is visible; static with
reduced motion; hidden if no photos. Admin → Stories: section title only.

## Visual concept
Photos always show in natural colour (owner: no red tint on photos). Motion
is zoom: services crossfade with a slow zoom-out, promise slides wipe in
zoomed and keep zooming while pinned (GSAP); stories tiles cross-fade. `.media` = crop frame.
Also: page film grain, camera viewfinder around stories, instant-print frames
on promises, red only in type, buttons and accents.

## Decisions log
- 2026-12-11: Repo created and connected to Claude. Project guide added.
- 2026-12-11: v1 one-page site built from the Snapa reference. Enquiry form
  has no backend: it opens WhatsApp or the email app with the details
  (works on GitHub Pages; a PHP handler can be added on Hostinger later).
- Phone confirmed by owner: +971 52 162 8585.
- 2026-12-11: v1 approved and merged to `main`. `main` is the live branch
  (GitHub Pages / Hostinger deploy from it).
- 2026-12-12: v2 "darkroom" redesign with the owner's photos and video.
- 2026-12-12: v3 Deco font, sub-categories, all text from content file,
  PHP admin panel. Login email defaulted to storydiariesofalan@gmail.com
  (owner to confirm).
- 2026-12-12: SEO tab in admin + server-side head tags, schema, robots and
  sitemap (`index.php`). No address/hours were invented: owner fills them in.
- 2026-12-12: Showreel no longer loops/autoplays like a GIF: poster + red
  Play button plays the full video once with controls, pauses off-screen,
  resets at the end. Re-encoded at 50fps (was 25) and half the file size.
  For new videos: `ffmpeg -i in.mp4 -vf scale=-2:720 -r 50 -c:v libx264
  -preset veryslow -crf 28 -movflags +faststart -c:a aac -b:a 96k out.mp4`.
- 2026-12-21: Owner's portrait in the hero (cut-out, red overlay). Booking
  system with admin confirmation replaces the WhatsApp-only enquiry form.
  Instagram reels section (manual links).
- 2026-12-22: Red "darkroom" tint removed from all photos (hero, services,
  slides, film strip, footer): owner found it unattractive. Zoom kept.
  Tablet layout pass (768–1180px).
- 2026-12-22: Stories redesign (side title, centred captions, collages) and
  admin media library: browser-side compression, uploads, delete for good.
  Showreel video/cover now come from the content.
- 2026-12-22: Stories rebuilt as cross-fading square tiles fed by the
  Photography sub-category photos (owner's request); pinned story slides,
  captions and collages removed. Red viewfinder square removed.
- 2026-12-22: Booking "What for" is a dropdown (owner's 5 shoot types +
  Other). Copy: Mallu photographer, Reel & AI Video Editing, Social Growth,
  "Reels before your event ends" (shot, spot edited, posted same day).

## Progress / next steps
- [x] Build first version and preview.
- [x] Real photos added (v2).
- [x] Hero portrait of Alan.
- [ ] Final showreel video.
- [ ] Owner to add Instagram reel links in Admin (manual links chosen, no automatic feed).
- [ ] Transcribe the reference video's voice notes (not done: no speech tool).
- [x] GitHub Pages enabled (main, root): https://storydiaries-alan.github.io/story-diaries-of-alan/
- [ ] Connect to Hostinger and go live; then log in to /admin/ and set a password.
- [ ] After go-live: fill Admin → SEO (address, hours, Search Console code).
