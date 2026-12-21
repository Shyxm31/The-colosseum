# The Colosseum

An interactive 3D architectural web experience for **Codename Colosseum — Tower E**, a 27-floor neoclassical residential landmark set within a 105-acre township in North Hinjawadi, Darumbre, Pune (*Krisala × Hiranandani Communities*).

Explore the full tower floor by floor, inspect furnished open-top 3D residence cutaways, pan around live 180° interiors, take a cinematic arrival tour, and browse project specifications and amenities—all rendered in real time in the browser.

---

## Features

- **Interactive 27-Floor Tower (`Residences`)**
  - Procedural 3D Tower E featuring warm-lit recessed windows on all four facades, twin circular colonnaded rotunda crowns, a double-height retail boulevard podium, flanking companion towers, instanced trees, reflecting pool, and misty rolling hills.
  - Per-floor hover and click hitboxes with a glowing outline highlight band and a floating architectural floor-plan preview card.
  - Expandable **`Choose a floor`** accordion grouped into **Crown residences (24–27)**, **Sky floors (19–23)**, **Typical floors (2–18)**, and **Garden units (1)** with availability status indicators (*Available*, *Reserved*, *Sold*).
  - **Day**, **Golden Hour**, and **Night** lighting modes plus a live rotating compass badge that resets camera orientation.

- **3D Dollhouse Cutaway (`Penthouse`)**
  - Open-top furnished 3D unit cutaway suspended above a misty forest canopy.
  - Instant unit switcher covering official RERA carpet layouts:
    - **4 BHK Crown** — `1,603 sq ft`
    - **3 BHK L T4** — `1,394 sq ft`
    - **3 BHK S** — `1,130 sq ft`
    - **2 BHK S Garden** — `1,124 sq ft`
  - Screen-space projected room hotspot pins (`01`–`06`) with hover popovers highlighting the room on a miniature floor-plan thumbnail.

- **Live 180° Room View Modal**
  - Interactive drag-to-pan WebGL camera positioned inside the selected room with real depth and lighting.
  - Live SVG radial compass gauge displaying the exact viewing angle (`0°–180°`).
  - Prev/next room cycling, keyboard navigation (`←`, `→`, `Esc`), and direct booking CTA.

- **Arrival Tour & Official Docket (`Arrival`)**
  - Low-angle cinematic views with clickable marker pins (**1. Grand entrance**, **2. Podium deck**, **3. Reflecting lawn**) and custom-illustrated dock cards.
  - Slide-over **Township Docket & Specs** drawer detailing connectivity timings, Tower E specifications, and 50+ ground, podium, and clubhouse amenities.

- **Private Viewing Booking Modal**
  - Select any floor (`1–27`) and residence configuration with live availability display and form validation.

---

## Tech Stack

| Layer | Technology |
| --- | --- |
| Framework | [Next.js 15](https://nextjs.org/) (App Router, static export) |
| UI Library | [React 19](https://react.dev/) & [TypeScript 5](https://www.typescriptlang.org/) |
| 3D Engine | [Three.js](https://threejs.org/), [React Three Fiber](https://r3f.docs.pmnd.rs/), [Drei](https://drei.docs.pmnd.rs/) |
| Styling | [Tailwind CSS v4](https://tailwindcss.com/) |
| Icons | [Lucide React](https://lucide.dev/) |
| Fonts | `Manrope` & `Cormorant Garamond` via `next/font/google` |
| Deployment | Static export (`out/`) configured for Cloudflare Workers / Pages, Vercel & Netlify |

---

## Getting Started

### Prerequisites

- **Node.js `>= 20`**
- **npm**

### Local Development

```bash
git clone https://github.com/Shyxm31/The-colosseum.git
cd The-colosseum
npm install
npm run dev
```

Open [http://localhost:3000](http://localhost:3000) in your browser.

### Available Scripts

| Command | Description |
| --- | --- |
| `npm run dev` | Starts the Next.js development server with Turbopack |
| `npm run build` | Builds the production app and exports static files to `out/` |
| `npm run start` | Serves the production Next.js app locally |
| `npm run lint` | Runs ESLint across the project |

---

## Project Structure

```text
├── next.config.ts                # Static export config (output: "export")
├── wrangler.jsonc                # Cloudflare Workers static assets config (./out)
├── public/                       # Static assets
└── src/
    ├── app/
    │   ├── globals.css           # Tailwind v4 theme & glassmorphic HUD styles
    │   ├── layout.tsx            # Fonts & site metadata
    │   └── page.tsx              # Main app shell, HUD, tabs, floor panel & docket
    ├── components/
    │   ├── Tower.tsx             # Procedural 27-floor Tower E, podium & township landscape
    │   ├── Scene.tsx             # Exterior Canvas, sunset sky, lighting, camera rig & arrival pins
    │   ├── CutawayScene.tsx      # Open-top 3D dollhouse cutaway & projected room hotspot pins
    │   ├── RoomLiveModal.tsx     # 180° drag-to-pan WebGL room viewer & radial compass gauge
    │   ├── MiniPlanThumb.tsx     # Dark-mode floor-plan thumbnails & arrival card illustrations
    │   ├── BookingModal.tsx      # Private viewing request dialog (all 27 floors)
    │   └── interior/
    │       ├── Shell.tsx         # Procedural walls, openings, flooring & marble textures
    │       ├── Furniture.tsx     # Procedural room furniture sets & fixtures
    │       └── materials.ts      # Shared PBR material library
    └── data/
        ├── project.ts            # Tower E hierarchy, availability, arrival stops & docket data
        ├── interiors.ts          # Exact room dimensions, openings & furniture layout definitions
        └── units.ts              # Shared types & lighting definitions
```

---

## Deployment

This app is configured as a **static export** (`output: "export"`, `images: { unoptimized: true }` in `next.config.ts`), producing a standalone `out/` folder with no server runtime required.

### Cloudflare Workers (Static Assets)
Already configured via `wrangler.jsonc` (`"assets": { "directory": "./out" }`):
- **Build command:** `npm run build`
- **Deploy command:** `npx wrangler deploy`

### Cloudflare Pages
- **Build command:** `npm run build`
- **Build output directory:** `out`

### Vercel / Netlify
- **Build command:** `npm run build`
- **Output / Publish directory:** `out` (auto-detected on Vercel)

> **Tip:** Make sure your latest local changes are committed and pushed to `origin/master` before triggering a Git-based deploy.

---

## Disclaimer

This application is an interactive architectural visualization concept built for demonstration and showcase purposes. Unit availability, pricing, visuals, and specifications are illustrative and subject to change per official developer disclosures.
