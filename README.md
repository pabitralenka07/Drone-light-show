<div align="center">

# 🛸✨ Drone Show Portrait

**Turn any photo into a full-screen night-sky drone light show — right in your browser.**

[![Zero Dependencies](https://img.shields.io/badge/dependencies-0-brightgreen?style=flat-square)](#-tech--privacy)
[![Pure JS](https://img.shields.io/badge/HTML%20%2B%20CSS%20%2B%20JS-Vanilla-f7df1e?style=flat-square)](#-project-structure)
[![Local & Private](https://img.shields.io/badge/privacy-100%25%20local-blue?style=flat-square)](#-tech--privacy)

*Thousands of glowing drones rise behind a city skyline, swirl into a turning 3D globe, form your portrait with live blinking & hair sway, write your name in single-stroke drone letters, and burst with fireworks & synthesized Web Audio firecracker sound.* 🎆🔊

</div>

---

## 🌟 Highlights

- 🌃 **Procedural City Skyline** — Pre-rendered offscreen skyline (`96.5%` horizon) with city glow, antennas, and lit windows.
- 🧠 **Works on Any Photo** — Automatic 4-cluster k-means background removal, YCbCr skin + B&W luminance face detection, small-person auto-crop, and percentile + gamma exposure normalization.
- 🛸 **Real Drone-Footage Look** — Spatial-hashed placement (`silhouette edge` → `hex skin grid` → `hair & clothes line art` → `17×17 local-contrast facial gaps`), crisp two-tone `ctx.arc` dots, and a smooth bottom dissolve.
- 🔤 **Custom Single-Stroke Drone Font** — Crisp vector polylines for `A–Z`, `0–9`, `-`, `!`, `.`, and `♥` (up to 24 characters).
- 🌀 **Alive Portrait Motion** — Subtle breathing, wind-swaying hair strands, and natural double-blinking eyes while holding.
- 🎆 **Fireworks & Live Web Audio** — Additive-blended rockets, rings, and gold willows that avoid the face, paired with real-time synthesized whistles, thumps, rumbles, cracks, and stereo-panned crackles.
- 📸 **Instant PNG Export** — Saves a clean snapshot of the held portrait (`t = 14s`, eyes open) framed by 6 firework bursts as `<name>-drone-show.png`.

---

## ⏱️ The 27-Second Show Loop

| Time | Phase | What Happens |
| :---: | :--- | :--- |
| `0.0s – 1.2s` | 💡 **Power Up** | Drones light up in 10 rows behind the skyline |
| `1.2s – 4.0s` | 🚀 **Lift Off** | Swirl upward into a band-paired 3D Fibonacci globe |
| `4.0s – 4.8s` | 🌍 **Orbit** | Globe spins smoothly with perspective depth |
| `4.8s – 8.3s` | ✨ **Formation** | Drones fly from the globe into your portrait & name |
| `8.3s – 19.3s` | 🎭 **Hold & Live** | Portrait holds with breathing, hair sway & blinking |
| `19.3s – 22.8s` | 🌐 **Reform** | Portrait dissolves back into the turning globe |
| `22.8s – 27.0s` | 🛬 **Return** | Drones descend behind the skyline and fade out |

---

## 🚀 Quick Start

1. **Clone the repo**
   ```bash
   git clone https://github.com/pabitralenka07/Drone-light-show.git
   cd Drone-light-show
   ```
2. **Open `index.html`** — Double-click it in your file manager or open it in any modern browser (no server or build step needed).
3. **Add your photo** — Click **Choose a photo** or **drag & drop** any image onto the page.
4. **Turn on sound** — Click the 🔊 speaker icon (or press `M`) to hear the synthesized fireworks.

---

## 🎮 Controls & Shortcuts

| Action | UI / Gesture | Shortcut |
| :--- | :--- | :---: |
| 📷 **Choose photo** | Photo button / Drag & drop anywhere | `U` |
| 🔤 **Set drone name** | Name button | `N` |
| 🔁 **Replay show** | Replay button | `R` |
| 💾 **Save PNG snapshot** | Save button | `S` |
| 🔊 **Toggle sound** | Sound button | `M` |
| ⚡ **Jump to reveal** | Click or tap the sky (`t = 4.8s`) | — |

### 🔗 URL Parameters
Pre-load a name or image path right from the address bar:
```text
index.html?name=ALEX%20♥&photo=me.jpg
```

---

## 📁 Project Structure

```text
Drone-light-show/
├── index.html      # Full-screen <canvas>, welcome overlay & glass control bar
├── style.css       # Night-sky layout, glass pill UI & drag-drop styling
├── drone-show.js   # Image analysis, drone engine, 27s loop, fireworks & Web Audio
├── photo.js        # Optional embedded base64 photo (window.PHOTO_SRC)
├── README.md       # Project documentation
└── .gitignore      # Excludes OS and editor files
```

---

## 🔒 Tech & Privacy

- **100% Client-Side**: Built purely with vanilla HTML5 Canvas, CSS, and Web Audio API.
- **No Uploads, No Tracking**: Photos are read locally in memory via `FileReader` and never leave your device.
- **Self-Contained Mode**: Embed any photo directly in `photo.js` as `window.PHOTO_SRC = "data:image/jpeg;base64,...";` so `index.html` opens straight into your show when double-clicked.

---

## 💡 Tips for Best Results

- 📸 A **head-and-shoulders photo** with even lighting on the face gives the sharpest portrait.
- ✍️ Keep the drone name to **24 characters or fewer** (`A–Z`, `0–9`, `-`, `!`, `.`, `♥`).
- 📱 Works smoothly on both **desktop and mobile** viewports (`devicePixelRatio` up to `2`).
