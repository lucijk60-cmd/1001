# DON'T LOOK BEHIND — Project Audit & C# Migration Report (Corrected)

## 1. Honest Environment & Compiler Reality
Verified directly against the workspace filesystem and installed tools:
- Active playable runtime: **Node.js v22.24.0 + Express + WebSocket (`ws`) + Vite 8 + React 19 + TypeScript + Three.js PWA**.
- C#/Godot/Android toolchain availability in this container:
  - `dotnet`: **NOT INSTALLED**
  - `godot` / `godot4`: **NOT INSTALLED**
  - `mono` / `mcs` / `csc`: **NOT INSTALLED**
  - `java` / `gradle` / `adb`: **NOT INSTALLED**
- **Conclusion**:
  - TypeScript/React/Three.js **cannot** execute C# directly.
  - **No `.cs` file in `/godot_csharp/` or `/unity/` has been compiled, type-checked with Roslyn, run inside Godot/Unity, or exported to an Android APK.**
  - The `/godot_csharp/` directory is an **incomplete uncompiled architectural scaffold**, not a playable Godot game.

## 2. Verified Project File Inventory
| Area | Actual Files on Disk | Language | Role | Status |
|---|---|---|---|---|
| Backend & Multiplayer | `server.ts` | TypeScript (Node.js) | Express API, WebSocket 4-player rooms, WebRTC voice relay, extraction settlement validation | Active (in-memory rooms; local JSON leaderboard) |
| Live 3D Engine | `src/game/*.ts` (23 files) + `src/game/map/*` (12 files) | TypeScript + Three.js | Bangladesh open world, Padma riverside lobby, BR combat, AI, audio, save, Feni 5km OSM map | Active |
| UI & HUD | `src/components/**/*.tsx` (24 files) + `src/App.tsx` | React 19 + TypeScript + Tailwind | Free Fire-style lobby, Custom HUD Editor, 5-tab Settings, TouchControls, Modals | Active |
| Earlier Unity Scaffold | `unity/Assets/**/*.cs` (10 files) | C# (Unity reference) | Preserved untouched (`Models/feni_hero_survivor.glb` + 7 textures included) | Uncompiled scaffold |
| Godot 4 .NET Scaffold | `godot_csharp/Scripts/**/*.cs` (9 files) | C# (.NET 8 / Godot 4.3) | Consolidated interface & system blueprint | Uncompiled scaffold |

## 3. Actual C# Files Present in `/godot_csharp/Scripts/` (9 Files)
Previous versions of this report mistakenly listed 35+ separate `.cs` filenames that do not exist on disk. The **only** `.cs` files actually present in `/godot_csharp/Scripts/` are:
1. `godot_csharp/Scripts/Core/GameInterfaces.cs`
2. `godot_csharp/Scripts/Core/GameTypes.cs`
3. `godot_csharp/Scripts/Economy/EconomySystems.cs`
4. `godot_csharp/Scripts/Player/PlayerSystems.cs`
5. `godot_csharp/Scripts/Combat/CombatSystems.cs`
6. `godot_csharp/Scripts/AI/HorrorAISystems.cs`
7. `godot_csharp/Scripts/Network/MultiplayerSystems.cs`
8. `godot_csharp/Scripts/World/WorldSystems.cs`
9. `godot_csharp/Scripts/UI/MobileHudSystems.cs`

Project config files present in `/godot_csharp/`: `project.godot`, `DontLookBehind.csproj`. No `.tscn` scene files, 3D `.glb` assets, or Android export presets are included.

## 4. What Remains Non-C# (By Technical Necessity)
- **Web/PWA runtime** (`src/`, `server.ts`, `public/manifest.json`, `public/sw.js`, `index.html`, GLSL shaders): browsers execute JavaScript/WebGL, not native C#.
- **Server-side backend** (`server.ts`): hosts `/ws` squad rooms, WebRTC signaling, leaderboard API, and `/api/extraction/settle` math/idempotency validation. (Note: persistent accounts and server-issued run records would require an external database.)

## 5. Exact Steps to Build Godot 4 .NET Externally
1. Install **Godot 4.3+ (.NET version)**, **.NET 8 SDK**, **OpenJDK 17**, and **Android SDK / Build-Tools**.
2. Open `/godot_csharp/project.godot` in Godot 4.3 .NET.
3. Run `dotnet build DontLookBehind.csproj` and resolve any missing Godot API references or project setup warnings.
4. Create `.tscn` scenes, import 3D meshes/textures, and attach the C# scripts to scene nodes (not yet authored in this scaffold).
5. Configure an Android Export Preset (`Landscape` + `Immersive Mode`) and export the APK/AAB.
