# DON'T LOOK BEHIND — Source Code Architecture & Audit Index

This document maps the **actual files present in this workspace** (verified directly from source, not from older archive notes or templates).

---

## 1. Runtime Separation (Strict Boundary Rule)

This repository contains **four clearly separated areas**. They are **not** one combined executable:

| Runtime / Folder | Technology | Status in This Workspace |
| --- | --- | --- |
| **Active Web / PWA Game** (`src/`, `public/`, `index.html`) | React 19, TypeScript, Vite 8, Tailwind CSS v4, Three.js, Web Audio API | **Active & playable** — compiles and runs |
| **Authoritative Node Backend** (`server.ts`) | Node.js `v22.24.0`, Express 4, WebSocket (`ws`), `scryptSync` auth | **Active & running** on port `3000` (in-memory rooms; JSON files in `data/`) |
| **Unity C# Reference** (`unity/`) | Unity 2022.3 LTS / Unity 6 C# scripts + GLB & character textures (10 `.cs` files) | **Separate uncompiled scaffold** (no Unity/Roslyn compiler in container) |
| **Godot C# Reference** (`godot_csharp/`) | Godot 4.3 .NET / C# blueprint (9 `.cs` files, `project.godot`, `.csproj`) | **Separate uncompiled scaffold** (no `dotnet`/Godot compiler in container; no `.tscn` scenes) |

---

## 2. Verified Directory Tree & File Responsibilities

### 2.1 Root Configuration & Scripts
| File | Responsibility |
| --- | --- |
| `package.json` | Dependencies and scripts (`dev`, `start`, `build`, `preview`, `clean`, `lint`) |
| `vite.config.ts` | Vite 8 + React + Tailwind v4 plugin; copies `src/assets` into `dist/src/assets` on build |
| `tsconfig.json` | TypeScript strict config (`npm run lint` runs `tsc --noEmit`) |
| `index.html` | HTML entry, viewport-fit safe areas, OpenGraph meta, PWA manifest & font links |
| `metadata.json` | App name, description, and capability flags |
| `.env.example` | Optional env vars (`PORT`, `APP_URL`, `VITE_MP_SERVER_URL`, `GEMINI_API_KEY`) — no secrets |
| `server.ts` | Single-port Express + WebSocket (`/ws`) backend, auth, shop, leaderboard, extraction settlement |
| `scripts/build_hero_glb.py` | Offline Blender/Python script that generated `feni_hero_survivor.glb` |

> **Note on absent paths from older archive notes:** `scripts/fetch-feni.ts`, `npm run fetch:feni`, `src/game/feni/*`, `src/game/mapAdapter.ts`, `src/components/SquadLobbyPanel.tsx`, `src/components/FeniMapModal.tsx`, and `src/components/FeniMapPanel.tsx` do **not** exist in this workspace. Feni GIS lives in `src/game/map/` and is opened via `src/components/FeniOsmModal.tsx`.

### 2.2 React Shell & Hooks (`src/`)
| File | Responsibility |
| --- | --- |
| `src/main.tsx` | React root mount & service worker registration |
| `src/index.css` | Tailwind CSS v4 import, unified charcoal/steel/blood-red tokens, z-index layers |
| `src/App.tsx` | Top-level state machine (`menu`, `playing`, `paused`, `summary`), engine mounting, WebSocket client wiring, WebRTC voice chat relay, 2.5s `ELIMINATED` auto-return flow |
| `src/hooks/usePWAInstall.ts` | `beforeinstallprompt` & iOS install guide state |

### 2.3 Active UI Components (`src/components/` — all 24 files referenced)
- **Lobby & Shell**: `SplashScreen.tsx`, `FreeFireLobbyOverlay.tsx`, `ui/HorrorUI.tsx`
- **Match & Gameplay HUD**: `ShooterHud.tsx` (BR HUD + SVG optical reticles `Red Dot`/`Holo`/`2x`/`4x`/`8x`), `GameHud.tsx` (Hospital Chapter 1 HUD), `TouchControls.tsx` (virtual joystick, drag-to-aim, hold-and-release ADS, dual fire), `CustomHudEditor.tsx`
- **Progression & Meta Modals**: `ModeSelectModal.tsx`, `CharacterModal.tsx`, `InventoryModal.tsx`, `LoadoutModal.tsx`, `ShopModal.tsx`, `ProfileModal.tsx`, `FreeFireMetaModal.tsx`, `AccountModal.tsx`, `SocialModal.tsx`, `MultiplayerModal.tsx`
- **Maps & Summaries**: `BrMapModal.tsx`, `MapModal.tsx`, `FeniOsmModal.tsx`, `MatchSummaryModal.tsx`, `RunSummaryModal.tsx`, `SettingsModal.tsx`, `CreditsModal.tsx`

### 2.4 Active Three.js Game Systems (`src/game/`)
| File | Responsibility |
| --- | --- |
| `brEngine.ts` | Primary 3D Battle Royale / Ghost Hunt / Boss Survival / Training engine (200 HP parity, 50-slot cap, optical ADS zoom, local-height headshots, distance falloff, autoPickup, aimAssist, tracked Training timers) |
| `engine.ts` | Legacy **Chapter 1: The Abandoned Hospital** stealth & Diamond extraction engine (`patrol`/`search`/`chase`/`stunned` Ghost AI + `The Watcher` gaze mechanic) |
| `battleRoyaleMap.ts` | Bangladesh open-world layout, cover spots, loot & fixed predefined monster spawns |
| `bangladeshGeo.ts` | Bangladesh outline, 13 district anchors, 10 rivers, 5 walkable bridges, terrain height queries |
| `hospitalMap.ts` | Chapter 1 hospital rooms, locked wings, secret partitions, extraction point |
| `lobbyScene.ts` | Padma riverside 3D lobby showcase & 4-slot real-player podium projection |
| `humanoidRig.ts` & `heroGlbPipeline.ts` | Rigged humanoid construction, GLB loading (`feni_hero_survivor.glb`), 11-state procedural animation, outfits |
| `characters.ts` | 4 playable characters (`vex`, `mara`, `kael`, `dante`) with skills and unlock costs |
| `weapons.ts` & `weaponModels.ts` | 10 weapons, attachments, `getOpticForWeapon`, `getDistanceFalloff`, `MAX_ORDINARY_FIREARM_HIT_ON_PLAYER` (190), PBR weapon meshes |
| `models.ts` | Enemy monster rigs, Diamond, Ghost Core, loot, and airdrop meshes |
| `textures.ts`, `worldMaterials.ts`, `vegetation.ts`, `waterAndSky.ts` | Procedural PBR textures, foliage, dynamic weather/day-night sky dome & river shader |
| `audio.ts` | Procedural Web Audio synthesizer (gunshots, footsteps, horror drones, hit/kill markers) |
| `multiplayer.ts` | Browser WebSocket client & REST helper (`submitLeaderboardEntry`, room/voice protocol types) |
| `saveSystem.ts` | `localStorage` persistence, schema sanitizer, idempotent run/match settlement (`settledRunIds`), Diamond 100%/50% rule, Ghost Core upgrades, RP/daily meta |
| `freeFireMeta.ts` | Ranked RP tiers, Horror Pass tiers, daily missions, check-in streak, crate spin logic |
| `constants.ts` | Upgrade table (`200 + lvl * 20 HP`), ranks, cursed regions (1 playable + 9 planned), game modes, default settings |
| `hudLayout.ts` & `types.ts` | 3-slot Custom HUD profiles & shared TypeScript interfaces |

### 2.5 Feni 5 km × 5 km GIS Module (`src/game/map/`)
12 files: `FeniMap.jsx`, `FeniMap.d.ts`, `feniConfig.js`, `geoCoord.js`, `geojsonLoader.js`, `demLoader.js`, `terrainWater.js`, `roadGenerator.js`, `buildingGenerator.js`, `vegetationHorror.js`, `mapCollision.js`, `materials.js`.
- **Important Data Status**: `public/maps/` contains only `README.txt`. Neither `Feni_5km.geojson` nor `Feni_DEM.json` is bundled in this repository; users must supply real OpenStreetMap GeoJSON / DEM files (or upload them inside the in-game Feni GIS modal) for real-world geometry. No fake buildings or roads are fabricated when datasets are absent.

### 2.6 Public & Generated Assets (`public/` & `src/assets/`)
- `public/models/feni_hero_survivor.glb` (~683 KB rigged GLB hero model)
- `public/assets/characters/*.png` (7 albedo/UV projection textures)
- `public/assets/aistudio/*` (16 user/reference images)
- `src/assets/images/*.jpg` (4 mode preview images, copied to `dist/src/assets` by `vite.config.ts`)
- `public/downloads/dlb_unity_hero_package.zip` (exported Unity hero package)
- `public/manifest.json`, `public/sw.js` (`dlb-horror-v3`), PWA PNG icons (`192`, `512`, `maskable`, `apple-touch-icon`, `icon.svg`)

### 2.7 Separate C# Scaffolds (`unity/` & `godot_csharp/`)
- **`unity/Assets/` (10 `.cs` files)**: `Core/GameTypes.cs`, `Core/GraphicsAndSettingsManager.cs`, `World/BangladeshWorldBuilder.cs`, `Lobby/SquadLobbyPodium.cs`, `Player/SurvivorController.cs`, `Player/HeroCharacterAnimator.cs`, `Player/HeroOutfitBuilder.cs`, `AI/HorrorEnemyAI.cs`, `Network/SquadNetworkClient.cs`, `Editor/HeroCharacterSetupWizard.cs` + GLB + 7 textures.
- **`godot_csharp/` (9 `.cs` files)**: `project.godot`, `DontLookBehind.csproj`, `MIGRATION_REPORT.md`, `Scripts/Core/{GameTypes,GameInterfaces}.cs`, `Scripts/Economy/EconomySystems.cs`, `Scripts/Player/PlayerSystems.cs`, `Scripts/Combat/CombatSystems.cs`, `Scripts/AI/HorrorAISystems.cs`, `Scripts/Network/MultiplayerSystems.cs`, `Scripts/World/WorldSystems.cs`, `Scripts/UI/MobileHudSystems.cs`.

---

## 3. Backend REST API & WebSocket Protocol (`server.ts`)

| Endpoint | Method | Purpose & Safeguards |
| --- | --- | --- |
| `/api/health` | `GET` | Runtime version, uptime, active room/player summary |
| `/api/rooms` | `GET` | Active room summary |
| `/api/leaderboard` | `GET` | Top 25 recorded match entries |
| `/api/leaderboard` | `POST` | Origin check, rate limit (6/min/IP), duplicate `matchId` guard, sanitized payload |
| `/api/extraction/settle` | `POST` | Enforces single-Diamond rule (`100%` extract / `50%` death / `0%` uncollected), separate Ghost Cores, replay guard (`409` persisted in `data/settlements.json`), optional `Authorization: Bearer` atomic server wallet credit |
| `/api/shop` | `GET` | Server-owned shop catalog (6 items) |
| `/api/wallet` | `GET` | Auth-required authoritative wallet ledger (`diamonds`, `ghostCores`, `ownedTitles`, `ownedDyes`, `inventory`, last 20 transactions) |
| `/api/shop/purchase` | `POST` | Origin check, `Authorization: Bearer` required (`401` if guest), completely ignores client-sent balance/price, atomic debit + reward + transaction log, duplicate `purchaseId` (`409` persisted) & duplicate `title`/`dye` (`409`) |
| `/api/auth/register` | `POST` | `scryptSync` hashed passwords + server wallet init (`data/accounts.json`), 24h in-memory bearer token |
| `/api/auth/login` | `POST` | Dummy-salt scrypt + timing-safe comparison, 24h in-memory bearer token |
| `/api/auth/me` | `GET` | Verifies active bearer token (returns public profile + wallet) |
| `/api/auth/logout` | `POST` | Revokes active bearer token |
| `/ws` | `WS` | Room lifecycle, 15 Hz delta sync, 15s reconnect grace, WebRTC signaling, authoritative combat/loot/revive/match:end |

### Complete Supported WebSocket Protocol (`/ws`)

| Client → Server | Payload | Server Validation & Broadcast |
| --- | --- | --- |
| `room:create` | `{ mode, playerName, characterId, maxPlayers? }` | Creates Solo(1)/Duo(2)/Squad(4) room; emits `room:init` (with `reconnectToken`) + `room:update` |
| `room:join` | `{ roomCode?, roomId?, playerName, characterId }` | Validates capacity; emits `room:init` + `room:update` |
| `room:matchmake` | `{ mode, playerName, characterId }` | Joins open human room or creates one; emits `room:init` + `room:update` |
| `room:reconnect` | `{ roomId, reconnectToken }` | Restores disconnected player slot inside 15s grace window |
| `auth:hello` / `queue:join` | `{ mode, roomId?, playerName?, characterId? }` | Joins/creates room and syncs position |
| `queue:leave` | `{}` | Immediate departure (no reconnect slot) |
| `room:ready` | `{ ready }` | Updates readiness; broadcasts `room:update` |
| `room:mode` | `{ mode, maxPlayers? }` | Host-only, pre-match, refuses shrinking below connected humans |
| `room:character` | `{ characterId, playerName? }` | Broadcasts `room:update` |
| `room:start` | `{}` | Host-only; spawns room loot + **single Diamond**; broadcasts `match:start` |
| `room:chat` | `{ text }` | Sanitized, max 180 chars; broadcasts `room:chat` |
| `rtc:signal` | `{ targetPlayerId, signal }` | Rate-limited (15/s), max 8 KB; relays peer-to-peer WebRTC signaling |
| `input:move` | `{ x, y, z, yaw, crouch, sprint, ads, weaponId? }` | Position clamped; server owns HP/alive/armor; coalesced into 15 Hz `state:delta` |
| `combat:fire` | `{ weaponId, origin, dir, targetId?, headshot? }` | Server weapon damage table, falloff, range, anti-one-shot cap (`<=190`), Duo/Squad downed state; emits `combat:fire`, `combat:hit`, `combat:elim` |
| `combat:reload` | `{ weaponId }` | Alive/not-downed + cooldown check; broadcasts `combat:reload` with server `durationMs` |
| `combat:grenade` | `{ origin, velocity }` | Server grenade inventory check, origin <=4m of player, speed cap `<=32`, 2.4s fuse; emits `combat:grenade`, `combat:grenade:explode`, `combat:hit`, `combat:elim` |
| `loot:pickup` | `{ lootId }` | Alive/not-downed, distance `<=12m`, idempotent `pickedUpBy` check (`LOOT_ALREADY_TAKEN`); broadcasts `loot:picked` |
| `squad:revive` | `{ targetId }` | Same team, target `downed`, distance `<=6m`; restores `45%` max HP; broadcasts `squad:revive` |
| `match:end` | `{}` | Host-only or automatic last-team-standing; idempotent (`room.inMatch`); broadcasts `match:end` with sorted placements (`isHuman: true`) |

---

## 4. Implementation Status Matrix (Honest Audit)

| Area | Status | Notes |
| --- | --- | --- |
| React + Three.js playable web game & PWA | **Implemented & Tested** | `tsc --noEmit` PASS, `vite build` PASS, live server running |
| Server-authoritative shop wallet, auth TTL & replay guard | **Implemented & Tested** | Client `balance` completely removed; `401` guest guard, `409` replay/duplicate guard, tokens kept in JS memory only |
| Complete WS protocol (`reload`, `grenade`, `loot:pickup`, `revive`, `hit`, `elim`, `match:end`, `reconnect`) | **Implemented & Tested** | Verified live via Node multi-client WebSocket test suite |
| 200 HP parity, anti-one-shot balance, distance falloff, ghost TTK | **Implemented & Tested** | Shared between `src/game/weapons.ts` and `SERVER_WEAPON_SPECS` in `server.ts` |
| Optical ADS (`Red Dot`/`Holo`/`2x`/`4x`/`8x`) & scope-only reticles | **Implemented & Tested** | Verified via Node optic test & TS/Vite build |
| Death 2.5s `ELIMINATED` overlay & auto-return to Lobby | **Implemented (build verified)** | Manual visual playtest recommended in browser |
| Single-Diamond 100%/50% rule + Ghost Core separation | **Implemented & Tested** | Verified live against `/api/extraction/settle` with atomic wallet credit |
| Solo (1) / Duo (2) / Squad (4) real-player rooms + WS sync | **Implemented & Tested** | Clearly labels `isHuman: true` on server placements |
| Chapter 1 (`The Abandoned Hospital`) | **Implemented & Preserved** | Intact inside `engine.ts` + `hospitalMap.ts` |
| Feni 5×5 km GIS streaming viewer (`src/game/map/`) | **Partially Implemented** | Viewer works; blocked on external `Feni_5km.geojson` / `Feni_DEM.json` |
| 50-player live human online matchmaking | **Not Implemented** | BR uses 50 slots filled with offline AI bots beyond connected room humans |
| Full clue/investigation gameplay & Black Hollow Village chapter | **Not Implemented** | Currently only collectible item entries & 9 locked roadmap chapters |
| Production database (PostgreSQL / Firestore) & Admin panel | **Not Implemented** | Uses atomic local JSON files in `data/` (tmp+rename) |
| Native Android APK/AAB & Windows EXE builds | **Blocked / Not Built** | Web/PWA only; no Capacitor/Electron/Unity/Godot/Android SDK installed in container |
| Physical Android device & 50-human load tests | **Not Tested** | Container has desktop headless tooling only |

---

## 5. Run Commands & Security/Performance Notes

```bash
npm run dev      # Express + WebSocket + Vite dev server on port 3000
npm run lint     # TypeScript check (tsc --noEmit)
npm run build    # Production Vite build (outputs dist/)
npm start        # Production server (node server.ts)
```

- **Security notes**: `server.ts` enforces `trust proxy`, origin checks, IP rate limits, payload caps (`16 KB` WS), `scryptSync` + dummy-salt timing protection, 24h in-memory bearer tokens (zero `localStorage` token storage), persisted replay protection (`matchIds`, `runIds`, `purchaseIds`), and server-owned wallet debits/credits. Local JSON persistence (`data/*.json`) should be migrated to PostgreSQL/Firestore before multi-instance production scaling.
- **Performance notes**: Mobile presets (`Mobile Recommended` / `Battery Saver`), `fpsCap`, `renderResolution` (0.6–1.0), `shadowQuality`, lobby bot guard, bot distance culling (`<115m`), 15 Hz coalesced WS delta ticks, room timer cleanup, and tracked Training respawn timers are active.
