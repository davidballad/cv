(function () {
  var CHANNELS = [
    { id: "about", code: "CH 01", title: "About Me" },
    { id: "experience", code: "CH 02", title: "Experience" },
    { id: "skills", code: "CH 03", title: "Technical Skills" },
    { id: "certifications", code: "CH 04", title: "Certifications & Education" },
    { id: "projects", code: "CH 05", title: "Projects" },
    { id: "services", code: "CH 06", title: "AI CRM & n8n Services" },
    { id: "contact", code: "CH 07", title: "Contact" }
  ];

  function pad2(n) {
    return n < 10 ? "0" + n : String(n);
  }

  function initCurrentYear() {
    var year = String(new Date().getFullYear());
    document.querySelectorAll(".current-year").forEach(function (el) {
      el.textContent = year;
    });
  }

  function initTimecodeAndClock() {
    var counterEl = document.getElementById("vhsCounter");
    var clockEl = document.getElementById("vhsClock");
    var startedAt = Date.now();

    function update() {
      if (counterEl) {
        var elapsed = Math.floor((Date.now() - startedAt) / 1000);
        var hrs = Math.floor(elapsed / 3600);
        var mins = Math.floor((elapsed % 3600) / 60);
        var secs = elapsed % 60;
        counterEl.textContent = pad2(hrs) + ":" + pad2(mins) + ":" + pad2(secs);
      }
      if (clockEl) {
        var now = new Date();
        try {
          clockEl.textContent = new Intl.DateTimeFormat(undefined, {
            hour: "2-digit",
            minute: "2-digit",
            hour12: false,
            timeZoneName: "short"
          }).format(now);
        } catch (e) {
          clockEl.textContent = pad2(now.getHours()) + ":" + pad2(now.getMinutes());
        }
      }
    }

    update();
    setInterval(update, 1000);
  }

  function initBwToggle() {
    var btn = document.getElementById("bwToggle");
    if (!btn) return;

    function sync(isOn) {
      document.documentElement.classList.toggle("bw", isOn);
      btn.setAttribute("aria-checked", String(isOn));
      btn.innerHTML = 'B&amp;W <span aria-hidden="true">[' + (isOn ? "ON" : "OFF") + "]</span>";
      try {
        localStorage.setItem("bw", isOn ? "1" : "0");
      } catch (e) {}
    }

    var saved = false;
    try {
      saved = localStorage.getItem("bw") === "1";
    } catch (e) {}
    sync(saved);

    btn.addEventListener("click", function () {
      sync(!document.documentElement.classList.contains("bw"));
    });
  }

  function initMobileNav() {
    var toggle = document.getElementById("navToggle");
    var menu = document.getElementById("navMenu");
    if (!toggle || !menu) return;

    var close = function () {
      menu.classList.remove("is-open");
      toggle.setAttribute("aria-expanded", "false");
    };

    toggle.addEventListener("click", function () {
      var open = toggle.getAttribute("aria-expanded") === "true";
      toggle.setAttribute("aria-expanded", String(!open));
      menu.classList.toggle("is-open", !open);
    });

    menu.addEventListener("click", function (e) {
      if (e.target.closest(".hud-link")) close();
    });

    document.addEventListener("keydown", function (e) {
      if (e.key === "Escape") close();
    });
  }

  function initLangDropdown() {
    var btn = document.getElementById("langDropdown");
    var menu = document.getElementById("langMenu");
    if (!btn || !menu) return;

    var close = function () {
      menu.classList.remove("is-open");
      btn.setAttribute("aria-expanded", "false");
    };

    btn.addEventListener("click", function (e) {
      e.stopPropagation();
      var open = btn.getAttribute("aria-expanded") === "true";
      btn.setAttribute("aria-expanded", String(!open));
      menu.classList.toggle("is-open", !open);
    });

    menu.addEventListener("click", function (e) {
      if (e.target.closest(".lang-btn")) close();
    });

    document.addEventListener("click", function (e) {
      if (!e.target.closest(".lang-switcher")) close();
    });

    document.addEventListener("keydown", function (e) {
      if (e.key === "Escape") close();
    });
  }

  function initChannelRouter() {
    var panel = document.getElementById("channelPanel");
    if (!panel) return;

    var barId = document.getElementById("channelBarId");
    var closeBtn = document.getElementById("channelClose");
    var prevBtn = document.getElementById("channelPrev");
    var nextBtn = document.getElementById("channelNext");
    var contentArea = document.getElementById("channelContent");
    var sourceEl = document.getElementById("hudSource");
    var gridView = document.getElementById("channelGridView");
    var gridToggle = document.getElementById("viewModeToggle");

    var currentChannelId = null;
    var lastFocused = null;

    function findChannel(id) {
      for (var i = 0; i < CHANNELS.length; i++) {
        if (CHANNELS[i].id === id) return { index: i, item: CHANNELS[i] };
      }
      return null;
    }

    function openChannel(id, highlightId, skipHash) {
      var found = findChannel(id);
      if (!found) return;

      if (!panel.classList.contains("is-open")) {
        lastFocused = document.activeElement;
      }

      currentChannelId = id;
      panel.classList.add("is-open");
      panel.setAttribute("aria-hidden", "false");

      if (gridView) {
        gridView.classList.remove("is-open");
        if (gridToggle) gridToggle.textContent = "Index";
      }

      if (barId) {
        barId.textContent = found.item.code + " // " + found.item.title;
      }
      if (sourceEl) {
        sourceEl.textContent = found.item.code + " — " + found.item.title;
      }

      panel.querySelectorAll(".tab-pane").forEach(function (pane) {
        pane.classList.toggle("is-active", pane.getAttribute("data-pane") === id);
      });

      var activeTabBtn = null;
      panel.querySelectorAll(".channel-tab-btn").forEach(function (btn) {
        var active = btn.getAttribute("data-open-channel") === id;
        btn.classList.toggle("is-active", active);
        btn.setAttribute("aria-selected", String(active));
        if (active) activeTabBtn = btn;
      });

      function centerActiveTab(smooth) {
        if (!activeTabBtn || !activeTabBtn.parentElement) return;
        var tabStrip = activeTabBtn.parentElement;
        var stripRect = tabStrip.getBoundingClientRect();
        var btnRect = activeTabBtn.getBoundingClientRect();
        var targetLeft =
          tabStrip.scrollLeft + (btnRect.left - stripRect.left) - (stripRect.width - btnRect.width) / 2;
        var prefersReduced =
          window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches;
        tabStrip.scrollTo({
          left: Math.max(0, targetLeft),
          behavior: smooth && !prefersReduced ? "smooth" : "auto"
        });
      }

      if (activeTabBtn && activeTabBtn.parentElement) {
        requestAnimationFrame(function () {
          centerActiveTab(true);
        });
        setTimeout(function () {
          centerActiveTab(false);
        }, 250);
      }

      document.querySelectorAll(".vhs-nav [data-open-channel]").forEach(function (btn) {
        btn.classList.toggle("is-active", btn.getAttribute("data-open-channel") === id);
      });

      // Highlight a specific project card if navigated from a project screen on the globe
      panel.querySelectorAll(".ch-box.is-highlighted").forEach(function (box) {
        box.classList.remove("is-highlighted");
      });

      if (contentArea) contentArea.scrollTop = 0;

      if (highlightId) {
        var targetBox = document.getElementById(highlightId);
        if (targetBox) {
          targetBox.classList.add("is-highlighted");
          setTimeout(function () {
            targetBox.scrollIntoView({ behavior: "smooth", block: "center" });
          }, 80);
        }
      }

      if (!skipHash && history.replaceState) {
        history.replaceState(null, "", "#" + id);
      }

      if (closeBtn) closeBtn.focus();
    }

    function closeChannel(skipHash) {
      if (!panel.classList.contains("is-open")) return;
      panel.classList.remove("is-open");
      panel.setAttribute("aria-hidden", "true");
      currentChannelId = null;

      if (sourceEl) sourceEl.textContent = "GLOBE // STANDBY";

      document.querySelectorAll(".vhs-nav [data-open-channel]").forEach(function (btn) {
        btn.classList.remove("is-active");
      });

      if (!skipHash && history.replaceState) {
        history.replaceState(null, "", window.location.pathname + window.location.search);
      }

      if (lastFocused && typeof lastFocused.focus === "function") {
        lastFocused.focus();
      }
    }

    function stepChannel(delta) {
      if (!currentChannelId) return;
      var found = findChannel(currentChannelId);
      if (!found) return;
      var nextIndex = (found.index + delta + CHANNELS.length) % CHANNELS.length;
      openChannel(CHANNELS[nextIndex].id);
    }

    window.openBroadcastChannel = openChannel;
    window.closeBroadcastChannel = closeChannel;

    // Bind triggers across top nav, tab bar, index grid, and in-pane cross-links
    document.addEventListener("click", function (e) {
      var trigger = e.target.closest("[data-open-channel]");
      if (trigger) {
        e.preventDefault();
        openChannel(
          trigger.getAttribute("data-open-channel"),
          trigger.getAttribute("data-highlight")
        );
      }
    });

    if (closeBtn) {
      closeBtn.addEventListener("click", function () {
        closeChannel();
      });
    }

    if (prevBtn) {
      prevBtn.addEventListener("click", function () {
        stepChannel(-1);
      });
    }

    if (nextBtn) {
      nextBtn.addEventListener("click", function () {
        stepChannel(1);
      });
    }

    panel.addEventListener("click", function (e) {
      if (e.target === panel) closeChannel();
    });

    if (gridToggle && gridView) {
      gridToggle.addEventListener("click", function () {
        var open = gridView.classList.toggle("is-open");
        gridToggle.textContent = open ? "Globe" : "Index";
        if (sourceEl) sourceEl.textContent = open ? "CHANNEL INDEX" : "GLOBE // STANDBY";
      });
    }

    document.addEventListener("keydown", function (e) {
      if (e.key === "Escape") {
        if (panel.classList.contains("is-open")) {
          closeChannel();
        } else if (gridView && gridView.classList.contains("is-open")) {
          gridView.classList.remove("is-open");
          if (gridToggle) gridToggle.textContent = "Index";
        }
      }
    });

    // Open channel directly if URL has a matching hash (#about, #projects, etc.)
    var initialHash = window.location.hash.replace(/^#/, "");
    if (initialHash && findChannel(initialHash)) {
      openChannel(initialHash, null, true);
    }
  }

  function initProjectFilters() {
    document.querySelectorAll(".ch-filter-row").forEach(function (bar) {
      var scope = bar.closest(".tab-pane, .page-block") || document;
      var buttons = bar.querySelectorAll(".filter-btn[data-filter]");
      var boxes = scope.querySelectorAll(".ch-box[data-category]");
      if (!buttons.length || !boxes.length) return;

      buttons.forEach(function (btn) {
        btn.addEventListener("click", function () {
          var cat = btn.getAttribute("data-filter");
          buttons.forEach(function (b) {
            var active = b === btn;
            b.classList.toggle("is-active", active);
            b.setAttribute("aria-pressed", String(active));
          });
          boxes.forEach(function (box) {
            box.hidden = cat !== "all" && box.getAttribute("data-category") !== cat;
          });
        });
      });
    });
  }

  function init() {
    initCurrentYear();
    initTimecodeAndClock();
    initBwToggle();
    initMobileNav();
    initLangDropdown();
    initChannelRouter();
    initProjectFilters();
  }

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", init);
  } else {
    init();
  }
})();
