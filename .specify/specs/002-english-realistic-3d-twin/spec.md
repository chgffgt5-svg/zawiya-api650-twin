# Feature Specification: Zawiya API 650 Realistic 3D Digital Twin (v2.0)

**Feature Branch**: `002-english-realistic-3d-twin`  
**Created**: 2026-12-20  
**Status**: Approved  
**Source of Truth**: `zawiya-api650-project-blueprint.md` + `Zawiya-API650-Welding-Digital-Twin.html` layout identity

## 1. Objective & Scope
Rebuild the `zawiya-api650-twin` source repository into a clean, modular TypeScript + React + Three.js codebase that:
1. Preserves **100% of the approved 5-tab English layout, visual hierarchy, color themes (`Dark / Light / Blue`), copper accent identity, and modals** from `Zawiya-API650-Welding-Digital-Twin.html`.
2. Fixes all logical and functional defects in **Space 01 (Tank Yard 3D)**:
   - True progressive tank construction (`S1` Foundation/Bottom → `S2` Course 1 & T-Joint → `S3` progressive Course 2..N erection with AGW/SAW → `S4` Top Curb, Wind Girder, Cone Roof & IFR → `S5` Nozzles, Manway & Spiral Stairway → `S6` EI 1541 Epoxy Lining → `S7` Hydrotest Water Fill).
   - Working **Auto-Build (`Play/Pause`)** that advances through the build sequence (or animates the active stage) plus a **Build Progress / Course Scrubber** and **Hydrotest Fill Slider (`0–100%`)**.
   - Automatic smart cutaway / visibility when entering `S6` (`EI 1541`) or `S7` (`Hydrotest`), with an explicit notice when `Kerosene` is selected (no `EI 1541` lining required).
   - True physical **Hydrotest Gate Interlock**: when `HOLD / REJECTED`, hydrotest fill is locked at `0%` with a red locked valve/gate indicator instead of showing a 14% red water cylinder.
   - Stage-accurate welding animation: `S1` bottom lap welds, `S2` shell-to-bottom SMAW T-Joint, `S3` AGW/SAW girth seam on the active course, `S5` GTAW weld localized at the nozzle/manway joint (never clipping through nozzles or stairs).
   - True **Split-Screen Comparison (`Legacy 1974` vs `Modern API 650`)** reflecting real plate thickness difference (`A283-C` vs `A516 Gr.70`) and welding process (`SMAW` vs `AGW/SAW`).
3. Elevates **3D Realism** across the entire platform:
   - **Space 01 (`TankYard3D`)**: Photorealistic PBR materials (procedural brushed/mill-scale steel, concrete ringwall, epoxy lining, rippled hydrotest water), `PCFSoftShadowMap`, `RoomEnvironment` PMREM reflections, `ACESFilmicToneMapping`, WebGL context-loss & visibility recovery, true thick-walled cutaway shells, staggered vertical plate seams, anchor bolts & chairs, containment bund yard & refinery piping/valves, industrial spiral stairway with stringers/handrails/gauger platform, bolted flanges & manway davit arm, detailed IFR pontoons/rim seal/guide poles, detailed welding tractor with molten pool, cooling trail, and gravity sparks.
   - **Space 02 (`WeldMacro3D`)**: Replaces the flat 2D canvas drawing with an interactive, rotatable **3D Cutaway Multi-Pass Weld Specimen** (`Single-V 60°` for `t <= 16 mm`, `Double-V 60°` for `t > 16 mm`), stacked 3D rippled Root/Fill/Cap passes, etched macro cross-section (`FZ / CGHAZ / FGHAZ / BM`), physically modeled 3D defects (`LOF`, `HICC`, `Undercut`, `Porosity`, `Slag Inclusion`), `Thermal HAZ Map` toggle, and interactive zone probing.
4. Completes missing blueprint features:
   - **Space 03 (`SpaceSolver`)**: Adds interactive **Hydrostatic Pressure & Hoop Force Profile** SVG chart + course thickness step-down visualization.
   - **Space 04 (`SpacePassport`)**: Adds instant **Weld ID / Family search** alongside status filters and bidirectional 3D camera focus.
5. Delivers **Zero-CDN 100% Offline Single-File HTML** (`release/Zawiya-API650-Welding-Digital-Twin.html`) + compressed `release/zawiya-api650-twin.zip`.

## 2. Numerical Acceptance Criteria (Mandatory Automated Tests)
- **Test Case 1 (`A516_70`, `D=24 m`, `H=14.4 m`, `H_liq=13.8 m`, `G=0.80`, `CA=1.5 mm`, `slope=1/16`, `L75x75x10`):**
  - Course 1: `t_d ≈ 8.84 mm`, `t_t ≈ 8.14 mm`, `t_min = 6 mm`, `t_nom = 10 mm`
  - Shell Weight: `W_shell = 612,936 N` → `A_max ≈ 7,055.4 mm²` (`isFrangible = true`)
  - `CE_IIW = 0.440%`
  - `SAW (30 V, 520 A, 400 mm/min, eta=1.0)` → `HI_eff = 2.34 kJ/mm`
  - `SMAW (24 V, 140 A, 120 mm/min, eta=0.8)` → `HI_eff = 1.344 kJ/mm`
- **Test Case 2 (`D=6 m`, `H=6 m`, `A36`, `L50x50x5`):**
  - `isFrangible = false` (`A_actual > A_max`) with `API 2000` advisory.
- **Safety & Domain Guards:**
  - Zero `NaN` / `Infinity` / negative values on extreme inputs.
  - `SAW` restricted to `2G/1G`; `GTAW` cannot produce `Slag Inclusion`.
  - Hydrotest gate locks (`HOLD`) whenever any critical weld is rejected or `!wpsCompliant`.
