const $ = (sel, ctx = document) => ctx.querySelector(sel);
const $$ = (sel, ctx = document) => [...ctx.querySelectorAll(sel)];
const el = (tag, props = {}, ...children) => {
  const node = Object.assign(document.createElement(tag), props);
  node.append(...children);
  return node;
};

// What the editor shows. `key` is a path in the content file; lists hold items with their own fields.
const FOCUS = [["20", "Top"], ["35", "Upper"], ["50", "Middle"], ["65", "Lower"], ["80", "Bottom"]];
const SUB = { item: "sub-category", titleKey: "title", fields: [{ key: "title", label: "Name" }, { key: "text", label: "Sub text", type: "textarea" }] };
const SCHEMA = [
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
    { key: "stories.title", label: "Section title" },
    { key: "stories.items", label: "Story frames", type: "list", item: "story", titleKey: "label", fields: [
      { key: "label", label: "Label" },
      { key: "image", label: "Photo", type: "image" },
      { key: "focus", label: "Keep in view when cropped", type: "select", options: FOCUS },
      { key: "alt", label: "Photo description (for screen readers)" },
    ] },
  ] },
  { id: "reels", label: "Showreel & reels", fields: [
    { key: "showreel.title", label: "Showreel title" },
    { key: "showreel.text", label: "Showreel text", type: "textarea" },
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
    { key: "enquiry.title", label: "Enquiry form title" },
    { key: "enquiry.highlight", label: "Enquiry form title: last word (white)" },
    { key: "nav.services", label: "Menu: Services" },
    { key: "nav.stories", label: "Menu: Stories" },
    { key: "nav.showreel", label: "Menu: Showreel" },
    { key: "nav.contact", label: "Menu: Contact" },
    { key: "nav.enquiry", label: "Menu: Enquiry button" },
  ] },
];

const state = { csrf: "", content: null, saved: "", photos: [], tab: SCHEMA[0].id, open: new WeakSet(), forced: false };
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
    const [content, photos] = await Promise.all([api("content.php"), api("content.php?photos")]);
    Object.assign(state, { content, photos, saved: JSON.stringify(content) });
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
      const tab = el("button", { type: "button", textContent: section.label, className: "tab" });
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

function renderEditor() {
  const section = SCHEMA.find((s) => s.id === state.tab);
  $(".editor").replaceChildren(el("h1", { textContent: section.label }), renderFields(section.fields, state.content));
  scrollTo(0, 0);
}

function renderFields(fields, obj) {
  const frag = document.createDocumentFragment();
  fields.forEach((field) => frag.append(field.type === "list" ? renderList(field, getPath(obj, field.key)) : renderInput(field, obj)));
  return frag;
}

function renderInput(field, obj, onTitle) {
  const value = getPath(obj, field.key) ?? "";
  const update = (v) => {
    setPath(obj, field.key, v);
    onTitle?.(v);
    updateStatus();
  };
  let control;
  if (field.type === "textarea") {
    control = el("textarea", { value, rows: 3 });
  } else if (field.type === "select") {
    control = el("select", {}, ...field.options.map(([v, label]) => new Option(label, v, false, v === value)));
  } else if (field.type === "image") {
    const preview = el("img", { src: `../${value}`, alt: "" });
    const photoName = (path) => path.split("/").pop().replace(/\.\w+$/, "").replaceAll("-", " ");
    control = el("select", {}, ...state.photos.map((p) => new Option(photoName(p), p, false, p === value)));
    control.addEventListener("change", () => {
      preview.src = `../${control.value}`;
      update(control.value);
    });
    return el("label", { className: "field field--image" }, el("span", { textContent: field.label }), el("span", { className: "picker" }, preview, control));
  } else {
    control = el("input", { value, type: field.input || "text" });
  }
  control.addEventListener(field.type === "select" ? "change" : "input", () => update(control.value));
  return el("label", { className: "field" }, el("span", { textContent: field.label }), control);
}

function newItem(fields) {
  return Object.fromEntries(fields.map((f) => [f.key, f.type === "list" ? [] : f.type === "image" ? state.photos[0] || "" : f.type === "select" ? f.options[2][0] : ""]));
}

function renderList(field, items) {
  const body = el("div", { className: "list__items" });
  const count = el("span", { className: "list__count" });
  const draw = (focusItem) => {
    count.textContent = `${items.length}`;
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
  const titleOf = () => item[field.titleKey] || `New ${field.item}`;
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
      action("Remove", "✕", remove)),
    cardBody);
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
