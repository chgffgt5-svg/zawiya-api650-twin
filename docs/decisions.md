# Architectural & Engineering Decisions (`docs/decisions.md`)

**Project:** `zawiya-api650-twin`  
**Governed By:** [constitution.md](../.specify/memory/constitution.md)

---

## ADR-01: Clean-Slate 4-Layer Modular Architecture
- **Context:** ME315 serves purely as a visual and organizational reference. Mixing API 650 structural formulas, React state, and Three.js rendering creates fragile coupling and makes engineering verification hard.
- **Decision:** Enforce strict unidirectional 4-layer separation: `src/data/` (verified reference tables & tagged assumptions) → `src/engine/` (100% pure TypeScript calculations tested by `Vitest`) → `src/state/` (single immutable `DerivedTwinState`) → `src/scene3d/` & `src/spaces/` (presentation). Zero ME315 code/variables copied.
- **Consequence:** Every formula can be audited and unit-tested independently of the UI or 3D engine.

## ADR-02: ISA-101 High-Performance HMI + Scientific Inferno Thermal Scale
- **Context:** Refinery control rooms avoid decorative neon/rainbow boxes so operators spot real limit excursions immediately. Welding thermal cross-sections need a perceptually uniform scientific colormap.
- **Decision:** Use `#000000` pure dark canvas, calm frosted-glass panels (`max nesting = 1`), Emerald (`#10b981 / #34d399`) for active/nominal state, Amber (`#f59e0b`) and Crimson (`#f43f5e`) strictly for real warnings/failures, and **Inferno** colormap exclusively inside the Space 03 SVG weld thermal cross-section.
- **Consequence:** Maximum contrast on classroom projectors and immediate visual hierarchy during defect simulations.

## ADR-03: Zero-CDN Offline Single-File Build (`vite-plugin-singlefile`)
- **Context:** The dashboard must run reliably with zero internet on laptops, mobile phones, and university defense projectors.
- **Decision:** Use Vite 6 + `vite-plugin-singlefile` to emit a single self-contained `dist/index.html`. Zero external font CDNs, textures, or HDRI maps. Use offline-safe Arabic/monospace system font stacks and procedural Three.js `RoomEnvironment` PMREM lighting.
- **Consequence:** Slightly larger single HTML artifact (~700–1,050 KB target), but 100% immune to Wi-Fi/CDN outages.

## ADR-04: API 650 1-Foot Method Without `E` & SI Frangible Roof (`1390 N/mm²`)
- **Context:** Common student calculators mistakenly add joint efficiency `E` to API 650 1-Foot Method or mix `kN` with `N` in the Frangible Roof formula.
- **Decision:** Exclude `E` entirely from `Sec. 5.6.3` (full-penetration butt welds, `E = 1.0` implicitly). Guard `Sec. 5.10.2.6` strictly in SI (`W` in `N`, `A_max = W / (1390 · tan θ)` in `mm²`) and assert both unit guards in `Vitest`. Surface an actionable `API 2000 / Annex F` note whenever small-diameter tanks fail the frangible check.
- **Consequence:** Strict code defensibility under mechanical/welding engineering scrutiny.

## ADR-05: Inline SVG for Weld Cross-Section (`FZ/HAZ/BM`) & NDT Detection Previews
- **Context:** Rendering a second WebGL context for the weld cross-section or RT/UT echo simulator would double GPU memory usage and destabilize mobile browsers.
- **Decision:** Implement the Space 03 weld cross-section (`Inferno` gradient, 5 defect geometries), `RT Film` / `UT A-Scan Echo` / `MT Indication` previews, and hydrostatic pressure profile as crisp, lightweight inline SVGs driven directly by `DerivedTwinState`.
- **Consequence:** Zero extra WebGL contexts, razor-sharp scaling on projectors/retina phones, and negligible bundle size overhead (~15–25 KB).

## ADR-06: Plain-Language Story Bar + Single-Click `ⓘ` Deep-Dive Drawer
- **Context:** Non-specialist evaluators (managers/guests) need instant intuition without walls of theory, while technical reviewers expect exact formulas, substitutions, and clauses.
- **Decision:** Show a 1-line Arabic `Plain-Language Live Story Bar` globally (`السبب ← الأثر ← قرار الفحص`) and trigger an on-demand `Engineering Deep-Dive Drawer` on **single click** of any `ⓘ` icon (never double-click).
- **Consequence:** Clean default overview (`Zero-Theory Bloat`) with immediate mathematical transparency on demand.

## ADR-07: One-Tap Mobile Download Delivery
- **Context:** Evaluators and students frequently need to open the offline twin directly on mobile phones or transfer it to classroom defense laptops without developer tools.
- **Decision:** In `T07`, emit both a self-contained single-file HTML (`dist/zawiya-api650-twin.html`) and a portable archive (`dist/zawiya-api650-twin.zip`), delivered via one-tap mobile download (`Content-Disposition: attachment` or GitHub Release Asset).
- **Consequence:** Effortless offline installation and sharing on Android, iOS, laptops, and classroom projectors with zero CDN or build steps required on the recipient's device.

## ADR-08: Split Verification Policy (`T03`–`T07`)
- **Context:** Running automated headless browser Visual QA subagents on every intermediate task consumes unnecessary quota while spaces are still being assembled.
- **Decision:**
  1. **Mandatory Code & Physics Verification (`T03`–`T07`):** Every task MUST run `npm run typecheck && npm test && npm run build` and include the real CLI output in its Evidence Report.
  2. **No Browser Visual QA in Intermediate Tasks (`T03`–`T06`):** Automated browser subagents (`Visual QA Inspector`) and screenshot loops are strictly disabled during `T03`, `T04`, `T05`, and `T06`.
  3. **Single Comprehensive Visual QA Pass in `T07` Only:** Automated browser visual/responsive inspection runs once in `T07` after all 5 spaces are integrated, alongside direct PC preview.
- **Consequence:** Protects quota and accelerates clean delivery across `T04`–`T06` while maintaining 100% TypeScript, Vitest, and production build rigor on every step.


