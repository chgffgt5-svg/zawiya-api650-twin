/**
 * Core data contracts for Zawiya Refinery API 650 & ASME Section IX 3D Digital Twin.
 * Zero React, Three.js, or DOM imports permitted in this layer.
 */

export type DataClassification =
  | 'standard'
  | 'verified_public_fact'
  | 'representative_mill_heat'
  | 'design_assumption'
  | 'economic_assumption';

export interface TaggedValue<T> {
  value: T;
  unit: string;
  source: string;
  clause?: string;
  classification: DataClassification;
  noteAr?: string;
}

export type ProductId = 'kerosene' | 'jet_a1';
export type SteelGradeId = 'A283_C' | 'A36' | 'A516_60' | 'A516_70';
export type WeldingProcessId = 'SAW' | 'SMAW' | 'FCAW' | 'GTAW';
export type WeldDefectId =
  | 'lack_of_fusion'
  | 'cold_crack'
  | 'undercut'
  | 'porosity'
  | 'slag_inclusion';

export type NdtStatus = 'PASS' | 'PENDING' | 'REJECT' | 'REPAIR_REQUIRED';
export type TopAngleId = 'L50x50x5' | 'L50x50x6' | 'L75x75x10';
export type SeverityLevel = 'nominal' | 'caution' | 'alarm';

export type WeldFamily =
  | 'shell_vertical'
  | 'shell_girth'
  | 'shell_to_bottom'
  | 'bottom_lap'
  | 'nozzle'
  | 'roof_to_shell';

/**
 * Tank structural design inputs for API 650 Sec. 5.6.3 (1-Foot Method).
 * STRICT RULE: Joint efficiency E is intentionally excluded — Sec. 5.6.3 assumes
 * full-penetration butt-welded shell joints (E = 1.0 implicitly). E applies only to Annex A.
 */
export interface TankDesignInputs {
  productId: ProductId;
  diameterM: number;
  shellHeightM: number;
  courseHeightM: number;
  maxLiquidHeightM: number;
  specificGravity: number;
  corrosionAllowanceMm: number;
  steelGradeId: SteelGradeId;
  /** Rise / Run (e.g., 1/16 = 0.0625). Max for frangible is 1/6. */
  roofSlopeRatio: number;
  /** Single continuous top-side fillet weld leg size [mm]. Max 5 mm for frangible. */
  roofWeldSizeMm: number;
  topAngleId: TopAngleId;
}

export interface ProductSpec {
  id: ProductId;
  nameAr: string;
  nameEn: string;
  standardRef: string;
  densityRangeKgM3: string;
  defaultSpecificGravity: number;
  flashPointMinC: number;
  freezingPointMaxC: number | null;
  sulfurMaxPct: string;
  requiresIfr: boolean;
  requiresEi1541Lining: boolean;
  requiresSlopedBottomSump: boolean;
  requiresFloatingSuction: boolean;
  roofTypeAr: string;
  summaryAr: string;
  classification: DataClassification;
}

export interface TopCurbAngleSpec {
  id: TopAngleId;
  label: string;
  areaMm2: number;
  recommendedDiameterAr: string;
  clause: string;
}

export interface CourseSizingResult {
  courseNumber: number;
  bottomElevationM: number;
  topElevationM: number;
  liquidHeadM: number;
  effectiveHeadM: number;
  /** Design thickness per API 650 Sec. 5.6.3.2 (SI, no E) [mm]. */
  tdMm: number;
  /** Hydrostatic test thickness per API 650 Sec. 5.6.3.2 (G=1.0, CA=0) [mm]. */
  ttMm: number;
  /** Minimum nominal shell thickness per API 650 Sec. 5.6.1.1 [mm]. */
  tMinMm: number;
  tReqMm: number;
  /** Selected commercial plate thickness [mm], monotonic non-increasing upward. */
  tNomMm: number;
  governingMode: 'design' | 'hydrotest' | 'code_min' | 'continuity';
  courseMassKg: number;
}

export interface HydrostaticPoint {
  depthM: number;
  elevationM: number;
  pressureKpa: number;
  hoopForceKnPerM: number;
}

export interface SizingResult {
  courses: CourseSizingResult[];
  numCourses: number;
  minNominalThicknessMm: number;
  maxCourseThicknessMm: number;
  shellSteelVolumeM3: number;
  shellMassKg: number;
  /** Strictly in Newtons [N] per Unit Guard UG-01. */
  shellWeightN: number;
  bottomAreaM2: number;
  bottomMassKg: number;
  roofMassKg: number;
  totalSteelMassTonnes: number;
  nominalCapacityM3: number;
  nominalCapacityBbl: number;
  totalVerticalSeamM: number;
  totalGirthSeamM: number;
  totalShellToBottomM: number;
  totalBottomLapM: number;
  totalWeldLengthM: number;
  hydrostaticProfile: HydrostaticPoint[];
  /** True when nominal diameter D > 61 m (200 ft) per API 650 Sec. 5.6.3.1. */
  exceedsOneFootLimit: boolean;
  warningsAr: string[];
}

export interface FrangibleResult {
  /** Strictly in Newtons [N] per Unit Guard UG-01 (conservative W_shell approximation). */
  shellWeightN: number;
  roofSlopeRatio: number;
  roofAngleDeg: number;
  roofWeldSizeMm: number;
  angleAreaMm2: number;
  whMm: number;
  wcMm: number;
  /** Analytical participating compression ring area per API 650 Fig. F-2 [mm²]. */
  aActualMm2: number;
  /** Maximum allowable compression ring area = W / (1390 * tan(theta)) [mm²]. */
  aMaxMm2: number;
  safetyMargin: number;
  slopeOk: boolean;
  weldOk: boolean;
  areaOk: boolean;
  isFrangible: boolean;
  smallDiameterNoteAr: string | null;
  ifrVentNoteAr: string | null;
  conservativeNoteAr: string;
}

export interface SteelChemistry {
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

export interface ChemLimit {
  min?: number;
  max?: number;
  noteAr?: string;
}

export interface SteelGradeSpec {
  id: SteelGradeId;
  name: string;
  astmSpec: string;
  asmePNo: string;
  fyMinMpa: number;
  fuMinMpa: number;
  fuMaxMpa: number;
  /** Allowable design stress per API 650 Table 5-2a [MPa]. */
  sdMpa: number;
  /** Allowable hydrostatic test stress per API 650 Table 5-2a [MPa]. */
  stMpa: number;
  maxThicknessNoteAr: string;
  impactNoteAr: string;
  /** ASTM heat analysis limits (thin / thick threshold noted where applicable). */
  getLimitsForThickness: (thicknessMm: number) => Partial<Record<keyof SteelChemistry, ChemLimit>>;
  representativeHeatNo: string;
  representativeChemistry: SteelChemistry;
  representativeYieldMpa: number;
  representativeTensileMpa: number;
  representativeElongationPct: number;
  costMultiplier: number;
}

export interface MtrElementCheck {
  symbol: keyof SteelChemistry;
  measuredPct: number;
  limitLabel: string;
  withinLimit: boolean;
}

export interface MtrCertificate {
  certificateNo: string;
  standardRef: string;
  heatNo: string;
  steelGradeId: SteelGradeId;
  steelName: string;
  asmePNo: string;
  thicknessMm: number;
  chemistry: SteelChemistry;
  elementChecks: MtrElementCheck[];
  allChemistryPass: boolean;
  fyMeasuredMpa: number;
  fuMeasuredMpa: number;
  elongationPct: number;
  ceIiwPct: number;
  classification: DataClassification;
}

export interface PqrTestItem {
  id: string;
  testNameAr: string;
  testNameEn: string;
  standardClause: string;
  requirementAr: string;
  specimenCount: string;
  resultStatus: 'PASS' | 'FAIL' | 'NOT_REQUIRED';
  detailAr: string;
}

export interface PqrDossier {
  pqrNo: string;
  wpsNo: string;
  codeRef: string;
  processId: WeldingProcessId;
  pNo: string;
  fNo: string;
  thicknessMm: number;
  qualifiedRangeMm: string;
  tests: PqrTestItem[];
  allTestsPass: boolean;
  finalStamp: 'APPROVED FOR HYDROTEST' | 'REJECTED';
}

export interface WeldingProcessSpec {
  id: WeldingProcessId;
  nameEn: string;
  nameAr: string;
  awsClass: string;
  awsSpec: string;
  asmeFNo: string;
  /** Arc thermal efficiency η per EN 1011-1 / ISO/TR 18491. */
  thermalEfficiencyEta: number;
  /** Allowed weld positions & primary tank joints. */
  positionsAr: string;
  tankJointsAr: string;
  /** Supports slag-based flux (false for GTAW). */
  producesSlag: boolean;
  /** Default representative WPS envelope [kJ/mm] (design_assumption). */
  wpsHiMinKjMm: number;
  wpsHiMaxKjMm: number;
  nominalVoltageV: number;
  nominalCurrentA: number;
  /** Strictly in mm/min per Unit Guard UG-02. */
  nominalTravelSpeedMmMin: number;
  /** Typical deposition rate [kg/hr] (economic_assumption). */
  depositionRateKgHr: number;
  consumableCostFactor: number;
}

export interface WeldDefectCatalogEntry {
  id: WeldDefectId;
  nameAr: string;
  nameEn: string;
  causeAr: string;
  detectionMethod: 'RT' | 'UT' | 'MT' | 'PT' | 'VT';
  api650Clause: string;
  detectionNoteAr: string;
  preventionAr: string;
  requiresSlagProcess?: boolean;
  recommendedProcessIfUnsupported?: WeldingProcessId;
}

export interface WeldingParams {
  processId: WeldingProcessId;
  voltageV: number;
  currentA: number;
  /** Strictly in mm/min per Unit Guard UG-02. */
  travelSpeedMmMin: number;
  preheatC: number;
  moistureRisk: boolean;
  slagTrapRisk: boolean;
  customChemistry?: Partial<SteelChemistry>;
}

export interface BevelSpec {
  grooveType: 'Single-V 60°' | 'Double-V 60°';
  grooveTypeAr: string;
  rootFaceMm: number;
  rootGapMm: number;
  backGougeRequired: boolean;
  rootPasses: number;
  fillPasses: number;
  capPasses: number;
  totalPasses: number;
  weldCrossSectionMm2: number;
}

export interface ProcessComparisonRow {
  processId: WeldingProcessId;
  label: string;
  awsClass: string;
  suitableForVertical3G: boolean;
  positionsAr: string;
  depositionRateKgHr: number;
  weldMetalKg: number;
  arcHours: number;
  estimatedCostUsd: number;
  costDeltaVsSawUsd: number;
}

export interface ActiveDefectInfo {
  id: WeldDefectId;
  nameAr: string;
  nameEn: string;
  severity: 'caution' | 'alarm';
  causeAr: string;
  detectionMethod: 'RT' | 'UT' | 'MT' | 'PT' | 'VT';
  api650Clause: string;
  detectionNoteAr: string;
  preventionAr: string;
}

export interface WeldingEvaluation {
  process: WeldingProcessSpec;
  eta: number;
  /** Nominal arc energy per ASME Sec. IX (unadjusted) [kJ/mm]. */
  hiNomKjMm: number;
  /** Effective heat input per EN 1011-1 (η-adjusted) [kJ/mm]. */
  hiEffKjMm: number;
  wpsHiMinKjMm: number;
  wpsHiMaxKjMm: number;
  wpsStatus: 'PASS' | 'WARNING' | 'FAIL';
  wpsDeviationAr: string | null;
  chemistry: SteelChemistry;
  ceIiwPct: number;
  ceRiskBand: 'good' | 'moderate' | 'high';
  requiredPreheatC: number;
  preheatOk: boolean;
  /** Coupled 4-factor HICC risk score (0..100). */
  hiccRiskScore: number;
  bevel: BevelSpec;
  activeDefects: ActiveDefectInfo[];
  gtawSlagGuardNoteAr: string | null;
  hazWidthMm: number;
  weldMetalMassKg: number;
  processComparison: ProcessComparisonRow[];
}

export interface WeldPassportRecord {
  weldId: string;
  family: WeldFamily;
  familyLabelAr: string;
  courseNumber: number | null;
  jointPosition: '1G' | '2G' | '3G' | '2F';
  processId: WeldingProcessId;
  wpsNo: string;
  awsClass: string;
  lengthM: number;
  hiEffKjMm: number;
  wpsHiMinKjMm: number;
  wpsHiMaxKjMm: number;
  ceIiwPct: number;
  requiredNdt: string[];
  api650Clause: string;
  criticalForHydrotest: boolean;
  wpsCompliant: boolean;
  ndtStatus: NdtStatus;
  activeDefectId: WeldDefectId | null;
  noteAr: string;
}

export interface NdtGateSummary {
  family: WeldFamily;
  labelAr: string;
  mandatoryMethods: string;
  api650Clause: string;
  critical: boolean;
  totalWelds: number;
  passed: number;
  pending: number;
  rejected: number;
  wpsBreached: number;
  gateStatus: 'PASS' | 'PENDING' | 'HOLD';
}

export interface HydrotestGateResult {
  status: 'READY' | 'HOLD';
  stamp: 'APPROVED FOR HYDROTEST' | 'REJECTED';
  blockingWeldIds: string[];
  blockingReasonAr: string;
}

export interface KpiMetrics {
  wpsCompliancePct: number;
  fttYieldPct: number;
  weldRepairRatePct: number;
  repairSeverity: SeverityLevel;
  hydrotestGate: HydrotestGateResult;
}

export interface CostAssumptions {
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

export interface CostBreakdown {
  steelUsd: number;
  fabricationUsd: number;
  productPackageUsd: number;
  ifrUsd: number;
  ei1541Usd: number;
  sumpUsd: number;
  weldingConsumablesUsd: number;
  weldingLaborUsd: number;
  ndtInspectionUsd: number;
  copqRepairUsd: number;
  estimatedDelayDays: number;
  totalUsd: number;
  baselineTotalUsd: number;
  deltaUsd: number;
  deltaPct: number;
}

export interface StorySnapshot {
  severity: SeverityLevel;
  causeAr: string;
  impactAr: string;
  decisionAr: string;
  fullLineAr: string;
}

export interface DeepDiveTopic {
  id:
    | 'one_foot_method'
    | 'frangible_roof'
    | 'heat_input'
    | 'ce_iiw'
    | 'ndt_hydrotest'
    | 'live_cost';
  titleAr: string;
  clauseRef: string;
  formulaLatexText: string;
  rationaleAr: string;
  notesAr: string[];
}

export interface DefenseScenario {
  id: string;
  titleAr: string;
  subtitleAr: string;
  inputsPatch: Partial<TankDesignInputs>;
  weldingPatch: Partial<WeldingParams>;
  forceRejectWeldId?: string;
  targetSpace: 1 | 2 | 3 | 4 | 5;
  targetStage?: number;
}

export interface DerivedTwinState {
  inputs: TankDesignInputs;
  sizing: SizingResult;
  frangible: FrangibleResult;
  mtr: MtrCertificate;
  pqr: PqrDossier;
  welding: WeldingEvaluation;
  welds: WeldPassportRecord[];
  ndtSummary: NdtGateSummary[];
  kpis: KpiMetrics;
  cost: CostBreakdown;
  story: StorySnapshot;
}
