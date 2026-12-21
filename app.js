(() => {
  "use strict";

  /**
   * Asymmetric inline SVG so horizontal, vertical, and combined flips are all
   * immediately distinguishable without making any external network request.
   */
  const DEFAULT_IMAGE_SVG = `
    <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 200 200">
      <rect width="200" height="200" rx="16" fill="#f8fafc" />
      <rect x="6" y="6" width="188" height="188" rx="12" fill="none" stroke="#cbd5e1" stroke-width="4" />
      <path d="M46 36 H130 V62 H74 V88 H118 V114 H74 V164 H46 Z" fill="#0f172a" />
      <circle cx="154" cy="50" r="18" fill="#ea580c" />
      <polygon points="154,142 170,168 138,168" fill="#0b5fff" />
    </svg>
  `.trim();

  const DEFAULT_IMAGE_SRC = `data:image/svg+xml;charset=utf-8,${encodeURIComponent(DEFAULT_IMAGE_SVG)}`;
  const CELL_COUNT = 4;
  const LOAD_TIMEOUT_MS = 10000;

  const MESSAGES = {
    EMPTY_URL: "Please enter an image URL before clicking Display.",
    INVALID_URL: "That does not look like a valid URL. Example: https://example.com/photo.jpg",
    UNSUPPORTED_PROTOCOL: "Only http:// and https:// image URLs are allowed.",
    LOAD_FAILED: "Could not load that image. Check that the URL points directly to an image.",
    LOAD_TIMEOUT: "The image took too long to load (10s timeout). Please try another URL.",
    INVALID_FILE: "Please choose a valid image file (PNG, JPG, GIF, WebP, SVG, etc.).",
  };

  // Single source of truth for the application state.
  const state = {
    imageSrc: DEFAULT_IMAGE_SRC,
    isExternalUrl: false,
    objectUrl: null,
    // Monotonically increasing token used to ignore results from outdated loads.
    activeRequestId: 0,
    activeTimeoutId: null,
    cells: createInitialCells(),
  };

  const gridPane = document.getElementById("grid-pane");
  const cellTemplate = document.getElementById("cell-template");
  const urlForm = document.getElementById("url-form");
  const urlInput = document.getElementById("image-url-input");
  const displayBtn = document.getElementById("display-btn");
  const uploadBtn = document.getElementById("upload-btn");
  const fileInput = document.getElementById("image-file-input");
  const resetBtn = document.getElementById("reset-btn");
  const urlError = document.getElementById("url-error");

  const cellElements = [];

  /**
   * Builds fresh unflipped state objects for all four grid cells.
   * @returns {Array<{flipX: boolean, flipY: boolean}>}
   */
  function createInitialCells() {
    return Array.from({ length: CELL_COUNT }, () => ({
      flipX: false,
      flipY: false,
    }));
  }

  /**
   * Generates the four grid cells from a single HTML <template> element.
   */
  function createGridCells() {
    const fragment = document.createDocumentFragment();

    for (let index = 0; index < CELL_COUNT; index += 1) {
      const clone = cellTemplate.content.cloneNode(true);
      const cellEl = clone.querySelector(".cell");
      const imgEl = clone.querySelector(".cell-image");
      const controlsEl = clone.querySelector(".cell-controls");
      const buttons = clone.querySelectorAll(".arrow-btn");
      const cellNumber = index + 1;

      cellEl.dataset.cell = String(index);
      imgEl.alt = `Image ${cellNumber} in the 2 by 2 flip grid`;
      controlsEl.setAttribute("aria-label", `Flip controls for image ${cellNumber}`);

      buttons.forEach((button) => {
        const action = button.dataset.action;
        button.dataset.cell = String(index);
        button.setAttribute("aria-label", `Flip image ${cellNumber} ${action}`);
      });

      cellElements.push(cellEl);
      fragment.appendChild(clone);
    }

    gridPane.appendChild(fragment);
  }

  /**
   * Toggles either the horizontal ("x") or vertical ("y") flip flag for one cell.
   * @param {number} index - Zero-based cell index (0..3).
   * @param {"x" | "y"} axis - Axis to toggle.
   */
  function toggleFlip(index, axis) {
    const cell = state.cells[index];
    if (!cell) {
      return;
    }

    if (axis === "x") {
      cell.flipX = !cell.flipX;
    } else if (axis === "y") {
      cell.flipY = !cell.flipY;
    }

    renderCell(index);
  }

  /**
   * Syncs a single cell's DOM from state: CSS scale custom properties,
   * aria-pressed states, and image source / referrer policy.
   *
   * Scale math: CSS `transform: scale(var(--flip-x), var(--flip-y))` mirrors
   * across the Y-axis when `--flip-x` is -1 (left/right flip) and across the
   * X-axis when `--flip-y` is -1 (up/down flip). Combining both (-1, -1)
   * flips along both axes without rotating the arrow controls.
   *
   * @param {number} index - Zero-based cell index (0..3).
   */
  function renderCell(index) {
    const cellEl = cellElements[index];
    const cellState = state.cells[index];
    if (!cellEl || !cellState) {
      return;
    }

    // Only --flip-x and --flip-y custom properties are ever updated via style.setProperty.
    cellEl.style.setProperty("--flip-x", cellState.flipX ? "-1" : "1");
    cellEl.style.setProperty("--flip-y", cellState.flipY ? "-1" : "1");

    const imgEl = cellEl.querySelector(".cell-image");
    if (state.isExternalUrl) {
      imgEl.setAttribute("referrerpolicy", "no-referrer");
    } else {
      imgEl.removeAttribute("referrerpolicy");
    }

    if (imgEl.getAttribute("src") !== state.imageSrc) {
      imgEl.src = state.imageSrc;
    }

    const buttons = cellEl.querySelectorAll(".arrow-btn");
    buttons.forEach((button) => {
      const action = button.dataset.action;
      const isPressed = action === "left" || action === "right" ? cellState.flipX : cellState.flipY;
      button.setAttribute("aria-pressed", String(isPressed));
    });
  }

  /**
   * Renders all four cells from state.
   */
  function renderAll() {
    for (let index = 0; index < CELL_COUNT; index += 1) {
      renderCell(index);
    }
  }

  /**
   * Validates user input and ensures only http(s) URLs are accepted.
   * @param {string} rawUrl
   * @returns {{ valid: true, href: string } | { valid: false, error: string }}
   */
  function validateImageUrl(rawUrl) {
    const trimmed = rawUrl.trim();
    if (!trimmed) {
      return { valid: false, error: MESSAGES.EMPTY_URL };
    }

    let parsed;
    try {
      parsed = new URL(trimmed);
    } catch {
      return { valid: false, error: MESSAGES.INVALID_URL };
    }

    if (parsed.protocol !== "http:" && parsed.protocol !== "https:") {
      return { valid: false, error: MESSAGES.UNSUPPORTED_PROTOCOL };
    }

    return { valid: true, href: parsed.href };
  }

  /**
   * Displays an accessible alert message and optionally marks the URL input invalid.
   * @param {string} message
   * @param {{ markInputInvalid?: boolean }} [options]
   */
  function showError(message, { markInputInvalid = true } = {}) {
    urlError.textContent = message;
    urlError.hidden = false;
    if (markInputInvalid) {
      urlInput.setAttribute("aria-invalid", "true");
      urlInput.setAttribute("aria-describedby", "url-error");
    } else {
      urlInput.removeAttribute("aria-invalid");
      urlInput.removeAttribute("aria-describedby");
    }
  }

  /**
   * Clears any visible URL error and removes invalid ARIA attributes.
   */
  function clearError() {
    urlError.textContent = "";
    urlError.hidden = true;
    urlInput.removeAttribute("aria-invalid");
    urlInput.removeAttribute("aria-describedby");
  }

  /**
   * Updates the Display button disabled state while an image request is active.
   * @param {boolean} isLoading
   */
  function setLoadingState(isLoading) {
    displayBtn.disabled = isLoading;
    displayBtn.textContent = isLoading ? "Loading..." : "Display";
  }

  /**
   * Cancels any active timeout and advances the request token so in-flight
   * Image() callbacks from superseded requests become no-ops.
   * @returns {number} New request ID.
   */
  function beginNewRequest() {
    if (state.activeTimeoutId !== null) {
      clearTimeout(state.activeTimeoutId);
      state.activeTimeoutId = null;
    }
    state.activeRequestId += 1;
    return state.activeRequestId;
  }

  /**
   * Releases any previously created blob object URL to avoid memory leaks.
   */
  function revokeActiveObjectUrl() {
    if (state.objectUrl) {
      URL.revokeObjectURL(state.objectUrl);
      state.objectUrl = null;
    }
  }

  /**
   * Commits a successfully preloaded image source to state and clears all flips.
   * @param {{ src: string, isExternalUrl: boolean, objectUrl?: string | null }} nextImage
   */
  function applyLoadedImage({ src, isExternalUrl, objectUrl = null }) {
    revokeActiveObjectUrl();
    state.imageSrc = src;
    state.isExternalUrl = isExternalUrl;
    state.objectUrl = objectUrl;
    state.cells = createInitialCells();
    renderAll();
  }

  /**
   * Preloads an image offscreen before committing it to the 2x2 grid.
   * Keeps the previous image and flip states untouched if the load fails or times out.
   * @param {{
   *   src: string,
   *   isExternalUrl: boolean,
   *   objectUrl?: string | null,
   *   errorMessage: string,
   *   markInputInvalid: boolean
   * }} options
   */
  function preloadImageSource({
    src,
    isExternalUrl,
    objectUrl = null,
    errorMessage,
    markInputInvalid,
  }) {
    const requestId = beginNewRequest();
    setLoadingState(true);

    const probe = new Image();
    if (isExternalUrl) {
      // Set referrerPolicy before src so the preload request itself omits the Referer header.
      probe.referrerPolicy = "no-referrer";
    }

    const cleanupProbe = () => {
      probe.onload = null;
      probe.onerror = null;
    };

    const revokeUnusedObjectUrl = () => {
      if (objectUrl) {
        URL.revokeObjectURL(objectUrl);
      }
    };

    state.activeTimeoutId = setTimeout(() => {
      // Guard against stale timers if a newer request or reset has already started.
      if (requestId !== state.activeRequestId) {
        revokeUnusedObjectUrl();
        return;
      }

      state.activeTimeoutId = null;
      // Advance the token and detach handlers so a late response cannot mutate state.
      state.activeRequestId += 1;
      cleanupProbe();
      probe.src = "";
      revokeUnusedObjectUrl();
      setLoadingState(false);
      showError(MESSAGES.LOAD_TIMEOUT, { markInputInvalid });
    }, LOAD_TIMEOUT_MS);

    probe.onload = () => {
      // Stale-request guard: ignore loads from earlier attempts if a newer one started.
      if (requestId !== state.activeRequestId) {
        revokeUnusedObjectUrl();
        return;
      }

      clearTimeout(state.activeTimeoutId);
      state.activeTimeoutId = null;
      cleanupProbe();

      if (probe.naturalWidth === 0) {
        revokeUnusedObjectUrl();
        setLoadingState(false);
        showError(errorMessage, { markInputInvalid });
        return;
      }

      applyLoadedImage({ src, isExternalUrl, objectUrl });
      setLoadingState(false);
    };

    probe.onerror = () => {
      // Stale-request guard: only surface errors for the most recent request.
      if (requestId !== state.activeRequestId) {
        revokeUnusedObjectUrl();
        return;
      }

      clearTimeout(state.activeTimeoutId);
      state.activeTimeoutId = null;
      cleanupProbe();
      revokeUnusedObjectUrl();
      setLoadingState(false);
      showError(errorMessage, { markInputInvalid });
    };

    probe.src = src;
  }

  /**
   * Preloads a user-provided image URL before swapping it into the 2x2 grid.
   * Keeps the previous image and flip states untouched if validation or load fails.
   * @param {string} rawUrl
   */
  function loadImage(rawUrl) {
    clearError();

    const validation = validateImageUrl(rawUrl);
    if (!validation.valid) {
      showError(validation.error, { markInputInvalid: true });
      return;
    }

    preloadImageSource({
      src: validation.href,
      isExternalUrl: true,
      errorMessage: MESSAGES.LOAD_FAILED,
      markInputInvalid: true,
    });
  }

  /**
   * Loads any user-selected, dropped, or pasted image file into the 2x2 grid.
   * @param {File | null | undefined} file
   */
  function loadFile(file) {
    if (!file) {
      return;
    }

    clearError();

    if (file.type && !file.type.startsWith("image/")) {
      showError(MESSAGES.INVALID_FILE, { markInputInvalid: false });
      return;
    }

    const objectUrl = URL.createObjectURL(file);
    preloadImageSource({
      src: objectUrl,
      isExternalUrl: false,
      objectUrl,
      errorMessage: MESSAGES.INVALID_FILE,
      markInputInvalid: false,
    });
  }

  /**
   * Restores the default asymmetric SVG image, clears all flips, and resets form state.
   */
  function resetAll() {
    beginNewRequest();
    setLoadingState(false);
    clearError();
    urlInput.value = "";
    fileInput.value = "";
    applyLoadedImage({
      src: DEFAULT_IMAGE_SRC,
      isExternalUrl: false,
    });
  }

  /**
   * Handles clicks on any of the 16 arrow buttons via event delegation on #grid-pane.
   * @param {MouseEvent} event
   */
  function handleGridClick(event) {
    const button = event.target.closest("button[data-action]");
    if (!button || !gridPane.contains(button)) {
      return;
    }

    const index = Number(button.dataset.cell);
    const action = button.dataset.action;

    if (action === "left" || action === "right") {
      toggleFlip(index, "x");
    } else if (action === "up" || action === "down") {
      toggleFlip(index, "y");
    }
  }

  function init() {
    createGridCells();
    renderAll();

    gridPane.addEventListener("click", handleGridClick);

    urlForm.addEventListener("submit", (event) => {
      event.preventDefault();
      loadImage(urlInput.value);
    });

    // Editing the URL clears any stale error and unlocks Display if a slow load was running.
    urlInput.addEventListener("input", () => {
      clearError();
      if (state.activeTimeoutId !== null) {
        beginNewRequest();
        setLoadingState(false);
      }
    });

    uploadBtn.addEventListener("click", () => {
      fileInput.click();
    });

    fileInput.addEventListener("change", () => {
      const selectedFile = fileInput.files && fileInput.files[0];
      // Reset input value so picking the same local file again still triggers change.
      fileInput.value = "";
      loadFile(selectedFile);
    });

    gridPane.addEventListener("dragenter", (event) => {
      event.preventDefault();
      gridPane.classList.add("is-drag-over");
    });

    gridPane.addEventListener("dragover", (event) => {
      event.preventDefault();
      gridPane.classList.add("is-drag-over");
    });

    gridPane.addEventListener("dragleave", (event) => {
      if (!gridPane.contains(event.relatedTarget)) {
        gridPane.classList.remove("is-drag-over");
      }
    });

    gridPane.addEventListener("drop", (event) => {
      event.preventDefault();
      gridPane.classList.remove("is-drag-over");
      const droppedFile = event.dataTransfer && event.dataTransfer.files && event.dataTransfer.files[0];
      loadFile(droppedFile);
    });

    document.addEventListener("paste", (event) => {
      const files = event.clipboardData && event.clipboardData.files;
      if (files && files.length > 0) {
        event.preventDefault();
        loadFile(files[0]);
      }
    });

    resetBtn.addEventListener("click", resetAll);
  }

  init();
})();
