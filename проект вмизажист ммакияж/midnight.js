(function () {
  "use strict";

  const reduceMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;

  /* ——— Home header tint on scroll ——— */
  (function () {
    var header = document.querySelector("header.site-header[data-home-transparent='true']");
    if (!header) return;

    function onScroll() {
      header.classList.toggle("is-scrolled", window.scrollY > 12);
    }
    window.addEventListener("scroll", onScroll, { passive: true });
    onScroll();
  })();

  /* ——— Home arch parallax (subtle) ——— */
  (function () {
    if (reduceMotion) return;
    var isHome = document.body && document.body.classList.contains("page-home");
    if (!isHome) return;
    if (!window.matchMedia("(min-width: 921px)").matches) return;

    var archMedia = document.querySelector(".hero-arch__media");
    if (!archMedia) return;

    var raf = 0;
    function update() {
      raf = 0;
      var y = Math.max(0, window.scrollY || 0);
      var offset = Math.min(42, y * 0.08); // very slow + clamped
      archMedia.style.transform = "translate3d(0," + (-offset) + "px,0)";
    }

    function onScroll() {
      if (raf) return;
      raf = requestAnimationFrame(update);
    }

    window.addEventListener("scroll", onScroll, { passive: true });
    update();
  })();

  /* ——— Scroll reveal ——— */
  if (!reduceMotion) {
    var nodes = document.querySelectorAll(".reveal");
    if (nodes.length) {
      var observer = new IntersectionObserver(
        function (entries) {
          entries.forEach(function (entry) {
            if (entry.isIntersecting) {
              // Анимацию запускаем один раз: так интерфейс выглядит стабильнее и не мигает при обратном скролле.
              entry.target.classList.add("is-visible");
              observer.unobserve(entry.target);
            }
          });
        },
        {
          threshold: 0.16,
          rootMargin: "0px 0px -48px 0px",
        }
      );

      nodes.forEach(function (el) {
        observer.observe(el);
      });
    }
  } else {
    document.querySelectorAll(".reveal").forEach(function (el) {
      el.classList.add("is-visible");
    });
  }
})();
