import type {
  FrangibleResult,
  KpiMetrics,
  SizingResult,
  StorySnapshot,
  WeldingEvaluation,
} from '../data/types.ts';

/**
 * Generates a single-line plain-language Arabic story for non-specialists:
 * Cause → Impact → Inspection Decision.
 */
export function generatePlainLanguageStory(
  sizing: SizingResult,
  frangible: FrangibleResult,
  welding: WeldingEvaluation,
  kpis: KpiMetrics
): StorySnapshot {
  if (welding.activeDefects.length > 0) {
    const def = welding.activeDefects[0];
    const causeAr = def.nameAr;
    const impactAr =
      kpis.hydrotestGate.status === 'HOLD'
        ? `تم قفل الاختبار الهيدروستاتيكي (${kpis.hydrotestGate.blockingWeldIds.length} وصلة معلّقة)`
        : 'مطلوب تصحيح معاملات اللحام لتفادي الرفض في NDT';
    const decisionAr = `افتح مختبر اللحام واضغط تطبيق الحل الوقائي`;
    return {
      severity: 'alarm',
      causeAr,
      impactAr,
      decisionAr,
      fullLineAr: `${causeAr} ← ${impactAr} ← ${decisionAr}.`,
    };
  }

  if (kpis.hydrotestGate.status === 'HOLD') {
    const causeAr = `فشل بوابة NDT حرجة (${kpis.hydrotestGate.blockingWeldIds.length} وصلة)`;
    const impactAr = 'يرتفع معدل الإصلاح وتكلفة سوء الجودة CoPQ';
    const decisionAr = 'الاختبار الهيدروستاتيكي مقفول حتى إغلاق الإصلاح';
    return {
      severity: 'alarm',
      causeAr,
      impactAr,
      decisionAr,
      fullLineAr: `${causeAr} ← ${impactAr} ← ${decisionAr}.`,
    };
  }

  if (!frangible.isFrangible) {
    const causeAr = !frangible.areaOk
      ? 'القطر صغير وانخفض وزن الجدار W عن حد Frangible'
      : 'تجاوز حد ميل السقف أو سماكة لحام الزاوية العلوية';
    const impactAr = 'السقف قد لا ينفصل كصمام أمان عند ضغط طارئ';
    const decisionAr = 'راجع API 2000 للتنفيس الطارئ أو Annex F';
    return {
      severity: 'caution',
      causeAr,
      impactAr,
      decisionAr,
      fullLineAr: `${causeAr} ← ${impactAr} ← ${decisionAr}.`,
    };
  }

  if (sizing.exceedsOneFootLimit) {
    return {
      severity: 'caution',
      causeAr: 'القطر أكبر من 61 م (حد طريقة القدم الواحد)',
      impactAr: 'تحتاج سماكات الحلقات إلى تدقيق إضافي',
      decisionAr: 'طبّق API 650 Sec. 5.6.4 (نقطة التصميم المتغيرة)',
      fullLineAr:
        'القطر أكبر من 61 م ← تحتاج السماكات إلى تدقيق إضافي ← طبّق API 650 Sec. 5.6.4.',
    };
  }

  if (welding.wpsStatus === 'WARNING') {
    return {
      severity: 'caution',
      causeAr: `الدخل الحراري (${welding.hiEffKjMm.toFixed(2)} kJ/mm) قريب من حد WPS`,
      impactAr: 'هامش الأمان الحراري منخفض (±10%)',
      decisionAr: 'راقب التيار والسرعة لإبقاء الوصلات ضمن النطاق الآمن',
      fullLineAr: `الدخل الحراري (${welding.hiEffKjMm.toFixed(2)} kJ/mm) قريب من حد WPS ← هامش أمان منخفض ← راقب التيار والسرعة.`,
    };
  }

  return {
    severity: 'nominal',
    causeAr: 'كافة حسابات API 650 ونافذة WPS ضمن الحدود القياسية',
    impactAr: `معدل الإصلاح ${kpis.weldRepairRatePct}% والقبول من أول مرة ${kpis.fttYieldPct}%`,
    decisionAr: 'معتمد وجاهز للاختبار الهيدروستاتيكي',
    fullLineAr: `الحسابات ونافذة WPS مطابقة ← قبول من أول مرة ${kpis.fttYieldPct}% ← جاهز للاختبار الهيدروستاتيكي.`,
  };
}
