import type { CostAssumptions, TaggedValue } from './types.ts';

/**
 * Editable market unit-cost assumptions for Live Cost & CoPQ calculator.
 * Explicitly classified as economic_assumption — never portrayed as plant invoices.
 */
export const DEFAULT_COST_ASSUMPTIONS: CostAssumptions = {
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

export const COST_ASSUMPTION_LABELS: Record<keyof CostAssumptions, TaggedValue<string>> = {
  steelUsdPerTonne: {
    value: 'سعر ألواح الفولاذ',
    unit: 'USD/tonne',
    source: 'تقدير سوقي قابل للتعديل',
    classification: 'economic_assumption',
  },
  fabricationUsdPerTonne: {
    value: 'التصنيع والتشييد الميداني',
    unit: 'USD/tonne',
    source: 'تقدير سوقي قابل للتعديل',
    classification: 'economic_assumption',
  },
  ifrUsdPerM2: {
    value: 'السقف العائم الداخلي (IFR)',
    unit: 'USD/m²',
    source: 'تقدير سوقي قابل للتعديل',
    classification: 'economic_assumption',
  },
  ei1541UsdPerM2: {
    value: 'بطانة الإيبوكسي (EI 1541)',
    unit: 'USD/m²',
    source: 'تقدير سوقي قابل للتعديل',
    classification: 'economic_assumption',
  },
  sumpUsd: {
    value: 'حوض تصريف الماء والسحب العائم',
    unit: 'USD',
    source: 'تقدير سوقي قابل للتعديل',
    classification: 'economic_assumption',
  },
  consumableUsdPerKg: {
    value: 'مستهلكات اللحام (مرجعي)',
    unit: 'USD/kg',
    source: 'تقدير سوقي قابل للتعديل',
    classification: 'economic_assumption',
  },
  laborUsdPerHr: {
    value: 'تكلفة ساعة اللحام المؤهل',
    unit: 'USD/hr',
    source: 'تقدير سوقي قابل للتعديل',
    classification: 'economic_assumption',
  },
  rtShotUsd: {
    value: 'تكلفة صورة RT واحدة',
    unit: 'USD/shot',
    source: 'تقدير سوقي قابل للتعديل',
    classification: 'economic_assumption',
  },
  ndtBaseUsd: {
    value: 'البرنامج الأساسي لفحوصات NDT',
    unit: 'USD',
    source: 'تقدير سوقي قابل للتعديل',
    classification: 'economic_assumption',
  },
  repairCycleHours: {
    value: 'ساعات إعادة العمل لكل وصلة معيبة',
    unit: 'hr/repair',
    source: 'تقدير سوقي قابل للتعديل',
    classification: 'economic_assumption',
  },
  delayUsdPerCycle: {
    value: 'كلفة تأخير الجدول لكل دورة إصلاح',
    unit: 'USD/cycle',
    source: 'تقدير سوقي قابل للتعديل',
    classification: 'economic_assumption',
  },
};
