# Paperboat

A storybook-illustrated **React Native (Expo) + SQLite** app where your **wishes**, **joys**, and **worries** float across a living watercolor cove — stored privately on-device in `paperboat.db`.

---

## Features

- **Real-time water & ambient sound (web)**
  - Band-clipped WebGL1 optical refractive water shader over the actual hand-painted lagoon pixels (shading only the water strip below the shoreline for ~45–50% lower fill-rate). Includes perspective wave sway, twinkling highlights strictly on bright painted sparkles, golden-hour and moon-path sheen, and up to 10 concentric refractive ripples (tap, drag-wake, drop-in, resting, and S-curve sail-away).
  - Optional procedural Web Audio API coastal soundscape — zero external audio files — featuring mood-damped stereo waves, breeze, daytime birdsong, night crickets, distant owl, star chimes, gentle water drag, breathing cues, and tactile UI SFX.
- **3 matched hand-painted sky moods**
  - Smooth `0.9s` synced crossfade across dedicated **Morning**, **Golden hour**, and **Starlight** watercolor paintings (wide and tall variants, saved in SQLite `meta`), with pixel-locked framing (zero screen shift), bespoke frosted-glass HUD tints per mood, continuously interpolated sprite/reflection relighting, fractured warm candlelight reflections beneath luminous vessels, and softly fading shore fireflies at night.
- **Natural coastal birds & shooting stars**
  - A peaceful flock of articulated 3/4-profile watercolor gulls glides across the daytime sky; tap the open sky to send up a quiet pair, or tap the Starlight sky (or linger briefly) for a delicate shooting star.
- **Smooth, tactile floating physics & motion**
  - Responsive, overlap-free, depth-staggered placement with continuous mid-phase 3-axis buoyancy (no pauses between cycles), integer-snapped GPU `translate` slot glides, wave-rippled same-phase mirrored reflections, bob-synced contact occlusion shadows, delayed splash-to-rock impulse when tapping or dragging nearby water, buoyant plop splash-ins, rising golden sparkle bursts on fulfilled wishes, curved S-wave horizon sailing with 6 wake ripples and rotating whispers, critically-damped modal springs, and directional page-turn transitions when browsing notes.
  - Background water and bird canvases ease down to ~18 fps once a frosted modal settles over the scene and honor `prefers-reduced-motion: reduce`.
- **12 hand-painted floating objects**
  - Pick any float when composing a note or tap **Change float** inside any open keepsake: **Bottle**, **Lotus**, **Paper boat**, **Star jar**, **Sailboat**, **Crane**, **Lantern**, **Seashell**, **Teacup**, **Leaf boat**, **Duckling**, and **Moon**.
- **Three note meanings**
  - **Wish** *(defaults to message bottle)* — Tap **✦ It came true!** when it happens (default bottles bloom into a glowing lotus lantern).
  - **Joy** *(defaults to lotus lantern)* — Small bright moments kept warmly on the water.
  - **Worry** *(defaults to origami paper boat)* — Optional calm breathing pause before tapping **Let it drift away** (or release straight from the composer) to watch it sail toward the horizon; tap **Bring back to cove** from the journal to restore any released note.
- **Pin, browse, edit, search, sort & export**
  - Pin favorite keepsakes to the front wave (`pinned` persists in SQLite).
  - Step through active notes with `‹` / `›` (or arrow keys), edit title/body/kind inline (body is optional), browse beyond 6 active notes via the header `‹ 1/2 ›` wave pager, and pull a random wish or joy with **✦ Surprise** (`ORDER BY RANDOM() LIMIT 1`).
  - Filter (`All`, `Wishes`, `Joys`, `Worries`, `Let go` with live counts), search, and sort (`↓ Newest` / `↑ Oldest`) the **Shoreline journal**, delete safely with inline two-step confirmation + **Undo** (and two-step **Clear all** on **Let go**), and download a plain-text backup (`paperboat-journal-YYYY-MM-DD.txt`) on web via **Export .txt**.

---

## Keyboard Shortcuts (Web)

| Key | Action |
| --- | --- |
| `N` | Open **Float a thought** composer |
| `J` | Open **Shoreline journal** |
| `M` | Cycle sky mood (`Morning` → `Golden hour` → `Starlight`) |
| `S` | Toggle ambient coastal soundscape |
| `←` / `→` | Browse previous / next active note (when reading a note) |
| `Cmd` / `Ctrl` + `Enter` | Save note (in composer or inline edit) |
| `Esc` | Close the open modal |

---

## Tech Stack & Data Storage

- **Framework**: React Native `0.86` · Expo SDK `57` · React `19` · TypeScript `6` · `react-native-web`
- **Database**: `expo-sqlite` (`paperboat.db`, local on-device on iOS/Android, WASM/OPFS on web via `'wasm'` asset extension in `metro.config.js`)
  - `notes` — `id`, `kind`, `title`, `body`, `vessel`, `pinned`, `created_at`, `fulfilled_at`, `released_at` (with automatic idempotent column migrations)
  - `meta` — key-value preferences (`seeded`, saved `mood`)
- **Graphics & Typography**: `react-native-svg`, WebGL1 + 2D Canvas (web only; gracefully bypassed on native), `@expo-google-fonts/fraunces`, `@expo-google-fonts/plus-jakarta-sans`

---

## Project Structure

```text
paperboat/
├── App.tsx              Pixel-locked cove scene, buoyancy, reflections, HUD & SQLite wiring
├── index.ts             Expo root entry point
├── app.json             Expo configuration & plugins (expo-sqlite, expo-font)
├── metro.config.js      Adds 'wasm' to assetExts for expo-sqlite on web
├── package.json         Dependencies & scripts
├── package-lock.json    Locked dependency tree
├── tsconfig.json        TypeScript configuration
├── README.md            Project documentation
├── src/
│   ├── WaterCanvas.tsx  Band-clipped WebGL1 optical refractive water shader (web)
│   ├── BirdsCanvas.tsx  Full-DPR 3/4-profile articulated gulls & shooting stars (web)
│   ├── sound.ts         Procedural Web Audio API soundscape & SFX (no-op on native)
│   ├── Atmosphere.tsx   Shore fireflies, sound bars, wish sparkles & native tap ripple
│   ├── db.ts            expo-sqlite schema, migrations, queries, pinning & prefs
│   ├── Modals.tsx       AnimatedModal, NoteModal, ComposeModal & JournalModal
│   └── theme.ts         Palette, 3 moods, canonical lighting filters, fonts & 12 vessels
└── assets/              6 matched cove paintings (wide/tall × 3 moods), 12 float PNGs & app icons
```

---

## Prerequisites & Run Locally

- **Node.js** 20+ and **npm**

```bash
# 1. Unzip and enter the project folder
unzip paperboat.zip
cd paperboat

# 2. Install dependencies
npm install

# 3. Start the development server
npm start          # Expo Go (iOS / Android)
npm run web        # Web browser (http://localhost:8081)
npm run android    # Android emulator / device
npm run ios        # iOS simulator / device

# Optional: TypeScript check
npx tsc --noEmit
```

> **Note:** On native iOS/Android, WebGL water displacement, 2D canvas birds, Web Audio soundscape, and `.txt` export gracefully no-op while preserving the painted cove backdrops, 3-axis buoyancy, haptic feedback, all 12 vessels, full SQLite persistence, and all modals.
