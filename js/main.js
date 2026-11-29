/* ============================================================
   AEROWIN — UI interactions
   ============================================================ */

(function () {
  "use strict";

  /* ---------- Loader ---------- */
  window.addEventListener("load", function () {
    setTimeout(function () {
      var loader = document.getElementById("loader");
      if (loader) loader.classList.add("done");
    }, 500);
  });
  // safety: never trap the user behind the loader
  setTimeout(function () {
    var loader = document.getElementById("loader");
    if (loader) loader.classList.add("done");
  }, 3500);

  /* ---------- Nav scroll state ---------- */
  var nav = document.getElementById("nav");
  var darkSections = document.querySelectorAll("[data-nav-dark]");
  function onScroll() {
    nav.classList.toggle("scrolled", window.scrollY > 40);
    var navH = nav.offsetHeight || 56;
    var overDark = false;
    darkSections.forEach(function (s) {
      var r = s.getBoundingClientRect();
      if (r.top <= navH && r.bottom >= navH) overDark = true;
    });
    nav.classList.toggle("dark", overDark);
  }
  window.addEventListener("scroll", onScroll, { passive: true });
  onScroll();

  /* ---------- Mobile menu ---------- */
  var burger = document.getElementById("navBurger");
  var links = document.getElementById("navLinks");
  burger.addEventListener("click", function () {
    burger.classList.toggle("open");
    links.classList.toggle("open");
  });
  links.querySelectorAll("a").forEach(function (a) {
    a.addEventListener("click", function () {
      burger.classList.remove("open");
      links.classList.remove("open");
    });
  });

  /* ---------- Active nav link ---------- */
  var sections = document.querySelectorAll("section[id]");
  var navAnchors = links.querySelectorAll("a");
  var sectionObserver = new IntersectionObserver(function (entries) {
    entries.forEach(function (entry) {
      if (!entry.isIntersecting) return;
      var id = entry.target.id;
      navAnchors.forEach(function (a) {
        a.classList.toggle("active", a.getAttribute("href") === "#" + id);
      });
    });
  }, { rootMargin: "-40% 0px -55% 0px" });
  sections.forEach(function (s) { sectionObserver.observe(s); });

  /* ---------- Reveal on scroll ---------- */
  var revealObserver = new IntersectionObserver(function (entries) {
    entries.forEach(function (entry, idx) {
      if (entry.isIntersecting) {
        entry.target.style.transitionDelay = (entry.target.dataset.delay || 0) + "ms";
        entry.target.classList.add("visible");
        revealObserver.unobserve(entry.target);
      }
    });
  }, { threshold: 0.12 });

  // stagger siblings inside grids
  document.querySelectorAll(".services__grid, .industries__grid, .process__grid").forEach(function (grid) {
    Array.prototype.forEach.call(grid.children, function (child, i) {
      child.dataset.delay = (i % 4) * 90;
    });
  });
  document.querySelectorAll(".reveal").forEach(function (el) { revealObserver.observe(el); });

  /* ---------- Animated counters ---------- */
  function animateCount(el) {
    var target = parseFloat(el.dataset.count);
    var suffix = el.dataset.suffix || "";
    var prefix = el.dataset.prefix || "";
    var useComma = el.dataset.format === "comma";
    var dur = 1800;
    var start = null;
    function frame(ts) {
      if (!start) start = ts;
      var p = Math.min(1, (ts - start) / dur);
      var eased = 1 - Math.pow(1 - p, 3);
      var val = Math.round(target * eased);
      el.textContent = prefix + (useComma ? val.toLocaleString("en-IN") : val) + suffix;
      if (p < 1) requestAnimationFrame(frame);
    }
    requestAnimationFrame(frame);
  }
  var countObserver = new IntersectionObserver(function (entries) {
    entries.forEach(function (entry) {
      if (entry.isIntersecting) {
        animateCount(entry.target);
        countObserver.unobserve(entry.target);
      }
    });
  }, { threshold: 0.6 });
  document.querySelectorAll("[data-count]").forEach(function (el) { countObserver.observe(el); });

  /* ---------- Card cursor glow ---------- */
  document.querySelectorAll(".card").forEach(function (card) {
    card.addEventListener("pointermove", function (e) {
      var r = card.getBoundingClientRect();
      card.style.setProperty("--mx", ((e.clientX - r.left) / r.width) * 100 + "%");
      card.style.setProperty("--my", ((e.clientY - r.top) / r.height) * 100 + "%");
    }, { passive: true });
  });

  /* ---------- Quote form (mailto handoff) ---------- */
  var form = document.getElementById("quoteForm");
  if (form) {
    form.addEventListener("submit", function (e) {
      e.preventDefault();
      var name = document.getElementById("fName").value.trim();
      var email = document.getElementById("fEmail").value.trim();
      var company = document.getElementById("fCompany").value.trim();
      var msg = document.getElementById("fMsg").value.trim();
      var body =
        "Name: " + name + "%0D%0A" +
        "Email: " + email + "%0D%0A" +
        "Company: " + company + "%0D%0A%0D%0A" +
        encodeURIComponent(msg);
      window.location.href =
        "mailto:info@aerowinmpl.com?subject=" +
        encodeURIComponent("RFQ — " + (company || name)) +
        "&body=" + body;
      document.getElementById("formNote").textContent =
        "Opening your mail client… or write to us directly at info@aerowinmpl.com";
    });
  }
})();
