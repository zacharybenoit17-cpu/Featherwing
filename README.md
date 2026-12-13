# Featherwing — Cozy Magical Island (3D Web Prototype)

A mobile-first, offline-capable 3D cozy island life prototype built with **Three.js** (bundled locally in `lib/three.module.js`, zero build step).

## Run Locally

### Option 1: Standalone Single File (No Server Needed)
Open `featherwing-standalone.html` directly in any browser (`file://`) on desktop or mobile—everything (HTML, CSS, Three.js, and all game modules) is bundled inside that one file.

If you edit any source files in `js/`, `style.css`, or `index.html`, regenerate the standalone file with:

```bash
python3 build_standalone.py
```

### Option 2: Modular Version (Local HTTP Server)
Because `index.html` uses ES modules (`<script type="importmap">`), serve the folder over HTTP rather than opening `index.html` via `file://`:

```bash
cd /home/zachary-benoit/.gemini/antigravity/scratch/featherwing
python3 -m http.server 8080
```

Then open `http://localhost:8080` on your computer—or `http://<your-computer-ip>:8080` from your phone on the same Wi-Fi!

## Host Online Free (Static Hosting)

1. **Netlify Drop (easiest):** Go to [app.netlify.com/drop](https://app.netlify.com/drop) and drag-and-drop the `featherwing` folder. You'll get an HTTPS link immediately that works on any phone.
2. **itch.io:** Zip the contents of `featherwing` (`index.html`, `style.css`, `js/`, `lib/`), create a new HTML5 project on itch.io, upload the zip, and check **"Mobile friendly"** and **"Embed in page"**.
3. **GitHub Pages:** Push the `featherwing` folder to a GitHub repository and enable **Settings → Pages → Deploy from a branch** (`main` / root).

## Controls

Switchable anytime in **⚙️ Settings**:
- **Virtual Joystick (default):** Left thumb joystick (or `WASD` / Arrow keys), drag anywhere else to rotate/tilt camera, pinch (or scroll wheel) to zoom, right **Action** button (or `Space` / `E` / `F`) to interact.
- **Tap-to-Move:** Tap the ground, a villager, a duck, or a farm plot to walk over and interact; use on-screen camera buttons or 2-finger drag/pinch to orbit and zoom.

## Key Features Included in This Prototype

- **Character Creator & Free Wardrobe:** Customize name, body type, skin tone, eye shape/color, hairstyle/color, and outfits anytime for free at the **Wardrobe & Mirror** inside your cottage.
- **Farming & Hybridization:** Till, plant, water, and harvest crops and flowers in real time. Plant two flower colors or compatible crops side-by-side and water them to sprout **hybrids** (tracked in your **Almanac**).
- **Ducks, Coop & Pond Upgrades:** Adopt 4 duck color variants from Juniper, name them, dress them in accessories, pet/feed them for eggs & golden eggs, paint the coop for free, and upgrade the Coop (Lv 1–3) & Pond (Lv 1–3) with Old Bramble.
- **Crafting, Cooking & Decorating:** Craft 28+ items and cook 12 dishes; place furniture inside your house or outdoors on the island, rotate, pick up, and swap wallpapers & floors.
- **Economy (All 3 Methods):** Sell any goods (including crafted furniture & cooked dishes) directly to **Juniper**, drop them in the **Shipping Bin** for a 10% overnight bonus, or stock your **Saturday Market Stall**.
- **Real-Time Clock + Optional Sleep + Testing Controls:** Synced to your device clock by default. Sleep in your bed anytime to pick a wake-up time, or open **⚙️ Settings** to freely change date/time, season, weather, or trigger a **Festival** or **Market Day**.
- **Save System:** Auto-saves to device storage (`localStorage`), with **Export / Import `.json`** backups in Settings.
