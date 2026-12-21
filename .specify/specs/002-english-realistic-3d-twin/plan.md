# Implementation Plan: Zawiya API 650 Realistic 3D Digital Twin (v2.0)

## Architecture (4-Layer Dashboard Skill Model)
1. **Core & Data Layer (`src/data/`)**:
   - `types.ts`: Strict TypeScript interfaces for inputs, economics, courses, frangible joint, welding, defects, seams, PQR, cost, and modernization delta.
   - `catalog.ts`: Verified Zawiya context, source tags, honesty disclosures, standards register, products (`jet_a1`, `kerosene`), top angles, 4 steel grades with ASTM chemistry limits & representative MTR heats, 4 welding processes, weld families, 5 defect definitions, modernization rows, 7 fabrication stages, 5 defense scenarios, inspect map, and defense Q&A.
2. **Pure Calculation Layer (`src/engine/`)**:
   - `physicsEngine.ts`: Authoritative pure functions (`computeCorePhysics`, `computeModernizationDelta`, `computeChemistryCheck`, `getMinNominalThickness`, `pickCommercialPlate`). Zero DOM dependencies.
   - `physicsEngine.test.ts`: Vitest verification suite covering Test Case 1, Test Case 2, all 5 defects, `Apply Fix`, hydrotest gate interlock, and boundary/NaN guards.
3. **3D Visualization Layer (`src/scene3d/`)**:
   - `studioEnvironment.ts`: `PMREMGenerator` + `RoomEnvironment` industrial lighting, directional sun with `PCFSoftShadowMap`, hemisphere fill, warm refinery bounce, and WebGL context restoration helper.
   - `pbrMaterials.ts`: Procedural high-res CanvasTextures (brushed/mill-scale carbon steel albedo/roughness/bump, concrete ringwall, galvanized grating, weld ripple texture, macro etched steel grain, FLIR thermal color ramp).
   - `TankYard3D.tsx`: Photorealistic API 650 tank + Zawiya refinery yard, progressive 7-stage & course-by-course erection, thick-walled cutaway, staggered vertical seams, bolted flanges, manway davit, industrial spiral staircase, anchor bolts, containment bund & piping, IFR pontoons & guide poles, rippled hydrotest water, realistic stage-specific welding animation, and true Legacy vs Modern Split-Screen.
   - `WeldMacro3D.tsx`: Photorealistic interactive 3D multi-pass cutaway weld specimen (`Single-V` / `Double-V`, stacked rippled weld passes, etched macro end-face with `FZ/CGHAZ/FGHAZ/BM`, 3D physical defects, Thermal HAZ mode, and raycast zone probing).
4. **View & UI Layer (`src/components/`, `src/spaces/`, `src/styles/`)**:
   - `styles/twin.css`: Exact preserved CSS tokens & responsive layout from `Zawiya-API650-Welding-Digital-Twin.html` (Dark / Light / Blue themes, A4 print styles, reduced motion).
   - `components/AppHeader.tsx`, `components/NdtIllustrativePanel.tsx`, `components/HydrostaticProfileSvg.tsx`, `components/Modals.tsx` (`MtrPqrModal`, `CompareModal`, `RefPopover`, `DefenseDrawer`).
   - `spaces/SpaceYard3D.tsx`, `spaces/SpaceMacroNdt.tsx`, `spaces/SpaceSolver.tsx`, `spaces/SpacePassport.tsx`, `spaces/SpaceVerdict.tsx`.
   - `App.tsx`: Unified state coordinator with `Shift + D` secret defense drawer, `Escape` modal handling, and A4 print trigger.

## Verification Strategy
- `npm run test` (Vitest) for all physics benchmarks and guards.
- `npm run build` (`tsc --noEmit && vite build` with `vite-plugin-singlefile`) producing zero-error single-file HTML.
- Copy to `release/Zawiya-API650-Welding-Digital-Twin.html` and zip to `release/zawiya-api650-twin.zip`.
- Start local server and visually inspect in the built-in browser across Space 01 (stages S1–S7, cutaway, hydrotest, split-screen), Space 02 (3D weld macro + defect injection + Thermal HAZ), Space 03 (hydrostatic chart + solver), Space 04 (passport search), Space 05 (verdict), and console error check.
