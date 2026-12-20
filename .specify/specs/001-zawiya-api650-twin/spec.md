# Engineering & Functional Specification — 001: Zawiya Refinery API 650 & ASME IX Digital Twin

**Spec ID:** `001-zawiya-api650-twin`  
**Version:** `2.0.0 — FINAL SPEC LOCK (SPEC-02 / PLAN-01)`  
**Governed By:** [constitution.md](../../memory/constitution.md)  
**Stage:** `/speckit.specify` (Locked) → `/speckit.plan` → `/speckit.tasks`  
**Status:** Ready for `T01` upon user approval (no `src/` code written yet)

---

## 1. System Overview & Scope Guard

An interactive, offline-capable 3D Industrial Digital Twin Dashboard for the engineering project:
> **"تصميم وتصنيع ولحام خزان تخزين منتجات نفطية في مصفاة الزاوية (ليبيا) وفق API 650 & ASME Section IX"**

- Strictly **5 approved spaces** (no Space 06). All final additions (MTR/PQR dossier, Defect-to-Fix loop, Live Cost & Delta, Plain-Language Story Bar, and Single-Click Deep-Dive Drawer) are integrated cleanly inside the approved spaces and top bar.
- Models a field-erected vertical cylindrical atmospheric storage tank from foundation and bottom plate through multi-course shell welding, roof erection, internal lining, NDT gate verification, and hydrostatic testing — with zero invented constants and zero CDN dependencies.

---

## 2. Verified Zawiya Refinery Context (Space 02 Top Strip)

Only publicly verified facts are displayed in the compact context strip at the top of **Space 02**:

| Fact | Value | Classification | Reference |
|---|---|---|---|
| المشغّل (Operator) | شركة الزاوية لتكرير النفط (Azzawiya Oil Refining Co. — ARC)، إحدى شركات المؤسسة الوطنية للنفط (NOC) | `verified_public_fact` | NOC / ARC official profile |
| الموقع (Location) | ساحل البحر المتوسط، حوالي 40–50 كم غرب طرابلس، ليبيا | `verified_public_fact` | NOC / Reuters / S&P Global |
| الطاقة التصميمية (Design Capacity) | ~120,000 برميل/يوم (وحدتا تقطير جوي) | `verified_public_fact` | NOC / Argus Media / S&P Global |
| التغذية الرئيسية (Feedstock) | خام حقل الشرارة (El Sharara) عبر خط الأنابيب | `verified_public_fact` | NOC / Argus Media |
| أبعاد وسعات الخزانات الفردية | غير منشورة للعامة — تُعرض كـ **فرضيات تصميمية قابلة للتعديل الحي** | `design_assumption` | Explicit transparency notice |

---

## 3. Product Comparison & Auto-Spec Switching

Switching between **Kerosene** and **Jet A-1** automatically updates design specific gravity, tank architecture in the 3D scene, required accessories, lining layer, inspection checklist, live cost breakdown, and printable report.

| Property / Requirement | Kerosene (`ASTM D3699`) | Jet A-1 (`ASTM D1655` / `DEF STAN 91-091`) | Classification |
|---|---|---|---|
| الكثافة عند 15°C | ~780–840 kg/m³ (تصميم نموذجي `G = 0.80`) | 775–840 kg/m³ (تصميم نموذجي `G = 0.80`) | `standard` |
| نقطة الوميض (Flash Point) | ≥ 38°C | ≥ 38°C | `standard` |
| نقطة التجمد (Freezing Point) | غير محددة للطيران (Grades 1-K/2-K) | ≤ -47°C | `standard` |
| الكبريت (Sulfur Max) | ≤ 0.04% (1-K) / ≤ 0.30% (2-K) | ≤ 0.30% mass | `standard` |
| نوع السقف التلقائي | سقف مخروطي ثابت (`Fixed Cone Roof`) | سقف مخروطي ثابت + **سقف عائم داخلي (`IFR`, API 650 Annex H)** | `standard` / `best_practice` |
| الطلاء الداخلي (Internal Lining) | غير إلزامي (فولاذ كربوني / طلاء قاع قياسي) | **بطانة إيبوكسي فاتحة اللون وفق `EI 1541`** (لمنع التلوث وتسهيل فحص الشوائب) | `standard` (`EI 1541`) |
| تصميم القاع وتصريف الماء | قاع مسطح/مائل طفيف | **قاع مخروطي مائل للأسفل (`1:30–1:50`) نحو حوض تصريف ماء (`Water-Draw Sump`)** + سحب عائم (`Floating Suction`) | `standard` (`JIG 1` / `EI`) |

---

## 4. Verified Engineering Equations, Unit Guards & Constants

### 4.1 Mandatory Unit Guards (Enforced in Engine & Vitest)
- **Guard UG-01 (`Frangible Roof — API 650 Sec. 5.10.2.6`):** In `A_max = W / (1390 · tan θ)`, shell weight **`W` MUST be in Newtons (`N`)** strictly (never `kN` or `kg`), yielding `A_max` in **`mm²`**. Comparison MUST verify `A_actual [mm²] ≤ A_max [mm²]`.
- **Guard UG-02 (`Arc Heat Input — EN 1011-1 / ISO/TR 18491 / ASME IX`):** In `HI_eff = η · (V · I · 60) / (1000 · v)`, travel speed **`v` MUST be in `mm/min`** strictly (never `mm/s` or `cm/min`), `V` in Volts, `I` in Amps, yielding `HI_eff` in **`kJ/mm`**.

### 4.2 API 650 Shell Sizing — 1-Foot Method (`Sec. 5.6.3`)
- **No Joint Efficiency `E` Input:** `E = 1.0` implicitly for full-penetration butt-welded shell joints under Sec. 5.6.3 (`E` applies only to *Annex A* small tanks).
- **Applicability Limit (`Sec. 5.6.3.1`):** Valid for `D ≤ 61 m (200 ft)`. Setting `D > 61 m` triggers an amber code warning referencing the Variable-Design-Point Method (`Sec. 5.6.4`).
- **Equations (SI units):**
  - Design shell thickness: `t_d = (4.9 · D · (H - 0.3) · G) / S_d + CA` `[mm]`
  - Hydrostatic test thickness (`G = 1.0`, `CA = 0`): `t_t = (4.9 · D · (H - 0.3)) / S_t` `[mm]`
  - Required thickness per course: `t_req = max(t_d, t_t, t_min_5_6_1_1)` `[mm]`
  - Commercial plate thickness `t_nom`: smallest standard plate `≥ t_req` from `{5, 6, 8, 10, 12, 14, 16, 18, 20, 22, 25, 28, 30, 32, 36, 40 mm}`.

### 4.3 Minimum Nominal Shell Plate Thickness (`API 650 Sec. 5.6.1.1`)
| Nominal Tank Diameter `D` | Minimum Nominal Thickness `t_min` | Note |
|---|---|---|
| `D < 15 m` | `5 mm` (`3/16 in`) | Unless otherwise specified |
| `15 m ≤ D < 36 m` | `6 mm` (`1/4 in`) | Standard plate minimum |
| `36 m ≤ D ≤ 60 m` | `8 mm` (`5/16 in`) | Standard plate minimum |
| `D > 60 m` | `10 mm` (`3/8 in`) | Requires Sec. 5.6.4 if `D > 61 m` |

### 4.4 Allowable Stresses (`API 650 Table 5-2a`, SI)
Derived per `Sec. 5.6.2.1` (`S_d = min(2/3·F_y, 2/5·F_u)`) and `Sec. 5.6.2.2` (`S_t = min(3/4·F_y, 3/7·F_u)`):

| Steel Grade | `F_y` min (MPa) | `F_u` range (MPa) | `S_d` (MPa) | `S_t` (MPa) | ASME IX `P-No.` | Max Plate Note |
|---|---|---|---|---|---|---|
| `ASTM A283 Gr.C` | 205 | 380–515 | 137 | 154 | `P-No. 1, Gr. 1` | General structural plate |
| `ASTM A36` | 250 | 400–550 | 160 | 171 | `P-No. 1, Gr. 1` | Max 40 mm for tank shell |
| `ASTM A516 Gr.60` | 220 | 415–550 | 147 | 165 | `P-No. 1, Gr. 1` | Moderate/lower temp service |
| `ASTM A516 Gr.70` | 260 | 485–620 | 173 | 195 | `P-No. 1, Gr. 2` | Higher strength, monitor `CE_IIW` |

### 4.5 ASTM Standard Chemical Composition Limits (Heat Analysis, `wt%`) — MTR Source of Truth
These verified `standard` upper/range limits govern validation of the **Live MTR (`ASTM A6 / EN 10204 3.1`)** certificate. Representative mill heat values below are explicitly tagged `representative_mill_heat` and feed directly into `CE_IIW`:

| Steel Grade | ASTM Spec | `C` max | `Mn` range / max | `P` max | `S` max | `Si` range / max | Notes |
|---|---|---|---|---|---|---|---|
| `ASTM A283 Gr.C` | `A283/A283M` | `≤ 0.24%` | `≤ 0.90%` | `≤ 0.035%` | `≤ 0.040%` | `≤ 0.40%` (`t ≤ 40 mm`) | Heat analysis |
| `ASTM A36` | `A36/A36M` | `≤ 0.25%` (`t ≤ 40 mm`) | `—` (`t ≤ 20 mm`) / `0.80–1.20%` (`20 < t ≤ 40 mm`) | `≤ 0.040%` | `≤ 0.050%` | `≤ 0.40%` | Structural plate |
| `ASTM A516 Gr.60` | `A516/A516M` | `≤ 0.21%` (`t ≤ 12.5 mm`) / `≤ 0.23%` (`12.5–50 mm`) | `0.60–0.90%` (`t ≤ 12.5 mm`) / `0.85–1.20%` (`> 12.5 mm`) | `≤ 0.025%` | `≤ 0.025%` | `0.15–0.40%` | Fine-grain killed steel |
| `ASTM A516 Gr.70` | `A516/A516M` | `≤ 0.27%` (`t ≤ 12.5 mm`) / `≤ 0.28%` (`12.5–50 mm`) | `0.85–1.20%` | `≤ 0.025%` | `≤ 0.025%` | `0.15–0.40%` | Fine-grain killed steel |

**Representative Mill Heat Presets (`representative_mill_heat` — editable & validated against limits above):**
- `A283-C` (`HT-ZW-283C-01`): `C=0.18, Mn=0.68, P=0.018, S=0.015, Si=0.22, Cr=0.02, Mo=0.01, V=0.00, Ni=0.03, Cu=0.04` → `CE_IIW = 0.304%`
- `A36` (`HT-ZW-A36-02`): `C=0.20, Mn=0.88, P=0.020, S=0.018, Si=0.24, Cr=0.03, Mo=0.01, V=0.00, Ni=0.05, Cu=0.06` → `CE_IIW = 0.362%`
- `A516-60` (`HT-ZW-516G60-03`): `C=0.18, Mn=0.86, P=0.014, S=0.009, Si=0.25, Cr=0.04, Mo=0.01, V=0.01, Ni=0.06, Cu=0.07` → `CE_IIW = 0.344%` *(compliant across both `t ≤ 12.5 mm` and `t > 12.5 mm`)*
- `A516-70` (`HT-ZW-516G70-04`): `C=0.22, Mn=1.14, P=0.012, S=0.008, Si=0.26, Cr=0.05, Mo=0.02, V=0.01, Ni=0.10, Cu=0.11` → `CE_IIW = 0.440%`

### 4.6 Hydrostatic Pressure & Capacity
- Static liquid pressure at depth `z` from max liquid surface: `P(z) = (G · 1000 · 9.80665 · z) / 1000` `[kPa]`
- Hoop force per unit height: `N_θ(z) = P(z) · D / 2` `[kN/m]`
- Nominal capacity: `V = (π / 4) · D² · H_design` `[m³]`, `V_bbl = V · 6.28981` `[bbl]`

### 4.7 Frangible Roof Verification (`API 650 Sec. 5.10.2.6`, SI)
- `A_max = W / (1390 · tan θ)` `[mm²]`, where:
  - **`W` `[N]`** = shell weight `W_shell` strictly in Newtons (`UG-01`) — **conservative safe approximation** neglecting roof framing weight.
  - `1390 N/mm²` = API 650 SI constant (metric equivalent of `201,000 psi`).
  - `tan θ ≤ 1/6 ≈ 0.1667` (`θ ≤ 9.46°`).
  - Roof-to-top-angle continuous single fillet weld on **top side only**, leg size **`w_roof ≤ 5 mm (3/16 in)`**.
- Pass criterion: `tan θ ≤ 1/6` AND `w_roof ≤ 5 mm` AND `A_actual ≤ A_max` (where `A_actual` = analytical `API 650 Fig. F-2` participating area: `A_angle + W_h·t_top + W_c·t_r`).
- **Mandatory Small-Diameter Engineering Note:** For small-diameter tanks (e.g., `D ≤ 10 m` depending on height/thickness), low `W` produces `A_max < A_actual`, triggering `NON-FRANGIBLE` with an actionable note recommending **API 2000 emergency venting** or **API 650 Annex F** design.
- **IFR Circulation Vent Note (`API 650 Annex H.5.2.2`):** For `Jet A-1` (`IFR`), open peripheral circulation vents prevent trapped overpressure; Frangible check is shown as an additional structural check.

### 4.8 Welding Physics, Metallurgy & ASME Section IX
- **Heat Input (`UG-02`):**
  - Effective Heat Input (`EN 1011-1 / ISO/TR 18491`): `HI_eff = η · (V · I · 60) / (1000 · v)` `[kJ/mm]` (`v` strictly in `mm/min`)
  - Nominal Arc Energy (`ASME Sec. IX` reference): `HI_nom = (V · I · 60) / (1000 · v)` `[kJ/mm]`
- **Carbon Equivalent (`IIW 1967`):** `CE_IIW = C + Mn/6 + (Cr + Mo + V)/5 + (Ni + Cu)/15` `[wt%]`
  - `< 0.40%`: Good weldability
  - `0.40% – 0.45%`: Moderate HICC risk — low-hydrogen (`E7018`) & preheat recommended (`≥ 50–100°C`)
  - `> 0.45%`: High HICC risk — mandatory preheat (`≥ 100–150°C`) & strict interpass control
- **AWS Consumables & Process Parameters:**

| Process | Joint Application | AWS Classification | Standard | ASME IX `F-No.` | `η` | Default `HI_eff` WPS (`kJ/mm`)* | Deposition Rate (`kg/hr`)* |
|---|---|---|---|---|---|---|---|
| `SAW / AGW` | Shell **horizontal girth seams ONLY (`2G`)** — NOT `3G` vertical | `F7A2-EM12K` | `AWS A5.17` | `F-No. 6` | `1.0` | `1.5 – 3.5` | `6.5` |
| `SMAW` | Vertical seams (`3G`), root/repair, shell-to-bottom | `E7018` | `AWS A5.1` | `F-No. 4` | `0.8` | `0.8 – 2.2` | `1.4` |
| `FCAW` | Vertical seams (`3G`), bottom lap seams, attachments | `E71T-1` | `AWS A5.20` | `F-No. 6` | `0.8` | `1.0 – 2.5` | `3.8` |
| `GTAW` | Nozzle root passes (**slag-free**) | `ER70S-6` | `AWS A5.18` | `F-No. 6` | `0.6` | `0.6 – 1.8` | `0.7` |

*`*` WPS envelopes and deposition rates are tagged `design_assumption` / `economic_assumption` (typical industrial `P-No. 1` ranges).*

- **Bevel Prep & Pass Count Auto-Linkage:**
  - `t_nom ≤ 16 mm`: **`Single-V 60°`**, root face `1.5 mm`, root gap `2.0 mm`, passes scaled cleanly into `Root / Fill / Cap`.
  - `t_nom > 16 mm`: **`Double-V 60°`** (balanced distortion control), back-gouge required, passes scaled into `Root / Back-Root / Fill / Cap`.

### 4.9 NDT Gates (`API 650 Sec. 7.3 & Sec. 8`) & Hydrotest Interlock
- `Shell Vertical Butt Seams (V-*)`: `VT` + Spot `RT` (or `UT` per `Sec. 8.3`)
- `Shell Girth Seams (G-*)`: `VT` + Spot `RT` + **All `T-Joint` Intersections (`Sec. 8.1.2`)**
- `Shell-to-Bottom T-Joint (SB-*)`: `VT` + `MT / PT` + Diesel Penetration / Vacuum Box (`Sec. 7.2.4 / 7.3.3`)
- `Bottom Lap Seams (B-*)`: `VT` + **Vacuum Box Testing (`Sec. 7.3.3 / 8.6`)**
- `Nozzles & Manways (NZ-*)`: `VT` + `MT / PT` + Pad Air-Soap Test (`Sec. 7.3.4 / 8.2`)
- `Roof-to-Top-Angle (RF-*)`: `VT` + Air/Vacuum Soap Test (`Sec. 7.3.7`)
- **Hydrostatic Release (`Sec. 7.3.5`):** `APPROVED FOR HYDROTEST` only when zero critical NDT gates fail and zero critical WPS breaches remain open; otherwise **`REJECTED / HOLD — X Open Gates`**.

---

## 5. Final Locked Feature Specifications (Inside the 5 Approved Spaces)

### Global Chrome (HeaderBar + Plain-Language Story Bar + ISA-101 KPI Strip)
- **HeaderBar:** Arabic project title, Product switcher (`Kerosene` / `Jet A-1`), **Live Cost & Delta KPI (`$ Total`, `+$ / -$ Delta` vs. baseline)** with collapsible market unit-price assumptions panel (`economic_assumption`), Export Report button, and `Shift + D` secret Defense Drawer toggle.
- **Plain-Language Live Story Bar:** Single-line plain Arabic sentence summarizing the live system state in non-specialist terms (`السبب ← الأثر ← قرار الفحص`), updating reactively on any input or defect change.
- **ISA-101 Architectural KPI Strip (4 actionable metrics):**
  1. `WPS Compliance %`
  2. `First-Time-Through Yield %`
  3. `Weld Repair Rate %` (`≤ 2%` nominal, `2–5%` amber, `> 5%` crimson)
  4. `Hydrotest Gate` (`READY` / `HOLD — X Open Gates`)
- **Single-Click Engineering Deep-Dive Drawer (`ⓘ`):** Opens on a **single click** (never double-click) beside key KPIs, equations, and checks. Shows exact formula, live substituted numbers, code clause, and engineering rationale.

### Space 01 — التوأم الرقمي الحي والإنشاء (`3D Erection & Weld Map`)
- Full-width Three.js canvas with procedural PBR `RoomEnvironment` lighting and persistent WebGL context recovery.
- 7 erection stages + `Cutaway` (`IFR`, `EI 1541` lining, sloped bottom + `Sump`, hydrostatic fill) + `Weld Map Overlay` + Raycasting `Weld Passport`.
- **Live Welding Head & Balanced Arc Glow** in Stage 2 (`SMAW` along Shell-to-Bottom T-joint) and Stage 3 (`SAW/AGW` along vertical & girth seams).

### Space 02 — سياق المصفاة والتصميم الإنشائي (`Zawiya Context & API 650 Sizing`)
- Verified Zawiya Refinery context strip (Section 2).
- `Kerosene` vs `Jet A-1` auto-spec comparison strip.
- Live 1-Foot Method inputs (no `E` factor), course-by-course table, SVG hydrostatic pressure/hoop chart, and Frangible Roof verifier (`W` in `N`, `A_max` vs `A_actual`, small-diameter `API 2000 / Annex F` note).

### Space 03 — مختبر اللحام وحلقة العيب-التفادي (`Welding Lab & Defect-to-Fix Loop`)
- Joint/process selector (`SAW/AGW`, `FCAW`, `SMAW`, `GTAW`), live `V / I / v / T_preheat` & moisture sliders, and editable MTR chemistry linkage (`CE_IIW`).
- **Auto Bevel Prep & Pass Sequence** (`Single-V` / `Double-V` from `t_nom`) + **4-Process Quantitative Comparison** over total tank weld meters (`kg/hr`, weld metal `kg`, man-hours, cost delta).
- **Live WPS Heat Input Envelope Monitor** (`HI_eff` & `HI_nom`, `±10%` amber margin, crimson breach).
- **5 Core Defects Quick-Sim Buttons:** `Lack of Fusion`, `Cold Crack / HICC`, `Undercut`, `Porosity`, `Slag Inclusion`.
- **Live SVG Weld Cross-Section (`FZ / HAZ / BM`) with Scientific Inferno Thermal Scale** + **Simplified NDT Detection Preview (`RT Film / UT A-Scan Echo / MT Indication`)** directly below.
- Concise **Diagnosis Card** (Physical Cause + `API 650 Sec. 8` Detection Method + Preventive Action) + **`تطبيق الحل الوقائي (Apply Fix)`** button that resets parameters into valid WPS bounds, removes the defect, lowers `CoPQ`, and unlocks the NDT gate immediately.

### Space 04 — بوابات الفحص NDT وتكلفة الجودة (`NDT Gates & CoPQ`)
- API 650 Sec. 7.3 / Sec. 8 NDT gate matrix + Hydrotest interlock card.
- Consumables & `CoPQ` impact simulator (weld metal `kg`, rework hours, RT re-shots, repair cost impact, schedule delay) — all unit rates tagged `economic_assumption` and synced with the Top Bar Live Cost engine.

### Space 05 — سجل التتبع، شهادة MTR/PQR وتقرير الفحص (`Digital Weld Passport, MTR/PQR & Report`)
- Searchable/filterable Digital Weld Passport registry (`Weld ID`, Joint Type, Process, `WPS No.`, `HI_eff`, `CE_IIW`, `NDT Status`, inline Pass/Fail/Repair actions) synced bidirectionally with 3D tank raycasting.
- **Live Material Test Report (`MTR — ASTM A6 / EN 10204 3.1`):** Auto-updates with selected steel grade, displays ASTM limits vs. representative mill heat chemistry (`representative_mill_heat`), mechanical properties (`F_y`, `F_u`), and live `CE_IIW`.
- **ASME Section IX PQR Qualification Table (`QW-451` / `API 650`):**
  - Transverse Tensile (`2×` specimens)
  - Guided Bend (`Root / Face` for `t < 10 mm`, `4× Side Bend` for `t ≥ 10 mm`)
  - Charpy V-Notch (`CVN` at MDMT when triggered per `API 650 Sec. 4.2.9`)
  - Macro-Etch (`Fillet / Butt cross-section soundness`)
- Final Gate Stamp: **`APPROVED FOR HYDROTEST`** / **`REJECTED`**, included in the printable A4 **`MTR / WPS / NDT Inspection Report`**.

### Hidden Defense Drawer (`Shift + D`)
- 5 instant scenarios: Optimal `Jet A-1` · `SAW` High-HI Breach & Undercut · `A516 Gr.70` High-`CE_IIW` Cold Crack · Small-Diameter Non-Frangible (`D = 6 m`) · Critical T-Joint `RT` Reject (Hydrotest `HOLD` + `CoPQ` spike).

---

## 6. Default Design & Economic Assumptions

- **Tank Geometry (`design_assumption`):** `D = 24.0 m`, `H = 14.4 m` (6 courses × `2.4 m`), `H_liquid = 13.8 m`, `CA = 1.5 mm`, default grade `ASTM A36`, roof slope `1:16` (`tan θ = 0.0625`), `w_roof = 5 mm`, top curb angle `L 75 × 75 × 10 mm` (`A_angle = 1,400 mm²` for `D > 18 m` per `API 650 Sec. 5.1.5.9(e)`).
- **Market Unit Costs (`economic_assumption` — fully editable in collapsible Top Bar panel):** Steel plate `$/tonne`, fabrication/erection `$/tonne`, `IFR` kit `$/m²`, `EI 1541` lining `$/m²`, water-draw sump allowance `$`, welding consumable `$/kg`, welder labor `$/hr`, `RT` shot `$/shot`, `UT/MT/VacBox` inspection unit rates, repair cycle cost multiplier.
