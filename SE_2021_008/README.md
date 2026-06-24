# Lanka Guide — Local Tour & Travel Web Guide

Lanka Guide is a mobile-first Single Page Application (SPA) designed to help tourists navigate Sri Lankan travel attractions on the go. The application calculates real-time driving distances from the user's location to the attractions, supports bookmarking favorites, and provides deep-linking redirects to navigation maps.

---

## 1. Architectural Stack & Framework

To ensure optimal performance and lightweight delivery, the application is built **strictly using Native Web Technologies** without any heavy third-party frameworks (such as React, Vue, or Angular) or CSS UI libraries (like Bootstrap or Tailwind).

- **Markup:** HTML5 (semantic elements for SEO and accessibility).
- **Styling:** CSS3 Custom Properties (variables), CSS Grid, and Flexbox layouts.
- **Scripting:** Vanilla JavaScript (ES6+ Modules) for encapsulation, dynamic DOM manipulation, and state orchestration.
- **API Integration:** Asynchronous fetch requests querying OpenStreetMap's Nominatim API (for location search) and OSRM Road Routing API (for driving distances).
- **Persistence Layer:** LocalStorage API for persisting user bookmarks/favorites across device restarts.

---

## 2. Project Directory Structure

```
SE_2021_008/
├── index.html          # SPA entrypoint — semantic layout + bottom nav
├── README.md           # Documentation, setup guide, and specs
├── css/
│   └── style.css       # Mobile-first stylesheet (responsive grid, color schemes, animations)
├── js/
│   ├── app.js          # Controller — global state, event binding, UI updates
│   ├── api.js          # Mock REST Client — loads attraction cards asynchronously
│   ├── geo.js          # Geolocation & Maps — OSRM Table routing & geocoding
│   └── storage.js      # Persistence — LocalStorage favorite CRUD operations
├── data/
│   └── attractions.json# Local database of Sri Lankan attractions
└── images/
    └── [attractions]   # High-resolution offline image assets
```

---

## 3. Browser Compatibility Notes

The application uses modern ECMAScript standards (ES Modules, Fetch API, and Geolocation API) and requires a modern web browser:

| Browser | Minimum Version | Note |
| :--- | :--- | :--- |
| **Google Chrome** | 61+ | Fully Supported |
| **Microsoft Edge** | 79+ | Fully Supported |
| **Apple Safari** | 11.1+ | Fully Supported |
| **Mozilla Firefox** | 60+ | Fully Supported |
| **Mobile Browsers** | Safari iOS 11.3+ / Chrome Android 61+ | Fully Supported (Requires hardware GPS enabled) |

> [!IMPORTANT]
> **Secure Origin Policy:** Browsers restrict the HTML5 Geolocation API to secure origins. It will only execute over **HTTPS** or local loopbacks (**`localhost`** / **`127.0.0.1`**).

---

## 4. Instructions to Run on Localhost

Because ES Modules restrict file operations over the `file://` protocol due to CORS policy, this application **must be run on a local HTTP web server**.

### Option A: VS Code Live Server (Recommended)
1. Open the project folder in **VS Code**.
2. Install the **Live Server** extension (by Ritwick Dey).
3. Open `index.html`, then click the **Go Live** button in the status bar (bottom-right corner).
4. The browser will automatically open at `http://127.0.0.1:5500/index.html`.

### Option B: Python Simple HTTP Server
If you have Python installed, run the following command in your terminal from the project root directory:
```bash
python -m http.server 8080
```
Open your browser and navigate to `http://localhost:8080`.

### Option C: Node.js (npx)
If you have Node.js installed, run the following command in your terminal:
```bash
npx serve .
```
Open the browser at the local URL printed in the terminal (usually `http://localhost:3000` or `http://localhost:5000`).

---

## 5. Mobile Emulation & Testing

For the best visual layout testing:
1. Open the browser Developer Tools (**F12** or right-click -> **Inspect**).
2. Toggle the **Device Toolbar (Mobile View)**.
3. Select a mobile device template (e.g. **iPhone 12/13/14 Pro** or set width between **360px and 428px**).
