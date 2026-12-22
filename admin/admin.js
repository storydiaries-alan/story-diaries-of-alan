import { compressPhoto, compressVideo, upload, UnsupportedError } from "./media.js";

const $ = (sel, ctx = document) => ctx.querySelector(sel);
const $$ = (sel, ctx = document) => [...ctx.querySelectorAll(sel)];
const el = (tag, props = {}, ...children) => {
  const node = Object.assign(document.createElement(tag), props);
  node.append(...children);
  return node;
};

// What the editor shows. `key` is a path in the content file; lists hold items with their own fields.
const FOCUS = [["20", "Top"], ["35", "Upper"], ["50", "Middle"], ["65", "Lower"], ["80", "Bottom"]];
const DAYS = [["", "Not shown"], ["Mo-Su", "Every day"], ["Mo-Sa", "Monday to Saturday"], ["Mo-Fr", "Monday to Friday"], ["Su-Th", "Sunday to Thursday"]];
const SUB = { item: "sub-category", titleKey: "title", fields: [{ key: "title", label: "Name" }, { key: "text", label: "Sub text", type: "textarea" }] };
const SCHEMA = [
  { id: "bookings", label: "Bookings", render: () => renderBookings() },
  { id: "media", label: "Photos & videos", render: () => renderMedia() },
  { id: "general", label: "Hero & intro", fields: [
    { key: "hero.location", label: "Location (hero, bottom left)" },
    { key: "hero.role", label: "Role (hero, bottom left)" },
    { key: "hero.tagline", label: "Tagline (hero, bottom right)", type: "textarea" },
    { key: "intro.text", label: "Intro statement (large red text)", type: "textarea" },
    { key: "intro.note", label: "Intro small line" },
  ] },
  { id: "services", label: "Categories", fields: [
    { key: "services.label", label: "Section label" },
    { key: "services.items", label: "Categories", type: "list", item: "category", titleKey: "title", fields: [
      { key: "title", label: "Name" },
      { key: "text", label: "Description", type: "textarea" },
      { key: "perk", label: "Highlight line (red, optional)" },
      { key: "image", label: "Photo", type: "image" },
      { key: "subs", label: "Sub-categories", type: "list", ...SUB },
    ] },
  ] },
  { id: "promises", label: "Highlights", fields: [
    { key: "promises", label: "Full-screen highlights", type: "list", item: "highlight", titleKey: "title", fields: [
      { key: "title", label: "Title" },
      { key: "text", label: "Text", type: "textarea" },
      { key: "image", label: "Photo", type: "image" },
      { key: "alt", label: "Photo description (for screen readers)" },
    ] },
  ] },
  { id: "stories", label: "Stories", fields: [
    { key: "stories.title", label: "Side title (runs down the left edge)" },
    { key: "stories.items", label: "Stories", type: "list", item: "story", titleKey: "label", fields: [
      { key: "label", label: "Title (centre of the frame)" },
      { key: "captions", label: "Captions (small lines under the title)", type: "list", item: "caption", titleKey: "text", fields: [
        { key: "text", label: "Caption" },
      ] },
      { key: "photos", label: "Photos: 1 fills the screen, 2 to 5 make a collage", type: "list", item: "photo", titleKey: "image", min: 1, max: 5, fields: [
        { key: "image", label: "Photo", type: "image" },
        { key: "focus", label: "Keep in view when cropped", type: "select", options: FOCUS },
      ] },
      { key: "alt", label: "Photo description (for screen readers)" },
    ] },
  ] },
  { id: "reels", label: "Showreel & reels", fields: [
    { key: "showreel.title", label: "Showreel title" },
    { key: "showreel.text", label: "Showreel text", type: "textarea" },
    { key: "showreel.video", label: "Showreel video", type: "video", poster: "showreel.poster", hint: "A new video is compressed to 720p in this browser before upload, and a cover image is made from it." },
    { key: "showreel.poster", label: "Cover image (shown before Play)", type: "image" },
    { key: "reels.title", label: "Reels section title" },
    { key: "reels.text", label: "Reels section text", type: "textarea" },
    { key: "reels.items", label: "Instagram reels (newest first)", type: "list", item: "reel", titleKey: "url", fields: [
      { key: "url", label: "Reel link", input: "url", placeholder: "https://www.instagram.com/reel/…", hint: "On Instagram: open the reel, tap ⋯ → Copy link, paste it here." },
    ] },
    { key: "editing.caption", label: "Caption on the phone screen" },
    { key: "editing.steps", label: "Editing steps", type: "list", item: "step", titleKey: "title", fields: [
      { key: "title", label: "Title" },
      { key: "text", label: "Text", type: "textarea" },
    ] },
  ] },
  { id: "contact", label: "Contact & menu", fields: [
    { key: "contact.title", label: "Footer headline" },
    { key: "contact.highlight", label: "Footer headline: last word (white)" },
    { key: "contact.button", label: "Footer button" },
    { key: "contact.phone", label: "Phone / WhatsApp (with country code)", input: "tel" },
    { key: "contact.email", label: "Email", input: "email" },
    { key: "contact.instagram", label: "Instagram username (without @)" },
    { key: "contact.location", label: "Location (footer)" },
    { key: "nav.services", label: "Menu: Services" },
    { key: "nav.stories", label: "Menu: Stories" },
    { key: "nav.showreel", label: "Menu: Showreel" },
    { key: "nav.contact", label: "Menu: Contact" },
    { key: "nav.enquiry", label: "Menu: Book button" },
  ] },
  { id: "booking", label: "Booking form", fields: [
    { key: "enquiry.popup", label: "Open the booking popup when the site loads", type: "select", options: [["yes", "Yes (rests for a day after a visitor closes it)"], ["no", "No"]] },
    { key: "enquiry.title", label: "Title" },
    { key: "enquiry.highlight", label: "Title: last word (white)" },
    { key: "enquiry.text", label: "Text under the title", type: "textarea" },
    { key: "enquiry.bar", label: "Quick booking bar (after the hero)" },
    { key: "enquiry.options", label: "“What for” dropdown (the form adds “Other” for anything else)", type: "list", item: "shoot", titleKey: "text", fields: [
      { key: "text", label: "Shoot" },
    ] },
    { key: "enquiry.button", label: "Send button" },
    { key: "enquiry.success", label: "Thank-you message after sending", type: "textarea" },
  ] },
  { id: "seo", label: "SEO", fields: [
    { type: "preview" },
    { type: "heading", label: "Google search", hint: "Used on the live site (Hostinger): page title, description, canonical link, robots.txt and sitemap.xml." },
    { key: "seo.siteUrl", label: "Website address", input: "url", placeholder: "https://storydiariesofalan.com/", hint: "Fill in once the domain is live. Every link Google and social apps see starts with this." },
    { key: "seo.title", label: "Page title", max: 60, hint: "Under 60 characters. Main keywords first, brand name included." },
    { key: "seo.description", label: "Meta description", type: "textarea", max: 160, hint: "About 150–160 characters that make people want to click." },
    { key: "seo.index", label: "Show in search engines", type: "select", options: [["yes", "Yes, Google may show the site"], ["no", "No, hide the site (noindex)"]] },
    { type: "heading", label: "Link sharing", hint: "The card shown when the site is shared on WhatsApp, Instagram, Facebook or X. Empty fields reuse the Google title and description." },
    { key: "seo.shareTitle", label: "Share title (optional)", max: 70 },
    { key: "seo.shareText", label: "Share text (optional)", type: "textarea", max: 200 },
    { key: "seo.image", label: "Share image", type: "image" },
    { key: "seo.twitter", label: "X (Twitter) username (optional)", placeholder: "@username" },
    { type: "heading", label: "Business details (schema)", hint: "Structured data that tells Google who you are, where you work and what you offer. Contact details come from Contact & menu, services from Categories." },
    { key: "seo.business.name", label: "Business name" },
    { key: "seo.business.alternateName", label: "Other name (optional)" },
    { key: "seo.business.founder", label: "Founder" },
    { key: "seo.business.street", label: "Street address (optional)" },
    { key: "seo.business.city", label: "City" },
    { key: "seo.business.region", label: "Emirate / region" },
    { key: "seo.business.postalCode", label: "PO Box / postal code (optional)" },
    { key: "seo.business.country", label: "Country code", placeholder: "AE" },
    { key: "seo.business.lat", label: "Latitude (optional)", placeholder: "25.2048", hint: "In Google Maps, right-click your place: the first number is latitude, the second longitude." },
    { key: "seo.business.lng", label: "Longitude (optional)", placeholder: "55.2708" },
    { key: "seo.business.areaServed", label: "Areas served (comma separated)" },
    { key: "seo.business.priceRange", label: "Price range (optional)", placeholder: "AED 500 – 5,000" },
    { key: "seo.business.days", label: "Working days", type: "select", options: DAYS },
    { key: "seo.business.opens", label: "Opens at", input: "time" },
    { key: "seo.business.closes", label: "Closes at", input: "time" },
    { key: "seo.profiles", label: "Other profiles: Facebook, YouTube, Google Business… (Instagram is added automatically)", type: "list", item: "profile", titleKey: "url", fields: [
      { key: "url", label: "Profile link", input: "url", placeholder: "https://" },
    ] },
    { type: "heading", label: "Verification & tracking", hint: "Paste only the code or ID, not the whole tag. Leave empty if not used." },
    { key: "seo.google", label: "Google Search Console code", placeholder: "from content=\"…\"" },
    { key: "seo.bing", label: "Bing Webmaster code" },
    { key: "seo.ga4", label: "Google Analytics 4 ID", placeholder: "G-XXXXXXXXXX" },
    { key: "seo.pixel", label: "Meta Pixel ID", placeholder: "Digits only" },
  ] },
];

const state = { csrf: "", content: null, bookings: [], filter: "pending", saved: "", media: [], free: null, tab: SCHEMA[0].id, open: new WeakSet(), forced: false };
// Top-level content key → admin tab label, to say where a photo is used.
const SECTION_OF = Object.fromEntries(SCHEMA.flatMap((s) => (s.fields || []).filter((f) => f.key).map((f) => [f.key.split(".")[0], s.label])));
const getPath = (obj, path) => path.split(".").reduce((o, k) => o[k], obj);
const setPath = (obj, path, value) => {
  const keys = path.split(".");
  const last = keys.pop();
  keys.reduce((o, k) => o[k], obj)[last] = value;
};
const isDirty = () => state.content && JSON.stringify(state.content) !== state.saved;

async function api(path, body) {
  const res = await fetch(`../api/${path}`, {
    method: body ? "POST" : "GET",
    headers: body ? { "Content-Type": "application/json", "X-CSRF-Token": state.csrf } : {},
    body: body && JSON.stringify(body),
  });
  const data = await res.json().catch(() => null);
  if (!res.ok || !data) throw Object.assign(new Error(data?.error || "Something went wrong. Please try again."), { status: res.status });
  return data;
}

/* ---------- Feedback ---------- */
let toastTimer;
function toast(message, action) {
  const box = $(".toast");
  const button = $("button", box);
  $("span", box).textContent = message;
  button.hidden = !action;
  if (action) {
    button.textContent = action.label;
    button.onclick = () => { action.run(); box.hidden = true; };
  }
  box.hidden = false;
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => (box.hidden = true), 6000);
}

function updateStatus() {
  const dirty = isDirty();
  $(".bar__status").textContent = dirty ? "Unsaved changes" : "All changes saved";
  $(".bar__status").classList.toggle("is-dirty", dirty);
  $('[data-action="save"]').disabled = !dirty;
}

/* ---------- Auth screens ---------- */
function showAuth(view, message = "") {
  $(".app").hidden = true;
  $(".auth").hidden = false;
  $$(".auth form").forEach((form) => {
    form.hidden = form.dataset.view !== view;
    form.reset();
  });
  $("[data-forced]").hidden = !state.forced;
  $("[data-cancel]").hidden = state.forced;
  setAuthMessage(message);
  $(`[data-view="${view}"] input`).focus();
}

function setAuthMessage(message, ok = false) {
  const msg = $(".auth__msg");
  msg.textContent = message;
  msg.classList.toggle("is-ok", ok);
}

function checkNewPassword(form) {
  if (form.password.value !== form.confirm.value) throw new Error("The two new passwords do not match.");
}

const authHandlers = {
  async login(form) {
    const { mustChange } = await api("auth.php", { action: "login", email: form.email.value, password: form.password.value });
    state.forced = mustChange;
    if (mustChange) showAuth("change");
    else await openApp();
  },
  async forgot(form) {
    await api("auth.php", { action: "forgot", email: form.email.value });
    showAuth("login");
    setAuthMessage("If that email belongs to the admin, a reset link is on its way. Check your inbox (and spam).", true);
  },
  async reset(form) {
    checkNewPassword(form);
    const token = new URLSearchParams(location.search).get("reset");
    await api("auth.php", { action: "reset", token, password: form.password.value });
    history.replaceState(null, "", location.pathname);
    showAuth("login");
    setAuthMessage("Password saved. Log in with your new password.", true);
  },
  async change(form) {
    checkNewPassword(form);
    await api("auth.php", { action: "password", current: form.current.value, password: form.password.value });
    state.forced = false;
    await openApp();
    toast("Password changed.");
  },
};

$$(".auth form").forEach((form) =>
  form.addEventListener("submit", async (e) => {
    e.preventDefault();
    if (!form.reportValidity()) return;
    const button = $('[type="submit"]', form);
    button.disabled = true;
    setAuthMessage("");
    try {
      await authHandlers[form.dataset.view](form);
    } catch (err) {
      setAuthMessage(err.message);
    } finally {
      button.disabled = false;
    }
  })
);
$$("[data-go]").forEach((btn) => btn.addEventListener("click", () => showAuth(btn.dataset.go)));
$("[data-cancel]").addEventListener("click", () => openApp());
$$(".pw__toggle").forEach((btn) =>
  btn.addEventListener("click", () => {
    const input = btn.previousElementSibling;
    const show = input.type === "password";
    input.type = show ? "text" : "password";
    btn.textContent = show ? "Hide" : "Show";
  })
);

/* ---------- Editor ---------- */
async function openApp() {
  if (!state.content) {
    const [content, { items, free }, { bookings }] = await Promise.all([api("content.php"), api("media.php"), api("booking.php?all")]);
    Object.assign(state, { content, media: items, free, bookings, saved: JSON.stringify(content) });
  }
  $(".auth").hidden = true;
  $(".app").hidden = false;
  renderTabs();
  renderEditor();
  updateStatus();
}

function renderTabs() {
  $(".tabs").replaceChildren(
    ...SCHEMA.map((section) => {
      const pending = section.id === "bookings" && state.bookings.filter((b) => b.status === "pending").length;
      const tab = el("button", { type: "button", textContent: section.label, className: "tab" }, pending ? el("span", { className: "tab__count", textContent: pending }) : "");
      tab.setAttribute("aria-current", section.id === state.tab);
      tab.addEventListener("click", () => {
        state.tab = section.id;
        renderTabs();
        renderEditor();
      });
      return tab;
    })
  );
}

function renderEditor(keepScroll = false) {
  const section = SCHEMA.find((s) => s.id === state.tab);
  $(".editor").replaceChildren(el("h1", { textContent: section.label }), section.render ? section.render() : renderFields(section.fields, state.content));
  if (!keepScroll) scrollTo(0, 0);
}

function renderFields(fields, obj) {
  const frag = document.createDocumentFragment();
  const render = { list: (f) => renderList(f, getPath(obj, f.key)), heading: renderHeading, preview: renderPreview };
  fields.forEach((field) => frag.append((render[field.type] || renderInput)(field, obj)));
  return frag;
}

const renderHeading = (field) => el("div", { className: "group" }, el("h2", { textContent: field.label }), el("p", { className: "hint", textContent: field.hint }));

// Google result preview for the SEO tab; refreshed on every edit.
function renderPreview() {
  const seo = state.content.seo;
  const cut = (text, max) => (text.length > max ? `${text.slice(0, max - 1).trim()}…` : text);
  const parts = ["url", "title", "text", "note"].map((part) => el("span", { className: `serp__${part}` }));
  const links = el("p", { className: "serp__links" });
  const box = el("div", { className: "serp" }, el("small", { textContent: "Google preview" }), ...parts, links);
  box.refresh = () => {
    const live = /^https?:\/\/[^\s/]+/.test(seo.siteUrl);
    const url = live ? seo.siteUrl.replace(/\/?$/, "/") : "";
    const [domain, title, text, note] = parts;
    domain.textContent = (url || "your-domain.com").replace(/^https?:\/\//, "").replace(/\/$/, "");
    title.textContent = cut(seo.title, 60);
    text.textContent = cut(seo.description, 160);
    note.textContent = seo.index === "no" ? "Hidden from search engines (noindex)." : "";
    links.replaceChildren(...(live
      ? [["Test structured data", `https://search.google.com/test/rich-results?url=${encodeURIComponent(url)}`], ["Open sitemap.xml", `${url}sitemap.xml`]]
          .map(([label, href]) => el("a", { href, textContent: label, target: "_blank", rel: "noopener" }))
      : ["Add the website address to get the test links."]));
  };
  box.refresh();
  return box;
}

let hintId = 0;
function renderInput(field, obj, onTitle) {
  const value = getPath(obj, field.key) ?? "";
  const update = (v) => {
    setPath(obj, field.key, v);
    onTitle?.(v);
    updateStatus();
  };
  if (field.type === "image" || field.type === "video") return renderMediaInput(field, obj, onTitle);
  let control;
  if (field.type === "textarea") {
    control = el("textarea", { value, rows: 3 });
  } else if (field.type === "select") {
    control = el("select", {}, ...field.options.map(([v, label]) => new Option(label, v, false, v === value)));
  } else {
    control = el("input", { value, type: field.input || "text", placeholder: field.placeholder || "" });
  }
  const counter = el("span", { className: "count" });
  const count = () => {
    counter.textContent = `${control.value.length} / ${field.max}`;
    counter.classList.toggle("is-over", control.value.length > field.max);
  };
  control.addEventListener(field.type === "select" ? "change" : "input", () => {
    update(control.value);
    if (field.max) count();
  });
  if (field.max) count();
  const label = el("label", { className: "field" }, el("span", { className: "field__label" }, field.label, field.max ? counter : ""), control);
  if (!field.hint) return label;
  const hint = el("p", { className: "hint", id: `hint-${++hintId}`, textContent: field.hint });
  control.setAttribute("aria-describedby", hint.id);
  return el("div", { className: "field" }, label, hint);
}

// Photo or video picker with an upload button; uploads are compressed in the browser first.
function renderMediaInput(field, obj, onTitle) {
  const type = field.type === "video" ? "video" : "photo";
  const value = getPath(obj, field.key) ?? "";
  const preview = type === "video" ? el("video", { src: `../${value}`, muted: true, preload: "metadata" }) : el("img", { src: `../${value}`, alt: "" });
  const select = el("select", {}, ...mediaOf(type).map((p) => new Option(fileName(p), p, false, p === value)));
  select.setAttribute("aria-label", field.label);
  const choose = (path) => {
    preview.src = `../${path}`;
    setPath(obj, field.key, path);
    onTitle?.(path);
    updateStatus();
  };
  select.addEventListener("change", () => choose(select.value));
  const input = el("input", { type: "file", accept: `${type === "video" ? "video" : "image"}/*`, hidden: true });
  const status = el("span", { className: "hint" });
  const button = el("button", { type: "button", className: "btn", textContent: `Upload new ${type}` });
  button.addEventListener("click", () => input.click());
  input.addEventListener("change", async () => {
    const [file] = input.files;
    input.value = "";
    button.disabled = true;
    try {
      const { path, poster } = await addMedia(file, (text) => (status.textContent = text));
      choose(path);
      if (poster && field.poster) setPath(obj, field.poster, poster);
      renderEditor(true);
      toast(`${type === "video" ? "Video" : "Photo"} uploaded. Save changes to show it on the website.`);
    } catch (err) {
      status.textContent = "";
      button.disabled = false;
      toast(err.message);
    }
  });
  const controls = el("span", { className: "picker__controls" }, select, el("span", { className: "picker__upload" }, button, status));
  const box = el("div", { className: "field" }, el("span", { className: "field__label", textContent: field.label }), el("div", { className: "picker" }, preview, controls), input);
  if (field.hint) box.append(el("p", { className: "hint", textContent: field.hint }));
  return box;
}

function newItem(fields) {
  return Object.fromEntries(fields.map((f) => [f.key,
    f.type === "list" ? Array.from({ length: f.min || 0 }, () => newItem(f.fields))
      : f.type === "image" ? mediaOf("photo")[0] || ""
        : f.type === "select" ? f.options[2][0] : ""]));
}

function renderList(field, items) {
  const body = el("div", { className: "list__items" });
  const count = el("span", { className: "list__count" });
  const draw = (focusItem) => {
    count.textContent = `${items.length}`;
    add.hidden = items.length >= (field.max ?? Infinity);
    body.replaceChildren(...items.map((item, i) => renderCard(field, items, item, i, draw)));
    if (!items.length) body.append(el("p", { className: "hint", textContent: `No ${field.item}s yet.` }));
    if (focusItem) body.children[items.indexOf(focusItem)]?.querySelector(".card__body input, .card__body textarea")?.focus();
  };
  const add = el("button", { type: "button", className: "btn btn--add", textContent: `+ Add ${field.item}` });
  add.addEventListener("click", () => {
    const item = newItem(field.fields);
    items.push(item);
    state.open.add(item);
    draw(item);
    updateStatus();
  });
  draw();
  return el("section", { className: "list" }, el("h2", {}, field.label, " ", count), body, add);
}

function renderCard(field, items, item, i, redraw) {
  const titleIsPhoto = field.fields.find((f) => f.key === field.titleKey)?.type === "image";
  const titleOf = () => (titleIsPhoto && item[field.titleKey] ? fileName(item[field.titleKey]) : item[field.titleKey]) || `New ${field.item}`;
  const open = state.open.has(item);
  const toggle = el("button", { type: "button", className: "card__toggle", textContent: titleOf() });
  toggle.setAttribute("aria-expanded", open);
  const cardBody = el("div", { className: "card__body", hidden: !open });
  toggle.addEventListener("click", () => {
    const show = cardBody.hidden;
    cardBody.hidden = !show;
    toggle.setAttribute("aria-expanded", show);
    if (show) state.open.add(item);
    else state.open.delete(item);
  });

  const move = (to) => {
    items.splice(to, 0, items.splice(i, 1)[0]);
    redraw();
    updateStatus();
  };
  const action = (label, text, run, disabled = false) => {
    const btn = el("button", { type: "button", className: "icon", textContent: text, disabled, title: label });
    btn.setAttribute("aria-label", `${label}: ${titleOf()}`);
    btn.addEventListener("click", run);
    return btn;
  };
  const remove = () => {
    items.splice(i, 1);
    redraw();
    updateStatus();
    toast(`Removed “${titleOf()}”.`, { label: "Undo", run: () => { items.splice(i, 0, item); redraw(); updateStatus(); } });
  };

  field.fields.forEach((f) =>
    cardBody.append(f.type === "list" ? renderList(f, item[f.key]) : renderInput(f, item, f.key === field.titleKey ? () => (toggle.textContent = titleOf()) : null))
  );
  return el("div", { className: "card" },
    el("div", { className: "card__head" },
      toggle,
      action("Move up", "↑", () => move(i - 1), i === 0),
      action("Move down", "↓", () => move(i + 1), i === items.length - 1),
      action("Remove", "✕", remove, items.length <= (field.min || 0))),
    cardBody);
}

/* ---------- Photos & videos ---------- */
const fileName = (path) => path.split("/").pop().replace(/\.\w+$/, "").replace(/-[0-9a-f]{6}$/, "").replaceAll("-", " ");
const mediaOf = (type) => state.media.filter((m) => m.type === type).map((m) => m.path);
const fileSize = (bytes) => (bytes < 1e6 ? `${Math.max(1, Math.round(bytes / 1e3))} KB` : `${(bytes / 1e6).toFixed(bytes < 1e7 ? 1 : 0)} MB`);

// Compresses, uploads and refreshes the library. Videos also get a cover image.
async function addMedia(file, report) {
  if (!/^(image|video)\//.test(file.type)) throw new Error(`“${file.name}” is not a photo or video.`);
  let poster;
  if (file.type.startsWith("video/")) {
    try {
      ({ video: file, poster } = await compressVideo(file, (p) => report(`Compressing ${Math.round(p * 100)}%`)));
    } catch (err) {
      if (!(err instanceof UnsupportedError)) throw err;
      if (file.type !== "video/mp4" || !confirm(`This browser cannot compress videos (Chrome on a computer can). Upload the original ${fileSize(file.size)} file anyway?`)) {
        throw new Error("Upload cancelled.");
      }
    }
  } else {
    report("Compressing…");
    file = await compressPhoto(file);
  }
  const send = async (f, what) => {
    const res = await upload(f, state.csrf, (p) => report(`Uploading ${what}${Math.round(p * 100)}%`));
    Object.assign(state, { media: res.items, free: res.free });
    return res.path;
  };
  const path = await send(file, "");
  return { path, poster: poster && (await send(poster, "cover ")) };
}

// Where each file is used in the content being edited: path → set of tab labels.
function usedIn() {
  const used = new Map();
  const walk = (value, section) => {
    if (value && typeof value === "object") Object.values(value).forEach((v) => walk(v, section));
    else used.set(value, (used.get(value) || new Set()).add(section));
  };
  Object.entries(state.content).forEach(([key, value]) => walk(value, SECTION_OF[key] || key));
  return used;
}

async function deleteMedia(body, question) {
  if (isDirty()) return toast("Save your changes first, then delete.");
  if (!confirm(question)) return;
  try {
    const res = await api("media.php", body);
    Object.assign(state, { media: res.items, free: res.free });
    toast(`Deleted ${res.deleted} file${res.deleted === 1 ? "" : "s"} from the server. The space is free again.`);
  } catch (err) {
    toast(err.message);
  }
  renderEditor(true);
}

function renderMedia() {
  const used = usedIn();
  const uploads = state.media.filter((m) => !m.builtIn);
  const unused = uploads.filter((m) => !used.has(m.path));
  const input = el("input", { type: "file", accept: "image/*,video/*", multiple: true, hidden: true });
  const status = el("p", { className: "hint", role: "status" });
  const add = el("button", { type: "button", className: "btn btn--primary", textContent: "Upload photos or videos" });
  add.addEventListener("click", () => input.click());
  input.addEventListener("change", async () => {
    const files = [...input.files];
    input.value = "";
    add.disabled = true;
    let done = 0;
    for (const [i, file] of files.entries()) {
      try {
        await addMedia(file, (text) => (status.textContent = `${i + 1} of ${files.length} · ${file.name}: ${text}`));
        done++;
      } catch (err) {
        toast(err.message);
      }
    }
    renderEditor(true);
    if (done) toast(`${done} file${done === 1 ? "" : "s"} uploaded. Choose them in any photo field.`);
  });
  const cleanup = el("button", { type: "button", className: "btn", textContent: `Delete unused uploads (${unused.length})`, disabled: !unused.length });
  cleanup.addEventListener("click", () => deleteMedia({ action: "cleanup" }, `Delete ${unused.length} unused uploaded file(s) from the server for good?`));

  const tiles = state.media.map((m) => {
    const where = [...(used.get(m.path) || [])];
    const thumb = m.type === "video" ? el("video", { src: `../${m.path}`, muted: true, preload: "metadata" }) : el("img", { src: `../${m.path}`, alt: "", loading: "lazy" });
    const info = el("figcaption", {},
      el("strong", { textContent: fileName(m.path) }),
      el("span", { className: "hint", textContent: `${m.type === "video" ? "Video" : "Photo"} · ${fileSize(m.size)} · ${m.builtIn ? "Built-in" : "Uploaded"}` }),
      el("span", { className: where.length ? "badge" : "hint", textContent: where.length ? `Used in ${where.join(", ")}` : "Not used" }));
    if (!m.builtIn) {
      const del = el("button", { type: "button", className: "btn", textContent: "Delete", disabled: where.length > 0, title: where.length ? "Choose another file where it is used, save, then delete." : "" });
      del.addEventListener("click", () => deleteMedia({ path: m.path }, `Delete “${fileName(m.path)}” from the server for good?`));
      info.append(del);
    }
    return el("figure", { className: "tile" }, thumb, info);
  });
  const total = uploads.reduce((sum, m) => sum + m.size, 0);
  return el("div", { className: "media" },
    el("p", { className: "hint", textContent: "Upload here or with “Upload new photo” in any photo field. Photos are resized to 2400 px WebP and videos to 720p MP4 in this browser before upload, so they stay small. Delete removes a file from the server for good. Built-in files come with the site code on GitHub." }),
    el("div", { className: "bookings__bar" }, add, cleanup),
    status,
    el("p", { className: "hint", textContent: `Uploads: ${uploads.length} file${uploads.length === 1 ? "" : "s"}, ${fileSize(total)}${state.free ? ` · ${fileSize(state.free)} free on the server` : ""}` }),
    input,
    el("div", { className: "tiles" }, ...tiles));
}

/* ---------- Bookings ---------- */
const STATUS = { pending: "Waiting", confirmed: "Confirmed", declined: "Declined" };
const longDate = (date) => new Date(`${date}T00:00`).toLocaleDateString("en-GB", { weekday: "short", day: "numeric", month: "short", year: "numeric" });

async function bookingAction(action, booking, question) {
  if (question && !confirm(question)) return;
  try {
    state.bookings = (await api("booking.php", { action, id: booking.id })).bookings;
    toast({ confirm: "Confirmed. The customer has been emailed.", decline: "Declined. The customer has been emailed.", delete: "Booking deleted." }[action]);
  } catch (err) {
    toast(err.message);
  }
  renderTabs();
  renderEditor();
}

function renderBookings() {
  const counts = Object.fromEntries(Object.keys(STATUS).map((s) => [s, state.bookings.filter((b) => b.status === s).length]));
  const filters = el("div", { className: "filters" },
    ...[...Object.entries(STATUS), ["all", "All"]].map(([key, label]) => {
      const btn = el("button", { type: "button", className: "chip", textContent: `${label} ${key === "all" ? state.bookings.length : counts[key]}` });
      btn.setAttribute("aria-pressed", key === state.filter);
      btn.addEventListener("click", () => {
        state.filter = key;
        renderEditor();
      });
      return btn;
    }));
  const refresh = el("button", { type: "button", className: "btn", textContent: "Refresh" });
  refresh.addEventListener("click", async () => {
    state.bookings = (await api("booking.php?all")).bookings;
    renderTabs();
    renderEditor();
  });

  const shown = state.bookings
    .filter((b) => state.filter === "all" || b.status === state.filter)
    .sort((a, b) => a.sessions[0].date.localeCompare(b.sessions[0].date));
  const cards = shown.map((b) => {
    const whatsapp = `https://wa.me/${b.phone.replace(/\D/g, "")}`;
    const actions = el("div", { className: "booking__actions" });
    const action = (label, name, question, primary) => {
      const btn = el("button", { type: "button", className: primary ? "btn btn--primary" : "btn", textContent: label });
      btn.addEventListener("click", () => bookingAction(name, b, question));
      actions.append(btn);
    };
    if (b.status !== "confirmed") action("Confirm", "confirm", `Confirm ${b.name}'s booking and email them?`, true);
    if (b.status === "pending") action("Decline", "decline", `Decline ${b.name}'s request and email them?`);
    action("Delete", "delete", `Delete ${b.name}'s booking for good?`);
    return el("article", { className: `booking booking--${b.status}` },
      el("header", { className: "booking__head" },
        el("h2", { textContent: b.name }),
        el("span", { className: "badge", textContent: STATUS[b.status] })),
      el("ul", { className: "booking__sessions" },
        ...b.sessions.map((s) => el("li", {}, el("strong", { textContent: `${longDate(s.date)} · ${s.time}` }), ` ${s.service}`))),
      el("p", { className: "booking__contact" },
        el("a", { href: `tel:${b.phone.replace(/[^\d+]/g, "")}`, textContent: b.phone }), " · ",
        el("a", { href: whatsapp, target: "_blank", rel: "noopener", textContent: "WhatsApp" }), " · ",
        el("a", { href: `mailto:${b.email}`, textContent: b.email })),
      b.message ? el("p", { className: "booking__message", textContent: b.message }) : "",
      el("p", { className: "hint", textContent: `Requested ${new Date(b.created).toLocaleString("en-GB")}` }),
      actions);
  });
  return el("div", { className: "bookings" },
    el("p", { className: "hint", textContent: "Requests from the booking form. Confirm or decline: the customer gets an email either way, and confirmed times show as booked on the site." }),
    el("div", { className: "bookings__bar" }, filters, refresh),
    ...(cards.length ? cards : [el("p", { className: "hint", textContent: "Nothing here yet." })]));
}

async function save() {
  const button = $('[data-action="save"]');
  button.disabled = true;
  button.textContent = "Saving…";
  try {
    await api("content.php", state.content);
    state.saved = JSON.stringify(state.content);
    toast("Saved. The website now shows your changes.");
  } catch (err) {
    if (err.status === 401) {
      state.csrf = (await api("auth.php")).csrf;
      showAuth("login", "Your session expired. Log in again; your changes are kept.");
    } else toast(err.message);
  } finally {
    button.textContent = "Save changes";
    updateStatus();
  }
}

$('[data-action="save"]').addEventListener("click", save);
["input", "change"].forEach((type) => $(".editor").addEventListener(type, () => $(".serp")?.refresh()));
$('[data-action="password"]').addEventListener("click", () => showAuth("change"));
$('[data-action="logout"]').addEventListener("click", async () => {
  if (isDirty() && !confirm("You have unsaved changes. Log out anyway?")) return;
  await api("auth.php", { action: "logout" });
  location.reload();
});
addEventListener("keydown", (e) => {
  if ((e.ctrlKey || e.metaKey) && e.key === "s" && !$(".app").hidden) {
    e.preventDefault();
    if (isDirty()) save();
  }
});
addEventListener("beforeunload", (e) => {
  if (isDirty()) e.preventDefault();
});

/* ---------- Start ---------- */
try {
  const status = await api("auth.php");
  state.csrf = status.csrf;
  state.forced = status.mustChange;
  if (new URLSearchParams(location.search).has("reset")) showAuth("reset");
  else if (!status.loggedIn) showAuth("login");
  else if (status.mustChange) showAuth("change");
  else await openApp();
} catch {
  $(".notice").hidden = false;
}
