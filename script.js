(() => {
  const AUTOPLAY_INTERVAL = 5000;
  const DRAG_THRESHOLD_PX = 50;

  const slider = document.getElementById("slider");
  const viewport = document.getElementById("sliderViewport");
  const track = document.getElementById("sliderTrack");
  const slides = Array.from(track.querySelectorAll(".slide"));
  const prevBtn = document.getElementById("prevBtn");
  const nextBtn = document.getElementById("nextBtn");
  const dotsContainer = document.getElementById("dotsContainer");
  const thumbs = Array.from(document.querySelectorAll(".thumb"));
  const counterEl = document.getElementById("slideCounter");
  const progressFill = document.getElementById("progressFill");
  const autoplayBtn = document.getElementById("autoplayBtn");
  const autoplayLabel = document.getElementById("autoplayLabel");
  const fullscreenBtn = document.getElementById("fullscreenBtn");
  const modeButtons = Array.from(document.querySelectorAll(".seg-btn"));

  let currentIndex = 0;
  let isAutoplay = true;
  let isPausedByHover = false;
  let transitionMode = "slide";
  let elapsedMs = 0;
  let lastTickTime = performance.now();
  let rafId = null;

  // Pointer drag state
  let isDragging = false;
  let dragStartX = 0;
  let dragDeltaX = 0;

  function pad(num) {
    return String(num).padStart(2, "0");
  }

  function buildDots() {
    dotsContainer.innerHTML = "";
    slides.forEach((_, idx) => {
      const dot = document.createElement("button");
      dot.type = "button";
      dot.className = idx === currentIndex ? "dot is-active" : "dot";
      dot.setAttribute("role", "tab");
      dot.setAttribute("aria-label", `Go to slide ${idx + 1}`);
      dot.setAttribute("aria-selected", String(idx === currentIndex));
      dot.addEventListener("click", () => goTo(idx));
      dotsContainer.appendChild(dot);
    });
  }

  function render() {
    const total = slides.length;
    track.style.transform = `translateX(-${currentIndex * 100}%)`;

    slides.forEach((slide, idx) => {
      const active = idx === currentIndex;
      slide.classList.toggle("is-active", active);
      slide.setAttribute("aria-hidden", String(!active));
    });

    const dots = Array.from(dotsContainer.children);
    dots.forEach((dot, idx) => {
      const active = idx === currentIndex;
      dot.classList.toggle("is-active", active);
      dot.setAttribute("aria-selected", String(active));
    });

    thumbs.forEach((thumb, idx) => {
      const active = idx === currentIndex;
      thumb.classList.toggle("is-active", active);
      if (active) {
        thumb.scrollIntoView({ behavior: "smooth", inline: "nearest", block: "nearest" });
      }
    });

    counterEl.textContent = `${pad(currentIndex + 1)} / ${pad(total)}`;
  }

  function goTo(index) {
    const total = slides.length;
    currentIndex = ((index % total) + total) % total;
    resetProgress();
    render();
  }

  function next() {
    goTo(currentIndex + 1);
  }

  function prev() {
    goTo(currentIndex - 1);
  }

  function resetProgress() {
    elapsedMs = 0;
    lastTickTime = performance.now();
    progressFill.style.width = "0%";
  }

  function toggleAutoplay(forceState) {
    isAutoplay = typeof forceState === "boolean" ? forceState : !isAutoplay;
    autoplayBtn.setAttribute("aria-pressed", String(isAutoplay));
    autoplayLabel.textContent = isAutoplay ? "Autoplay: On" : "Autoplay: Off";
    lastTickTime = performance.now();
    if (!isAutoplay) {
      progressFill.style.width = "0%";
    }
  }

  function setTransitionMode(mode) {
    transitionMode = mode;
    slider.classList.toggle("mode-fade", mode === "fade");
    modeButtons.forEach((btn) => {
      const active = btn.dataset.mode === mode;
      btn.classList.toggle("is-active", active);
      btn.setAttribute("aria-pressed", String(active));
    });
    render();
  }

  function toggleFullscreen() {
    if (!document.fullscreenElement) {
      slider.requestFullscreen?.().catch(() => {});
    } else {
      document.exitFullscreen?.().catch(() => {});
    }
  }

  function tick(now) {
    if (isAutoplay && !isPausedByHover && !isDragging && !document.hidden) {
      elapsedMs += now - lastTickTime;
      const pct = Math.min((elapsedMs / AUTOPLAY_INTERVAL) * 100, 100);
      progressFill.style.width = `${pct}%`;

      if (elapsedMs >= AUTOPLAY_INTERVAL) {
        next();
      }
    }
    lastTickTime = now;
    rafId = requestAnimationFrame(tick);
  }

  // Event listeners
  prevBtn.addEventListener("click", prev);
  nextBtn.addEventListener("click", next);
  autoplayBtn.addEventListener("click", () => toggleAutoplay());
  fullscreenBtn.addEventListener("click", toggleFullscreen);

  thumbs.forEach((thumb) => {
    thumb.addEventListener("click", () => {
      const idx = Number(thumb.dataset.index);
      if (!Number.isNaN(idx)) goTo(idx);
    });
  });

  modeButtons.forEach((btn) => {
    btn.addEventListener("click", () => setTransitionMode(btn.dataset.mode));
  });

  viewport.addEventListener("mouseenter", () => {
    isPausedByHover = true;
  });

  viewport.addEventListener("mouseleave", () => {
    isPausedByHover = false;
    lastTickTime = performance.now();
  });

  // Pointer drag / touch swipe
  viewport.addEventListener("pointerdown", (e) => {
    if (e.target.closest("button")) return;
    isDragging = true;
    dragStartX = e.clientX;
    dragDeltaX = 0;
    viewport.classList.add("is-dragging");
    viewport.setPointerCapture(e.pointerId);
  });

  viewport.addEventListener("pointermove", (e) => {
    if (!isDragging) return;
    dragDeltaX = e.clientX - dragStartX;
    if (transitionMode === "slide") {
      const width = viewport.clientWidth || 1;
      const offsetPct = (dragDeltaX / width) * 100;
      track.style.transform = `translateX(calc(-${currentIndex * 100}% + ${offsetPct}%))`;
    }
  });

  function endDrag(e) {
    if (!isDragging) return;
    isDragging = false;
    viewport.classList.remove("is-dragging");
    if (e.pointerId !== undefined && viewport.hasPointerCapture(e.pointerId)) {
      viewport.releasePointerCapture(e.pointerId);
    }

    if (dragDeltaX <= -DRAG_THRESHOLD_PX) {
      next();
    } else if (dragDeltaX >= DRAG_THRESHOLD_PX) {
      prev();
    } else {
      render();
    }
    dragDeltaX = 0;
  }

  viewport.addEventListener("pointerup", endDrag);
  viewport.addEventListener("pointercancel", endDrag);

  // Keyboard navigation
  document.addEventListener("keydown", (e) => {
    if (e.target.tagName === "INPUT" || e.target.tagName === "TEXTAREA") return;

    if (e.key === "ArrowRight") {
      e.preventDefault();
      next();
    } else if (e.key === "ArrowLeft") {
      e.preventDefault();
      prev();
    } else if (e.key === "Home") {
      e.preventDefault();
      goTo(0);
    } else if (e.key === "End") {
      e.preventDefault();
      goTo(slides.length - 1);
    } else if (e.key === " " && !e.target.closest("button")) {
      e.preventDefault();
      toggleAutoplay();
    } else if (e.key.toLowerCase() === "f") {
      e.preventDefault();
      toggleFullscreen();
    }
  });

  // Init
  buildDots();
  render();
  lastTickTime = performance.now();
  rafId = requestAnimationFrame(tick);

  window.addEventListener("beforeunload", () => {
    if (rafId) cancelAnimationFrame(rafId);
  });
})();
