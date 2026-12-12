// Fills the page from the content file. All values are set as text, never as HTML.
const PROMISE_BACKGROUNDS = ["promise-hours", "promise-source", "promise-story"];

const get = (obj, path) => path.split(".").reduce((o, key) => o?.[key], obj);
const pad = (n) => String(n).padStart(2, "0");

// The PHP API serves saved content on the live host; static hosts fall back to the default file.
export async function loadContent() {
  for (const url of ["api/content.php", "data/content.default.json"]) {
    try {
      const res = await fetch(url, { cache: "no-cache" });
      if (res.ok) return await res.json();
    } catch {
      // try the next source
    }
  }
  throw new Error("Content could not be loaded");
}

// Clones the <template> inside `container` once per item.
function fill(container, items, setup) {
  const template = container.querySelector(":scope > template");
  items.forEach((item, i) => {
    const node = template.content.firstElementChild.cloneNode(true);
    setup(node, item, i);
    container.append(node);
  });
}

const setImage = (img, src, alt = "") => Object.assign(img, { src, alt });

export function render(c) {
  document.querySelectorAll("[data-c]").forEach((el) => (el.textContent = get(c, el.dataset.c) ?? ""));

  const services = c.services.items;
  fill(document.querySelector(".services__media"), services, (fig, s, i) => {
    setImage(fig.querySelector("img"), s.image);
    if (i) fig.querySelector("img").loading = "lazy";
    else fig.classList.add("is-active");
  });
  const subTemplate = document.getElementById("t-sub");
  fill(document.querySelector(".services__list"), services, (el, s, i) => {
    if (!i) el.classList.add("is-active");
    el.querySelector(".service__num").textContent = `${pad(i + 1)}.`;
    el.querySelector(".service__title").textContent = s.title;
    el.querySelector(".service__text").textContent = s.text;
    el.querySelector(".service__perk").textContent = s.perk;
    const list = el.querySelector(".subs");
    s.subs.forEach((sub) => {
      const li = subTemplate.content.firstElementChild.cloneNode(true);
      li.querySelector("h3").textContent = sub.title;
      li.querySelector("p").textContent = sub.text;
      list.append(li);
    });
    if (!s.subs.length) list.remove();
    if (!s.perk) el.querySelector(".service__perk").remove();
  });

  fill(document.querySelector(".promises"), c.promises, (el, p, i) => {
    el.querySelector(".promise__bg").src = `assets/img/${PROMISE_BACKGROUNDS[i % PROMISE_BACKGROUNDS.length]}.svg`;
    setImage(el.querySelector(".promise__photo img"), p.image, p.alt);
    el.querySelector("figcaption").textContent = `Story Diaries — ${pad(i + 1)}`;
    el.querySelector("h2").textContent = p.title;
    el.querySelector(":scope > p").textContent = p.text;
  });

  fill(document.querySelector(".stories"), c.stories.items, (fig, s) => {
    const img = fig.querySelector("img");
    setImage(img, s.image, s.alt);
    img.style.objectPosition = `center ${s.focus || 50}%`;
    fig.querySelector("figcaption").textContent = s.label;
  });
  // Keep the viewfinder and title above the frames
  document.querySelector(".stories").append(document.querySelector(".viewfinder"), document.querySelector(".stories__title"));

  const steps = c.editing.steps;
  document.querySelector(".edit").style.setProperty("--steps", steps.length);
  fill(document.querySelector(".edit__steps"), steps, (el, s, i) => {
    el.style.gridRow = i + 1;
    el.querySelector("h3").textContent = s.title;
    el.querySelector("p").textContent = s.text;
  });

  const { phone, email, instagram } = c.contact;
  const links = {
    phone: [`tel:${phone.replace(/[^\d+]/g, "")}`, phone],
    email: [`mailto:${email}`, email],
    instagram: [`https://www.instagram.com/${instagram}/`, `Instagram @${instagram}`],
  };
  document.querySelectorAll("[data-link]").forEach((a) => {
    [a.href, a.textContent] = links[a.dataset.link];
  });

  // Enquiry options: one group per category, sub-categories as choices
  const select = document.querySelector(".enquiry select");
  services.forEach((s) => {
    const options = (s.subs.length ? s.subs.map((sub) => `${s.title} — ${sub.title}`) : [s.title]).map((label) => new Option(label));
    if (s.subs.length) {
      const group = document.createElement("optgroup");
      group.label = s.title;
      group.append(...options);
      select.append(group);
    } else select.append(...options);
  });

  document.querySelector("[data-year]").textContent = new Date().getFullYear();
}
