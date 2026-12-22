// Stories: square tiles that keep cross-fading, one at a time, through the photos added to the
// sub-categories (Admin → Categories → sub-category → Photos). Each photo shows its sub-category.
const TILES = 5;
const ORDER = [0, 3, 1, 4, 2]; // tiles change in a scattered order
const STEP = 2600; // ms between changes

// Takes photos from each sub-category in turn, so neighbouring photos have different labels.
function photoPool(services) {
  const groups = services
    .flatMap((s) => s.subs)
    .filter((sub) => sub.photos?.length)
    .map((sub) => sub.photos.map((photo) => ({ ...photo, label: sub.title })));
  const pool = [];
  for (let i = 0; groups.some((g) => g[i]); i++) groups.forEach((g) => g[i] && pool.push(g[i]));
  return pool;
}

const setPhoto = (img, photo) => {
  Object.assign(img, { src: photo.image, alt: photo.label });
  img.style.objectPosition = `center ${photo.focus || 50}%`;
};

export function initStories(services) {
  const section = document.querySelector(".stories");
  const grid = section.querySelector(".stories__grid");
  const pool = photoPool(services);
  if (!pool.length) {
    section.hidden = true;
    return;
  }

  const tiles = pool.slice(0, TILES).map((photo) => {
    const tile = grid.querySelector("template").content.firstElementChild.cloneNode(true);
    const img = tile.querySelector("img");
    setPhoto(img, photo);
    img.classList.add("is-on");
    tile.querySelector("figcaption").textContent = photo.label;
    grid.append(tile);
    return tile;
  });
  if (pool.length <= tiles.length || matchMedia("(prefers-reduced-motion: reduce)").matches) return;

  let next = tiles.length;
  let turn = 0;
  const change = async () => {
    const tile = tiles[ORDER[turn++ % ORDER.length]];
    const photo = pool[next++ % pool.length];
    const [a, b] = tile.querySelectorAll("img");
    const [incoming, outgoing] = a.classList.contains("is-on") ? [b, a] : [a, b];
    const caption = tile.querySelector("figcaption");
    setPhoto(incoming, photo);
    await incoming.decode().catch(() => {});
    incoming.classList.add("is-on");
    outgoing.classList.remove("is-on");
    outgoing.alt = "";
    caption.classList.add("is-changing");
    setTimeout(() => {
      caption.textContent = photo.label;
      caption.classList.remove("is-changing");
    }, 400);
  };

  // Runs only while the section is on screen and the tab is visible.
  let timer;
  let inView = false;
  const update = () => {
    clearInterval(timer);
    if (inView && !document.hidden) timer = setInterval(change, STEP);
  };
  new IntersectionObserver(([entry]) => {
    inView = entry.isIntersecting;
    update();
  }).observe(grid);
  document.addEventListener("visibilitychange", update);
}
