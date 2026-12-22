(function () {
  "use strict";

  const PDF_URL = "../assets/brand-guides/backspace-chiro-sydney-brand-guide.pdf";
  const PDF_JS =
    "https://cdnjs.cloudflare.com/ajax/libs/pdf.js/3.11.174/pdf.min.js";
  const PDF_WORKER =
    "https://cdnjs.cloudflare.com/ajax/libs/pdf.js/3.11.174/pdf.worker.min.js";
  const TOTAL_PAGES = 54;

  function syncSlideshowCaptions() {
    const slideshow = document.getElementById("backspace-gallery");
    if (!slideshow) return;
    const captions = slideshow.querySelector(".slideshow-captions");
    if (!captions) return;
    const slides = slideshow.querySelectorAll(".project-slide");

    function update() {
      const idx = Array.from(slides).findIndex((s) =>
        s.classList.contains("active"),
      );
      captions.querySelectorAll("p").forEach((p, i) => {
        p.classList.toggle("active", i === idx);
        p.hidden = i !== idx;
      });
    }

    slides.forEach((slide) => {
      const observer = new MutationObserver(update);
      observer.observe(slide, {
        attributes: true,
        attributeFilter: ["class"],
      });
    });
    update();
  }

  let pdfJsLoadPromise = null;
  function loadPdfJs() {
    if (window.pdfjsLib) {
      return Promise.resolve(window.pdfjsLib);
    }
    if (pdfJsLoadPromise) return pdfJsLoadPromise;
    pdfJsLoadPromise = new Promise((resolve, reject) => {
      const script = document.createElement("script");
      script.src = PDF_JS;
      script.async = true;
      script.onload = () => {
        window.pdfjsLib.GlobalWorkerOptions.workerSrc = PDF_WORKER;
        resolve(window.pdfjsLib);
      };
      script.onerror = () => reject(new Error("Failed to load PDF.js"));
      document.head.appendChild(script);
    });
    return pdfJsLoadPromise;
  }

  function initBrandGuideViewer() {
    const modal = document.getElementById("brand-guide-modal");
    const openBtn = document.getElementById("open-brand-guide");
    if (!modal || !openBtn) return;

    const canvas = modal.querySelector("canvas");
    const ctx = canvas.getContext("2d");
    const pageLabel = modal.querySelector("[data-page-label]");
    const pageInput = modal.querySelector("[data-page-input]");
    const loadingEls = modal.querySelectorAll("[data-pdf-loading]");
    const backdrop = modal.querySelector("[data-modal-backdrop]");
    const btnPrev = modal.querySelector("[data-pdf-prev]");
    const btnNext = modal.querySelector("[data-pdf-next]");
    const btnZoomIn = modal.querySelector("[data-pdf-zoom-in]");
    const btnZoomOut = modal.querySelector("[data-pdf-zoom-out]");
    const btnFit = modal.querySelector("[data-pdf-fit]");
    const btnClose = modal.querySelector("[data-pdf-close]");

    let pdfDoc = null;
    let pageNum = 1;
    let scale = 1;
    let fitMode = true;
    let renderTask = null;
    let touchStartX = 0;

    function setLoading(on) {
      loadingEls.forEach((el) => {
        el.hidden = !on;
      });
    }

    function updatePageLabel() {
      if (pageLabel) pageLabel.textContent = `${pageNum} / ${TOTAL_PAGES}`;
      if (pageInput) pageInput.value = String(pageNum);
    }

    function viewportScale(page) {
      const padding = 48;
      const maxW = window.innerWidth - padding;
      const maxH = window.innerHeight - padding - 80;
      const v1 = page.getViewport({ scale: 1 });
      return Math.min(maxW / v1.width, maxH / v1.height);
    }

    async function renderPage() {
      if (!pdfDoc) return;
      setLoading(true);
      if (renderTask) {
        try {
          renderTask.cancel();
        } catch {
          /* ignore */
        }
      }
      const page = await pdfDoc.getPage(pageNum);
      const renderScale = fitMode ? viewportScale(page) : scale;
      const viewport = page.getViewport({ scale: renderScale });
      const outputScale = window.devicePixelRatio || 1;
      canvas.width = Math.floor(viewport.width * outputScale);
      canvas.height = Math.floor(viewport.height * outputScale);
      canvas.style.width = `${viewport.width}px`;
      canvas.style.height = `${viewport.height}px`;
      ctx.setTransform(outputScale, 0, 0, outputScale, 0, 0);
      renderTask = page.render({ canvasContext: ctx, viewport });
      try {
        await renderTask.promise;
      } catch (err) {
        if (err && err.name !== "RenderingCancelledException") {
          console.error(err);
        }
      }
      updatePageLabel();
      setLoading(false);
    }

    function goPage(delta) {
      const next = pageNum + delta;
      if (next < 1 || next > TOTAL_PAGES) return;
      pageNum = next;
      renderPage();
    }

    function openModal() {
      modal.hidden = false;
      modal.focus();
      document.body.classList.add("brand-guide-modal-open");
      openBtn.setAttribute("aria-expanded", "true");
      loadPdfJs()
        .then((pdfjsLib) => {
          if (pdfDoc) {
            pageNum = 1;
            fitMode = true;
            return renderPage();
          }
          setLoading(true);
          return pdfjsLib
            .getDocument({
              url: PDF_URL,
              disableAutoFetch: true,
              disableStream: false,
            })
            .promise.then((doc) => {
              pdfDoc = doc;
              pageNum = 1;
              fitMode = true;
              return renderPage();
            });
        })
        .catch(() => setLoading(false));
    }

    function closeModal() {
      modal.hidden = true;
      document.body.classList.remove("brand-guide-modal-open");
      openBtn.setAttribute("aria-expanded", "false");
    }

    openBtn.addEventListener("click", openModal);
    btnClose?.addEventListener("click", closeModal);
    backdrop?.addEventListener("click", closeModal);

    btnPrev?.addEventListener("click", () => goPage(-1));
    btnNext?.addEventListener("click", () => goPage(1));

    btnZoomIn?.addEventListener("click", () => {
      fitMode = false;
      scale = Math.min(scale * 1.2, 4);
      renderPage();
    });
    btnZoomOut?.addEventListener("click", () => {
      fitMode = false;
      scale = Math.max(scale / 1.2, 0.4);
      renderPage();
    });
    btnFit?.addEventListener("click", () => {
      fitMode = true;
      renderPage();
    });

    pageInput?.addEventListener("change", () => {
      const n = parseInt(pageInput.value, 10);
      if (!Number.isFinite(n) || n < 1 || n > TOTAL_PAGES) {
        pageInput.value = String(pageNum);
        return;
      }
      pageNum = n;
      renderPage();
    });

    modal.addEventListener("keydown", (e) => {
      if (modal.hidden) return;
      if (e.key === "Escape") {
        e.preventDefault();
        closeModal();
      } else if (e.key === "ArrowLeft") {
        goPage(-1);
      } else if (e.key === "ArrowRight") {
        goPage(1);
      }
    });

    modal.addEventListener(
      "touchstart",
      (e) => {
        touchStartX = e.changedTouches[0].clientX;
      },
      { passive: true },
    );
    modal.addEventListener(
      "touchend",
      (e) => {
        const dx = touchStartX - e.changedTouches[0].clientX;
        if (Math.abs(dx) < 50) return;
        if (dx > 0) goPage(1);
        else goPage(-1);
      },
      { passive: true },
    );

    window.addEventListener("resize", () => {
      if (!modal.hidden && pdfDoc) renderPage();
    });
  }

  document.addEventListener("DOMContentLoaded", () => {
    syncSlideshowCaptions();
    initBrandGuideViewer();
  });
})();