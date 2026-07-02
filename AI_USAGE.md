# AI assistance disclosure

The challenge permits AI assistance and asks for it to be disclosed. This project was built with substantial help from AI coding assistant Claude, used as a pair‑programmer under my direction. I made the architectural and product decisions and drove the sequencing; the assistant proposed varying implementations and pointed issues, and every step was verified before it landed.

## How it was used

- **Architecture and decisions** The overall shape (a worker‑pool loader, a service‑layer cache with a sliding window, the desired‑vs‑displayed frame split, a Y‑up scene with a rotated data root) came out of back‑and‑forth discussion during intial planning. I chose the tradeoffs.
- **`FrameCache` (`services/FrameCache.ts`) — heavy AI drafting, my design vision.** The eviction policy (window‑pinned LRU by view‑recency, insert‑then‑evict, heap‑only drop) and its cap were specified by me and implemented with the assistant; the 17 unit tests were written by to pin that behavior down. This is the part I understand most deeply, since it is the graded centerpiece.
- **Loader and worker (`services/PandaSetLoader.ts`, `workers/parseFrame.worker.ts`) — AI drafting.** Nearest‑first pool dispatch, abort‑on‑window‑exit, the transfer‑based worker protocol.
- **Rendering (`scene/*`)** World-dataset coordinate reconciliation proposed and Turbo GLSL colormap shader proposed by AI. I verified the coordinate handling (Z‑up → Y‑up) and the shader behavior.
- **Camera rig (`scene/KeyboardCameraRig.tsx`)** A held‑keys set applied per frame, distance‑proportional pan, spherical orbit with a clamped polar angle, layered on `OrbitControls` without breaking mouse damping.

## Verification

Nothing was accepted blind. Each change was type‑checked, the cache tests were run, and the app was build‑verified before moving on. The eviction logic in particular is covered by property‑style tests — the cap invariant is asserted after every insert.

## External references

Standard official documentation (React, `@react-three/fiber`, `drei`, three.js, Parcel, Vitest) and the **Turbo** colormap by Anton Mikhailov (© 2019 Google LLC, Apache‑2.0), reimplemented in GLSL.