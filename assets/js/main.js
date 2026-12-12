import { loadContent, render } from "./render.js";

const $ = (sel, ctx = document) => ctx.querySelector(sel);
const $$ = (sel, ctx = document) => [...ctx.querySelectorAll(sel)];
const setActive = (items, index) => items.forEach((el, i) => el.classList.toggle("is-active", i === index));

// Fires onChange(index) when an item crosses the middle of the viewport.
function watchActive(items, onChange) {
  const observer = new IntersectionObserver(
    (entries) => entries.forEach((e) => e.isIntersecting && onChange(items.indexOf(e.target))),
    { rootMargin: "-50% 0px -50% 0px" }
  );
  items.forEach((item) => observer.observe(item));
}

function initServices() {
  const services = $$(".service");
  const media = $$(".services__media .dev");
  watchActive(services, (i) => {
    setActive(services, i);
    setActive(media, i);
  });
}

function initEditSteps() {
  const phone = $(".phone");
  watchActive($$(".step"), (i) => (phone.dataset.step = i));
}

// Showreel plays muted while on screen (only with motion allowed); the button pauses or resumes it.
function initShowreel() {
  const video = $(".showreel__video");
  const button = $(".showreel__toggle");
  let userPaused = !document.documentElement.classList.contains("motion");
  const sync = () => (button.textContent = video.paused ? "Play" : "Pause");
  video.addEventListener("play", sync);
  video.addEventListener("pause", sync);
  button.addEventListener("click", () => {
    userPaused = !video.paused;
    if (userPaused) video.pause();
    else video.play().catch(() => {});
  });
  new IntersectionObserver(([entry]) => {
    if (!entry.isIntersecting) video.pause();
    else if (!userPaused) video.play().catch(() => {});
  }).observe(video);
}

function initEnquiry({ email, phone }) {
  const whatsapp = phone.replace(/\D/g, "");
  const dialog = $(".enquiry");
  const form = $("form", dialog);
  const error = $(".enquiry__error", form);

  $$("[data-enquiry]").forEach((btn) => btn.addEventListener("click", () => dialog.showModal()));
  $("[data-close]", dialog).addEventListener("click", () => dialog.close());
  dialog.addEventListener("click", (e) => e.target === dialog && dialog.close());

  form.addEventListener("submit", (e) => {
    e.preventDefault();
    if (!form.checkValidity()) {
      error.textContent = "Please add your name, a valid phone number and the service you need.";
      $(":invalid", form).focus();
      return;
    }
    error.textContent = "";

    const d = Object.fromEntries(new FormData(form));
    const text = [
      "New enquiry — Story Diaries of Alan",
      `Name: ${d.name}`,
      `Phone: ${d.phone}`,
      d.email && `Email: ${d.email}`,
      `Service: ${d.service}`,
      d.date && `Date: ${d.date}`,
      d.message && `Message: ${d.message}`,
    ].filter(Boolean).join("\n");

    if (e.submitter?.value === "email") {
      location.href = `mailto:${email}?subject=${encodeURIComponent(`Enquiry: ${d.service}`)}&body=${encodeURIComponent(text)}`;
    } else {
      window.open(`https://wa.me/${whatsapp}?text=${encodeURIComponent(text)}`, "_blank", "noopener");
    }
    form.reset();
    dialog.close();
  });
}

function initMotion() {
  const { gsap, ScrollTrigger, Lenis } = window;
  gsap.registerPlugin(ScrollTrigger);

  // Smooth scroll
  const lenis = new Lenis();
  lenis.on("scroll", ScrollTrigger.update);
  gsap.ticker.add((t) => lenis.raf(t * 1000));
  gsap.ticker.lagSmoothing(0);
  $$('a[href^="#"]:not(.skip)').forEach((a) =>
    a.addEventListener("click", (e) => {
      e.preventDefault();
      const target = a.getAttribute("href");
      lenis.scrollTo(target === "#top" ? 0 : target);
    })
  );
  $$("[data-enquiry]").forEach((btn) => btn.addEventListener("click", () => lenis.stop()));
  $(".enquiry").addEventListener("close", () => lenis.start());

  // Preloader → hero reveal
  lenis.stop();
  const counter = { v: 0 };
  const count = $(".loader__count");
  gsap.timeline({ onComplete: () => lenis.start() })
    .from(".loader__word", { yPercent: 40, opacity: 0, duration: 1, ease: "expo.out" })
    .to(counter, { v: 100, duration: 1.6, ease: "power2.inOut", onUpdate: () => (count.textContent = Math.round(counter.v)) }, 0)
    .to(".loader", { clipPath: "inset(0 0 100% 0)", duration: 1.1, ease: "expo.inOut" })
    .set(".loader", { display: "none" })
    .from(".hero__line", { y: 120, opacity: 0, duration: 1.3, stagger: 0.12, ease: "expo.out" }, "-=.5")
    .from(".hero__portrait", { y: 80, opacity: 0, duration: 1.5, ease: "expo.out" }, "<")
    .from(".hero__sign", { clipPath: "inset(0 100% 0 0)", duration: 1.4, ease: "power2.inOut" }, "-=.9")
    .from(".nav, .hero__meta, .hero__tag, .hero__scroll", { opacity: 0, y: 20, stagger: 0.08, duration: 0.8 }, "-=1");

  // Hero parallax: layers move at different speeds
  const heroScroll = { trigger: ".hero", start: "top top", end: "bottom top", scrub: true };
  gsap.to(".hero__portrait", { yPercent: 10, scale: 1.05, ease: "none", scrollTrigger: heroScroll });
  gsap.to(".hero__line, .hero__sign", { yPercent: -30, ease: "none", scrollTrigger: heroScroll });

  // Intro statement: words light up while scrolling
  const intro = $(".intro__text");
  const words = intro.textContent.trim().split(/\s+/).map((word) => Object.assign(document.createElement("span"), { textContent: `${word} ` }));
  intro.replaceChildren(...words);
  gsap.from(words, {
    opacity: 0.12, stagger: 0.1, ease: "none",
    scrollTrigger: { trigger: intro, start: "top 80%", end: "bottom 45%", scrub: true },
  });

  // Film strip loops seamlessly: append a copy of its frames
  const track = $(".strip__track");
  track.append(...[...track.children].map((frame) => frame.cloneNode(true)));

  // Pinned full-bleed slides: each next slide wipes up over the previous one,
  // then its photo develops from red safelight to full colour
  const pinSlides = (section, slides) => {
    const tl = gsap.timeline({
      scrollTrigger: { trigger: section, start: "top top", end: () => `+=${innerHeight * slides.length}`, pin: true, scrub: true, invalidateOnRefresh: true },
    });
    slides.forEach((slide, i) => {
      if (i) {
        tl.fromTo(slide, { clipPath: "inset(100% 0 0 0)" }, { clipPath: "inset(0% 0 0 0)", ease: "none" })
          .from($("img", slide), { scale: 1.25, ease: "none" }, "<");
        const heading = $("h2", slide);
        if (heading) tl.from(heading, { yPercent: 60, ease: "none" }, "<");
      }
      const photo = slide.classList.contains("dev") ? slide : $(".dev", slide);
      tl.fromTo(photo, { "--dev": 0 }, { "--dev": 1, ease: "none" });
    });
  };
  pinSlides($(".promises"), $$(".promise"));
  pinSlides($(".stories"), $$(".story"));

  gsap.from(".showreel__frame", {
    scale: 0.86, ease: "none",
    scrollTrigger: { trigger: ".showreel__frame", start: "top bottom", end: "top 20%", scrub: true },
  });
  gsap.from(".footer__title", {
    y: 80, opacity: 0, duration: 1.2, ease: "expo.out",
    scrollTrigger: { trigger: ".footer", start: "top 65%" },
  });
}

const content = await loadContent();
render(content);
initServices();
initEditSteps();
initShowreel();
initEnquiry(content.contact);

if (document.documentElement.classList.contains("motion")) {
  if (window.gsap && window.ScrollTrigger && window.Lenis) initMotion();
  else document.documentElement.classList.remove("motion");
}
