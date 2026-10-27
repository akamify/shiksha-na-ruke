(() => {
  const $ = (sel) => document.querySelector(sel);
  const header = $("#header");
  const menu = $("#menuToggle");
  const nav = $("#navLinks");
  const card = $("#donation-card");
  const scrollHeader = () => header.classList.toggle("scrolled", window.scrollY > 15);
  window.addEventListener("scroll", scrollHeader, {passive: true});
  scrollHeader();
  menu?.addEventListener("click", () => {
    const open = !nav.classList.contains("open");
    nav.classList.toggle("open", open);
    menu.setAttribute("aria-expanded", String(open));
    menu.setAttribute("aria-label", open ? "Close menu" : "Open menu");
  });
  nav?.querySelectorAll("a").forEach(link => link.addEventListener("click", () => {
    nav.classList.remove("open");
    menu.setAttribute("aria-expanded", "false");
    menu.setAttribute("aria-label", "Open menu");
  }));
  document.addEventListener("keydown", (event) => {
    if (event.key === "Escape" && nav?.classList.contains("open")) {
      nav.classList.remove("open");
      menu?.setAttribute("aria-expanded", "false");
      menu?.focus();
    }
  });
  const money = new Intl.NumberFormat("en-IN", {style: "currency", currency: "INR", maximumFractionDigits: 0});
  const amounts = [...document.querySelectorAll("[data-amount]")];
  const custom = $("#customAmount");
  const selected = $("#selectedAmount");
  const other = $("#otherAmountButton");
  const notice = $("#donationNotice");
  let selectedValue = 1000;
  function reflectAmount(value, otherSelected = false) {
    selectedValue = value;
    selected.textContent = value > 0 && Number.isFinite(value) ? money.format(value) : "—";
    amounts.forEach(btn => {
      const active = !otherSelected && Number(btn.dataset.amount) === value;
      btn.classList.toggle("amount-active", active);
      btn.setAttribute("aria-pressed", String(active));
    });
    other?.classList.toggle("amount-active", otherSelected);
    other?.setAttribute("aria-pressed", String(otherSelected));
    notice.hidden = true;
  }
  amounts.forEach(btn => btn.addEventListener("click", () => {
    custom.value = "";
    reflectAmount(Number(btn.dataset.amount));
  }));
  other?.addEventListener("click", () => {
    reflectAmount(Number(custom.value), true);
    custom.focus();
  });
  custom?.addEventListener("input", () => reflectAmount(Number(custom.value), true));
  $("#donationSubmit")?.addEventListener("click", () => {
    if (!Number.isFinite(selectedValue) || selectedValue <= 0) {
      custom.setCustomValidity("Please enter a valid amount.");
      custom.reportValidity();
      custom.setCustomValidity("");
      custom.focus();
      return;
    }
    notice.hidden = false;
    notice.scrollIntoView({behavior: window.matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth", block: "nearest"});
  });
  document.querySelectorAll('a[href="#donation-card"]').forEach(link => link.addEventListener("click", event => {
    if (!card) return;
    event.preventDefault();
    history.replaceState(null, "", "#donation-card");
    card.scrollIntoView({behavior: window.matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth", block: "start"});
    if (nav?.classList.contains("open")) {
      nav.classList.remove("open");
      menu?.setAttribute("aria-expanded", "false");
    }
  }));
  $("#year").textContent = new Date().getFullYear();
  // Progressive reveal only when motion is permitted; content remains visible without JS.
  if ("IntersectionObserver" in window && !window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
    const items = document.querySelectorAll(".challenge-card,.program-card,.impact-stat,.story,.gallery-grid figure,.step");
    const observer = new IntersectionObserver(entries => entries.forEach(entry => {
      if (entry.isIntersecting) {
        entry.target.classList.add("revealed");
        observer.unobserve(entry.target);
      }
    }), {threshold: .08});
    items.forEach(el => observer.observe(el));
  }
})();
