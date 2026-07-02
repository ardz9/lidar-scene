# PandaSet LiDAR Scene Viewer

A full‑screen 3D viewer for real self‑driving‑car LiDAR (PandaSet). It streams 50 frames of point‑cloud + annotation data, renders points height‑colored and annotation cuboids as translucent boxes, and lets scrub and play the sequence. All on top of a memory‑aware `FrameCache` with a hard, configurable budget.

Built with React + TypeScript and three.js (via `@react-three/fiber` / `drei`), bundled by Parcel.

## Live deploy

[Live](https://lidar-scene.vercel.app/)

## Quick start

Requires Node 18+.

```bash
npm install
npm start
```

Frame data is fetched at runtime from the public PandaSet challenge bucket
(`https://static.scale.com/uploads/pandaset-challenge/frame_00.json` … `frame_49.json`) —
there are no local data files to download.

Other scripts:

```bash
npm run build      # production bundle -> dist/
npm run check      # TypeScript type-check (tsc --noEmit)
npm run test:run   # run the unit tests once (Vitest)
npm test           # tests in watch mode
```

## Configuration

**`MAX_FRAME_CACHE_MB`** — a hard cap on resident frame memory, read from the URL query string, to emulate constrained hardware.

- Default **512** MB; clamped to **[16, 4096]**.
- Set it in the URL: `http://localhost:1234/?MAX_FRAME_CACHE_MB=32`.

**Eviction demo.** Open with `?MAX_FRAME_CACHE_MB=32`, scrub forward, then jump back to frame 1: the far frame was evicted, so it re‑fetches (visible in DevTools → Network), and the timeline shows red (evicted) segments trailing the playhead. At the default cap all 50 frames stay resident and nothing evicts.

## Controls

**Mouse** (OrbitControls, with damping): **drag** orbit · **scroll** zoom · **right‑drag** pan.

**Keyboard:**

| Key | Action |
| --- | --- |
| `W` `A` `S` `D` | pan across the ground plane (relative to view) |
| `Q` / `E` | move down / up (world vertical) |
| `↑ ↓ ← →` | orbit (tilt / rotate); tilt is clamped off the poles |
| `Shift` | hold to move ~4× faster |
| `,` / `.` | step to the previous / next frame |
| `Space` | play / pause (ready‑gated ~10 Hz, loops 49 → 0) |

## Project organization

```
src/
  main.tsx                     app entry (mounts <App/>)
  App.tsx                      composes the canvas + DOM overlays
  index.html                   Parcel entry document
  three-elements.d.ts          JSX typing for the custom <heightColorMaterial> element
  data/frameSource.ts          frame URLs + FRAME_COUNT (50)
  types/pandaset.ts            shared types (FrameData, Cuboid, FrameLoader, worker protocol)

  scene/                       everything inside the R3F <Canvas>
    Viewer.tsx                 <Canvas>, OrbitControls, deselect-on-empty-click
    SceneRoot.tsx              rotates PandaSet Z-up data into three.js Y-up
    SceneContent.tsx           <PointCloud/> + <Cuboids/>
    PointCloud.tsx             one persistent buffer; swaps geometry on cache onReady
    HeightColorMaterial.tsx    shader-material wrapper
    Cuboids.tsx                translucent boxes + solid edges; hover + click-to-pin
    KeyboardCameraRig.tsx      WASD/QE/arrow camera controls layered on OrbitControls

  services/
    FrameCache.ts              the cache: prefetch window, byte ledger, LRU eviction  <- centerpiece
    FrameCacheProvider.tsx     builds the cache, reads MAX_FRAME_CACHE_MB, wires the store
    PandaSetLoader.ts          fetch + worker-pool orchestration (implements FrameLoader)

  workers/parseFrame.worker.ts off-thread JSON parse -> tight Float32Array (transferred back)
  shaders/height.*.ts          height -> Turbo colormap (GLSL)
  store/useViewerStore.ts      zustand store (frame index, cuboids, cache status, playback, selection)
  ui/                          DOM overlays: Timeline, CacheHud, InfoPanel, Tooltip, ErrorBoundary
```

## The FrameCache internals

A memory‑aware service under a hard byte budget.

- **Sliding‑window prefetch.** Around the desired frame `i` it keeps a forward‑biased window `[i‑2, i+6]`, requested nearest‑first. When the window moves, loads that fell outside it are aborted (their fetch is cancelled). Reconciliation is coalesced to one animation frame, but the *current* frame is requested immediately so the visible frame never waits on a rAF tick.
- **Byte‑level tracking.** Each entry records `byteSize` (the `Float32Array.byteLength` — the metric the cap governs) and `wireBytes` (the original JSON size — surfaced in the HUD to show the ~2× JSON → typed‑array compaction). The cache keeps running sums, updated incrementally on insert and evict.
- **Window‑pinned LRU eviction.** On every insert, if resident bytes exceed the cap, it evicts the least‑recently‑**viewed** *unpinned* frame until it fits — where "pinned" is the current window. Recency is stamped on view (a navigation), so a prefetched‑but‑never‑seen frame is evicted first. If only pinned frames remain, the cap is exceeded rather than dropping a frame the viewer needs (**pinned‑always‑wins**): the cap is hard for the *evictable tail*, and the small working set is never sacrificed. Eviction is a heap‑only drop — the displayed buffer is a separate allocation, so there is nothing to dispose and the screen never blanks.
- **Configurable cap + soft warning.** `MAX_FRAME_CACHE_MB` sets the cap; at ≥85% the HUD shows a near‑cap indicator and one `console.warn` fires per upward crossing (warn‑only — no behavior change).
- **Invariant, under test.** After every insert: resident bytes ≤ cap **or** every resident frame is pinned. The 17 Vitest cases cover this property plus LRU ordering, never‑evict‑in‑window, exact byte accounting, evicted ↔ reload transitions, abort‑on‑supersede, and the ready emit.

## Tradeoffs and deliberate cuts

- **Worker pool is not torn down on unmount / HMR.** The pool lives for the session (correct for a single‑page viewer); in dev, hot‑reload can leak workers until a refresh. A production teardown would `terminate()` on unmount.
- **Playback is strictly ready‑gated.** It never advances past a frame that is not on screen, so a persistent load failure stalls playback rather than skipping.
- **Point ceiling `MAX_POINTS = 250k`.** One pre‑allocated buffer, sized for the data (frame 0 ≈ 169k points). A frame exceeding 250k would be clipped; raising the ceiling is a one‑line change at a memory cost.

## Attribution

Point colors use the **Turbo** colormap by Anton Mikhailov (© 2019 Google LLC, Apache‑2.0), reimplemented in GLSL.

## AI assistance

This project was built with AI assistance. See [AI_USAGE.md](./AI_USAGE.md) for a component‑by‑component disclosure.