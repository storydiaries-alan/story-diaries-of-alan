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

Keep the site deployable as-is on all three (static files, relative paths, no
server-side requirements unless agreed with the owner).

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
  Dubai-based Malayali photographer and digital marketer.
- Services: Photography, Videography (source files delivered), Reel Editing
  (delivered within hours), Digital Marketing.
- Contact: +971 52 162 8585 (WhatsApp) · storydiariesofalan@gmail.com ·
  instagram.com/story_diaries_of_alan
- Colours: black base `#070707`, red text `#e3262f`, white `#f4f1ea`.
- Fonts (Google Fonts): Bodoni Moda (display, "Story Diaries"),
  Mrs Saint Delafield (signature, "of Alan"), Inter Tight (body).

## Structure
Static site, no build step. Open `index.html` directly or via any static host.
- `index.html`: all sections, in order: loader, nav, hero, intro, services,
  promises, stories, showreel, edit (phone), footer, enquiry dialog.
- `assets/css/style.css`: all styles. Breakpoints 900px and 560px.
- `assets/js/main.js`: enquiry popup (WhatsApp/email), active states via
  IntersectionObserver, GSAP + Lenis motion (only when `html.motion`).
- `assets/vendor/`: GSAP 3.15.1, ScrollTrigger, Lenis 1.3.30 (vendored).
- `assets/img/`: placeholder SVGs; `assets/video/`: showreel goes here.
- `.nojekyll`: tells GitHub Pages to serve files as-is (no Jekyll build).

Design reference: Snapa template (snapa.sites.uprock.pro), decoded from the
owner's screen recording. Patterns used: wordmark preloader → hero, red
statement with scroll reveal, sticky media + numbered list, pinned full-bleed
wipe slides, crossfading frames with vertical labels, sticky phone mockup with
alternating text, full-bleed footer with large headline.

## Images / media to replace (same filename, or update the path)
| File | Where | Suggested size |
|---|---|---|
| `assets/img/hero-portrait.svg` | Hero portrait layer (male, B&W, side-lit, transparent PNG/WebP best) | 1600×2200 |
| `assets/img/service-*.svg` (4) | Services sticky image | 1000×1250 |
| `assets/img/promise-*.svg` (3) | Full-bleed slides | 1920×1080 |
| `assets/img/story-*.svg` (4) | Stories (portraits, weddings, events, brands) | 1920×1080 |
| `assets/img/showreel-poster.svg` | Showreel cover | 1920×1080 |
| `assets/video/showreel.mp4` | Showreel video (button shows "Coming soon" until added) | 1080p, < 20 MB |
| `assets/img/reel-frame.svg` | Phone screen preview | 540×960 |
| `assets/img/footer.svg` | Footer background | 1920×1080 |


## Decisions log
- 2026-12-11: Repo created and connected to Claude. Project guide added.
- 2026-12-11: v1 one-page site built from the Snapa reference. Enquiry form
  has no backend: it opens WhatsApp or the email app with the details
  (works on GitHub Pages; a PHP handler can be added on Hostinger later).
- Phone confirmed by owner: +971 52 162 8585.
- 2026-12-11: v1 approved and merged to `main`. `main` is the live branch
  (GitHub Pages / Hostinger deploy from it).

## Progress / next steps
- [x] Build first version and preview.
- [ ] Owner review; replace placeholder images and showreel.
- [ ] Transcribe the reference video's voice notes (not done: no speech tool).
- [x] GitHub Pages enabled (main, root): https://storydiaries-alan.github.io/story-diaries-of-alan/
- [ ] Connect to Hostinger and go live.
