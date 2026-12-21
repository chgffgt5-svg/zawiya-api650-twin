# Task Breakdown: Zawiya API 650 Realistic 3D Digital Twin (v2.0)

- [x] T001 Audit attached HTML, blueprint, and repository; report findings and obtain approval.
- [x] T002 Create Spec Kit `spec.md`, `plan.md`, and `tasks.md`.
- [x] T003 Create `src/data/types.ts` and `src/data/catalog.ts` with 100% blueprint-verified engineering data and metadata.
- [x] T004 Implement pure `src/engine/physicsEngine.ts` and verify with `src/engine/physicsEngine.test.ts` (Test Case 1, Test Case 2, 5 defects, hydrotest gate, NaN guards).
- [x] T005 Build `src/scene3d/studioEnvironment.ts` and `src/scene3d/pbrMaterials.ts` (PMREM `RoomEnvironment`, soft shadows, procedural PBR textures, WebGL recovery).
- [x] T006 Build `src/scene3d/TankYard3D.tsx` with photorealistic tank geometry, thick cutaway, refinery yard, progressive stage/course build, hydrotest fill interlock, and real Legacy vs Modern split-screen.
- [x] T007 Build `src/scene3d/WeldMacro3D.tsx` transforming the 2D weld macro drawing into an interactive 3D cutaway multi-pass steel & weld specimen with 3D physical defects and zone probing.
- [x] T008 Build preserved CSS (`src/styles/twin.css`), header, modals, NDT panel, Hydrostatic SVG chart, and all 5 Spaces (`SpaceYard3D`, `SpaceMacroNdt`, `SpaceSolver`, `SpacePassport`, `SpaceVerdict`) + `App.tsx`.
- [x] T009 Run `npm run test` and `npm run build`, package `release/Zawiya-API650-Welding-Digital-Twin.html` & `release/zawiya-api650-twin.zip`.
- [x] T010 Visually verify live app in built-in browser across all 5 spaces, stages, 3D realism, and console cleanliness; deliver Evidence Report.
