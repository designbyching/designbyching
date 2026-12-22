(function () {
  const ASSET_BASE = "assets/logo-index/";
  const ASSET_CACHE_BUST = "?v=12";
  const MANIFEST_URL = ASSET_BASE + "manifest.json" + ASSET_CACHE_BUST;

  const MODE_VARIANT_KEYS = {
    a: "original",
    b: "black-on-white",
    c: "white-on-black",
    d: "colour-bg",
    e: "dark-mode",
  };

  const REVEAL_SEQUENCE = [0, 1, 2, 3, 4, 0];
  const REVEAL_HOLD_MS = 750;
  const REVEAL_FADE_MS = 480;
  const EAGER_TILE_COUNT = 15;
  const INITIAL_PRELOAD_COUNT = 20;

  const preloadedFiles = new Set();

  const stageEl = document.getElementById("logo-brand-marks-stage");
  const toolbarEl =
    document.getElementById("logo-index-toolbar") ||
    document.getElementById("logo-index-header");
  const gridEl = document.getElementById("logo-grid");
  const viewerEl = document.getElementById("logo-viewer");
  const stageLogoEl = document.getElementById("viewer-stage");
  const closeBtn = document.getElementById("viewer-close");
  const indicatorsEl = document.getElementById("viewer-indicators");
  const prevNav = document.getElementById("viewer-prev");
  const nextNav = document.getElementById("viewer-next");
  const modeButtons = document.querySelectorAll(".logo-index-mode");
  const themeToggle = document.getElementById("toggle");

  const prefersReducedMotion = window.matchMedia(
    "(prefers-reduced-motion: reduce)",
  ).matches;

  let manifest = null;
  let tileEntries = [];
  let currentGridMode = "a";
  let userExplicitMode = false;
  let openLogo = null;
  let variantIndex = 0;
  let layers = [];
  let savedScrollY = 0;
  let lastOpenedTile = null;
  let openedViewerWithKeyboard = false;
  let closedViewerWithKeyboard = false;
  let irisOrigin = { cx: 0, cy: 0 };
  let autoPassActive = false;
  let autoPassTimeouts = [];
  let isClosing = false;
  let closeSession = 0;
  let closeFallbackTimer = null;
  let closeIrisEndHandler = null;
  const CLOSE_FALLBACK_MS = 460;
  let touchStartX = 0;
  let touchStartY = 0;

  function variantBackground(variant) {
    return variant.bgCss || variant.bgHex;
  }

  function assetUrl(relativePath) {
    if (!relativePath || relativePath.indexOf("?") !== -1) {
      return ASSET_BASE + relativePath;
    }
    return ASSET_BASE + relativePath + ASSET_CACHE_BUST;
  }

  function variantForMode(logo, mode) {
    const key = MODE_VARIANT_KEYS[mode];
    return logo.variants.find(function (v) {
      return v.key === key;
    });
  }

  function detectInitialGridMode() {
    if (
      localStorage.getItem("theme-mode") === "night" ||
      document.body.classList.contains("night-mode")
    ) {
      return "c";
    }
    return "a";
  }

  function syncModeButtons() {
    modeButtons.forEach(function (btn) {
      var isActive = btn.getAttribute("data-mode") === currentGridMode;
      btn.setAttribute("aria-pressed", isActive ? "true" : "false");
    });
  }

  function applyStageModeAttribute() {
    if (stageEl) {
      stageEl.setAttribute("data-grid-mode", currentGridMode);
    }
    if (document.body.classList.contains("logo-index-page")) {
      document.body.setAttribute("data-grid-mode", currentGridMode);
    }
  }

  function getTileCenter(el) {
    const rect = el.getBoundingClientRect();
    return {
      cx: rect.left + rect.width / 2,
      cy: rect.top + rect.height / 2,
    };
  }

  function maxIrisRadius(cx, cy) {
    const w = window.innerWidth;
    const h = window.innerHeight;
    return (
      Math.max(
        Math.hypot(cx, cy),
        Math.hypot(w - cx, cy),
        Math.hypot(cx, h - cy),
        Math.hypot(w - cx, h - cy),
      ) + 2
    );
  }

  function applyStageAspect(logo) {
    stageLogoEl.style.setProperty("--ar", String(logo.aspectRatio));
  }

  function resetLayerTransitions() {
    layers.forEach(function (layer) {
      layer.style.transitionDuration = "";
      layer.style.transitionTimingFunction = "";
    });
  }

  function cancelAutoPass() {
    autoPassActive = false;
    autoPassTimeouts.forEach(clearTimeout);
    autoPassTimeouts = [];
    resetLayerTransitions();
  }

  function startSoftRevealPass() {
    cancelAutoPass();
    if (prefersReducedMotion) {
      goVariant(0, false, 200);
      return;
    }

    autoPassActive = true;
    var step = 0;
    goVariant(REVEAL_SEQUENCE[step], false, REVEAL_FADE_MS);

    function scheduleNext() {
      if (!autoPassActive) return;
      if (step >= REVEAL_SEQUENCE.length - 1) {
        autoPassActive = false;
        resetLayerTransitions();
        return;
      }

      var holdTimer = setTimeout(function () {
        if (!autoPassActive) return;
        step += 1;
        var isFinal = step >= REVEAL_SEQUENCE.length - 1;
        goVariant(
          REVEAL_SEQUENCE[step],
          false,
          isFinal ? REVEAL_FADE_MS : REVEAL_FADE_MS,
        );
        if (isFinal) {
          autoPassActive = false;
          resetLayerTransitions();
          return;
        }
        scheduleNext();
      }, REVEAL_HOLD_MS);

      autoPassTimeouts.push(holdTimer);
    }

    scheduleNext();
  }

  function preloadAssetFile(relativePath) {
    if (!relativePath || preloadedFiles.has(relativePath)) return;
    preloadedFiles.add(relativePath);
    var img = new Image();
    img.decoding = "async";
    img.src = assetUrl(relativePath);
  }

  function preloadLogoColorways(logo) {
    if (!logo) return;
    logo.variants.forEach(function (variant) {
      preloadAssetFile(variant.file);
    });
  }

  function preloadInitialGridAssets() {
    if (!manifest) return;
    manifest.logos.slice(0, INITIAL_PRELOAD_COUNT).forEach(function (logo) {
      var variant = variantForMode(logo, currentGridMode);
      if (variant) preloadAssetFile(variant.file);
    });
  }

  function attachTileWarmup(btn, logo) {
    function warm() {
      preloadLogoColorways(logo);
      btn.removeEventListener("pointerenter", warm);
      btn.removeEventListener("focus", warm);
    }
    btn.addEventListener("pointerenter", warm, { passive: true });
    btn.addEventListener("focus", warm);
  }

  function setGridMode(mode, options) {
    options = options || {};
    if (!options.fromTheme) {
      userExplicitMode = true;
    }
    if (!manifest) {
      currentGridMode = mode;
      applyStageModeAttribute();
      syncModeButtons();
      return;
    }
    if (mode === currentGridMode) {
      syncModeButtons();
      return;
    }
    currentGridMode = mode;
    applyStageModeAttribute();
    syncModeButtons();
    applyGridVariants();
  }

  function applyGridVariants() {
    tileEntries.forEach(function (entry) {
      var variant = variantForMode(entry.logo, currentGridMode);
      if (!variant) return;
      entry.img.src = assetUrl(variant.file);
      if (currentGridMode === "d") {
        entry.cell.style.setProperty(
          "--tile-cell-bg",
          variantBackground(variant),
        );
      } else {
        entry.cell.style.removeProperty("--tile-cell-bg");
      }
    });
  }

  function initThemeToggleSync() {
    if (!themeToggle) return;
    themeToggle.addEventListener("change", function () {
      if (userExplicitMode) return;
      setGridMode(themeToggle.checked ? "c" : "a", { fromTheme: true });
    });
  }

  function renderGrid() {
    gridEl.innerHTML = "";
    tileEntries = [];
    manifest.logos.forEach(function (logo, index) {
      var variant = variantForMode(logo, currentGridMode);
      var li = document.createElement("li");
      var btn = document.createElement("button");
      btn.type = "button";
      btn.className = "logo-tile";
      btn.setAttribute("aria-label", "View logo " + logo.id);
      btn.style.setProperty("--ar", String(logo.aspectRatio));
      btn.style.setProperty("--stagger", String(index * 40) + "ms");

      var cell = document.createElement("div");
      cell.className = "logo-tile__cell";

      var optical = document.createElement("div");
      optical.className = "logo-tile__optical";

      var img = document.createElement("img");
      img.className = "logo-tile__mark";
      img.src = assetUrl(variant.file);
      img.alt = "";
      img.loading = index < EAGER_TILE_COUNT ? "eager" : "lazy";
      img.decoding = "async";

      optical.appendChild(img);
      cell.appendChild(optical);
      btn.appendChild(cell);
      attachTileWarmup(btn, logo);
      btn.addEventListener("click", function (e) {
        if (isClosing) return;
        preloadLogoColorways(logo);
        lastOpenedTile = btn;
        openedViewerWithKeyboard = e.detail === 0;
        closedViewerWithKeyboard = false;
        openViewer(logo, btn);
      });

      if (currentGridMode === "d") {
        cell.style.setProperty("--tile-cell-bg", variantBackground(variant));
      }

      li.appendChild(btn);
      gridEl.appendChild(li);
      tileEntries.push({ btn: btn, cell: cell, img: img, logo: logo });
    });
  }

  function revealChoreography() {
    requestAnimationFrame(function () {
      if (toolbarEl) toolbarEl.classList.add("is-revealed");
      gridEl.classList.add("is-revealed");
    });
    setTimeout(preloadInitialGridAssets, 120);
  }

  function updateIndicators() {
    var dots = indicatorsEl.querySelectorAll(".logo-viewer__dot");
    dots.forEach(function (dot, i) {
      dot.classList.toggle("is-active", i === variantIndex);
      dot.setAttribute("aria-current", i === variantIndex ? "true" : "false");
    });
  }

  function goVariant(nextIndex, fromUser, transitionMs) {
    if (!openLogo) return;
    if (fromUser) cancelAutoPass();

    variantIndex = (nextIndex + 5) % 5;
    var variant = openLogo.variants[variantIndex];
    var fade =
      transitionMs != null ? transitionMs : autoPassActive ? REVEAL_FADE_MS : 200;

    viewerEl.style.background = variantBackground(variant);
    viewerEl.setAttribute("data-ui-contrast", variant.uiContrast);

    layers.forEach(function (layer, i) {
      layer.style.transitionDuration = fade + "ms";
      layer.style.transitionTimingFunction = "ease-in-out";
      layer.classList.toggle("is-active", i === variantIndex);
    });

    updateIndicators();
  }

  function buildViewerLayers(logo) {
    preloadLogoColorways(logo);
    stageLogoEl.innerHTML = "";
    layers = logo.variants.map(function (variant, i) {
      var img = document.createElement("img");
      img.className = "logo-viewer__layer";
      img.src = assetUrl(variant.file);
      img.alt = "";
      img.draggable = false;
      if (i === 0) img.classList.add("is-active");
      stageLogoEl.appendChild(img);
      return img;
    });
  }

  function buildIndicators(logo) {
    indicatorsEl.innerHTML = "";
    logo.variants.forEach(function (variant, i) {
      var btn = document.createElement("button");
      btn.type = "button";
      btn.className = "logo-viewer__dot";
      btn.setAttribute("aria-label", variant.label);
      if (i === 0) {
        btn.classList.add("is-active");
        btn.setAttribute("aria-current", "true");
      }
      btn.addEventListener("click", function (e) {
        e.stopPropagation();
        goVariant(i, true);
      });
      indicatorsEl.appendChild(btn);
    });
  }

  function clearCloseIrisListener() {
    if (closeIrisEndHandler) {
      viewerEl.removeEventListener("transitionend", closeIrisEndHandler);
      closeIrisEndHandler = null;
    }
    if (closeFallbackTimer) {
      clearTimeout(closeFallbackTimer);
      closeFallbackTimer = null;
    }
  }

  function runIrisOpen(cx, cy, done) {
    if (prefersReducedMotion) {
      viewerEl.style.clipPath = "none";
      done();
      return;
    }
    var radius = maxIrisRadius(cx, cy);
    viewerEl.classList.add("is-iris-animating");
    viewerEl.style.clipPath =
      "circle(0px at " + cx + "px " + cy + "px)";

    function onEnd(e) {
      if (e.target !== viewerEl || e.propertyName !== "clip-path") return;
      viewerEl.removeEventListener("transitionend", onEnd);
      viewerEl.classList.remove("is-iris-animating");
      viewerEl.style.clipPath = "none";
      done();
    }

    viewerEl.addEventListener("transitionend", onEnd);
    requestAnimationFrame(function () {
      requestAnimationFrame(function () {
        viewerEl.style.clipPath =
          "circle(" + radius + "px at " + cx + "px " + cy + "px)";
      });
    });
  }

  function runIrisClose(cx, cy, session, done) {
    if (prefersReducedMotion) {
      done(session);
      return;
    }

    var radius = maxIrisRadius(cx, cy);

    clearCloseIrisListener();
    viewerEl.classList.remove("is-iris-animating");
    viewerEl.style.clipPath =
      "circle(" + radius + "px at " + cx + "px " + cy + "px)";
    void viewerEl.offsetWidth;
    viewerEl.classList.add("is-iris-animating");

    closeIrisEndHandler = function (e) {
      if (e.target !== viewerEl || e.propertyName !== "clip-path") return;
      clearCloseIrisListener();
      done(session);
    };
    viewerEl.addEventListener("transitionend", closeIrisEndHandler);

    requestAnimationFrame(function () {
      if (session !== closeSession) return;
      viewerEl.style.clipPath =
        "circle(0px at " + cx + "px " + cy + "px)";
    });
  }

  function openViewer(logo, tileBtn) {
    closeSession += 1;
    clearCloseIrisListener();
    viewerEl.style.pointerEvents = "";
    viewerEl.classList.remove("is-iris-animating");

    savedScrollY = window.scrollY;
    openLogo = logo;
    variantIndex = 0;
    isClosing = false;
    irisOrigin = getTileCenter(tileBtn);

    buildViewerLayers(logo);
    buildIndicators(logo);
    applyStageAspect(logo);

    var first = logo.variants[0];
    viewerEl.style.background = variantBackground(first);
    viewerEl.setAttribute("data-ui-contrast", first.uiContrast);

    document.body.style.overflow = "hidden";
    viewerEl.setAttribute("aria-hidden", "false");

    if (prefersReducedMotion) {
      viewerEl.style.clipPath = "none";
      viewerEl.classList.add("is-open");
      goVariant(0, false, 200);
      viewerEl.focus({ preventScroll: true });
      return;
    }

    viewerEl.style.clipPath =
      "circle(0px at " + irisOrigin.cx + "px " + irisOrigin.cy + "px)";
    viewerEl.classList.add("is-open");
    runIrisOpen(irisOrigin.cx, irisOrigin.cy, function () {
      viewerEl.focus({ preventScroll: true });
      startSoftRevealPass();
    });
  }

  function finishClose(session) {
    if (session !== closeSession) return;
    closeSession += 1;

    clearCloseIrisListener();
    cancelAutoPass();

    viewerEl.classList.remove("is-open", "is-iris-animating");
    viewerEl.setAttribute("aria-hidden", "true");
    viewerEl.style.clipPath = "";
    viewerEl.style.pointerEvents = "";
    document.body.style.overflow = "";
    openLogo = null;
    isClosing = false;
    window.scrollTo(0, savedScrollY);
    if (
      lastOpenedTile &&
      (openedViewerWithKeyboard || closedViewerWithKeyboard)
    ) {
      lastOpenedTile.focus({ preventScroll: true });
    }
    openedViewerWithKeyboard = false;
    closedViewerWithKeyboard = false;
  }

  function closeViewer() {
    if (isClosing || !viewerEl.classList.contains("is-open")) return;

    isClosing = true;
    viewerEl.style.pointerEvents = "none";
    cancelAutoPass();

    var session = closeSession;

    var cx = irisOrigin.cx;
    var cy = irisOrigin.cy;
    if (lastOpenedTile) {
      var center = getTileCenter(lastOpenedTile);
      cx = center.cx;
      cy = center.cy;
    }

    function complete() {
      finishClose(session);
    }

    if (prefersReducedMotion) {
      complete();
      return;
    }

    closeFallbackTimer = setTimeout(complete, CLOSE_FALLBACK_MS);
    runIrisClose(cx, cy, session, complete);
  }

  closeBtn.addEventListener("click", function (e) {
    closedViewerWithKeyboard = e.detail === 0;
    closeViewer();
  });

  prevNav.addEventListener("click", function () {
    goVariant(variantIndex - 1, true);
  });
  nextNav.addEventListener("click", function () {
    goVariant(variantIndex + 1, true);
  });

  viewerEl.addEventListener(
    "pointerdown",
    function () {
      if (autoPassActive) cancelAutoPass();
    },
    { capture: true },
  );

  viewerEl.addEventListener(
    "touchstart",
    function (e) {
      if (e.touches.length !== 1) return;
      touchStartX = e.touches[0].clientX;
      touchStartY = e.touches[0].clientY;
    },
    { passive: true },
  );

  viewerEl.addEventListener(
    "touchend",
    function (e) {
      if (!openLogo || e.changedTouches.length !== 1) return;
      var dx = e.changedTouches[0].clientX - touchStartX;
      var dy = e.changedTouches[0].clientY - touchStartY;
      if (Math.abs(dx) < 48 || Math.abs(dx) < Math.abs(dy) * 1.2) return;
      if (dx < 0) {
        goVariant(variantIndex + 1, true);
      } else {
        goVariant(variantIndex - 1, true);
      }
    },
    { passive: true },
  );

  document.addEventListener("keydown", function (e) {
    if (!viewerEl.classList.contains("is-open")) return;
    if (e.key === "Escape") {
      e.preventDefault();
      cancelAutoPass();
      closedViewerWithKeyboard = true;
      closeViewer();
    } else if (e.key === "ArrowLeft") {
      e.preventDefault();
      goVariant(variantIndex - 1, true);
    } else if (e.key === "ArrowRight") {
      e.preventDefault();
      goVariant(variantIndex + 1, true);
    }
  });

  modeButtons.forEach(function (btn) {
    btn.addEventListener("click", function () {
      setGridMode(btn.getAttribute("data-mode"));
    });
  });

  currentGridMode = detectInitialGridMode();
  applyStageModeAttribute();
  syncModeButtons();
  initThemeToggleSync();

  fetch(MANIFEST_URL)
    .then(function (res) {
      if (!res.ok) throw new Error("manifest");
      return res.json();
    })
    .then(function (data) {
      manifest = data;
      document.getElementById("logo-index-loading").hidden = true;
      gridEl.hidden = false;
      renderGrid();
      revealChoreography();
    })
    .catch(function () {
      document.getElementById("logo-index-loading").textContent =
        "Unable to load brand marks.";
    });
})();