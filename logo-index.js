(function () {
  const ASSET_BASE = "assets/logo-index/";
  const MANIFEST_URL = ASSET_BASE + "manifest.json";
  const AUTO_MS = 2800;
  const RESUME_AUTO_MS = 6000;

  const gridEl = document.getElementById("logo-grid");
  const viewerEl = document.getElementById("logo-viewer");
  const stageEl = document.getElementById("viewer-stage");
  const closeBtn = document.getElementById("viewer-close");
  const indicatorsEl = document.getElementById("viewer-indicators");
  const prevNav = document.getElementById("viewer-prev");
  const nextNav = document.getElementById("viewer-next");

  let manifest = null;
  let openLogo = null;
  let variantIndex = 0;
  let layers = [];
  let autoTimer = null;
  let resumeTimer = null;
  let userPausedAuto = false;
  let savedScrollY = 0;
  let touchStartX = 0;
  let touchStartY = 0;

  function variantBackground(variant) {
    return variant.bgCss || variant.bgHex;
  }

  function assetUrl(relativePath) {
    return ASSET_BASE + relativePath;
  }

  function fitLogoBox(aspectRatio) {
    const padX = Math.max(32, window.innerWidth * 0.04);
    const padTop =
      56 +
      (parseFloat(
        getComputedStyle(document.documentElement).getPropertyValue(
          "env(safe-area-inset-top)",
        ) || 0,
      ) || 0);
    const padBottom =
      72 +
      (parseFloat(
        getComputedStyle(document.documentElement).getPropertyValue(
          "env(safe-area-inset-bottom)",
        ) || 0,
      ) || 0);

    const maxW = window.innerWidth - padX * 2;
    const maxH = window.innerHeight - padTop - padBottom;
    let w = maxW;
    let h = w / aspectRatio;
    if (h > maxH) {
      h = maxH;
      w = h * aspectRatio;
    }
    return { width: w, height: h };
  }

  function applyStageSize() {
    if (!openLogo) return;
    const { width, height } = fitLogoBox(openLogo.aspectRatio);
    stageEl.style.width = width + "px";
    stageEl.style.height = height + "px";
  }

  function clearAutoTimer() {
    if (autoTimer) {
      clearInterval(autoTimer);
      autoTimer = null;
    }
    if (resumeTimer) {
      clearTimeout(resumeTimer);
      resumeTimer = null;
    }
  }

  function startAutoTimer() {
    if (userPausedAuto || !viewerEl.classList.contains("is-open")) return;
    clearAutoTimer();
    autoTimer = setInterval(function () {
      goVariant((variantIndex + 1) % 5, false);
    }, AUTO_MS);
  }

  function pauseAutoFromUser() {
    userPausedAuto = true;
    clearAutoTimer();
    resumeTimer = setTimeout(function () {
      userPausedAuto = false;
      startAutoTimer();
    }, RESUME_AUTO_MS);
  }

  function preloadLogoVariants(logo) {
    logo.variants.forEach(function (variant) {
      const img = new Image();
      img.src = assetUrl(variant.file);
    });
  }

  function renderGrid() {
    gridEl.innerHTML = "";
    manifest.logos.forEach(function (logo, index) {
      const original = logo.variants.find(function (v) {
        return v.key === "original";
      });
      const li = document.createElement("li");
      const btn = document.createElement("button");
      btn.type = "button";
      btn.className = "logo-tile";
      btn.setAttribute("aria-label", "View logo " + logo.id);
      btn.style.setProperty("--ar", String(logo.aspectRatio));

      const cell = document.createElement("div");
      cell.className = "logo-tile__cell";

      const img = document.createElement("img");
      img.className = "logo-tile__mark";
      img.src = assetUrl(original.file);
      img.alt = "";
      img.loading = index < 6 ? "eager" : "lazy";
      img.decoding = "async";

      cell.appendChild(img);
      btn.appendChild(cell);
      btn.addEventListener("click", function () {
        openViewer(logo);
      });
      li.appendChild(btn);
      gridEl.appendChild(li);
    });
  }

  function updateIndicators() {
    const dots = indicatorsEl.querySelectorAll(".logo-viewer__dot");
    dots.forEach(function (dot, i) {
      dot.classList.toggle("is-active", i === variantIndex);
      dot.setAttribute("aria-current", i === variantIndex ? "true" : "false");
    });
  }

  function goVariant(nextIndex, fromUser) {
    if (!openLogo) return;
    variantIndex = (nextIndex + 5) % 5;
    const variant = openLogo.variants[variantIndex];

    viewerEl.style.background = variantBackground(variant);
    viewerEl.setAttribute("data-ui-contrast", variant.uiContrast);

    layers.forEach(function (layer, i) {
      layer.classList.toggle("is-active", i === variantIndex);
    });

    updateIndicators();

    if (fromUser) {
      pauseAutoFromUser();
    }
  }

  function buildViewerLayers(logo) {
    stageEl.innerHTML = "";
    layers = logo.variants.map(function (variant, i) {
      const img = document.createElement("img");
      img.className = "logo-viewer__layer";
      img.src = assetUrl(variant.file);
      img.alt = "";
      img.draggable = false;
      if (i === 0) img.classList.add("is-active");
      stageEl.appendChild(img);
      return img;
    });
  }

  function buildIndicators(logo) {
    indicatorsEl.innerHTML = "";
    logo.variants.forEach(function (variant, i) {
      const btn = document.createElement("button");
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

  function openViewer(logo) {
    savedScrollY = window.scrollY;
    openLogo = logo;
    variantIndex = 0;
    userPausedAuto = false;

    preloadLogoVariants(logo);
    buildViewerLayers(logo);
    buildIndicators(logo);
    applyStageSize();

    const first = logo.variants[0];
    viewerEl.style.background = variantBackground(first);
    viewerEl.setAttribute("data-ui-contrast", first.uiContrast);

    document.body.style.overflow = "hidden";
    viewerEl.classList.add("is-open");
    viewerEl.setAttribute("aria-hidden", "false");
    closeBtn.focus({ preventScroll: true });

    startAutoTimer();
  }

  function closeViewer() {
    clearAutoTimer();
    userPausedAuto = false;
    viewerEl.classList.remove("is-open");
    viewerEl.setAttribute("aria-hidden", "true");
    document.body.style.overflow = "";
    openLogo = null;
    window.scrollTo(0, savedScrollY);
  }

  closeBtn.addEventListener("click", closeViewer);

  prevNav.addEventListener("click", function () {
    goVariant(variantIndex - 1, true);
  });
  nextNav.addEventListener("click", function () {
    goVariant(variantIndex + 1, true);
  });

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
      const dx = e.changedTouches[0].clientX - touchStartX;
      const dy = e.changedTouches[0].clientY - touchStartY;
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
      closeViewer();
    } else if (e.key === "ArrowLeft") {
      e.preventDefault();
      goVariant(variantIndex - 1, true);
    } else if (e.key === "ArrowRight") {
      e.preventDefault();
      goVariant(variantIndex + 1, true);
    }
  });

  window.addEventListener("resize", function () {
    applyStageSize();
  });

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
    })
    .catch(function () {
      document.getElementById("logo-index-loading").textContent =
        "Unable to load logo index.";
    });
})();