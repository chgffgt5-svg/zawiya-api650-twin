import { STEEL_GRADES } from '../data/steelMtrData.ts';
import { WELD_DEFECTS_CATALOG, WELDING_PROCESSES, WELDING_PROCESS_LIST } from '../data/weldingData.ts';
import type {
  ActiveDefectInfo,
  BevelSpec,
  CostAssumptions,
  ProcessComparisonRow,
  SteelChemistry,
  SteelGradeId,
  WeldingEvaluation,
  WeldingParams,
  WeldingProcessId,
} from '../data/types.ts';

function safePos(val: number, fallback: number, min: number, max: number): number {
  if (!Number.isFinite(val)) return fallback;
  return Math.min(max, Math.max(min, val));
}

/**
 * Carbon Equivalent per IIW (1967):
 * CE_IIW = C + Mn/6 + (Cr + Mo + V)/5 + (Ni + Cu)/15 [wt%]
 */
export function computeCarbonEquivalentIIW(chem: SteelChemistry): number {
  const c = Math.max(0, Number.isFinite(chem.C) ? chem.C : 0);
  const mn = Math.max(0, Number.isFinite(chem.Mn) ? chem.Mn : 0);
  const cr = Math.max(0, Number.isFinite(chem.Cr) ? chem.Cr : 0);
  const mo = Math.max(0, Number.isFinite(chem.Mo) ? chem.Mo : 0);
  const v = Math.max(0, Number.isFinite(chem.V) ? chem.V : 0);
  const ni = Math.max(0, Number.isFinite(chem.Ni) ? chem.Ni : 0);
  const cu = Math.max(0, Number.isFinite(chem.Cu) ? chem.Cu : 0);
  const ce = c + mn / 6 + (cr + mo + v) / 5 + (ni + cu) / 15;
  return Math.round(ce * 1000) / 1000;
}

/**
 * Heat Input & Nominal Arc Energy calculation.
 * Unit Guard UG-02: travelSpeedMmMin MUST be in [mm/min] strictly.
 * hiNomKjMm = (V * I * 60) / (1000 * v)          [ASME Sec. IX nominal arc energy]
 * hiEffKjMm = eta * (V * I * 60) / (1000 * v)    [EN 1011-1 / ISO/TR 18491 effective HI]
 */
export function computeHeatInput(
  processId: WeldingProcessId,
  voltageV: number,
  currentA: number,
  travelSpeedMmMin: number
): { eta: number; hiNomKjMm: number; hiEffKjMm: number } {
  const proc = WELDING_PROCESSES[processId] ?? WELDING_PROCESSES.SAW;
  const V = safePos(voltageV, proc.nominalVoltageV, 5, 60);
  const I = safePos(currentA, proc.nominalCurrentA, 20, 1200);
  const vMmMin = safePos(travelSpeedMmMin, proc.nominalTravelSpeedMmMin, 20, 1500);
  const eta = proc.thermalEfficiencyEta;

  const hiNomKjMm = (V * I * 60) / (1000 * vMmMin);
  const hiEffKjMm = eta * hiNomKjMm;

  return {
    eta,
    hiNomKjMm: Math.round(hiNomKjMm * 1000) / 1000,
    hiEffKjMm: Math.round(hiEffKjMm * 1000) / 1000,
  };
}

/**
 * Auto-links shell course thickness t_nom to bevel preparation and pass count.
 * Single-V 60° for t <= 16 mm, Double-V 60° for t > 16 mm (distortion control).
 */
export function computeBevelAndPasses(thicknessMm: number): BevelSpec {
  const t = safePos(thicknessMm, 10, 5, 50);
  const rootFaceMm = 1.5;
  const rootGapMm = 2.0;
  const tan30 = Math.tan((30 * Math.PI) / 180);

  if (t <= 16) {
    const bevelDepth = Math.max(1, t - rootFaceMm);
    const areaMm2 = rootGapMm * t + bevelDepth * bevelDepth * tan30 + t * 1.4; // includes cap/reinforcement
    const rootPasses = 1;
    const fillPasses = Math.max(0, Math.ceil((t - 6) / 3.5));
    const capPasses = t >= 12 ? 2 : 1;
    return {
      grooveType: 'Single-V 60°',
      grooveTypeAr: 'شطف مفرد Single-V (زاوية 60°)',
      rootFaceMm,
      rootGapMm,
      backGougeRequired: false,
      rootPasses,
      fillPasses,
      capPasses,
      totalPasses: rootPasses + fillPasses + capPasses,
      weldCrossSectionMm2: Math.round(areaMm2 * 10) / 10,
    };
  }

  const halfDepth = Math.max(2, (t - rootFaceMm) / 2);
  const areaMm2 = rootGapMm * t + 2 * halfDepth * halfDepth * tan30 + t * 1.6;
  const rootPasses = 2; // front root + back-gouged root
  const fillPasses = Math.max(2, Math.ceil((t - 10) / 3.0));
  const capPasses = 2; // inner + outer cap
  return {
    grooveType: 'Double-V 60°',
    grooveTypeAr: 'شطف مزدوج Double-V (زاوية 60° — تحكم بالتشوه)',
    rootFaceMm,
    rootGapMm,
    backGougeRequired: true,
    rootPasses,
    fillPasses,
    capPasses,
    totalPasses: rootPasses + fillPasses + capPasses,
    weldCrossSectionMm2: Math.round(areaMm2 * 10) / 10,
  };
}

/** Required minimum preheat [°C] from coupled CE_IIW and plate thickness. */
export function computeRequiredPreheatC(ceIiwPct: number, thicknessMm: number): number {
  const t = safePos(thicknessMm, 10, 5, 50);
  if (ceIiwPct > 0.45) return t >= 18 ? 150 : 125;
  if (ceIiwPct >= 0.4) return t >= 18 ? 100 : 75;
  return t >= 25 ? 50 : 10;
}

/**
 * Returns safe welding parameters inside the WPS envelope that eliminate all active defects.
 */
export function computeSafeFixParams(
  processId: WeldingProcessId,
  ceIiwPct: number,
  thicknessMm: number
): WeldingParams {
  const proc = WELDING_PROCESSES[processId] ?? WELDING_PROCESSES.SAW;
  const reqPreheat = computeRequiredPreheatC(ceIiwPct, thicknessMm);
  return {
    processId: proc.id,
    voltageV: proc.nominalVoltageV,
    currentA: proc.nominalCurrentA,
    travelSpeedMmMin: proc.nominalTravelSpeedMmMin,
    preheatC: Math.max(reqPreheat, 50),
    moistureRisk: false,
    slagTrapRisk: false,
  };
}

/**
 * Full welding physics evaluation: HI, WPS window, 4-factor HICC risk, defect diagnosis,
 * bevel/passes, and 4-process quantitative comparison across total tank weld meters.
 */
export function evaluateWelding(
  params: WeldingParams,
  steelGradeId: SteelGradeId,
  thicknessMm: number,
  totalWeldLengthM: number,
  costAssumptions: CostAssumptions
): WeldingEvaluation {
  const proc = WELDING_PROCESSES[params.processId] ?? WELDING_PROCESSES.SAW;
  const grade = STEEL_GRADES[steelGradeId] ?? STEEL_GRADES.A36;
  const t = safePos(thicknessMm, 10, 5, 50);
  const weldLenM = safePos(totalWeldLengthM, 180, 10, 5000);

  const chemistry: SteelChemistry = {
    ...grade.representativeChemistry,
    ...(params.customChemistry ?? {}),
  };

  const ceIiwPct = computeCarbonEquivalentIIW(chemistry);
  const ceRiskBand: WeldingEvaluation['ceRiskBand'] =
    ceIiwPct > 0.45 ? 'high' : ceIiwPct >= 0.4 ? 'moderate' : 'good';

  const { eta, hiNomKjMm, hiEffKjMm } = computeHeatInput(
    proc.id,
    params.voltageV,
    params.currentA,
    params.travelSpeedMmMin
  );

  const wpsHiMinKjMm = proc.wpsHiMinKjMm;
  const wpsHiMaxKjMm = proc.wpsHiMaxKjMm;
  const margin = (wpsHiMaxKjMm - wpsHiMinKjMm) * 0.1;

  let wpsStatus: WeldingEvaluation['wpsStatus'] = 'PASS';
  let wpsDeviationAr: string | null = null;
  if (hiEffKjMm < wpsHiMinKjMm) {
    wpsStatus = 'FAIL';
    wpsDeviationAr = `الدخل الحراري (${hiEffKjMm.toFixed(2)} kJ/mm) أقل من الحد الأدنى (${wpsHiMinKjMm.toFixed(2)} kJ/mm) — خطر نقص انصهار وتبريد سريع.`;
  } else if (hiEffKjMm > wpsHiMaxKjMm) {
    wpsStatus = 'FAIL';
    wpsDeviationAr = `الدخل الحراري (${hiEffKjMm.toFixed(2)} kJ/mm) يتجاوز الحد الأعلى (${wpsHiMaxKjMm.toFixed(2)} kJ/mm) — خطر نحر وتضخم HAZ.`;
  } else if (hiEffKjMm < wpsHiMinKjMm + margin || hiEffKjMm > wpsHiMaxKjMm - margin) {
    wpsStatus = 'WARNING';
    wpsDeviationAr = `الدخل الحراري (${hiEffKjMm.toFixed(2)} kJ/mm) قريب من هامش حدود WPS (±10%).`;
  }

  const requiredPreheatC = computeRequiredPreheatC(ceIiwPct, t);
  const preheatOk = params.preheatC + 1e-6 >= requiredPreheatC;

  // Coupled 4-factor HICC risk score (0..100): CE_IIW + thickness + cooling (low HI) + preheat/moisture
  const ceFactor = Math.max(0, (ceIiwPct - 0.34) / 0.18) * 40;
  const thickFactor = Math.max(0, (t - 8) / 28) * 20;
  const coolFactor = hiEffKjMm < wpsHiMinKjMm ? 20 : hiEffKjMm < wpsHiMinKjMm + margin ? 10 : 0;
  const preheatFactor = !preheatOk ? 20 : 0;
  const moistureFactor = params.moistureRisk ? 18 : 0;
  const hiccRiskScore = Math.round(
    Math.min(100, ceFactor + thickFactor + coolFactor + preheatFactor + moistureFactor)
  );

  // Active defects evaluation
  const activeDefects: ActiveDefectInfo[] = [];
  if (hiEffKjMm < wpsHiMinKjMm) {
    activeDefects.push({ ...WELD_DEFECTS_CATALOG.lack_of_fusion, severity: 'alarm' });
  }
  if (hiEffKjMm > wpsHiMaxKjMm) {
    activeDefects.push({ ...WELD_DEFECTS_CATALOG.undercut, severity: 'alarm' });
  }
  if (hiccRiskScore >= 55 || (ceIiwPct >= 0.4 && !preheatOk && params.moistureRisk)) {
    activeDefects.push({ ...WELD_DEFECTS_CATALOG.cold_crack, severity: 'alarm' });
  }
  if (params.moistureRisk) {
    activeDefects.push({ ...WELD_DEFECTS_CATALOG.porosity, severity: 'caution' });
  }

  let gtawSlagGuardNoteAr: string | null = null;
  if (params.slagTrapRisk) {
    if (proc.producesSlag) {
      activeDefects.push({ ...WELD_DEFECTS_CATALOG.slag_inclusion, severity: 'alarm' });
    } else {
      gtawSlagGuardNoteAr =
        'عملية GTAW (TIG) تستخدم غازاً خاملاً وبدون أي خبث (Slag-free)، لذا لا يمكن فيزيائياً حدوث شوائب خبث؛ العيب المناظر فيها هو شوائب التنجستن. لمحاكاة Slag Inclusion حُوّل الفحص إلى ملاحظة عملية على SMAW/FCAW.';
    }
  }

  const bevel = computeBevelAndPasses(t);
  // Qualitative schematic HAZ width [mm] proportional to sqrt(HI_eff)
  const hazWidthMm = Math.round(Math.min(8.0, Math.max(1.2, 2.2 * Math.sqrt(hiEffKjMm))) * 10) / 10;

  // Weld metal deposited mass [kg] over total tank weld length (cross-section * length * 7850)
  const weldMetalMassKg = Math.round(bevel.weldCrossSectionMm2 * 1e-6 * weldLenM * 7850 * 10) / 10;

  // Quantitative 4-process comparison on total weld metal mass
  const sawSpec = WELDING_PROCESSES.SAW;
  const sawHours = weldMetalMassKg / sawSpec.depositionRateKgHr;
  const sawCost =
    weldMetalMassKg * costAssumptions.consumableUsdPerKg * sawSpec.consumableCostFactor +
    sawHours * costAssumptions.laborUsdPerHr;

  const processComparison: ProcessComparisonRow[] = WELDING_PROCESS_LIST.map((p) => {
    const hours = weldMetalMassKg / p.depositionRateKgHr;
    const costUsd =
      weldMetalMassKg * costAssumptions.consumableUsdPerKg * p.consumableCostFactor +
      hours * costAssumptions.laborUsdPerHr;
    return {
      processId: p.id,
      label: p.nameAr,
      awsClass: p.awsClass,
      suitableForVertical3G: p.id !== 'SAW',
      positionsAr: p.positionsAr,
      depositionRateKgHr: p.depositionRateKgHr,
      weldMetalKg: weldMetalMassKg,
      arcHours: Math.round(hours * 10) / 10,
      estimatedCostUsd: Math.round(costUsd),
      costDeltaVsSawUsd: Math.round(costUsd - sawCost),
    };
  });

  return {
    process: proc,
    eta,
    hiNomKjMm,
    hiEffKjMm,
    wpsHiMinKjMm,
    wpsHiMaxKjMm,
    wpsStatus,
    wpsDeviationAr,
    chemistry,
    ceIiwPct,
    ceRiskBand,
    requiredPreheatC,
    preheatOk,
    hiccRiskScore,
    bevel,
    activeDefects,
    gtawSlagGuardNoteAr,
    hazWidthMm,
    weldMetalMassKg,
    processComparison,
  };
}
