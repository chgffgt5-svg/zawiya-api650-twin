# Execution Tasks — 001: Zawiya Refinery API 650 & ASME IX Digital Twin

**Plan Reference:** [plan.md](./plan.md)  
**Spec Reference:** [spec.md](./spec.md) (`v2.0.0 — Final Spec Lock`)  
**Execution Rule:** Execute **one task at a time**, verify its acceptance criteria before advancing, and report an Evidence Report after each task.

---

- [x] **`T01` — Project Scaffold, Reference Data & Pure Physics Engine (`Vitest`)**
  - **Scope:** Initialize `package.json`, `tsconfig.json`, `vite.config.ts` (`vite-plugin-singlefile`), `index.html` (`dir="rtl" lang="ar"`, zero external links). Create `src/data/` (`types.ts`, `standardsData.ts`, `steelMtrData.ts`, `weldingData.ts`, `economicDefaults.ts`, `deepDiveTopics.ts`, `defenseScenarios.ts`) and `src/engine/` (`api650Sizing.ts`, `weldingPhysics.ts`, `mtrPqrEngine.ts`, `ndtGates.ts`, `costEngine.ts`, `storyEngine.ts`). Write `src/engine/engine.test.ts`.
  - **Acceptance Criteria:**
    - `jointEfficiency` (`E`) does NOT exist anywhere in 1-Foot Method types or formulas.
    - Unit guards `UG-01` (`W` in `N`) and `UG-02` (`v` in `mm/min`) verified by `Vitest`.
    - Manual Worked Example (`ASTM A516 Gr.70`, `D=24 m`, `H=14.4 m`, `H_liq=13.8 m`, `G=0.80`, `CA=1.5 mm`) passes within rounding tolerance (`±0.02`).
    - All boundary cases pass (`D=14.9/15/36/60/62 m`, small-diameter `NON-FRANGIBLE`, ASTM chemistry limits, 5 defect triggers + fix recovery, Hydrotest Gate lock/unlock).
    - `npx tsc --noEmit && npm test` passes 100%.

- [x] **`T02` — Central State Store, MTR/PQR Binding, Live Cost & Story Engine**
  - **Scope:** Implement `src/state/twinStore.ts` providing React context/reducer, baseline snapshot comparison for `Live Cost & Delta`, live `MTR + PQR` synthesis, `Plain-Language Story Bar` state, `Deep-Dive` live variable substitutions, `applyDefectFix()`, `applyDefenseScenario()`, and bidirectional `selectedWeldId`. Add integration tests in `src/state/twinStore.test.ts`.
  - **Acceptance Criteria:**
    - Changing product (`Kerosene ↔ Jet A-1`), steel grade, dimensions, welding parameters, or NDT status updates `kpis`, `cost.deltaUsd`, `mtr`, `pqr`, `hydrotestGate`, and `story` in a single atomic derivation.
    - `npm test` passes including integration checks.

- [x] **`T03` — 3D Tank Digital Twin Scene (`Space 01`) + Welding Arc Head**
  - **Scope:** Create `src/styles/tokens.css`, `src/styles/app.css` (foundation ISA-101 `#000000` + Emerald + frosted glass), `src/scene3d/studioLighting.ts` (procedural `RoomEnvironment` + recovery), `src/scene3d/TankScene3D.tsx`, and `src/spaces/ErectionSpace.tsx` with floating glass HUD.
  - **Acceptance Criteria:**
    - Renders full parametric API 650 tank across 7 stages with `Cutaway` (`IFR`, `EI 1541` light-epoxy interior, sloped bottom + `Sump`, hydrotest water) and `Weld Map Overlay`.
    - Stage 2 animates `SMAW` carriage + balanced arc glow on Shell-to-Bottom seam; Stage 3 animates `SAW/AGW` tractor + balanced arc glow on vertical/girth seams (`<= 24` sparks, mobile DPR capped at `1.5`).
    - Raycasting on weld seams updates `selectedWeldId`; WebGL context restore and `visibilitychange` handlers attached.

- [x] **`T04` — Space 03 Welding Lab + SVG Cross-Section (`Inferno`) & Defect-to-Fix Loop**
  - **Scope:** Build `src/components/WeldCrossSectionSvg.tsx` (`FZ/HAZ/BM` with Inferno thermal scale + 5 visual defect geometries + inline `RT Film / UT A-Scan Echo / MT Indication` detection preview) and `src/spaces/WeldingSpace.tsx` (process/WPS envelope monitor, bevel/pass auto-calc, 4-process comparison, 5 quick-sim defect buttons, diagnosis card, and **`Apply Fix`** button).
  - **Acceptance Criteria:**
    - Clicking each of the 5 defect buttons draws the matching defect on SVG, renders its NDT detection signature (`RT`/`UT`/`MT`), explains physical cause + detection + prevention, and triggers WPS/KPI alarm coding.
    - Clicking **`Apply Fix`** resets parameters inside valid WPS bounds, clears defect, reduces `CoPQ`, and updates the KPI strip immediately.

- [x] **`T05` — Global Chrome, Live Cost Chip, Story Bar, Deep-Dive Drawer & Space 02 (`API 650`)**
  - **Scope:** Build `HeaderBar.tsx` (with `Live Cost & Delta` chip + collapsible `economic_assumption` market rates panel), `StoryBar.tsx`, `KpiStrip.tsx`, `DeepDiveDrawer.tsx` (single-click `ⓘ` trigger — never double-click), `HydrostaticChartSvg.tsx`, and `src/spaces/SizingSpace.tsx` (Zawiya verified context strip, `Kerosene` vs `Jet A-1` comparison, 1-Foot Method inputs without `E`, course table, Frangible Roof card with small-diameter `API 2000 / Annex F` note).
  - **Acceptance Criteria:**
    - Zero `E` input in Space 02; every `ⓘ` icon opens `DeepDiveDrawer` on **single click** with live substituted values.
    - Top bar cost delta reacts instantaneously to diameter, grade, product (`IFR/EI 1541/Sump`), process, and repair rate.

- [x] **`T06` — Space 04 (`NDT & CoPQ`), Space 05 (`Weld Passport & MTR/PQR`), Report & Defense Drawer**
  - **Scope:** Build `src/spaces/NdtCopqSpace.tsx`, `src/spaces/PassportReportSpace.tsx`, `WeldPassportModal.tsx`, `InspectionReportModal.tsx` (printable A4 `MTR / WPS / NDT Inspection Report` with `APPROVED FOR HYDROTEST / REJECTED` stamp and explicit assumptions disclosure), `DefenseDrawer.tsx` (`Shift + D`), and wire full `src/App.tsx`.
  - **Acceptance Criteria:**
    - Clicking a 3D weld opens `WeldPassportModal` synced to Space 05 row, and vice versa.
    - `MTR` updates live with steel grade and validates against ASTM limits; `PQR` updates `Side Bend` vs `Root/Face Bend` by thickness `t_nom`.
    - `Shift + D` opens the hidden Defense Drawer with all 5 working scenarios.

- [x] **`T07` — Offline Single-File Build, One-Tap Mobile Download, Zero-CDN Audit & QA**
  - **Scope:** Run `npx tsc --noEmit`, `npm test`, and `npm run build` (`vite-plugin-singlefile`). Package `dist/zawiya-api650-twin.html` + `dist/zawiya-api650-twin.zip` for one-tap mobile download (`Content-Disposition: attachment` or GitHub Release Asset per `ADR-07`). Audit file size (`< 1.2 MB`) and confirm zero external URLs/CDNs. Inspect running app on Desktop (`1440×900`), Mobile (`390×844`), and Projector (`1920×1080`) viewports, plus A4 print preview and RTL/LTR alignment. Deliver final Evidence Report.
  - **Acceptance Criteria:**
    - Zero TS/build errors, 100% passing Vitest suite, zero CDN references, clean mobile layout with zero horizontal overflow, verified screenshots attached.
    - Both `dist/zawiya-api650-twin.html` and `dist/zawiya-api650-twin.zip` exist and are ready for one-tap mobile download delivery.

