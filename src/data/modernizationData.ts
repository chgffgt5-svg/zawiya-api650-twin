import type { DataClassification, SteelGradeId, WeldingProcessId } from './types.ts';

export type ModernizationPresetId = 'legacy_1974' | 'modern_api650';

export interface ModernizationComparisonRow {
  id: string;
  domainAr: string;
  legacy1974Ar: string;
  modernApi650Ar: string;
  codeReference: string;
  constraintNoteAr: string;
  classification: DataClassification;
}

export interface ModernizationPresetConfig {
  id: ModernizationPresetId;
  titleAr: string;
  subtitleAr: string;
  steelGradeId: SteelGradeId;
  processId: WeldingProcessId;
  voltageV: number;
  currentA: number;
  travelSpeedMmMin: number;
  preheatC: number;
  noteAr: string;
}

/**
 * Documented engineering comparison between Legacy 1974-era tank construction
 * and Modern API 650 / ASME IX / Annex U alternatives.
 * STRICT RULE: Zero hardcoded cost-saving percentages — steel weight, arc hours,
 * and cost delta are computed live by the physics and cost engines.
 */
export const MODERNIZATION_COMPARISON_ROWS: ModernizationComparisonRow[] = [
  {
    id: 'welding_process',
    domainAr: 'عملية اللحام الرئيسية',
    legacy1974Ar: 'SMAW يدوي (E7018) لمعظم الوصلات الرأسية والأفقية',
    modernApi650Ar: 'AGW / SAW للوصلات الأفقية (2G) + EGW / FCAW للرأسية (3G)',
    codeReference: 'ASME Sec. IX / API 650 Sec. 9',
    constraintNoteAr: 'يلزم ضبط الدخل الحراري HI_eff والتحقق من اختبار الصدم Charpy V-Notch عند ارتفاع معدل الترسيب.',
    classification: 'standard',
  },
  {
    id: 'material_sizing',
    domainAr: 'السبيكة وطريقة الحساب الإنشائي',
    legacy1974Ar: 'ASTM A283 Gr.C / A36 مع طريقة القدم الواحد (Sec. 5.6.3)',
    modernApi650Ar: 'ASTM A516 Gr.70 مع نقطة التصميم المتغيرة (Sec. 5.6.4)',
    codeReference: 'API 650 Table 5-2a / Sec. 5.6.3 & 5.6.4',
    constraintNoteAr: 'تخفيض سماكة الفولاذ عبر A516 Gr.70 يرفع المكافئ الكربوني CE_IIW ويتطلب تسخيناً مسبقاً وضبط هيدروجين.',
    classification: 'standard',
  },
  {
    id: 'erection_method',
    domainAr: 'أسلوب التشييد الميداني',
    legacy1974Ar: 'Bottom-Up التقليدي بالرافعات (العمل على ارتفاعات)',
    modernApi650Ar: 'Hydraulic Jacking (Top-Down) بالروافع الهيدروليكية',
    codeReference: 'API 650 Sec. 7.2 / Industry Practice',
    constraintNoteAr: 'ينجز اللحام على ارتفاع آمن قريب من الأرض مع حماية السقف من الرياح، ويتطلب دقة تحكم بالأبعاد والانحراف.',
    classification: 'standard',
  },
  {
    id: 'ndt_method',
    domainAr: 'طريقة الفحص غير الإتلافي (NDT)',
    legacy1974Ar: 'Spot RT بالفيلم الإشعاعي (API 650 Sec. 8.1)',
    modernApi650Ar: 'Encoded PAUT / TOFD بالموجات فوق الصوتية المتقدمة',
    codeReference: 'API 650 Annex U (Ultrasonic Examination in Lieu of RT)',
    constraintNoteAr: 'مشروط بالمسح المشفّر (Encoded Recordable Scan) وموافقة المالك (Purchaser Approval).',
    classification: 'standard',
  },
];

export const MODERNIZATION_PRESETS: Record<ModernizationPresetId, ModernizationPresetConfig> = {
  legacy_1974: {
    id: 'legacy_1974',
    titleAr: 'التقليدي (عهد 1974)',
    subtitleAr: 'ASTM A283 Gr.C + SMAW (E7018) + RT',
    steelGradeId: 'A283_C',
    processId: 'SMAW',
    voltageV: 24,
    currentA: 140,
    travelSpeedMmMin: 120,
    preheatC: 50,
    noteAr: 'كل الفروق في وزن الفولاذ وساعات اللحام والتكلفة تُحسب لحظياً بواسطة المحرك الفيزيائي دون أي نسب مفترضة.',
  },
  modern_api650: {
    id: 'modern_api650',
    titleAr: 'الحديث (API 650 Modern)',
    subtitleAr: 'ASTM A516 Gr.70 + AGW/SAW (2G) + Encoded PAUT',
    steelGradeId: 'A516_70',
    processId: 'SAW',
    voltageV: 30,
    currentA: 520,
    travelSpeedMmMin: 400,
    preheatC: 100,
    noteAr: 'تطبيق A516 Gr.70 مع SAW (للأفقي 2G) يخفض وزن الفولاذ وساعات القوس — تُحسب الفروق فيزيائياً فوراً.',
  },
};
