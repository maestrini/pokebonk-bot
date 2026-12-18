# 📱 PokéBonk Auto-Bot on Android & iOS

Run the PokéBonk Bot directly on your phone or tablet with **zero maintenance** and **automatic updates from GitHub `main`**.

---

## 🤖 Android — Option 1: 1-Tap Full-Bot APK _(Easiest · Full Desktop Bot + Planner!)_

The native Android WebView wrapper (`android/`) runs **100% of the full desktop bot** (`src/01-core.js`..`src/08-bootstrap.js` + 5-tab `🏆 Planner` + Quake `1.70×` B-hop + Visual Movement Trainer + all 13 hooks via `shouldInterceptRequest`) and **auto-updates from `main` every time you open the app** — install once, never reinstall!

1. Download the auto-built APK from GitHub Releases:
   👉 **[Download PokeBonk-Bot-Android.apk](https://github.com/maestrini/pokebonk-bot/releases/download/android-latest/PokeBonk-Bot-Android.apk)**
   _(Automatically built by `.github/workflows/android-apk.yml` on push — zero Android Studio required.)_
2. Tap the downloaded `.apk` to install (allow "Install unknown apps" once if prompted).
3. Open **PokéBonk Bot** — it launches `pokebonk.com` fullscreen with Wake Lock, persistent login, and the full bot automatically loaded!

---

## ⚡ Userscript 1-Tap Direct Install Link (Android Browser / iOS Safari)

Tap this link from any userscript-enabled browser (Desktop Chrome/Firefox, Android Firefox/Lemur, or iOS Safari) to run the **Full Bot + Planner with all 13 engine hooks** via ES-module `importmap` patching — auto-updates live from `src/` on GitHub `main`, with automatic fallback to the no-hook AFK helper if a browser blocks module interception:

👉 **[Install PokéBonk Full Bot Userscript (v3.0.5)](https://raw.githubusercontent.com/maestrini/pokebonk-bot/main/web-userscript/pokebonk-afk.user.js)**

> **Chrome / Edge (Tampermonkey 5+):** Make sure **Allow User Scripts** (and/or **Developer Mode**) is enabled in `chrome://extensions` → Tampermonkey → Details, otherwise Chrome blocks userscripts from running on `pokebonk.com`.

---

## 🤖 Android — Option 2: Browser Userscript (30 seconds)

1. Install **Firefox** (from Play Store) or **Lemur Browser**.
2. In Firefox: tap **⋮ → Extensions → Tampermonkey** (or **Violentmonkey**) → **Add**.
3. Tap the **[1-Tap Install Link](https://raw.githubusercontent.com/maestrini/pokebonk-bot/main/web-userscript/pokebonk-afk.user.js)** above and press **Install**.
4. Open **[pokebonk.com](https://pokebonk.com)** — the floating **`▶ AFK | 💰 Farm | ⚙`** thumb pill appears in the bottom corner!

---

## 🍎 iOS / iPadOS Setup (Recommended — 30 seconds)

1. Install the free, open-source **[Userscripts](https://apps.apple.com/app/userscripts/id1463298887)** (or **Stay for Safari**) from the App Store.
2. Open **iOS Settings → Safari → Extensions → Userscripts → Turn ON** (allow on `pokebonk.com`).
3. Open Safari, tap the **[1-Tap Install Link](https://raw.githubusercontent.com/maestrini/pokebonk-bot/main/web-userscript/pokebonk-afk.user.js)**, tap the Userscripts extension icon, and choose **Install**.
4. Open **[pokebonk.com](https://pokebonk.com)** in Safari — the floating thumb pill appears automatically!

---

## 🔖 Zero-App Bookmarklet (Works in Stock Safari / Chrome — No Extensions)

If you don't want to install any extension or app, save a bookmark with this exact URL and tap it while on `pokebonk.com`:

```javascript
javascript: (function () {
  fetch(
    "https://raw.githubusercontent.com/maestrini/pokebonk-bot/main/web-userscript/pokebonk-afk.user.js",
  )
    .then(function (r) {
      return r.text();
    })
    .then(function (t) {
      var s = document.createElement("script");
      s.textContent = t;
      document.head.appendChild(s);
    });
})();
```

> **Tip:** On iPhone Safari, bookmark any page, tap **Bookmarks → Edit**, rename it to **`PokéBonk Bot`**, and replace the URL with the snippet above. Then open `pokebonk.com` and tap the bookmark!

---

## 🎮 Mobile Controls & Features

- **Draggable Thumb Pill (`▶ AFK` · `⚡ SR / 💰 Farm` · `⚙`)**:
  - Starts minimized to the compact floating pill on phones so it never blocks the game.
  - **Drag** the pill anywhere out of the way of PokéBonk's virtual joystick (position is saved).
  - Tap **`▶ AFK`** to start/stop; tap **`⚡ SR` / `💰 Farm`** to switch between Speedrun and Farm in 1 tap; tap **`⚙`** to open the full panel.
- **1-Tap Mobile Quick Presets** (top of panel):
  - **`⚡ Speed`**: Speedrun mode + Bonk B-hop + 0 Boss Seals + Boss/Rift Ult spam.
  - **`💰 Farm`**: Balanced looting + Bonk B-hop + Auto-Orbs (`B`) + Auto-release held level-ups (`L`).
  - **`✨ Shiny`**: Catch & Shiny goal + Shiny zone priority + Hunt ON.
  - **`🌙 Safe`**: Conservative `40%` flee HP + Auto-Restart + Auto-Reconnect + Screen Wake Lock.
- **Visual Movement Trainer (`🏃`)**: Tap **`🏃`** in the panel header to toggle live **`▲W ◀A ▼S D▶` + `⇧` + `␣`** input indicators.
- **Screen Wake Lock + Keep-Alive**: Automatically keeps your phone screen awake while AFK is active and releases the lock as soon as you stop it.
