import { PRODUCT_SPECS } from '../data/standardsData.ts';
import { STEEL_GRADES } from '../data/steelMtrData.ts';
import type {
  CostAssumptions,
  CostBreakdown,
  KpiMetrics,
  SizingResult,
  TankDesignInputs,
  WeldingEvaluation,
} from '../data/types.ts';

/**
 * Live Total Tank Cost, Baseline Delta & CoPQ Calculator.
 * All unit rates come from editable CostAssumptions (economic_assumption).
 */
export function computeTankCost(
  inputs: TankDesignInputs,
  sizing: SizingResult,
  weldingEval: WeldingEvaluation,
  kpis: KpiMetrics,
  assumptions: CostAssumptions,
  baselineTotalUsd?: number
): CostBreakdown {
  const grade = STEEL_GRADES[inputs.steelGradeId] ?? STEEL_GRADES.A36;
  const product = PRODUCT_SPECS[inputs.productId] ?? PRODUCT_SPECS.kerosene;

  const steelUsd = sizing.totalSteelMassTonnes * assumptions.steelUsdPerTonne * grade.costMultiplier;
  const fabricationUsd = sizing.totalSteelMassTonnes * assumptions.fabricationUsdPerTonne;

  const ifrUsd = product.requiresIfr ? sizing.bottomAreaM2 * assumptions.ifrUsdPerM2 : 0;
  const interiorShellAreaM2 = Math.PI * inputs.diameterM * inputs.shellHeightM * 0.25 + sizing.bottomAreaM2;
  const ei1541Usd = product.requiresEi1541Lining ? interiorShellAreaM2 * assumptions.ei1541UsdPerM2 : 0;
  const sumpUsd = product.requiresSlopedBottomSump ? assumptions.sumpUsd : 0;
  const productPackageUsd = ifrUsd + ei1541Usd + sumpUsd;

  const weldingConsumablesUsd =
    weldingEval.weldMetalMassKg * assumptions.consumableUsdPerKg * weldingEval.process.consumableCostFactor;
  const weldingHours = weldingEval.weldMetalMassKg / Math.max(0.4, weldingEval.process.depositionRateKgHr);
  const weldingLaborUsd = weldingHours * assumptions.laborUsdPerHr;

  const baseRtShots = Math.max(12, Math.round(sizing.totalVerticalSeamM / 10 + sizing.totalGirthSeamM / 20));
  const ndtInspectionUsd = assumptions.ndtBaseUsd + baseRtShots * assumptions.rtShotUsd;

  // CoPQ scales directly with actual weld repair rate
  const repairCycles = Math.max(0, Math.round((kpis.weldRepairRatePct / 100) * 26));
  const copqReworkLabor = repairCycles * assumptions.repairCycleHours * assumptions.laborUsdPerHr;
  const copqRtRetakes = repairCycles * 2 * assumptions.rtShotUsd;
  const copqConsumables = repairCycles * 3.5 * assumptions.consumableUsdPerKg;
  const copqDelay = repairCycles * assumptions.delayUsdPerCycle;
  const copqRepairUsd = copqReworkLabor + copqRtRetakes + copqConsumables + copqDelay;
  const estimatedDelayDays = Math.round(repairCycles * 0.75 * 10) / 10;

  const totalUsd = Math.round(
    steelUsd +
      fabricationUsd +
      productPackageUsd +
      weldingConsumablesUsd +
      weldingLaborUsd +
      ndtInspectionUsd +
      copqRepairUsd
  );

  const baseline = baselineTotalUsd !== undefined && Number.isFinite(baselineTotalUsd) ? baselineTotalUsd : totalUsd;
  const deltaUsd = totalUsd - baseline;
  const deltaPct = baseline > 0 ? Math.round((deltaUsd / baseline) * 1000) / 10 : 0;

  return {
    steelUsd: Math.round(steelUsd),
    fabricationUsd: Math.round(fabricationUsd),
    productPackageUsd: Math.round(productPackageUsd),
    ifrUsd: Math.round(ifrUsd),
    ei1541Usd: Math.round(ei1541Usd),
    sumpUsd: Math.round(sumpUsd),
    weldingConsumablesUsd: Math.round(weldingConsumablesUsd),
    weldingLaborUsd: Math.round(weldingLaborUsd),
    ndtInspectionUsd: Math.round(ndtInspectionUsd),
    copqRepairUsd: Math.round(copqRepairUsd),
    estimatedDelayDays,
    totalUsd,
    baselineTotalUsd: Math.round(baseline),
    deltaUsd: Math.round(deltaUsd),
    deltaPct,
  };
}
