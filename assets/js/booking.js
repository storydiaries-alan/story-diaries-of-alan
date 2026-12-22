// Booking form: one or more events (what for, date, time) plus contact details.
// With the PHP server it sends a request the admin confirms; on static hosts it opens WhatsApp instead.
const $ = (sel, ctx = document) => ctx.querySelector(sel);
const $$ = (sel, ctx = document) => [...ctx.querySelectorAll(sel)];
const pad = (n) => String(n).padStart(2, "0");
const today = () => {
  const d = new Date();
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
};

// The load popup rests for a day after it is closed.
const POPUP_KEY = "sda-booking-popup";
const DAY = 864e5;
const popupClosedAt = () => {
  try {
    return Number(localStorage.getItem(POPUP_KEY)) || 0;
  } catch {
    return 0;
  }
};
const rememberPopupClosed = () => {
  try {
    localStorage.setItem(POPUP_KEY, Date.now());
  } catch {
    // storage blocked: the popup may show again
  }
};

const OTHER = "Other";

export function initBooking({ enquiry, contact }) {
  const dialog = $(".enquiry");
  // "What for" dropdown: shoots from Admin → Booking form, plus Other (typed in)
  const fillServices = (select) =>
    select.append(new Option("Choose a shoot", ""), ...enquiry.options.map((o) => new Option(o.text)), new Option("Other (type it in)", OTHER));
  let booked = null; // confirmed { date, time } slots; null = no booking server

  const sendWhatsApp = ({ name, phone, email, message, sessions }) => {
    const text = [
      "New booking request — Story Diaries of Alan",
      `Name: ${name}`,
      `Phone: ${phone}`,
      `Email: ${email}`,
      ...sessions.map((s, i) => `Event ${i + 1}: ${s.service} — ${s.date} at ${s.time}`),
      message && `Message: ${message}`,
    ].filter(Boolean).join("\n");
    window.open(`https://wa.me/${contact.phone.replace(/\D/g, "")}?text=${encodeURIComponent(text)}`, "_blank", "noopener");
  };

  const setupForm = (box) => {
    const form = $("form", box);
    const list = $(".booking__sessions", form);
    const error = $(".booking__error", form);
    const submit = $(".booking__submit", form);
    const done = $(".booking__done", box);
    submit.textContent = enquiry.button;
    $("p", done).textContent = enquiry.success;

    const renumber = () =>
      $$(".session", list).forEach((row, i, rows) => {
        $("legend", row).textContent = `Event ${i + 1}`;
        $(".session__remove", row).hidden = rows.length === 1;
      });
    const showBusy = (row) => {
      const date = $("[name=date]", row).value;
      const times = (booked || []).filter((slot) => slot.date === date).map((slot) => slot.time);
      $(".session__busy", row).textContent = times.length ? `Already booked on this date at ${times.join(", ")}.` : "";
    };
    const addSession = (values = {}) => {
      const row = $("#t-session").content.firstElementChild.cloneNode(true);
      const what = $("[name=service]", row);
      const other = $("[name=other]", row);
      const syncOther = () => {
        other.parentElement.hidden = what.value !== OTHER;
        other.required = what.value === OTHER;
      };
      fillServices(what);
      what.addEventListener("change", () => {
        syncOther();
        if (other.required) other.focus();
      });
      $("[name=date]", row).min = today();
      Object.entries(values).forEach(([name, value]) => value && ($(`[name=${name}]`, row).value = value));
      syncOther();
      $("[name=date]", row).addEventListener("change", () => showBusy(row));
      $(".session__remove", row).addEventListener("click", () => {
        row.remove();
        renumber();
        $("select", list).focus();
      });
      list.append(row);
      renumber();
      showBusy(row);
      return row;
    };
    const reset = (values) => {
      form.reset();
      form.hidden = false;
      done.hidden = true;
      list.replaceChildren();
      addSession(values);
      error.textContent = "";
    };

    form.addEventListener("input", () => (error.textContent = ""));
    $(".booking__add", form).addEventListener("click", () => $("select", addSession()).focus());
    $("button", done).addEventListener("click", () => {
      done.hidden = true;
      form.hidden = false;
      $("select", form).focus();
    });

    form.addEventListener("submit", async (e) => {
      e.preventDefault();
      if (!form.checkValidity()) {
        error.textContent = "Please fill in what each event is for, its date and time, and your name, phone and email.";
        $(":invalid", form).focus();
        return;
      }
      const field = (name) => $(`[name=${name}]`, form).value.trim();
      const sessions = $$(".session", list).map((row) => ({
        service: $("[name=service]", row).value === OTHER ? $("[name=other]", row).value.trim() : $("[name=service]", row).value,
        date: $("[name=date]", row).value,
        time: $("[name=time]", row).value,
      }));
      const clash = sessions.find((s) => booked?.some((slot) => slot.date === s.date && slot.time === s.time));
      if (clash) {
        error.textContent = `${clash.date} at ${clash.time} is already booked. Please choose another time.`;
        return;
      }
      const request = { name: field("name"), phone: field("phone"), email: field("email"), message: field("message"), website: field("website"), sessions };
      error.textContent = "";

      if (!booked) {
        sendWhatsApp(request);
        reset();
        dialog.close();
        return;
      }
      submit.disabled = true;
      try {
        const res = await fetch("api/booking.php", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ action: "request", ...request }),
        });
        const out = await res.json().catch(() => ({}));
        if (!res.ok) throw new Error(out.error || "Could not send your request. Please try again or message us on WhatsApp.");
        reset();
        form.hidden = true;
        done.hidden = false;
        $("button", done).focus();
      } catch (err) {
        error.textContent = err.message;
      } finally {
        submit.disabled = false;
      }
    });

    reset();
    return { form, submit, reset, refresh: () => $$(".session", list).forEach(showBusy) };
  };

  const forms = $$("[data-booking]").map((slot) => {
    const box = $("#t-booking").content.firstElementChild.cloneNode(true);
    slot.append(box);
    return setupForm(box);
  });

  // The booking server lists confirmed slots; without it (static preview) requests go to WhatsApp.
  fetch("api/booking.php")
    .then((res) => res.json())
    .then((data) => {
      if (!Array.isArray(data.booked)) throw new Error("No booking server");
      booked = data.booked;
      forms.forEach((f) => f.refresh());
    })
    .catch(() => forms.forEach((f) => (f.submit.textContent = "Send on WhatsApp")));

  const open = () => dialog.open || dialog.showModal();
  $$("[data-enquiry]").forEach((btn) => btn.addEventListener("click", open));
  $("[data-close]", dialog).addEventListener("click", () => dialog.close());
  dialog.addEventListener("click", (e) => e.target === dialog && dialog.close());

  // Quick bar after the hero carries its choices into the popup.
  const dialogForm = forms.find((f) => dialog.contains(f.form));
  const quick = $(".quickbook");
  quick.date.min = today();
  fillServices(quick.service);
  quick.addEventListener("submit", (e) => {
    e.preventDefault();
    dialogForm.reset({ service: quick.service.value, date: quick.date.value });
    quick.reset();
    open();
  });

  // Popup on page load (Admin → Booking form can turn it off).
  if (enquiry.popup === "yes" && Date.now() - popupClosedAt() > DAY) {
    setTimeout(() => document.querySelector("dialog[open]") || open(), 6000);
    dialog.addEventListener("close", rememberPopupClosed, { once: true });
  }
}
