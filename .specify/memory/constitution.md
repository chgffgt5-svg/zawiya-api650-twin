# Constitution — Zawiya Refinery API 650 & ASME Section IX 3D Digital Twin

**Project Name:** `zawiya-api650-twin`  
**Title (AR):** تصميم وتصنيع ولحام خزان تخزين منتجات نفطية في مصفاة الزاوية (ليبيا) وفق API 650 & ASME Section IX  
**Title (EN):** Design, Fabrication, and Welding of Petroleum Product Storage Tank at Zawiya Refinery (Libya) per API 650 & ASME Section IX  
**Version:** 1.0.0  
**Status:** Ratified (Baseline for `/speckit.specify` → `/speckit.plan` → `/speckit.tasks` → `/speckit.implement`)

---

## Article I — Project Identity & Clean-Slate Architecture

1. **Purpose:** Deliver a world-class, interactive 3D Industrial Digital Twin Dashboard suitable both for rigorous university engineering defense and for inspiring real refinery adoption (modeled after industrial welding & twin suites: *Kemppi WeldEye*, *Lincoln Electric CheckPoint*, *Fronius WeldCube*, *Siemens Industrial Digital Twin*).
2. **Clean-Slate Rule:** The existing ME315 dashboard (`me315-hcc-copper-twin`) serves **solely as a visual and spatial organization reference** (aesthetic polish, RTL discipline, floating glass HUD, single-file offline packaging). Zero variables, physics equations, domain logic, data models, or casting components may be copied from ME315. Every module is designed and implemented from scratch for API 650 storage tanks and ASME Section IX welding engineering.

---

## Article II — Scientific Honesty & Zero Invented Constants

1. **Authoritative Sourcing:** Every physical constant, material allowable stress, weldability threshold, thermal efficiency factor, NDT requirement, and fuel property MUST trace directly to an authoritative standard or reference:
   - **API Standard 650** (13th Ed. — Welded Tanks for Oil Storage)
   - **ASME BPVC Section IX** (Welding, Brazing, and Fusing Qualifications)
   - **ASTM D3699** (Kerosine Grades 1-K & 2-K) & **ASTM D1655** (Jet A-1 Aviation Turbine Fuel) / **DEF STAN 91-091**
   - **AWS D1.1** & **AWS A5.1 / A5.17 / A5.18 / A5.20** (Filler Metals)
   - **IIW (1967)** & **EN 1011-1 / EN 1011-2 / ISO/TR 18491** (Carbon Equivalent & Welding Heat Input Efficiency)
   - **EI 1541** (Aviation Fuel Tank Internal Coatings) & **JIG 1** (Sloped Bottom & Water-Draw Sump)
   - **API Standard 2000** (Venting Atmospheric and Low-Pressure Storage Tanks)
2. **Metadata Discipline:** Every numeric parameter in `src/data/` MUST carry explicit metadata:
   - `value`, `unit`, `source`, `clause`, and `classification` (`"standard"` | `"verified_public_fact"` | `"design_assumption"` | `"economic_assumption"`).
3. **Transparent Assumptions:** Unpublished Zawiya Refinery storage tank dimensions (`D`, `H`, course height, corrosion allowance) and unit cost rates in the CoPQ calculator MUST be explicitly labeled in both code and UI as editable **Design Assumptions** (`فرضية تصميمية قابلة للتعديل`) or **Economic Assumptions** (`فرضية تقديرية قابلة للتعديل`). They must never masquerade as published plant records or code mandates.
4. **No Silent Unit Mixing:** All internal physics computations use consistent SI units (`m`, `mm`, `MPa`, `N`, `N/mm²`, `kJ/mm`, `mm/min`, `kg/m³`, `°C`). Units must be displayed explicitly next to every value.

---

## Article III — API 650 Engineering Strictness

1. **1-Foot Method (`API 650 Sec. 5.6.3`) — No Joint Efficiency `E` Input:**
   - The standard API 650 1-Foot Method assumes full-penetration butt-welded shell vertical joints (`E = 1.0` implicitly).
   - **Joint efficiency `E` MUST NOT appear as an input or factor in the 1-Foot Method equations.** (`E` applies exclusively to *Annex A* optional design for small tanks.)
2. **Minimum Nominal Shell Thickness (`API 650 Sec. 5.6.1.1`):**
   - Shell course governing thickness MUST enforce the exact diameter-based minimum nominal plate thicknesses specified in **Sec. 5.6.1.1** (`5 / 6 / 8 / 10 mm`).
3. **Frangible Roof Check (`API 650 Sec. 5.10.2.6`):**
   - Evaluated strictly in SI units using `A_max = W / (1390 * tan(θ))` alongside roof slope `tan(θ) ≤ 1/6` and roof-to-top-angle single continuous fillet weld `≤ 5 mm`.
   - When small-diameter tanks fail the frangible criterion (because low shell weight `W` yields an `A_max` smaller than the physical minimum compression ring area `A_actual`), the system MUST surface an explicit, actionable engineering note recommending emergency venting per **API 2000** or **Annex F** design.
4. **Strict Code Integrity for Welding & NDT:**
   - Both **effective heat input** (`η`-adjusted per `EN 1011-1 / ISO/TR 18491`) and **nominal heat input** (unadjusted `ASME Sec. IX` reference formula) are tracked transparently.
   - Hydrostatic test release (`API 650 Sec. 7.3.5`) MUST remain interlocked (`LOCKED`) whenever any critical NDT gate fails or an unaccepted WPS excursion remains open.

---

## Article IV — ISA-101 High-Performance HMI & Visual Identity

1. **Dark Calm Canvas:** Pure obsidian background (`#000000`) with calm translucent frosted-glass surfaces, whisper-thin hairlines (`1px solid rgba(255,255,255,0.08)`), and **Emerald** (`#10b981` / `#34d399`) reserved as the signature active/nominal accent.
2. **Strict Semantic Status Coding:**
   - Warning **Amber** (`#f59e0b`) and Alarm **Crimson** (`#f43f5e`) MUST NEVER be used for decoration or static borders. They appear **exclusively** on real physical/code excursions (WPS envelope warning/breach, high HICC risk, NDT failure, Frangible Roof failure, or locked Hydrotest Gate).
3. **Overview First → Drill-Down on Demand:**
   - Top Architectural Telemetry Strip displays only 4 actionable industrial KPIs (`WPS Compliance %`, `First-Time-Through Yield %`, `Weld Repair Rate %`, `Hydrotest Gate`).
   - Maximum surface nesting depth is **1 level** (canvas → panel surface → clean typographic content divided by hairlines).
4. **Bilingual Typographic Precision (Arabic RTL + Technical LTR):**
   - Root layout is Arabic RTL (`dir="rtl"`).
   - All equations, units, material grades, AWS classifications, weld IDs, and numerical figures MUST render with `dir="ltr"` and monospace `tabular-nums` so digits never jitter during live parameter updates.
5. **Actionable Industrial UI Copy:** Clean refinery/engineering terminology throughout the main UI. Academic defense scenarios live exclusively inside the hidden Defense Drawer (`Shift + D`).

---

## Article V — 100% Offline Reliability (Zero-CDN Single-File Build)

1. **Zero External Dependencies at Runtime:** No Google Fonts CDN, no remote icons, no external HDRI/environment maps, no remote textures, no external API calls.
2. **Single-File Distribution:** Bundled via `Vite` + `vite-plugin-singlefile` into a self-contained `.html` file that runs identically with zero internet connectivity on laptops, mobile phones, and classroom projectors.
3. **Local/System Typography & Procedural 3D Lighting:** Clean offline-safe Arabic & monospace system font stacks (`"Tajawal", "Cairo", "SF Arabic", "Segoe UI", Tahoma, sans-serif` and `"JetBrains Mono", "SF Mono", ui-monospace, Menlo, Consolas, monospace`). 3D lighting uses procedural Three.js `RoomEnvironment` PMREM and persistent lighting recovery on WebGL context restore and tab visibility events.
4. **Responsive & Touch Discipline:** Comfortable tap targets (`≥ 40px`), zero horizontal page overflow across desktop (`≥ 1080px`), tablet, mobile (`390px`), and projector viewports, plus clean A4 print stylesheet for the inspection report.

---

## Article VI — Modular 4-Layer Architecture & Verification Mandate

1. **Strict Layer Separation (Unidirectional Data Flow):**
   - `src/data/` — Reference tables, verified standards metadata, refinery context, product specs, AWS consumables, default design/cost assumptions.
   - `src/engine/` — Pure TypeScript engineering calculations (`api650Sizing.ts`, `weldingPhysics.ts`, `ndtGates.ts`). Zero React or Three.js imports.
   - `src/state/` — Single central store producing one immutable `DerivedTwinState` + `selectedWeldId` two-way binding.
   - `src/views/` & `src/scene3d/` — Independent presentation spaces, interactive SVG weld cross-section, Three.js hero scene, and printable report.
2. **Automated Testing Mandate:** Every pure calculation module in `src/engine/` MUST have unit tests via `Vitest` covering nominal cases, boundary conditions (e.g., `D` crossing `15 / 36 / 60 m`, `D > 61 m` validity warning, Frangible failure on small diameters, `HI` out-of-envelope, `CE_IIW` bands, locked Hydrotest Gate), and dimensional consistency.
3. **Spec Kit Workflow Mandate:** Work strictly follows `/speckit.constitution` → `/speckit.specify` → `/speckit.plan` → `/speckit.tasks` → `/speckit.implement`. Specification files MUST remain synchronized with implemented code.
