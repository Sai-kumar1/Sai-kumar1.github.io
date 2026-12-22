// Site interactions: theme toggle, TOC, heading anchors, code copy,
// site tree, menu drawer, reading progress, list views,
// blog tag filter. No dependencies.
(function () {
  "use strict";

  var root = document.documentElement;

  /* ---------- Theme toggle ---------- */
  function currentTheme() {
    var set = root.getAttribute("data-theme");
    if (set) return set;
    return window.matchMedia && window.matchMedia("(prefers-color-scheme: dark)").matches ? "dark" : "light";
  }

  document.querySelectorAll("[data-theme-toggle]").forEach(function (btn) {
    btn.addEventListener("click", function () {
      var next = currentTheme() === "dark" ? "light" : "dark";
      function apply() {
        root.setAttribute("data-theme", next);
        try { localStorage.setItem("theme", next); } catch (e) {}
      }

      var reduce = window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches;
      if (!document.startViewTransition || reduce) { apply(); return; }

      // Light opens radially from the bottom, dark from the top.
      var w = window.innerWidth, h = window.innerHeight;
      var x = w / 2, y = next === "light" ? h : 0;
      var r = Math.hypot(w / 2, h);
      var at = " at " + x + "px " + y + "px)";

      // Marks this as a theme switch so the page-navigation styles stay out of it.
      root.classList.add("theme-switching");
      var t = document.startViewTransition(apply);
      t.finished.finally(function () { root.classList.remove("theme-switching"); });
      t.ready.then(function () {
        root.animate(
          { clipPath: ["circle(0px" + at, "circle(" + r + "px" + at] },
          { duration: 600, easing: "cubic-bezier(0.4, 0, 0.2, 1)", pseudoElement: "::view-transition-new(root)" }
        );
      });
    });
  });

  /* ---------- Post page ---------- */
  var prose = document.querySelector("[data-prose]");
  if (prose) {
    var headings = prose.querySelectorAll("h2[id], h3[id]");

    // Heading anchors
    headings.forEach(function (h) {
      var a = document.createElement("a");
      a.className = "heading-anchor";
      a.href = "#" + h.id;
      a.setAttribute("aria-label", "Link to this section");
      a.textContent = "#";
      h.prepend(a);
    });

    // Table of contents (only when there's enough structure)
    var toc = document.querySelector("[data-toc]");
    var list = toc && toc.querySelector("[data-toc-list]");
    if (list && headings.length >= 3) {
      var links = [];
      headings.forEach(function (h) {
        var li = document.createElement("li");
        if (h.tagName === "H3") li.className = "toc__sub";
        var a = document.createElement("a");
        a.href = "#" + h.id;
        // Exclude the "#" anchor we added
        a.textContent = h.textContent.replace(/^#/, "").trim();
        li.appendChild(a);
        list.appendChild(li);
        links.push(a);
      });
      toc.hidden = false;

      // Collapse on small screens by default
      if (window.matchMedia("(max-width: 1359px)").matches) {
        toc.querySelector("details").removeAttribute("open");
      }

      // Highlight the section being read
      if ("IntersectionObserver" in window) {
        var visible = new Map();
        var io = new IntersectionObserver(function (entries) {
          entries.forEach(function (e) { visible.set(e.target.id, e.isIntersecting); });
          var activeId = null;
          for (var i = 0; i < headings.length; i++) {
            if (visible.get(headings[i].id)) { activeId = headings[i].id; break; }
          }
          if (!activeId) return;
          links.forEach(function (a) {
            a.classList.toggle("is-active", a.getAttribute("href") === "#" + activeId);
          });
        }, { rootMargin: "-70px 0px -60% 0px" });
        headings.forEach(function (h) { io.observe(h); });
      }
    }

    // Copy buttons on code blocks
    prose.querySelectorAll("pre").forEach(function (pre) {
      var wrap = pre.closest(".highlighter-rouge, figure.highlight") || pre;
      if (wrap === pre) {
        var div = document.createElement("div");
        pre.parentNode.insertBefore(div, pre);
        div.appendChild(pre);
        wrap = div;
      }
      wrap.classList.add("code-wrap");

      var btn = document.createElement("button");
      btn.type = "button";
      btn.className = "copy-btn";
      btn.textContent = "Copy";
      btn.setAttribute("aria-label", "Copy code to clipboard");
      btn.addEventListener("click", function () {
        var code = pre.querySelector("code") || pre;
        var text = code.innerText.replace(/\n$/, "");
        var done = function () {
          btn.textContent = "Copied!";
          btn.classList.add("is-copied");
          setTimeout(function () { btn.textContent = "Copy"; btn.classList.remove("is-copied"); }, 1600);
        };
        if (navigator.clipboard && window.isSecureContext) {
          navigator.clipboard.writeText(text).then(done, function () {});
        } else {
          var ta = document.createElement("textarea");
          ta.value = text;
          ta.style.position = "fixed";
          ta.style.opacity = "0";
          document.body.appendChild(ta);
          ta.select();
          try { document.execCommand("copy"); done(); } catch (e) {}
          ta.remove();
        }
      });
      wrap.appendChild(btn);
    });
  }

  /* ---------- Site tree: open / close a section ---------- */
  document.querySelectorAll("[data-tree-toggle]").forEach(function (btn) {
    btn.addEventListener("click", function () {
      var kids = document.getElementById(btn.getAttribute("aria-controls"));
      if (!kids) return;
      var open = btn.getAttribute("aria-expanded") === "true";
      btn.setAttribute("aria-expanded", String(!open));
      kids.hidden = open;
    });
  });

  /* ---------- Menu drawer (phones / tablets) ---------- */
  var drawer = document.querySelector("[data-drawer]");
  var menuBtn = document.querySelector("[data-menu-open]");
  if (drawer && menuBtn) {
    var outside = [document.querySelector("[data-site-header]"), document.getElementById("main"), document.querySelector(".site-footer")];
    var setOutsideInert = function (on) { outside.forEach(function (el) { if (el) el.inert = on; }); };

    var openMenu = function () {
      drawer.hidden = false;
      root.classList.add("menu-open");
      menuBtn.setAttribute("aria-expanded", "true");
      setOutsideInert(true);
      requestAnimationFrame(function () {
        drawer.classList.add("is-open");
        // Start at the current item if there is one, else the close button
        var here = drawer.querySelector('.tree__item[aria-current="page"]');
        if (here) here.scrollIntoView({ block: "center" });
        (drawer.querySelector(".drawer__close") || drawer).focus();
      });
    };
    var closeMenu = function () {
      if (drawer.hidden) return;
      drawer.classList.remove("is-open");
      root.classList.remove("menu-open");
      menuBtn.setAttribute("aria-expanded", "false");
      setOutsideInert(false);
      var reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
      setTimeout(function () { drawer.hidden = true; }, reduce ? 0 : 250);
      menuBtn.focus();
    };

    menuBtn.addEventListener("click", openMenu);
    drawer.querySelectorAll("[data-menu-close]").forEach(function (el) { el.addEventListener("click", closeMenu); });
    document.addEventListener("keydown", function (e) { if (e.key === "Escape") closeMenu(); });
    // Grown past the phone layout while open (rotation, resize): close it
    window.matchMedia("(min-width: 1024px)").addEventListener("change", function (e) { if (e.matches) closeMenu(); });
  }

  /* ---------- Reading progress ---------- */
  var bar = document.querySelector("[data-progress]");
  var article = document.querySelector("[data-post]");
  if (bar && article) {
    var ticking = false;
    var update = function () {
      var rect = article.getBoundingClientRect();
      var total = rect.height - window.innerHeight;
      var p = total > 0 ? Math.min(1, Math.max(0, -rect.top / total)) : 1;
      bar.style.transform = "scaleX(" + p + ")";
      ticking = false;
    };
    var onScroll = function () {
      if (!ticking) { ticking = true; requestAnimationFrame(update); }
    };
    window.addEventListener("scroll", onScroll, { passive: true });
    window.addEventListener("resize", onScroll);
    update();
  }

  /* ---------- Page title in the header once it scrolls away ---------- */
  var header = document.querySelector("[data-site-header]");
  var headerTitle = document.querySelector("[data-header-title]");
  var headerBrand = document.querySelector("[data-header-brand]");
  var pageTitle = document.querySelector(".post-title");
  if (header && headerTitle && headerBrand && pageTitle && "IntersectionObserver" in window) {
    var setTitled = function (on) {
      header.classList.toggle("is-titled", on);
      // Only the visible half is focusable / announced.
      headerTitle.inert = !on;
      headerBrand.inert = on;
    };
    new IntersectionObserver(function (entries) {
      var e = entries[0];
      // Titled once the h1 has moved up under the header, not when it's below the fold.
      setTitled(!e.isIntersecting && e.boundingClientRect.top < header.offsetHeight);
    }, { rootMargin: "-" + header.offsetHeight + "px 0px 0px 0px" }).observe(pageTitle);

    headerTitle.addEventListener("click", function () {
      var reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
      window.scrollTo({ top: 0, behavior: reduce ? "auto" : "smooth" });
    });
  }

  /* ---------- View switch (list / grid / timeline) ---------- */
  var viewSwitch = document.querySelector("[data-view-switch]");
  if (viewSwitch) {
    var viewBtns = viewSwitch.querySelectorAll("[data-view]");
    var viewKey = "view:" + location.pathname;
    var offered = [].map.call(viewBtns, function (b) { return b.getAttribute("data-view"); });
    var setView = function (v, save) {
      if (offered.indexOf(v) === -1) v = viewSwitch.getAttribute("data-default");
      root.setAttribute("data-view", v);
      viewBtns.forEach(function (b) { b.setAttribute("aria-pressed", String(b.getAttribute("data-view") === v)); });
      if (save) { try { localStorage.setItem(viewKey, v); } catch (e) {} }
    };
    setView(root.getAttribute("data-view"), false);
    viewBtns.forEach(function (b) {
      b.addEventListener("click", function () { setView(b.getAttribute("data-view"), true); });
    });
  } else {
    // No switch on this page: ignore any remembered view.
    root.removeAttribute("data-view");
  }

  /* ---------- Blog tag filter ---------- */
  var filter = document.querySelector("[data-tag-filter]");
  var postList = document.querySelector("[data-post-list]");
  if (filter && postList) {
    var chips = filter.querySelectorAll(".chip");
    // Every view's items: list cards and timeline entries
    var cards = postList.querySelectorAll(".post-card, .tl-item");
    var groups = postList.querySelectorAll("[data-filter-group]");
    var empty = document.querySelector("[data-filter-empty]");

    var apply = function (tag) {
      var shown = 0;
      cards.forEach(function (card) {
        var tags = (card.getAttribute("data-tags") || "").split(" ");
        var match = !tag || tags.indexOf(tag) !== -1;
        card.hidden = !match;
        if (match && card.classList.contains("post-card")) shown++;
      });
      // Hide timeline years with nothing left in them
      groups.forEach(function (g) { g.hidden = !g.querySelector(".tl-item:not([hidden])"); });
      chips.forEach(function (c) {
        c.setAttribute("aria-pressed", String(c.getAttribute("data-tag") === tag));
      });
      if (empty) empty.hidden = shown > 0;
    };

    chips.forEach(function (chip) {
      chip.addEventListener("click", function () {
        var tag = chip.getAttribute("data-tag");
        apply(tag);
        history.replaceState(null, "", tag ? "#" + tag : location.pathname);
      });
    });

    // Support links like /blog/#go from post tag pills
    if (location.hash) {
      var wanted = decodeURIComponent(location.hash.slice(1));
      chips.forEach(function (c) {
        if (c.getAttribute("data-tag") === wanted) apply(wanted);
      });
    }
  }
})();
