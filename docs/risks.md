# Technical & Engineering Risk Register (`docs/risks.md`)

**Project:** `zawiya-api650-twin`  
**Governed By:** [constitution.md](../.specify/memory/constitution.md)

---

| ID | Risk Description | Likelihood | Impact | Concrete Mitigation | Verification |
|---|---|---|---|---|---|
| **R-01** | **Single-file bundle bloat** (`vite-plugin-singlefile` exceeding practical mobile load size) | Medium | Medium | Avoid heavy charting/PDF libraries (build charts, weld cross-section, RT/UT echo, and A4 report with native SVG + React + CSS `@media print`). Keep only `react`, `react-dom`, `three`, `lucide-react`. Target `< 1.2 MB`. | Check `ls -lh dist/index.html` in `T07` |
| **R-02** | **Mobile WebGL FPS drop / GPU memory pressure** from 3D tank + welding arc sparks | Medium | High | Single WebGL context only (`Space 01`); cap `devicePixelRatio` at `min(window.devicePixelRatio, 1.5)` on mobile; keep spark particle pool `<= 24`; update geometry transforms via refs without rebuilding scene; dispose geometries/materials cleanly. | Mobile viewport test & console audit in `T07` |
| **R-03** | **WebGL context loss or black screen** when switching tabs on laptop/projector | Low | High | Attach `webglcontextlost` / `webglcontextrestored` listeners and `visibilitychange` / `focus` recovery that re-apply `RoomEnvironment` PMREM, `toneMappingExposure`, and minimum ambient lighting floor. Pause `requestAnimationFrame` only while `document.hidden`. | Manual visibility check in `T03`/`T07` |
| **R-04** | **Unit-conversion bugs** (`kN` vs `N` in Frangible Roof; `mm/s` vs `mm/min` in `HI_eff`) | Low | Critical | Enforce explicit Unit Guards (`UG-01`, `UG-02`) via named types/parameters and dedicated `Vitest` assertions comparing against the manual Worked Example (`A516 Gr.70`). | `Vitest` suite in `T01` |
| **R-05** | **Arabic RTL / LTR mixed equation & number jitter** during live slider updates | Medium | Medium | Global `dir="rtl"` root with explicit `dir="ltr"` + `font-variant-numeric: tabular-nums` + monospace font stack on every formula, unit, weld ID, AWS classification, and KPI figure. | Desktop/mobile/projector RTL visual check in `T07` |
| **R-06** | **Confusing assumptions with published plant facts or code mandates** | Low | High | Mandatory metadata classification (`standard`, `verified_public_fact`, `representative_mill_heat`, `design_assumption`, `economic_assumption`) rendered with clear UI badges and included in the printed report disclosure. | Spec audit & report verification in `T06`/`T07` |
| **R-07** | **Overcrowded UI from MTR/PQR + Defect-Fix + Cost additions** | Medium | Medium | Strict 5-space budget; use Architectural Telemetry Strips (`max nesting = 1`), collapsible unit-price panel, single-click `ⓘ` Deep-Dive Drawer instead of inline formula essays, and compact SVG Defect-to-Fix card. | Visual inspection across `390px`, `1280px`, `1920px` in `T07` |

---

## Remaining Documented Constraints (`T07` Closeout)
1. **3D Thermal Tail (`Space 01`) & NDT Echo Preview (`Space 03`):** Physically driven visual models (governed by `HI_eff`, `v`, and active defect type), **not** full transient 3D CFD/FEM thermal solvers or real ultrasonic A-scan hardware captures. Explicitly disclosed in `DeepDiveDrawer` and UI tags.
2. **Frangible Roof (`API 650 Sec. 5.10.2.6`):** Uses shell weight `W_shell` (`N`) as a conservative approximation neglecting roof framing weight; disclosed in `DeepDiveDrawer`.
3. **Print Preview Verification:** Headless `webview_browser` does not support `page.emulateMedia('print')`; `@media print` CSS rules (`.app-shell { display: none !important }`, `.print-only-report { display: block !important }`) were statically verified in the compiled single-file bundle and should be spot-checked once via native browser `Ctrl/Cmd + P` before defense printing.
4. **Device Tiering:** Primary presentation target is PC/Laptop & Classroom Projector (`PC Ultra` profile); Mobile (`390×844`) is supported as a quick-preview fallback with automatic DPR/shadow/spark scaling and horizontal-scroll tables inside `minmax(0, 1fr)` grid tracks.

