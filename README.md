# 🛸 Drone Show Portrait

Turn any photo into a realistic, full-screen **drone light show** right in your browser — with a turning 3D drone globe, live portrait formation, single-stroke drone lettering, additive fireworks, and synthesized Web Audio firecracker sound.

> 🔒 **100% Private & Local** — Zero frameworks, zero build steps, zero API calls. Your photo never leaves your computer.

---

## ✨ Features

- **🌃 Night City Skyline**: Procedural skyline with city glow, antennas, and lit windows pre-rendered to an offscreen canvas.
- **🧠 Smart Photo Analysis**:
  - Automatic border background removal (4-cluster k-means + flood-fill around a protected face oval)
  - YCbCr skin detection with luminance fallback for black-and-white photos
  - Auto-crop for full-body or distant subjects
  - Percentile & gamma exposure normalization so dark, bright, or low-contrast photos still read clearly
- **✨ Realistic Drone Rendering**:
  - Layered placement: silhouette edge → hex-grid skin fill → gradient-based hair & clothing line art → local-contrast facial feature gaps (eyes, brows, nostrils, smile)
  - Crisp two-tone vector dots (`ctx.arc`) with subtle bottom fade
  - Custom **single-stroke 4×6 vector drone font** (`A–Z`, `0–9`, `-`, `!`, `.`, `♥`)
- **🌀 27-Second Continuous Show**:
  - Launch spots behind the skyline → band-paired **Fibonacci sphere** → held portrait with subtle **breathing, hair sway, and blinking** → globe → return to launch
- **🎆 Fireworks & Synthesized Sound**:
  - Rockets, rings, gold willows, colored bursts, and radial flashes avoiding the portrait
  - Live **Web Audio API** firecracker synthesis (whistles, hisses, thumps, rumbles, cracks, and stereo-panned crackles)
- **📸 One-Click PNG Export**:
  - **Save** renders a clean snapshot of the held portrait (`t = 14s`, eyes open) framed by 6 firework bursts and downloads `<name>-drone-show.png`.

---

## 🚀 Quick Start

1. **Clone the repository**
   ```bash
   git clone https://github.com/pabitralenka07/Drone-light-show.git
   cd Drone-light-show
   ```
2. **Open `index.html`** directly in any modern browser (just double-click it — no server required).
3. **Choose or drop a photo** (head-and-shoulders with even lighting works best) and optionally enter a name.
4. Click the **speaker icon** (or press `M`) to enable firecracker sound!

---

## 🎮 Controls & Shortcuts

| Action | Button / Gesture | Keyboard |
| :--- | :--- | :---: |
| 📷 Choose photo | Photo icon / Drag & Drop anywhere | `U` |
| 🔤 Set drone name | Name icon | `N` |
| 🔁 Replay from start | Replay icon | `R` |
| 💾 Save PNG snapshot | Save icon | `S` |
| 🔊 Toggle sound | Sound icon | `M` |
| ⚡ Jump to portrait reveal | Click / tap the sky | — |

### 🔗 URL Parameters
You can also pre-fill the photo or name via query parameters:
```text
index.html?name=ALEX&photo=me.jpg
```

---

## 📁 Project Structure

```text
Drone-light-show/
├── index.html      # Full-screen canvas, welcome overlay & control bar
├── style.css       # Night theme, glass pill toolbar & drag-drop styling
├── drone-show.js   # Photo analysis, drone layout, 27s loop, fireworks & Web Audio
├── photo.js        # Optional embedded base64 photo (window.PHOTO_SRC)
└── .gitignore      # Excludes OS and editor files
```

---

## 💡 Tips for Best Results

- Use a **head-and-shoulders** photo with even lighting on the face.
- Keep the name under **24 characters** (`A–Z`, `0–9`, `-`, `!`, `.`, `♥`).
- Want to share a self-contained single-photo build? Embed a data URL in `photo.js`:
  ```js
  window.PHOTO_SRC = "data:image/jpeg;base64,...";
  ```
