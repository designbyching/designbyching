/**
 * ARCHIVED: In-card portfolio grid slideshow (index.html / portfolio.html)
 *
 * Retired when portfolio grid cards became one-tap direct links (card-direct-link).
 * This file is a reference only — it is NOT loaded by the site.
 *
 * Original location: script.js inside DOMContentLoaded (approx. Dec 2026).
 * Case study pages still use project-slideshow.js and .project-slideshow markup.
 *
 * Active script.js keeps startSlideshow/stopSlideshow for `.grid-item[data-project]`
 * only (related-project cards on case study pages). Index and portfolio grids use
 * direct `card-direct-link` anchors with no data-project attribute.
 */

document.addEventListener("DOMContentLoaded", () => {
  // Slideshow Functionality (for portfolio grid items)
  function startSlideshow(slideshow, slideSelector = ".slide") {
    if (!slideshow) {
      console.error("Slideshow element not found");
      return;
    }
    const slides = slideshow.querySelectorAll(slideSelector);
    if (slides.length === 0) {
      console.error("No slides found in slideshow");
      return;
    }

    // Initialize state
    slideshow.__slideshowState = slideshow.__slideshowState || {
      current: 0,
      intervalId: null,
      listeners: [],
      isPaused: false,
      isTransitioning: false,
    };

    let isDragging = false;
    let startX = 0;
    let startY = 0;
    let currentX = 0;
    let currentY = 0;
    const swipeThreshold = 50;

    // Show slide at index
    function showSlide(index) {
      if (slideshow.__slideshowState.isTransitioning) return;
      slideshow.__slideshowState.isTransitioning = true;

      // Normalize index
      index = ((index % slides.length) + slides.length) % slides.length;
      slides.forEach((slide) => {
        const slideImg = slide.querySelector(".slide-img");
        slide.classList.remove("active");
        if (slideImg) slideImg.classList.remove("active");
      });
      const activeSlide = slides[index];
      const activeSlideImg = activeSlide.querySelector(".slide-img");
      activeSlide.classList.add("active");
      if (activeSlideImg) activeSlideImg.classList.add("active");
      slideshow.__slideshowState.current = index;

      // Reset transition lock after CSS transition (0.5s)
      setTimeout(() => {
        slideshow.__slideshowState.isTransitioning = false;
      }, 500);

      console.log(
        "Switched to slide:",
        activeSlideImg ? activeSlideImg.src : activeSlide,
        "Index:",
        index,
      );
    }

    // Initialize first slide
    if (
      !slides[slideshow.__slideshowState.current]?.classList.contains("active")
    ) {
      showSlide(slideshow.__slideshowState.current);
    }

    // Clear interval
    function clearIntervalIfExists() {
      if (slideshow.__slideshowState.intervalId) {
        clearInterval(slideshow.__slideshowState.intervalId);
        slideshow.__slideshowState.intervalId = null;
      }
    }

    // Start auto-advance
    function startInterval() {
      clearIntervalIfExists();
      if (!slideshow.__slideshowState.isPaused) {
        const intervalId = setInterval(() => {
          showSlide(slideshow.__slideshowState.current + 1);
        }, 2000);
        slideshow.__slideshowState.intervalId = intervalId;
        console.log("Slideshow interval started");
      }
    }

    // Pause slideshow
    function pauseSlideshow() {
      clearIntervalIfExists();
      slideshow.__slideshowState.isPaused = true;
      console.log("Slideshow paused");
    }

    // Resume slideshow
    function resumeSlideshow() {
      slideshow.__slideshowState.isPaused = false;
      startInterval();
      console.log("Slideshow resumed");
    }

    // Track event listeners
    function addTrackedListener(element, event, handler) {
      element.addEventListener(event, handler);
      slideshow.__slideshowState.listeners.push({ element, event, handler });
    }

    // Prev/Next button handlers
    const prevButton = slideshow.querySelector(".slideshow-prev");
    const nextButton = slideshow.querySelector(".slideshow-next");

    const handleButtonClick = (event, direction) => {
      event.stopPropagation();
      event.preventDefault();
      if (slideshow.__slideshowState.isTransitioning) return;
      pauseSlideshow();
      const newIndex =
        slideshow.__slideshowState.current + (direction === "prev" ? -1 : 1);
      showSlide(newIndex);
      resumeSlideshow();
      console.log(`Clicked ${direction} button, new index:`, newIndex);
    };

    if (prevButton) {
      addTrackedListener(prevButton, "click", (event) =>
        handleButtonClick(event, "prev"),
      );
      addTrackedListener(prevButton, "touchstart", (event) =>
        handleButtonClick(event, "prev"),
      );
    }

    if (nextButton) {
      addTrackedListener(nextButton, "click", (event) =>
        handleButtonClick(event, "next"),
      );
      addTrackedListener(nextButton, "touchstart", (event) =>
        handleButtonClick(event, "next"),
      );
    }

    // Touch events for swipe
    const handleTouchStart = (e) => {
      startX = e.touches[0].clientX;
      startY = e.touches[0].clientY;
      isDragging = true;
      pauseSlideshow();
      console.log("Touch started on portfolio slideshow");
    };

    const handleTouchMove = (e) => {
      if (!isDragging) return;
      currentX = e.touches[0].clientX;
      currentY = e.touches[0].clientY;
      const deltaX = Math.abs(startX - currentX);
      const deltaY = Math.abs(startY - currentY);
      if (deltaX > deltaY && deltaX > 10) {
        e.preventDefault();
      }
    };

    const handleTouchEnd = () => {
      if (!isDragging) return;
      isDragging = false;
      const deltaX = startX - currentX;
      if (Math.abs(deltaX) > swipeThreshold) {
        if (deltaX > 0) {
          showSlide(slideshow.__slideshowState.current + 1);
          console.log("Swiped left on portfolio slideshow");
        } else {
          showSlide(slideshow.__slideshowState.current - 1);
          console.log("Swiped right on portfolio slideshow");
        }
      }
      resumeSlideshow();
    };

    // Mouse events for drag
    const handleMouseDown = (e) => {
      startX = e.clientX;
      pauseSlideshow();
      isDragging = true;
      slideshow.style.cursor = "grabbing";
      console.log("Mouse drag started on portfolio slideshow");
      e.preventDefault();
    };

    const handleMouseMove = (e) => {
      if (!isDragging) return;
      currentX = e.clientX;
    };

    const handleMouseUp = () => {
      if (!isDragging) return;
      isDragging = false;
      slideshow.style.cursor = "grab";
      const deltaX = startX - currentX;
      if (Math.abs(deltaX) > swipeThreshold) {
        if (deltaX > 0) {
          showSlide(slideshow.__slideshowState.current + 1);
          console.log("Dragged left on portfolio slideshow");
        } else {
          showSlide(slideshow.__slideshowState.current - 1);
          console.log("Dragged right on portfolio slideshow");
        }
      }
      resumeSlideshow();
    };

    const handleMouseLeave = () => {
      if (isDragging) {
        isDragging = false;
        slideshow.style.cursor = "grab";
        resumeSlideshow();
      }
    };

    // Add tracked listeners
    addTrackedListener(slideshow, "touchstart", handleTouchStart);
    addTrackedListener(slideshow, "touchmove", handleTouchMove);
    addTrackedListener(slideshow, "touchend", handleTouchEnd);
    addTrackedListener(slideshow, "mousedown", handleMouseDown);
    addTrackedListener(slideshow, "mousemove", handleMouseMove);
    addTrackedListener(slideshow, "mouseup", handleMouseUp);
    addTrackedListener(slideshow, "mouseleave", handleMouseLeave);

    // Set initial cursor
    slideshow.style.cursor = "grab";

    // Start the slideshow
    startInterval();
  }

  function stopSlideshow(slideshow, slideSelector = ".slide") {
    if (!slideshow) {
      console.error("Slideshow element not found");
      return;
    }
    const slides = slideshow.querySelectorAll(slideSelector);

    // Clear interval
    if (slideshow.__slideshowState?.intervalId) {
      clearInterval(slideshow.__slideshowState.intervalId);
    }

    // Remove all event listeners
    if (slideshow.__slideshowState?.listeners) {
      slideshow.__slideshowState.listeners.forEach(
        ({ element, event, handler }) => {
          element.removeEventListener(event, handler);
        },
      );
    }

    // Reset state
    slides.forEach((slide) => {
      const slideImg = slide.querySelector(".slide-img");
      slide.classList.remove("active");
      if (slideImg) slideImg.classList.remove("active");
    });
    slideshow.__slideshowState = {
      current: 0,
      intervalId: null,
      listeners: [],
      isPaused: false,
      isTransitioning: false,
    };
    console.log("Slideshow stopped and reset");
  }

  // Portfolio Toggle and Slideshow
  const gridItems = document.querySelectorAll(".grid-item");
  if (gridItems.length > 0) {
    gridItems.forEach((item) => {
      item.addEventListener("click", (event) => {
        const target = event.target;
        const link = target.closest("a");
        const isNavButton = target.closest(".slideshow-prev, .slideshow-next");
        const isCollapseToggle = target.closest(".toggle-collapse");

        console.log(
          "Grid item clicked:",
          item.dataset.project,
          "Target:",
          target.tagName,
          target.className,
        );

        if (item.classList.contains("grid-item-direct")) {
          if (link || isNavButton || isCollapseToggle) {
            event.stopPropagation();
            return;
          }
          const dest = item.getAttribute("href");
          if (dest) window.location.href = dest;
          return;
        }

        if (link || isNavButton || isCollapseToggle) {
          event.stopPropagation();
          return;
        }

        if (!item.classList.contains("expanded")) {
          const slideshow = item.querySelector(".slideshow");
          if (!slideshow) {
            console.log("No slideshow found for", item.dataset.project);
            return;
          }

          const expandToggle = item.querySelector(".toggle-expand");
          if (expandToggle) {
            expandToggle.classList.add("highlight");
            setTimeout(() => {
              expandToggle.classList.remove("highlight");
            }, 300);
          }

          // Stop slideshows for all other expanded cards
          gridItems.forEach((i) => {
            if (i !== item && i.classList.contains("expanded")) {
              const otherSlideshow = i.querySelector(".slideshow");
              if (otherSlideshow) {
                stopSlideshow(otherSlideshow, ".slide");
              }
              i.classList.remove("expanded");
            }
          });

          item.classList.add("expanded");
          console.log("Starting slideshow for", item.dataset.project);
          startSlideshow(slideshow, ".slide");
        }
      });

      const collapseToggle = item.querySelector(".toggle-collapse");
      if (collapseToggle) {
        collapseToggle.addEventListener("click", (event) => {
          event.stopPropagation();
          console.log("Collapse toggle clicked for", item.dataset.project);

          collapseToggle.classList.add("highlight");
          setTimeout(() => {
            collapseToggle.classList.remove("highlight");
          }, 300);

          const slideshow = item.querySelector(".slideshow");
          if (slideshow) {
            stopSlideshow(slideshow, ".slide");
          }
          item.classList.remove("expanded");
        });
      }
    });
  } else {
    console.warn("No grid items found");
  }

});
