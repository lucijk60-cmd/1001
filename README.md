# DON'T LOOK BEHIND

A 3D Bangladesh survival horror Battle Royale and extraction shooter built with **Node.js**, **Express**, **WebSocket (`ws`)**, **React 19**, **Vite**, and **Three.js**.

## Architecture

- **Frontend (`src/`)**: React + TypeScript + Tailwind CSS v4 shell mounting an isolated full-viewport Three.js WebGL renderer (`BattleRoyaleEngine` and `HorrorGameEngine`).
- **3D World (`src/game/`)**: Procedural game-scale Bangladesh open world featuring 13 sectors, 10 rivers, 5 walkable bridges, Bay of Bengal shader, Padma Riverside showcase lobby, custom humanoid rigs, detailed PBR weapon models, and Web Audio synthesis.
- **Backend (`server.ts`)**: Single-port Node.js Express + WebSocket server exposing `/ws` (room sync, 15 Hz coalesced state deltas, WebRTC voice signaling, rate limiting, origin validation) and REST endpoints (`/api/health`, `/api/rooms`, `/api/leaderboard`, `/api/extraction/settle`, `/api/shop`, `/api/shop/purchase`, `/api/auth/*`).
- **Assets & GIS (`public/`, `src/game/map/`)**: Includes the rigged `public/models/feni_hero_survivor.glb` hero model, character textures, and the Feni 5 km × 5 km GIS chunk-streaming viewer (bring your own `Feni_5km.geojson` / `Feni_DEM.json`).
- **Separate C# Scaffolds (`unity/`, `godot_csharp/`)**: Preserved independently as uncompiled reference/migration projects; not executed by the browser runtime.
- **PWA / Mobile Route (`/mobile`)**: Responsive touch-first controls with dual-side firing, drag-to-aim, hold-and-release ADS, haptics, safe-area padding, installable PNG manifest icons, and service worker caching (`public/sw.js`).

See [`ARCHITECTURE.md`](./ARCHITECTURE.md) for the full verified file inventory, dependency map, WebSocket protocol, and honest status matrix.

## Scripts

```bash
# Development server (Express + WebSocket + Vite middleware on port 3000)
npm run dev

# Type check
npm run lint

# Production build & start
npm run build
npm start
```

## Environment Variables

See `.env.example` for optional configuration (`PORT`, `VITE_MP_SERVER_URL`, `APP_URL`, `GEMINI_API_KEY`). No secrets are committed to the repository.

## API & WebSocket Endpoints

| Endpoint | Method | Purpose |
| --- | --- | --- |
| `/api/health` | `GET` | Server runtime, uptime, active room and player counts |
| `/api/rooms` | `GET` | Current active multiplayer room summary |
| `/api/leaderboard` | `GET` / `POST` | Top recorded match results (validated, deduplicated, rate-limited) |
| `/api/extraction/settle` | `POST` | Single-Diamond settlement (`100%` extract / `50%` death) with `409` replay protection |
| `/api/shop` & `/api/shop/purchase` | `GET` / `POST` | Server-owned shop catalog & purchase validation |
| `/api/auth/*` | `POST` / `GET` | `register`, `login`, `me`, `logout` (`scryptSync` + bearer token) |
| `/ws` | `WS` | Real-time room membership, 15 Hz player delta sync, chat, WebRTC voice signaling, and fire events |

## Platform & Scope Notes

- This application is a **Progressive Web App (PWA)** running in desktop and mobile browsers, not a compiled native Android APK/AAB or Windows EXE.
- Connected human players in the same room sync live via `/ws` (`Solo 1`, `Duo 2`, `Squad 4`); remaining Battle Royale slots (up to 50) are filled with offline AI combatants.
- Persistence currently uses browser `localStorage` and local JSON files in `data/` rather than a production database server.
