# 🔄 FlipImage — 2×2 CSS Transform Grid

A lightweight, zero-dependency vanilla web app that displays any image in a responsive **2×2 grid**, letting you independently flip each tile **horizontally** or **vertically** using CSS custom properties and transforms. ✨

![FlipImage 2x2 Grid Preview](./assets/preview.png)

---

## ✨ Features

- 🧩 **Independent 2×2 Tile Controls** — Each of the 4 cells has dedicated `↑`, `↓`, `←`, `→` arrow buttons arranged around a square image stage.
- ⚡ **Pure CSS Transforms** — Flips images smoothly (`180ms` transition) by updating `--flip-x` and `--flip-y` CSS custom properties with `transform: scale(var(--flip-x), var(--flip-y))`, keeping arrow controls fixed and readable.
- 🌐 **Load from URL** — Paste any `http://` or `https://` image URL and click **Display** (with offscreen preloading, 10-second timeout handling, and `referrerpolicy="no-referrer"`).
- 📁 **Local File Upload, Drag & Drop, & Paste** — Upload any `image/*` file via the **Upload** button, drag and drop directly onto the grid, or paste an image from your clipboard (`Ctrl+V` / `Cmd+V`).
- 🛡️ **Safe State Updates** — If a new URL or file fails to load or times out, the current image and flip states stay intact.
- 🎨 **Built-in Asymmetric Default SVG** — Loads immediately offline with an asymmetric inline SVG (`F` + circle + triangle) so every horizontal, vertical, and combined flip is easy to spot.
- ♿ **Accessible & Responsive** — Mobile-first layout (`320px+`), `44×44px` touch targets, `aria-pressed` state tracking, `aria-invalid` / `role="alert"` error feedback, visible `:focus-visible` outlines, and `prefers-reduced-motion` support.
- 🔄 **One-Click Reset** — Restore the default SVG, clear all tile flips, and reset the input fields anytime with **Reset**.

---

## 🚀 Getting Started

No build tools, package managers, or backend required!

### 1. Clone the repository

```bash
git clone https://github.com/pabitralenka07/Flip-image-grid.git
cd Flip-image-grid
```

### 2. Run locally

Open `index.html` directly in your browser, or serve it with any static file server:

```bash
# Using Python
python3 -m http.server 8080

# Or using Node.js
npx serve .
```

Then visit `http://localhost:8080`.

---

## 🎮 How to Use

1. **Choose an image** using any of these methods:
   - 🔗 Enter an `http://` or `https://` image URL and click **Display**.
   - 📤 Click **Upload** to pick an image from your device.
   - 🖱️ Drag and drop an image file onto the 2×2 grid.
   - 📋 Paste an image directly from your clipboard.
2. **Flip individual tiles** using the compass arrow buttons around each cell:
   - `←` / `→` toggles horizontal mirroring (`--flip-x`).
   - `↑` / `↓` toggles vertical mirroring (`--flip-y`).
3. **Reset** at any time by clicking **Reset** to restore the default asymmetric SVG and unflipped grid.

---

## 📁 Project Structure

```text
Flip-image-grid/
├── index.html          # Semantic markup & reusable <template> for the 4 grid cells
├── styles.css          # Mobile-first CSS Grid layout, 44px compass controls & transforms
├── app.js              # Vanilla JS state management, URL/file preloading & event delegation
├── assets/
│   └── preview.png     # App preview screenshot
└── README.md           # Project documentation
```

---

## 🛠️ Tech Stack

- **HTML5** — `<template>`-driven 2×2 grid markup & accessible ARIA attributes
- **CSS3** — CSS Grid, Custom Properties (`--flip-x`, `--flip-y`), `aspect-ratio`, `scale()` transforms
- **Vanilla JavaScript (ES6+)** — Zero dependencies, `URL.createObjectURL` cleanup, stale-request guards, and delegated click handling
