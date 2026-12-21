import type {
  CamPresetId,
  DefectId,
  DefectSpec,
  DefenseScenario,
  EconRates,
  FabStageSpec,
  InspectTopic,
  ProductId,
  ProductSpec,
  SourceTagId,
  SpaceId,
  SteelGradeSpec,
  TankInputs,
  ThemeId,
  TopAngleId,
  TopAngleSpec,
  WeldFamilyId,
  WeldFamilySpec,
  WeldProcessId,
  WeldProcessSpec,
} from './types';

export const ZAWIYA_CONTEXT = {
  operator: 'Azzawiya Oil Refining Company (ARC), subsidiary of National Oil Corporation (NOC), Libya',
  designer: 'Snamprogetti (Italy), commissioned 1974',
  location: '~40–50 km west of Tripoli, Libya (Mediterranean coast)',
  capacity: '~120,000 bbl/day (two crude distillation units)',
  feedstock: 'El Sharara light sweet crude oil',
  codes: 'API Standard 650 (new construction), API 653 (inspection/repair), ASME BPVC Section IX',
  tag: 'verified_public_fact' as SourceTagId,
};

export const SOURCE_TAGS: Record<SourceTagId, { label: string; desc: string }> = {
  standard: {
    label: 'standard',
    desc: 'Authoritative international code formula, limit, or requirement (API 650, ASME IX, ASTM, AWS, EI 1541, EN 1011-1, IIW, API 2000).',
  },
  verified_public_fact: {
    label: 'verified_public_fact',
    desc: 'Publicly documented general refinery context (Zawiya Oil Refinery ARC/NOC, Snamprogetti 1974, ~120,000 bbl/d).',
  },
  representative_mill_heat: {
    label: 'representative_mill_heat',
    desc: 'Realistic synthetic EN 10204 3.1 mill heat complying with ASTM chemical & mechanical limits.',
  },
  design_assumption: {
    label: 'design_assumption',
    desc: 'Editable baseline tank geometry (individual refinery tank drawings are proprietary).',
  },
  economic_assumption: {
    label: 'economic_assumption',
    desc: 'Editable benchmark market unit rates (not actual refinery invoices).',
  },
};

export const HONESTY_DISCLOSURES = [
  {
    id: 'thermal_3d',
    title: '3D Thermal & Cooling Visual Model',
    text: 'The glowing weld pool, cooling trail, and HAZ heat-tint band in 3D are a physics-driven visual model parameterized by HI_eff and travel speed v — not a 3D CFD/FEM thermal solver.',
  },
  {
    id: 'ndt_illustrative',
    title: 'NDT Signal Previews (RT / UT / MT)',
    text: 'In-lab RT Film, UT A-Scan, and MT Yoke views are illustrative educational simulations coupled to the active defect engine, not live field NDE scans.',
  },
  {
    id: 'frangible_weight',
    title: 'Frangible Roof Weight (W_shell)',
    text: 'Using shell weight W_shell alone (excluding supported roof framing weight) is a safe conservative approximation that slightly lowers A_max.',
  },
  {
    id: 'ifr_exemption',
    title: 'IFR Overpressure Exemption (API 650 Annex H.5.2.2)',
    text: 'Jet A-1 tanks equipped with an Internal Floating Roof have open perimeter circulation vents preventing explosive vapor overpressure; the Frangible check is shown as an additional structural verification.',
  },
  {
    id: 'one_foot_limit',
    title: '1-Foot Method Validity (API 650 Sec. 5.6.3.1)',
    text: 'Valid only up to D <= 61 m (200 ft); above 61 m, Variable Design Point (Sec. 5.6.4) is mandatory. No joint efficiency E appears in Sec. 5.6.3 (E = 1.0 is implicit for full-penetration butt welds; E applies only in Annex A small tanks).',
  },
];

export const STANDARDS_REGISTER = [
  { code: 'API Standard 650 (13th Ed.)', scope: 'Welded Tanks for Oil Storage (Sec. 5.6.1.1, 5.6.3, 5.6.4, 5.10.2.6, 7.2, 7.3, 8, Annex F, Annex H, Annex U)' },
  { code: 'ASME BPVC Section IX', scope: 'Welding Qualifications (WPS / PQR, QW-150, QW-160, QW-183, QW-451)' },
  { code: 'AWS A5.1 / A5.17 / A5.18 / A5.20', scope: 'Carbon Steel Filler Metals (E7018, F7A2-EM12K, ER70S-6, E71T-1)' },
  { code: 'ASTM A36 / A283 Gr.C / A516 Gr.60 & 70 & EN 10204 3.1', scope: 'Structural/Pressure Vessel Plates & Mill Test Reports' },
  { code: 'ASTM D1655 / DEF STAN 91-091 & ASTM D3699', scope: 'Jet A-1 Aviation Turbine Fuel & Kerosene Specifications' },
  { code: 'EI 1541 & JIG 1', scope: 'Aviation Fuel Tank Internal Light Epoxy Lining & Water Draw-Off Sump' },
  { code: 'EN 1011-1 / ISO/TR 18491 & IIW (1967)', scope: 'Arc Thermal Efficiency (eta) & Carbon Equivalent (CE_IIW)' },
  { code: 'API Standard 2000', scope: 'Venting Atmospheric and Low-Pressure Storage Tanks' },
];

export const PRODUCTS: Record<ProductId, ProductSpec> = {
  jet_a1: {
    id: 'jet_a1',
    name: 'Jet A-1 Aviation Turbine Fuel',
    shortName: 'Jet A-1',
    standard: 'ASTM D1655 / DEF STAN 91-091 / EI 1541 / JIG 1',
    densityRange: '775–840 kg/m³',
    defaultG: 0.80,
    flashPointC: 38,
    freezingPoint: '-47 °C',
    maxSulfur: '<= 0.30% mass',
    roofType: 'Fixed Cone Roof + Internal Floating Roof (IFR — API 650 Annex H)',
    requiresIfr: true,
    requiresEi1541Lining: true,
    requiresSlopedBottomSump: true,
    requiresFloatingSuction: true,
  },
  kerosene: {
    id: 'kerosene',
    name: 'Kerosene (Illuminating / Heating)',
    shortName: 'Kerosene',
    standard: 'ASTM D3699 (Grades 1-K / 2-K)',
    densityRange: '780–840 kg/m³',
    defaultG: 0.80,
    flashPointC: 38,
    freezingPoint: 'Not specified (N/A)',
    maxSulfur: '<= 0.04% (1-K) / <= 0.30% (2-K)',
    roofType: 'Fixed Cone Roof',
    requiresIfr: false,
    requiresEi1541Lining: false,
    requiresSlopedBottomSump: false,
    requiresFloatingSuction: false,
  },
};

export const TOP_ANGLES: Record<TopAngleId, TopAngleSpec> = {
  L50x50x5: { id: 'L50x50x5', label: 'L 50 x 50 x 5 mm', areaMm2: 475, recommended: 'D <= 11 m' },
  L50x50x6: { id: 'L50x50x6', label: 'L 50 x 50 x 6 mm', areaMm2: 564, recommended: '11 m < D <= 18 m' },
  L75x75x10: { id: 'L75x75x10', label: 'L 75 x 75 x 10 mm', areaMm2: 1400, recommended: 'D > 18 m' },
};

export const STEEL_GRADES: SteelGradeSpec[] = [
  {
    id: 'A283_C',
    name: 'ASTM A283 Gr.C',
    pNo: 'P-No. 1, Gr. 1',
    fyMin: 205,
    fuMin: 380,
    fuMax: 515,
    sd: 137,
    st: 154,
    costMultiplier: 0.96,
    heatNo: 'HT-ZW-283C-01',
    mtr: {
      C: 0.18, Mn: 0.68, P: 0.018, S: 0.015, Si: 0.22,
      Cr: 0.02, Mo: 0.01, V: 0.00, Ni: 0.03, Cu: 0.04,
      fyMeas: 232, fuMeas: 418, elongPct: 26,
    },
  },
  {
    id: 'A36',
    name: 'ASTM A36',
    pNo: 'P-No. 1, Gr. 1',
    fyMin: 250,
    fuMin: 400,
    fuMax: 550,
    sd: 160,
    st: 171,
    costMultiplier: 1.00,
    heatNo: 'HT-ZW-A36-02',
    mtr: {
      C: 0.20, Mn: 0.88, P: 0.020, S: 0.018, Si: 0.24,
      Cr: 0.03, Mo: 0.01, V: 0.00, Ni: 0.05, Cu: 0.06,
      fyMeas: 278, fuMeas: 446, elongPct: 24,
    },
  },
  {
    id: 'A516_60',
    name: 'ASTM A516 Gr.60',
    pNo: 'P-No. 1, Gr. 1',
    fyMin: 220,
    fuMin: 415,
    fuMax: 550,
    sd: 147,
    st: 165,
    costMultiplier: 1.14,
    heatNo: 'HT-ZW-516G60-03',
    mtr: {
      C: 0.18, Mn: 0.86, P: 0.014, S: 0.009, Si: 0.25,
      Cr: 0.04, Mo: 0.01, V: 0.01, Ni: 0.06, Cu: 0.07,
      fyMeas: 262, fuMeas: 468, elongPct: 25,
    },
  },
  {
    id: 'A516_70',
    name: 'ASTM A516 Gr.70',
    pNo: 'P-No. 1, Gr. 2',
    fyMin: 260,
    fuMin: 485,
    fuMax: 620,
    sd: 173,
    st: 195,
    costMultiplier: 1.22,
    heatNo: 'HT-ZW-516G70-04',
    mtr: {
      C: 0.22, Mn: 1.14, P: 0.012, S: 0.008, Si: 0.26,
      Cr: 0.05, Mo: 0.02, V: 0.01, Ni: 0.10, Cu: 0.11,
      fyMeas: 312, fuMeas: 534, elongPct: 22,
    },
  },
];

export const WELD_PROCESSES: Record<WeldProcessId, WeldProcessSpec> = {
  SAW: {
    id: 'SAW',
    name: 'Submerged Arc Welding (AGW / SAW)',
    shortName: 'SAW (AGW)',
    filler: 'F7A2-EM12K',
    awsSpec: 'AWS A5.17',
    fNo: 'F-No. 6',
    eta: 1.0,
    positions: '2G / 1G ONLY (Not 3G vertical — granular flux falls)',
    producesSlag: true,
    wpsMin: 1.5,
    wpsMax: 3.5,
    nomV: 30,
    nomI: 520,
    nomVelo: 400,
    vMin: 20,
    vMax: 42,
    iMin: 260,
    iMax: 760,
    velMin: 200,
    velMax: 650,
    depositionRateKgHr: 6.5,
    consumableCostFactor: 1.0,
  },
  FCAW: {
    id: 'FCAW',
    name: 'Flux-Cored Arc Welding (FCAW)',
    shortName: 'FCAW',
    filler: 'E71T-1',
    awsSpec: 'AWS A5.20',
    fNo: 'F-No. 6',
    eta: 0.8,
    positions: 'All positions (1G / 2G / 3G / 2F)',
    producesSlag: true,
    wpsMin: 1.0,
    wpsMax: 2.5,
    nomV: 26,
    nomI: 220,
    nomVelo: 200,
    vMin: 18,
    vMax: 34,
    iMin: 120,
    iMax: 340,
    velMin: 100,
    velMax: 400,
    depositionRateKgHr: 3.8,
    consumableCostFactor: 1.18,
  },
  SMAW: {
    id: 'SMAW',
    name: 'Shielded Metal Arc Welding (SMAW)',
    shortName: 'SMAW',
    filler: 'E7018',
    awsSpec: 'AWS A5.1',
    fNo: 'F-No. 4',
    eta: 0.8,
    positions: 'All positions (T-Joint 2F, 3G vertical, field repairs)',
    producesSlag: true,
    wpsMin: 0.8,
    wpsMax: 2.2,
    nomV: 24,
    nomI: 140,
    nomVelo: 120,
    vMin: 18,
    vMax: 32,
    iMin: 80,
    iMax: 240,
    velMin: 60,
    velMax: 260,
    depositionRateKgHr: 1.4,
    consumableCostFactor: 1.32,
  },
  GTAW: {
    id: 'GTAW',
    name: 'Gas Tungsten Arc Welding (GTAW / TIG)',
    shortName: 'GTAW (TIG)',
    filler: 'ER70S-6',
    awsSpec: 'AWS A5.18',
    fNo: 'F-No. 6',
    eta: 0.6,
    positions: 'All positions — Slag-free precision nozzle root passes',
    producesSlag: false,
    wpsMin: 0.6,
    wpsMax: 1.8,
    nomV: 14,
    nomI: 145,
    nomVelo: 75,
    vMin: 10,
    vMax: 22,
    iMin: 70,
    iMax: 240,
    velMin: 40,
    velMax: 180,
    depositionRateKgHr: 0.7,
    consumableCostFactor: 1.95,
  },
};

export const WELD_FAMILIES: Record<WeldFamilyId, WeldFamilySpec> = {
  shell_vertical: {
    id: 'shell_vertical',
    label: 'Shell Vertical Seams (3G)',
    ndt: 'VT + Spot RT / UT',
    clause: 'API 650 Sec. 8.1.2 / 8.3',
    critical: true,
    defaultProcess: 'SMAW',
  },
  shell_girth: {
    id: 'shell_girth',
    label: 'Shell Girth Seams & T-Joints (2G)',
    ndt: 'VT + Spot RT (T-Joint)',
    clause: 'API 650 Sec. 8.1.2',
    critical: true,
    defaultProcess: 'SAW',
  },
  shell_to_bottom: {
    id: 'shell_to_bottom',
    label: 'Shell-to-Bottom T-Joint (2F)',
    ndt: 'VT + MT/PT + Diesel / VacBox',
    clause: 'API 650 Sec. 7.2.4 / 7.3.3',
    critical: true,
    defaultProcess: 'SMAW',
  },
  bottom_lap: {
    id: 'bottom_lap',
    label: 'Bottom Lap Welds (1G)',
    ndt: 'VT + Vacuum Box',
    clause: 'API 650 Sec. 7.3.3 / 8.6',
    critical: true,
    defaultProcess: 'FCAW',
  },
  nozzle: {
    id: 'nozzle',
    label: 'Nozzles & Manways (2F)',
    ndt: 'VT + MT/PT + Air-Soap Pad',
    clause: 'API 650 Sec. 7.3.4 / 8.2',
    critical: true,
    defaultProcess: 'GTAW',
  },
  roof_to_shell: {
    id: 'roof_to_shell',
    label: 'Roof-to-Top-Angle Curb (2F)',
    ndt: 'VT + Air/Vacuum Soap',
    clause: 'API 650 Sec. 7.3.7',
    critical: false,
    defaultProcess: 'SMAW',
  },
};

export const DEFECT_CATALOG: Record<DefectId, DefectSpec> = {
  lack_of_fusion: {
    id: 'lack_of_fusion',
    name: 'Lack of Fusion (LOF)',
    shortName: 'LOF',
    primaryNdt: 'UT (A-Scan)',
    clause: 'API 650 Sec. 8.3 / 8.1',
    cause: 'Effective heat input HI_eff below qualified WPS minimum; insufficient sidewall melting.',
    prevention: 'Restore V/I within WPS band, moderate travel speed v, maintain proper torch angle.',
    location: 'Linear lack-of-bond along groove sidewall',
  },
  cold_crack: {
    id: 'cold_crack',
    name: 'Hydrogen-Induced Cold Crack (HICC)',
    shortName: 'HICC Crack',
    primaryNdt: 'MT / UT',
    clause: 'API 650 Sec. 8.2 / 7.2',
    cause: 'Elevated CE_IIW + insufficient preheat + diffusible hydrogen (moisture) + thick-plate restraint.',
    prevention: 'Bake low-hydrogen E7018 electrodes (350°C), enforce preheat >= T_req, control interpass temperature.',
    location: 'Jagged underbead / toe crack in CGHAZ',
  },
  undercut: {
    id: 'undercut',
    name: 'Weld Toe Undercut',
    shortName: 'Undercut',
    primaryNdt: 'VT / RT',
    clause: 'API 650 Sec. 8.5 / 7.2.1.6',
    cause: 'Excessive heat input HI_eff above WPS maximum; arc gouges plate toe without filler refill.',
    prevention: 'Reduce voltage/amperage or increase travel speed to keep HI_eff below WPS max.',
    location: 'Melted groove at cap weld toe',
  },
  porosity: {
    id: 'porosity',
    name: 'Gas Porosity',
    shortName: 'Porosity',
    primaryNdt: 'RT (Film)',
    clause: 'API 650 Sec. 8.1 / ASME VIII UW-51',
    cause: 'Moisture in flux/coatings, coastal wind disturbance, or oil/rust contamination on bevel.',
    prevention: 'Dry flux/electrodes in holding ovens, clean bevels to bright metal, erect wind shelters.',
    location: 'Dark spherical gas cavities clustered in Fusion Zone',
  },
  slag_inclusion: {
    id: 'slag_inclusion',
    name: 'Slag Inclusion',
    shortName: 'Slag',
    primaryNdt: 'RT / UT',
    clause: 'API 650 Sec. 8.1 / 8.3',
    cause: 'Incomplete interpass slag chipping/wire-brushing in slag-producing processes (SAW/FCAW/SMAW).',
    prevention: 'Thorough interpass deslagging & grinding between root, fill, and cap passes.',
    location: 'Irregular dark slag pocket trapped between passes',
  },
};

export const DEFAULT_ECON: EconRates = {
  steelUsdPerTonne: 980,
  fabricationUsdPerTonne: 1450,
  ifrUsdPerM2: 185,
  ei1541UsdPerM2: 68,
  sumpUsd: 14500,
  consumableUsdPerKg: 4.8,
  laborUsdPerHr: 42,
  rtShotUsd: 65,
  ndtBaseUsd: 18500,
  repairCycleHours: 14,
  delayUsdPerCycle: 1800,
};

export const DEFAULT_INPUTS: TankInputs = {
  productId: 'jet_a1',
  D: 24.0,
  H: 14.4,
  courseHeight: 2.4,
  H_liq: 13.8,
  G: 0.80,
  CA: 1.5,
  steelGradeId: 'A36',
  roofSlope: 1 / 16,
  wRoofMm: 5.0,
  topAngleId: 'L75x75x10',
  processId: 'SAW',
  V: 30,
  I: 520,
  v: 400,
  preheatC: 75,
  moistureRisk: false,
  slagTrapRisk: false,
  customChemistry: null,
  forceRejectWeldId: null,
};

export const MODERNIZATION_ROWS = [
  {
    domain: 'Welding Process',
    legacy: 'Manual SMAW (E7018) for most vertical & girth seams',
    modern: 'AGW / SAW for horizontal 2G + EGW / FCAW for vertical 3G',
    clause: 'ASME Sec. IX / API 650 Sec. 9',
    constraint: 'Must control HI_eff and satisfy Charpy V-Notch toughness at high deposition rates.',
  },
  {
    domain: 'Material & Sizing',
    legacy: 'ASTM A283 Gr.C / A36 + 1-Foot Method (Sec. 5.6.3)',
    modern: 'ASTM A516 Gr.70 + Variable Design Point (Sec. 5.6.4)',
    clause: 'API 650 Table 5-2a / Sec. 5.6.3–5.6.4',
    constraint: 'Higher strength thins plates but raises CE_IIW, requiring strict preheat & low-hydrogen control.',
  },
  {
    domain: 'Field Erection',
    legacy: 'Conventional Bottom-Up cranes & high scaffolding',
    modern: 'Hydraulic Jacking (Top-Down) synchronized lift',
    clause: 'API 650 Sec. 7.2',
    constraint: 'Keeps welding near ground level & sheltered from wind; requires strict dimensional/roundness control.',
  },
  {
    domain: 'NDT Method',
    legacy: 'Film Spot RT (Sec. 8.1) with site radiation evacuation',
    modern: 'Encoded PAUT / TOFD ultrasonic scanning',
    clause: 'API 650 Annex U',
    constraint: 'Mandatory encoded recordable scan, written scan plan, and explicit Purchaser Approval (manual UT not accepted).',
  },
];

export const FAB_STAGES: FabStageSpec[] = [
  { id: 1, code: 'S1', label: 'Foundation & Bottom', short: 'Bottom', desc: 'Concrete ring-wall, anchor bolts, sand pad, bottom lap welds (B-LAP) & JIG 1 water sump' },
  { id: 2, code: 'S2', label: 'Course 1 & T-Joint', short: 'T-Joint', desc: 'Course 1 shell plates & critical shell-to-bottom SMAW E7018 2F T-Joint (SB-01/02)' },
  { id: 3, code: 'S3', label: 'Shell & AGW/SAW', short: 'AGW/SAW', desc: 'Progressive course-by-course shell erection with automated AGW/SAW 2G girth seam deposition' },
  { id: 4, code: 'S4', label: 'Roof, Curb & IFR', short: 'Roof/IFR', desc: 'Top curb angle, wind girder, cone roof frangible joint & Annex H Internal Floating Roof' },
  { id: 5, code: 'S5', label: 'Nozzles & Stair', short: 'Nozzles', desc: 'GTAW nozzle root welds (NZ-INLET-01), bolted manway with davit (NZ-MW-01) & industrial spiral stairway' },
  { id: 6, code: 'S6', label: 'EI 1541 Lining', short: 'EI 1541', desc: 'Aviation fuel light epoxy internal coating on bottom + lower 25% shell (Jet A-1)' },
  { id: 7, code: 'S7', label: 'Hydrotest Fill', short: 'Hydrotest', desc: 'Controlled water fill (0–100% H_liq), floating IFR lift & API 650 Sec. 7.3.5 Gate verification' },
];

export const SPACES: { id: SpaceId; num: string; label: string }[] = [
  { id: 'yard', num: '01', label: 'Tank Yard 3D' },
  { id: 'macro', num: '02', label: 'Weld Macro & NDT' },
  { id: 'solver', num: '03', label: 'API 650 Solver' },
  { id: 'passport', num: '04', label: 'Weld Passport' },
  { id: 'verdict', num: '05', label: 'Verdict & Report' },
];

export const THEME_LABELS: Record<ThemeId, string> = {
  dark: 'Obsidian Dark',
  light: 'Studio Light',
  blue: 'Refinery Blue',
};

export const THEME_CYCLE: ThemeId[] = ['dark', 'light', 'blue'];

export const TANK_CAM_PRESETS: Record<CamPresetId, { pos: [number, number, number]; target: [number, number, number]; label: string }> = {
  iso: { pos: [8.4, 5.6, 9.4], target: [0, 2.0, 0], label: 'Isometric Yard' },
  macro: { pos: [4.0, 1.9, 3.6], target: [1.5, 1.4, 1.3], label: 'Weld Macro' },
  cut: { pos: [5.6, 4.3, 6.0], target: [0, 1.6, 0], label: 'Interior Cut' },
  roof: { pos: [5.0, 7.8, 5.4], target: [0, 3.4, 0], label: 'Top Roof / IFR' },
};

export const TOUR_STATIONS = [
  { stage: 2, preset: 'macro' as CamPresetId, cutaway: false, thermal: false, caption: '01/04 · Shell-to-Bottom SMAW E7018 2F T-Joint (SB-01/02) under MT & Vacuum Box gate' },
  { stage: 3, preset: 'iso' as CamPresetId, cutaway: false, thermal: true, caption: '02/04 · Automated AGW/SAW 2G Girth Seam deposition with live HI_eff thermal HAZ band' },
  { stage: 6, preset: 'cut' as CamPresetId, cutaway: true, thermal: false, caption: '03/04 · Jet A-1 Aviation Package: Annex H IFR, EI 1541 epoxy lining & JIG 1 water sump' },
  { stage: 7, preset: 'cut' as CamPresetId, cutaway: true, thermal: true, caption: '04/04 · API 650 Sec. 7.3.5 Hydrotest Fill: IFR lift & hydrostatic hoop stress profile' },
];

export const DEFENSE_SCENARIOS: DefenseScenario[] = [
  {
    id: 'optimal_jet_a1',
    title: '01 · Optimal Jet A-1 Baseline',
    subtitle: 'D=24m, H=14.4m, A36, SAW qualified, IFR + EI 1541, all gates PASS',
    stage: 6,
    patch: { ...DEFAULT_INPUTS },
  },
  {
    id: 'saw_hi_breach',
    title: '02 · SAW Heat Input Breach (Undercut)',
    subtitle: 'Kerosene, SAW 36V / 640A / 310 mm/min → HI_eff > 3.5 kJ/mm',
    stage: 3,
    patch: {
      ...DEFAULT_INPUTS,
      productId: 'kerosene',
      processId: 'SAW',
      V: 36,
      I: 640,
      v: 310,
      preheatC: 60,
    },
  },
  {
    id: 'hicc_cold_crack',
    title: '03 · HICC Cold Crack & Porosity',
    subtitle: 'D=32m, A516 Gr.70 (CE 0.440%), SMAW cold 20°C + moisture',
    stage: 2,
    patch: {
      ...DEFAULT_INPUTS,
      D: 32,
      H: 16.8,
      H_liq: 16.0,
      CA: 2.0,
      steelGradeId: 'A516_70',
      processId: 'SMAW',
      V: 22,
      I: 120,
      v: 180,
      preheatC: 20,
      moistureRisk: true,
    },
  },
  {
    id: 'small_diam_non_frangible',
    title: '04 · Small-Diameter Non-Frangible Roof',
    subtitle: 'Kerosene, D=6m, H=6m, L50x50x5 → A_actual > A_max (API 2000 req)',
    stage: 4,
    patch: {
      ...DEFAULT_INPUTS,
      productId: 'kerosene',
      D: 6,
      H: 6,
      courseHeight: 2.0,
      H_liq: 5.5,
      steelGradeId: 'A36',
      topAngleId: 'L50x50x5',
      processId: 'SMAW',
      V: 24,
      I: 140,
      v: 120,
      preheatC: 50,
    },
  },
  {
    id: 'rt_reject_hydrotest_hold',
    title: '05 · T-Joint RT Reject → Hydrotest HOLD',
    subtitle: 'Jet A-1, A516 Gr.70, SAW, forced RT reject on G-C1C2-T1 → CoPQ spike',
    stage: 7,
    patch: {
      ...DEFAULT_INPUTS,
      steelGradeId: 'A516_70',
      processId: 'SAW',
      V: 30,
      I: 520,
      v: 400,
      preheatC: 100,
      forceRejectWeldId: 'G-C1C2-T1',
    },
  },
];

export const INSPECT_MAP: Record<string, InspectTopic> = {
  hi_eff: {
    title: 'Effective Arc Heat Input (HI_eff)',
    clause: 'ASME BPVC Sec. IX / EN 1011-1',
    tag: 'standard',
    formula: 'HI_eff = eta * (V * I * 60) / (1000 * v)  [kJ/mm, v in mm/min]',
    arabicTitle: 'الدخل الحراري الفعّال (HI_eff)',
    arabicBody:
      'يقيس الطاقة الحرارية الفعلية المنتقلة إلى المعدن لكل مليمتر من طول اللحام مع أخذ الكفاءة الحرارية للقوس (eta) بعين الاعتبار: SAW = 1.0، SMAW/FCAW = 0.8، GTAW = 0.6. انخفاضه تحت حد WPS يسبب عدم اندماج (LOF)، وارتفاعه فوق الحد يسبب تضخم HAZ وحزّاً (Undercut).',
    englishBody:
      'Effective thermal energy transferred per unit weld length accounting for EN 1011-1 process thermal efficiency eta (SAW=1.0, SMAW/FCAW=0.8, GTAW=0.6). Below WPS min triggers Lack of Fusion; above WPS max widens CGHAZ and risks Undercut and Charpy toughness loss.',
    liveSummary: (c) =>
      `${c.proc.shortName} (eta=${c.proc.eta}): ${c.inputs.V}V × ${c.inputs.I}A / ${c.inputs.v} mm/min → HI_eff = ${c.HI_eff.toFixed(2)} kJ/mm (WPS ${c.proc.wpsMin}–${c.proc.wpsMax} → ${c.wpsStatus}).`,
  },
  shell_sizing: {
    title: 'API 650 1-Foot Method Shell Sizing',
    clause: 'API Standard 650 Sec. 5.6.3.2 & 5.6.1.1',
    tag: 'standard',
    formula: 't_d = (4.9 * D * (H_i - 0.3) * G) / S_d + CA  |  t_t = (4.9 * D * (H_i - 0.3)) / S_t',
    arabicTitle: 'حساب سماكات الجدار بطريقة القدم الواحد (API 650)',
    arabicBody:
      'يحسب سماكة كل حلقة عند ارتفاع 0.3 م فوق حافتها السفلية دون استخدام معامل كفاءة اللحام E (لأن E = 1.0 ضمنياً للوصلات كاملة الاختراق في Sec. 5.6.3). صالحة حتى قطر D <= 61 م فقط، وفوق ذلك يُلزم الكود بطريقة Variable Design Point (Sec. 5.6.4).',
    englishBody:
      'Calculates required shell plate thickness 0.3 m above each course bottom under both operating (design) and hydrostatic water test conditions. No joint efficiency E appears in Sec. 5.6.3 (full-penetration butt welds). Valid for D <= 61 m.',
    liveSummary: (c) =>
      `Course 1: t_d=${c.courses[0].tD.toFixed(2)} mm, t_t=${c.courses[0].tT.toFixed(2)} mm, t_min=${c.tMin} mm → t_nom=${c.courses[0].tNom} mm (${c.grade.name}, total steel ${c.totalSteelMassTonnes.toFixed(1)} t).`,
  },
  ce_iiw: {
    title: 'Carbon Equivalent (CE_IIW) & HICC Cold Cracking',
    clause: 'IIW (1967) / API 650 Sec. 7.2',
    tag: 'standard',
    formula: 'CE_IIW = C + Mn/6 + (Cr+Mo+V)/5 + (Ni+Cu)/15  [wt%]',
    arabicTitle: 'المكافئ الكربوني وقابلية اللحام (CE_IIW)',
    arabicBody:
      'مؤشر لقابلية الفولاذ للتصلد وتكوّن الشقوق الباردة الهيدروجينية (HICC) في المنطقة المتأثرة بالحرارة. عند A516 Gr.70 يصل CE_IIW إلى 0.440% مما يتطلب تسخيناً مسبقاً (Preheat) وأسلاكاً منخفضة الهيدروجين (E7018 مجففة).',
    englishBody:
      'Measures hardenability and martensite formation tendency in the HAZ. Pulled dynamically from the active EN 10204 3.1 MTR heat chemistry. Above 0.40% requires preheat and strict low-hydrogen practice to prevent HICC.',
    liveSummary: (c) =>
      `${c.grade.name} (${c.grade.heatNo}): CE_IIW = ${c.CE_IIW.toFixed(3)}% (${c.ceCategory}), Preheat ${c.inputs.preheatC}°C vs Req >= ${c.requiredPreheatC}°C, HICC Score = ${c.hiccScore}/100.`,
  },
  frangible: {
    title: 'Frangible Roof-to-Shell Joint Verification',
    clause: 'API Standard 650 Sec. 5.10.2.6 & Fig. F-2',
    tag: 'standard',
    formula: 'A_max = W_shell [N] / (1390 * tan(theta))  >=  A_actual = A_angle + W_h*t_top + W_c*t_r',
    arabicTitle: 'فحص الوصلة الضعيفة للسقف (Frangible Roof Joint)',
    arabicBody:
      'يضمن أنه في حال ارتفاع الضغط الداخلي المفاجئ، ينفتح لحام السقف أولاً قبل تمزق وصلة القاع-الجدار وتسرب الوقود. يجب أن تكون W_shell بالنيوتن (Unit Guard UG-01)، وميل السقف <= 1/6، ولحام السقف <= 5 ملم.',
    englishBody:
      'Ensures the roof-to-shell weld fails safely before the shell-to-bottom joint under accidental internal overpressure. Requires W_shell in Newtons (UG-01), roof slope <= 1/6, roof fillet <= 5 mm, and A_actual <= A_max; otherwise API 2000 emergency venting is required.',
    liveSummary: (c) =>
      `W_shell=${c.frangible.W_shell_N.toLocaleString()} N → A_max=${c.frangible.A_max.toFixed(1)} mm² vs A_actual=${c.frangible.A_actual.toFixed(1)} mm² → ${c.frangible.isFrangible ? 'FRANGIBLE PASS' : 'NON-FRANGIBLE (API 2000 REQ)'}.`,
  },
  hydrotest_gate: {
    title: 'API 650 Sec. 7.3.5 Hydrotest Release Gate & CoPQ',
    clause: 'API 650 Sec. 7.3.5 & Sec. 8',
    tag: 'standard',
    formula: 'READY iff 0 critical seams REJECTED and all WPS envelopes compliant',
    arabicTitle: 'بوابة الاختبار الهيدروستاتيكي وتكلفة ضعف الجودة (CoPQ)',
    arabicBody:
      'أي عيب لحام نشط أو رفض في فحص الأشعة RT/UT يقفل بوابة الهيدروتست تلقائياً (HOLD) ويمنع تعبئة الخزان بالماء، ويحسب ساعات الإصلاح، لقطات RT الإضافية، أيام التأخير، والتكلفة المالية المترتبة (CoPQ).',
    englishBody:
      'Hard QA interlock: any active welding defect or rejected critical NDT seam automatically locks the hydrotest gate (HOLD), preventing water fill and quantifying rework hours, extra RT shots, delay days, and dollar CoPQ.',
    liveSummary: (c) =>
      `Gate: ${c.hydrotestReady ? 'APPROVED FOR HYDROTEST' : `HOLD (${c.criticalFailCount} blocking seam(s))`} · CoPQ = $${Math.round(c.cost.copqRepairUsd).toLocaleString()} · Delay = ${c.cost.estimatedDelayDays} days.`,
  },
  product_spec: {
    title: 'Jet A-1 vs Kerosene Tank Package',
    clause: 'ASTM D1655 / EI 1541 / JIG 1 / API 650 Annex H',
    tag: 'standard',
    formula: 'Jet A-1 = IFR + EI 1541 Light Epoxy Lining + Sloped Sump + Floating Suction',
    arabicTitle: 'مقارنة متطلبات تخزين Jet A-1 مقابل الكيروسين',
    arabicBody:
      'وقود الطائرات Jet A-1 يفرض أربعة متطلبات صارمة غير مطلوبة في الكيروسين العادي: سقف عائم داخلي IFR (Annex H)، بطانة إيبوكسي فاتحة اللون EI 1541 للقاع وأسفل الجدار، قاع مائل مع حوض تصريف مياه JIG 1، وذراع سحب عائم.',
    englishBody:
      'Aviation Jet A-1 requires strict contamination and water-removal controls beyond standard Kerosene: Annex H Internal Floating Roof, EI 1541 light epoxy internal lining, JIG 1 sloped bottom water sump, and floating suction unit.',
    liveSummary: (c) =>
      `${c.product.name} (${c.product.standard}): IFR=${c.product.requiresIfr ? 'Yes' : 'No'}, EI 1541=${c.product.requiresEi1541Lining ? 'Yes' : 'No'}, Sump=${c.product.requiresSlopedBottomSump ? 'Yes' : 'No'}.`,
  },
};

export const DEFENSE_QA = [
  {
    q: 'لماذا لا يوجد معامل كفاءة اللحام (E) في معادلة API 650 Sec. 5.6.3؟',
    a: 'في القسم 5.6.3 (طريقة القدم الواحد)، تُصمم وصلات الجدار العمودية كلحامات تناكبية كاملة الاختراق وتخضع لفحص إشعاعي (Sec. 8.1)، لذا تكون E = 1.0 ضمنياً ولا تُكتب في المعادلة. يظهر المعامل E (0.85 أو 0.70) فقط في Annex A للخزانات الصغيرة ذات الصفائح الرقيقة.',
  },
  {
    q: 'لماذا لا نستخدم عملية SAW الآلية في اللحامات العمودية (3G)؟',
    a: 'لأن عملية SAW تعتمد على تغطية القوس بطبقة من الفلكس الحبيبي السائب (Granular Flux)، وبفعل الجاذبية يسقط الفلكس من الوضع العمودي (3G). لذلك تُستخدم SAW حصراً للوصلات الأفقية (2G) والأرضية (1G)، بينما نستخدم SMAW أو FCAW أو EGW للوصلات العمودية.',
  },
  {
    q: 'كيف نمنع الشق البارد الهيدروجيني (HICC) عند الترقية إلى A516 Gr.70؟',
    a: 'ترقية الفولاذ إلى A516 Gr.70 تقلل سماكة الصفائح وكتلة الفولاذ، لكنها ترفع المكافئ الكربوني CE_IIW إلى 0.440%. للوقاية من HICC نلتزم بـ: تسخين مسبق >= 75–100°C حسب السماكة، استخدام أسلاك منخفضة الهيدروجين (E7018 مجففة)، ومنع الرطوبة والحفاظ على HI_eff داخل نافذة WPS.',
  },
  {
    q: 'ما هو شرط API 650 Annex U لاستبدال الأشعة RT بالموجات فوق الصوتية PAUT؟',
    a: 'يسمح Annex U باستبدال Spot RT بفحص PAUT/TOFD بشرطين إلزاميين: (1) أن يكون الفحص آلياً مسجّلاً (Encoded Recordable Scan) وليس فحصاً يدوياً عادياً، و(2) الحصول على موافقة خطية صريحة من المالك/المشتري (Purchaser Approval) مع خطة فحص معتمدة.',
  },
  {
    q: 'لماذا فشل فحص Frangible Roof في الخزان الصغير (D = 6 m)؟',
    a: 'لأن المساحة القصوى المسموحة A_max تتناسب طردياً مع وزن الجدار W_shell. في الخزانات صغيرة القطر يكون وزن الجدار صغيراً جداً، فتصبح A_actual > A_max ولا ينفتح السقف قبل القاع. الحل الهندسي حسب API 650 هو إضافة صمامات تنفيس طوارئ وفق API 2000 أو التصميم وفق Annex F.',
  },
];
