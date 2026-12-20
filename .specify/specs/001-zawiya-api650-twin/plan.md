# Implementation Plan — 001: Zawiya Refinery API 650 & ASME IX Digital Twin

**Plan ID:** `PLAN-01`  
**Spec Reference:** [spec.md](./spec.md) (`v2.0.0 — Final Spec Lock`)  
**Constitution:** [constitution.md](../../memory/constitution.md)  
**ADRs & Risks:** [decisions.md](../../../docs/decisions.md) · [risks.md](../../../docs/risks.md)

---

## 1. Technology Stack (Minimal, Offline-Safe, Pinned)

| Package | Purpose | Justification |
|---|---|---|
| `react@^19.1.0` & `react-dom@^19.1.0` | Component UI & declarative SVG | Zero runtime bloat, fast reactive state updates |
| `typescript@^5.8.3` | Strict typing & unit contracts | Guards engineering interfaces (`N`, `mm/min`, `MPa`, `kJ/mm`) |
| `three@^0.176.0` | 3D API 650 tank twin & welding arc | Single WebGL context with procedural `RoomEnvironment` PBR |
| `lucide-react@^0.511.0` | Crisp vector engineering icons | Tree-shaken inline SVGs, zero icon font CDN |
| `vite@^6.3.5` + `vite-plugin-singlefile@^2.2.0` | Offline single-file HTML build | Emits 100% self-contained zero-CDN `dist/index.html` |
| `vitest@^3.1.4` | Pure engine & state unit testing | Fast automated verification of API 650 / ASME IX math |

*Explicitly excluded to protect bundle size & mobile speed:* Chart.js / ECharts / Recharts / Plotly / jsPDF / external font CDNs (replaced with native inline SVG + `@media print` A4 stylesheet).

---

## 2. Target Directory & File Map

```text
/home/antigravity/zawiya-api650-twin/
├── index.html                        # dir="rtl" lang="ar", zero external links
├── package.json
├── tsconfig.json
├── vite.config.ts                    # viteSingleFile() enabled
├── docs/
│   ├── decisions.md
│   └── risks.md
├── .specify/
│   ├── memory/constitution.md
│   └── specs/001-zawiya-api650-twin/{spec.md, plan.md, tasks.md}
└── src/
    ├── main.tsx
    ├── App.tsx                       # Shell chrome, 5-space router, modals/drawers
    ├── styles/
    │   ├── tokens.css                # ISA-101 #000000, Emerald, Amber/Crimson, Inferno
    │   └── app.css                   # Responsive RTL/LTR, frosted glass, A4 @media print
    ├── data/                         # Layer 1: Verified reference constants & metadata
    │   ├── types.ts                  # Core contracts (TankDesignInputs, DerivedTwinState, etc.)
    │   ├── standardsData.ts          # Zawiya facts, ASTM D3699/D1655, API 650 Table 5-2a & Sec 5.6.1.1
    │   ├── steelMtrData.ts           # ASTM chemistry limits + representative_mill_heat presets
    │   ├── weldingData.ts            # AWS A5.x consumables, η efficiencies, defects catalog, PQR rules
    │   ├── economicDefaults.ts       # Editable unit cost rates (economic_assumption)
    │   ├── deepDiveTopics.ts         # Single-click (ⓘ) formula/clause registry
    │   └── defenseScenarios.ts       # 5 preset instructor scenarios (Shift + D)
    ├── engine/                       # Layer 2: Pure TypeScript physics & code engine (NO React/Three)
    │   ├── api650Sizing.ts           # 1-Foot Method (no E), hydrostatic profile, Frangible Roof (UG-01)
    │   ├── weldingPhysics.ts         # HI_eff (UG-02), HI_nom, CE_IIW, bevel/pass, defect evaluator, 4-process compare
    │   ├── mtrPqrEngine.ts           # ASTM chemical limit validator, live MTR + ASME IX PQR matrix
    │   ├── ndtGates.ts               # Weld passport generator, API 650 Sec 8 gate matrix, Hydrotest interlock
    │   ├── costEngine.ts             # Live total cost, baseline delta, CoPQ impact simulator
    │   ├── storyEngine.ts            # Plain-Language Live Story Bar generator (AR)
    │   └── engine.test.ts            # Vitest suite covering Worked Example, unit guards & edge cases
    ├── state/                        # Layer 3: Central state & derived twin snapshot
    │   └── twinStore.ts              # Reducer + memoized DerivedTwinState selector + selectedWeldId
    ├── scene3d/                      # Layer 4A: Single WebGL context (Space 01)
    │   ├── studioLighting.ts         # Procedural RoomEnvironment PMREM + recovery floors
    │   └── TankScene3D.tsx           # Parametric tank, 7 stages, Cutaway, Weld Map raycast, Arc head
    ├── components/                   # Shared UI chrome & interactive SVGs
    │   ├── HeaderBar.tsx             # Title, Product toggle, Live Cost & Delta chip, collapsible rates
    │   ├── StoryBar.tsx              # Single-line Plain-Language Live Story Bar
    │   ├── KpiStrip.tsx              # 4 ISA-101 Architectural Telemetry KPIs
    │   ├── DeepDiveDrawer.tsx        # Single-click (ⓘ) engineering drawer
    │   ├── WeldCrossSectionSvg.tsx   # Live SVG FZ/HAZ/BM (Inferno scale) + 5 defects + RT/UT/MT preview
    │   ├── HydrostaticChartSvg.tsx   # Live SVG P(z) & hoop force profile
    │   ├── WeldPassportModal.tsx     # Selected 3D weld traceability dossier
    │   ├── InspectionReportModal.tsx # Printable A4 MTR / WPS / NDT Inspection Report
    │   └── DefenseDrawer.tsx         # Hidden Shift + D scenario switcher
    └── spaces/                       # Layer 4B: Strictly 5 approved spaces
        ├── ErectionSpace.tsx         # Space 01: Hero 3D Canvas + floating HUD
        ├── SizingSpace.tsx           # Space 02: Zawiya Context + Product Compare + API 650 + Frangible
        ├── WeldingSpace.tsx          # Space 03: WPS Window + Bevel/Compare + Defect-to-Fix Loop
        ├── NdtCopqSpace.tsx          # Space 04: NDT Gates Matrix + Hydrotest Interlock + CoPQ
        └── PassportReportSpace.tsx   # Space 05: Digital Weld Map Table + Live MTR/PQR + Print CTA
```

---

## 3. Key Data Contracts (`src/data/types.ts`)

- `DataClassification = 'standard' | 'verified_public_fact' | 'representative_mill_heat' | 'design_assumption' | 'economic_assumption'`
- `ProductId = 'kerosene' | 'jet_a1'`
- `SteelGradeId = 'A283_C' | 'A36' | 'A516_60' | 'A516_70'`
- `WeldingProcessId = 'SAW' | 'SMAW' | 'FCAW' | 'GTAW'`
- `WeldDefectId = 'lack_of_fusion' | 'cold_crack' | 'undercut' | 'porosity' | 'slag_inclusion'`
- `TankDesignInputs`: `{ productId, diameterM, shellHeightM, courseHeightM, maxLiquidHeightM, specificGravity, corrosionAllowanceMm, steelGradeId, roofSlopeRatio, roofWeldSizeMm, topAngleId }` *(NO `jointEfficiency` field!)*
- `WeldingParams`: `{ processId, voltageV, currentA, travelSpeedMmMin, preheatC, moistureRisk, slagTrapRisk, customChemistry? }`
- `CostAssumptions`: editable market unit rates (`steelUsdPerTonne`, `fabricationUsdPerTonne`, `ifrUsdPerM2`, `ei1541UsdPerM2`, `sumpUsd`, `consumableUsdPerKg`, `laborUsdPerHr`, `rtShotUsd`, `ndtBaseUsd`, `repairCycleHours`, `delayUsdPerCycle`)
- `DerivedTwinState`: immutable snapshot combining `sizing`, `frangible`, `mtr`, `pqr`, `welding`, `processComparison`, `welds`, `ndtSummary`, `hydrotestGate`, `kpis`, `cost`, `story`, and `deepDiveValues`.

---

## 4. Mobile Performance & Single-File Bundle Budget

- **Single-File Output Size Target:** `dist/index.html < 1.2 MB` (typical expected range: **`~780–980 KB`** gzip-free, because React + Three.js core + `RoomEnvironment` + Lucide subset account for ~700–850 KB, while all MTR/PQR tables, SVG Weld Cross-Section, RT/UT echo, and styling add only ~60–120 KB).
- **GPU & Memory Budget:**
  - Exactly **1 WebGL context** (Space 01 only; paused via `document.hidden` and unmounted cleanly when navigating away or kept lightweight with ref updates).
  - Mobile `renderer.setPixelRatio(Math.min(window.devicePixelRatio, 1.5))`; desktop capped at `2.0`.
  - Welding arc spark pool capped at **`<= 24` particles** (pre-allocated typed array, zero per-frame allocations).
  - **Zero `backdrop-filter: blur` thrashing** on low-end mobile GPUs where not supported, with solid dark translucent fallback.

---

## 5. Verification Strategy

1. **Automated Unit Tests (`Vitest`):** Verify Worked Example (`A516 Gr.70`: `t_d = 8.84 mm`, `t_t = 8.14 mm`, `t_nom = 10 mm`, `W = 612,936 N`, `A_max = 7,055.4 mm²`, `HI_eff = 2.34 kJ/mm` SAW / `1.344 kJ/mm` SMAW, `CE_IIW = 0.440%`), unit guards (`UG-01`, `UG-02`), Sec. 5.6.1.1 step boundaries (`15 / 36 / 60 m`), `D > 61 m` warning, small-diameter Frangible `FAIL`, ASTM MTR limit checks, Defect-to-Fix recovery, Hydrotest Gate interlock, and Live Cost delta math.
2. **Type Check & Single-File Build:** `npx tsc --noEmit && npm run build` with zero errors.
3. **Zero-CDN Audit:** Grep `dist/index.html` confirming zero `http://` or `https://` font/script/stylesheet imports.
4. **Responsive & Visual Verification:** Inspect live built output on Desktop (`1440×900`), Mobile (`390×844`), and Projector (`1920×1080`) viewports, testing RTL/LTR alignment, 3D welding arc stages, SVG Defect-to-Fix loop, `ⓘ` Deep-Dive Drawer, and A4 Print layout.
