export type SourceTagId =
  | 'standard'
  | 'verified_public_fact'
  | 'representative_mill_heat'
  | 'design_assumption'
  | 'economic_assumption';

export type ProductId = 'jet_a1' | 'kerosene';
export type SteelGradeId = 'A283_C' | 'A36' | 'A516_60' | 'A516_70';
export type WeldProcessId = 'SAW' | 'FCAW' | 'SMAW' | 'GTAW';
export type TopAngleId = 'L50x50x5' | 'L50x50x6' | 'L75x75x10';
export type DefectId =
  | 'lack_of_fusion'
  | 'cold_crack'
  | 'undercut'
  | 'porosity'
  | 'slag_inclusion';
export type WeldFamilyId =
  | 'shell_vertical'
  | 'shell_girth'
  | 'shell_to_bottom'
  | 'bottom_lap'
  | 'nozzle'
  | 'roof_to_shell';

export type SpaceId = 'yard' | 'macro' | 'solver' | 'passport' | 'verdict';
export type ThemeId = 'dark' | 'light' | 'blue';
export type CamPresetId = 'iso' | 'macro' | 'cut' | 'roof';
export type SeamStatus = 'PASS' | 'REJECT';

export interface ProductSpec {
  id: ProductId;
  name: string;
  shortName: string;
  standard: string;
  densityRange: string;
  defaultG: number;
  flashPointC: number;
  freezingPoint: string;
  maxSulfur: string;
  roofType: string;
  requiresIfr: boolean;
  requiresEi1541Lining: boolean;
  requiresSlopedBottomSump: boolean;
  requiresFloatingSuction: boolean;
}

export interface TopAngleSpec {
  id: TopAngleId;
  label: string;
  areaMm2: number;
  recommended: string;
}

export interface ChemistryData {
  C: number;
  Mn: number;
  P: number;
  S: number;
  Si: number;
  Cr: number;
  Mo: number;
  V: number;
  Ni: number;
  Cu: number;
}

export interface SteelGradeSpec {
  id: SteelGradeId;
  name: string;
  pNo: string;
  fyMin: number;
  fuMin: number;
  fuMax: number;
  sd: number;
  st: number;
  costMultiplier: number;
  heatNo: string;
  mtr: ChemistryData & { fyMeas: number; fuMeas: number; elongPct: number };
}

export interface WeldProcessSpec {
  id: WeldProcessId;
  name: string;
  shortName: string;
  filler: string;
  awsSpec: string;
  fNo: string;
  eta: number;
  positions: string;
  producesSlag: boolean;
  wpsMin: number;
  wpsMax: number;
  nomV: number;
  nomI: number;
  nomVelo: number;
  vMin: number;
  vMax: number;
  iMin: number;
  iMax: number;
  velMin: number;
  velMax: number;
  depositionRateKgHr: number;
  consumableCostFactor: number;
}

export interface WeldFamilySpec {
  id: WeldFamilyId;
  label: string;
  ndt: string;
  clause: string;
  critical: boolean;
  defaultProcess: WeldProcessId;
}

export interface DefectSpec {
  id: DefectId;
  name: string;
  shortName: string;
  primaryNdt: string;
  clause: string;
  cause: string;
  prevention: string;
  location: string;
}

export interface TankInputs {
  productId: ProductId;
  D: number;
  H: number;
  courseHeight: number;
  H_liq: number;
  G: number;
  CA: number;
  steelGradeId: SteelGradeId;
  roofSlope: number;
  wRoofMm: number;
  topAngleId: TopAngleId;
  processId: WeldProcessId;
  V: number;
  I: number;
  v: number;
  preheatC: number;
  moistureRisk: boolean;
  slagTrapRisk: boolean;
  customChemistry: Partial<ChemistryData> | null;
  forceRejectWeldId: string | null;
}

export interface EconRates {
  steelUsdPerTonne: number;
  fabricationUsdPerTonne: number;
  ifrUsdPerM2: number;
  ei1541UsdPerM2: number;
  sumpUsd: number;
  consumableUsdPerKg: number;
  laborUsdPerHr: number;
  rtShotUsd: number;
  ndtBaseUsd: number;
  repairCycleHours: number;
  delayUsdPerCycle: number;
}

export interface CourseResult {
  i: number;
  zBot: number;
  dH: number;
  hI: number;
  hEff: number;
  tD: number;
  tT: number;
  tMin: number;
  tReq: number;
  tNom: number;
  governing: string;
  volM3: number;
  massKg: number;
  pKpa: number;
  hoopKnM: number;
  hoopStressMpa: number;
}

export interface CodeWarning {
  id: string;
  severity: 'warn' | 'bad';
  clause: string;
  msg: string;
}

export interface FrangibleResult {
  W_shell_N: number;
  A_max: number;
  W_h: number;
  W_c: number;
  A_actual: number;
  isFrangible: boolean;
  frangibleSlopeOk: boolean;
  frangibleWeldOk: boolean;
  frangibleAreaOk: boolean;
  marginRatio: number;
  ifrExemptionNote: boolean;
}

export interface ChemistryLimitRow {
  el: string;
  val: number;
  limitStr: string;
  pass: boolean;
}

export interface MtrCheckResult {
  rows: ChemistryLimitRow[];
  pass: boolean;
}

export interface BevelSpec {
  type: string;
  rootFace: number;
  rootGap: number;
  backGouge: boolean;
  areaMm2: number;
  root: number;
  fill: number;
  cap: number;
  totalPasses: number;
}

export interface SeamRecord {
  id: string;
  familyId: WeldFamilyId;
  familyLabel: string;
  course: number;
  angleDeg: number;
  yNorm: number;
  processId: WeldProcessId;
  ndt: string;
  clause: string;
  critical: boolean;
  status: SeamStatus;
  wpsCompliant: boolean;
  reason: string;
}

export interface PqrTestRow {
  id: string;
  test: string;
  clause: string;
  specimens: string;
  criteria: string;
  status: 'PASS' | 'FAIL' | 'NOT_REQUIRED';
  note: string;
}

export interface CostBreakdown {
  steelUsd: number;
  fabricationUsd: number;
  ifrUsd: number;
  ei1541Usd: number;
  sumpUsd: number;
  productPackageUsd: number;
  weldingConsumablesUsd: number;
  weldingLaborUsd: number;
  rtShotsBase: number;
  ndtInspectionUsd: number;
  weldRepairRatePct: number;
  repairCycles: number;
  copqRepairUsd: number;
  estimatedDelayDays: number;
  totalUsd: number;
  baselineTotalUsd: number;
  deltaUsd: number;
}

export interface CorePhysicsResult {
  inputs: TankInputs;
  econ: EconRates;
  product: ProductSpec;
  grade: SteelGradeSpec;
  proc: WeldProcessSpec;
  topAngle: TopAngleSpec;
  N: number;
  dH: number;
  tMin: number;
  courses: CourseResult[];
  maxTNom: number;
  topTNom: number;
  mShellKg: number;
  W_shell_N: number;
  A_bot: number;
  mBotKg: number;
  mRoofKg: number;
  totalSteelMassTonnes: number;
  capM3: number;
  capBbl: number;
  L_vert: number;
  L_girth: number;
  L_sb: number;
  L_bot: number;
  totalWeldLengthM: number;
  codeWarnings: CodeWarning[];
  frangible: FrangibleResult;
  chem: ChemistryData;
  mtrCheck: MtrCheckResult;
  CE_IIW: number;
  ceCategory: 'good' | 'moderate' | 'high';
  requiredPreheatC: number;
  preheatOk: boolean;
  HI_nom: number;
  HI_eff: number;
  wpsStatus: 'PASS' | 'WARNING' | 'FAIL';
  hiccScore: number;
  bevel: BevelSpec;
  hazWidthMm: number;
  weldMetalMassKg: number;
  arcHours: number;
  defects: Record<DefectId, boolean>;
  activeDefects: DefectSpec[];
  seams: SeamRecord[];
  criticalFailCount: number;
  hydrotestReady: boolean;
  pqrRows: PqrTestRow[];
  pqrQualified: boolean;
  cost: CostBreakdown;
}

export interface ModernizationDelta {
  legacy: CorePhysicsResult;
  modern: CorePhysicsResult;
  steelDeltaTonnes: number;
  arcHoursDelta: number;
  costDeltaUsd: number;
  maxThicknessDeltaMm: number;
}

export interface FabStageSpec {
  id: number;
  code: string;
  label: string;
  short: string;
  desc: string;
}

export interface DefenseScenario {
  id: string;
  title: string;
  subtitle: string;
  stage: number;
  patch: TankInputs;
}

export interface InspectTopic {
  title: string;
  clause: string;
  tag: SourceTagId;
  formula: string;
  arabicTitle: string;
  arabicBody: string;
  englishBody: string;
  liveSummary: (c: CorePhysicsResult) => string;
}
