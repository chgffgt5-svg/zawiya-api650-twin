import type {
  WeldDefectCatalogEntry,
  WeldDefectId,
  WeldingParams,
  WeldingProcessId,
  WeldingProcessSpec,
} from './types.ts';

/**
 * AWS A5.x consumables & EN 1011-1 / ISO/TR 18491 arc thermal efficiency η.
 * Scientific accuracy fix: SAW/AGW uses granular flux and is restricted to 1G/2G
 * (horizontal girth seams) — NOT 3G vertical shell seams. Vertical seams use SMAW/FCAW.
 */
export const WELDING_PROCESSES: Record<WeldingProcessId, WeldingProcessSpec> = {
  SAW: {
    id: 'SAW',
    nameEn: 'Submerged Arc Welding (SAW/AGW)',
    nameAr: 'القوس المغمور (SAW / AGW)',
    awsClass: 'F7A2-EM12K',
    awsSpec: 'AWS A5.17',
    asmeFNo: 'F-No. 6',
    thermalEfficiencyEta: 1.0,
    positionsAr: 'أفقي ومسطح (2G / 1G) — غير صالح للرأسي 3G بسبب سقوط الصهور',
    tankJointsAr: 'اللحامات الأفقية بين الحلقات (Girth Seams — 2G)',
    producesSlag: true,
    wpsHiMinKjMm: 1.5,
    wpsHiMaxKjMm: 3.5,
    nominalVoltageV: 30,
    nominalCurrentA: 520,
    nominalTravelSpeedMmMin: 400, // HI_eff = 1.0 * 30 * 520 * 60 / (1000 * 400) = 2.34 kJ/mm
    depositionRateKgHr: 6.5,
    consumableCostFactor: 1.0,
  },
  FCAW: {
    id: 'FCAW',
    nameEn: 'Flux-Cored Arc Welding (FCAW)',
    nameAr: 'السلك المملوء بالصهور (FCAW)',
    awsClass: 'E71T-1',
    awsSpec: 'AWS A5.20',
    asmeFNo: 'F-No. 6',
    thermalEfficiencyEta: 0.8,
    positionsAr: 'جميع الأوضاع (1G / 2G / 3G / 2F)',
    tankJointsAr: 'اللحامات الرأسية (3G)، ألواح القاع، والملحقات',
    producesSlag: true,
    wpsHiMinKjMm: 1.0,
    wpsHiMaxKjMm: 2.5,
    nominalVoltageV: 26,
    nominalCurrentA: 220,
    nominalTravelSpeedMmMin: 200, // HI_eff = 0.8 * 26 * 220 * 60 / (1000 * 200) = 1.3728 kJ/mm
    depositionRateKgHr: 3.8,
    consumableCostFactor: 1.18,
  },
  SMAW: {
    id: 'SMAW',
    nameEn: 'Shielded Metal Arc Welding (SMAW)',
    nameAr: 'القوس الكهربائي اليدوي (SMAW)',
    awsClass: 'E7018',
    awsSpec: 'AWS A5.1',
    asmeFNo: 'F-No. 4',
    thermalEfficiencyEta: 0.8,
    positionsAr: 'جميع الأوضاع (1G / 2G / 3G / 2F / الإصلاح)',
    tankJointsAr: 'وصلة القاع-الجدار (T-Joint)، الرأسي 3G، والإصلاحات',
    producesSlag: true,
    wpsHiMinKjMm: 0.8,
    wpsHiMaxKjMm: 2.2,
    nominalVoltageV: 24,
    nominalCurrentA: 140,
    nominalTravelSpeedMmMin: 120, // HI_eff = 0.8 * 24 * 140 * 60 / (1000 * 120) = 1.344 kJ/mm
    depositionRateKgHr: 1.4,
    consumableCostFactor: 1.32,
  },
  GTAW: {
    id: 'GTAW',
    nameEn: 'Gas Tungsten Arc Welding (GTAW/TIG)',
    nameAr: 'التنجستن بغاز خامل (GTAW / TIG)',
    awsClass: 'ER70S-6',
    awsSpec: 'AWS A5.18',
    asmeFNo: 'F-No. 6',
    thermalEfficiencyEta: 0.6,
    positionsAr: 'جميع الأوضاع — خالٍ تماماً من الخبث (Slag-free)',
    tankJointsAr: 'أشواط الجذر عالية الجودة للفوهات (Nozzle Root)',
    producesSlag: false,
    wpsHiMinKjMm: 0.6,
    wpsHiMaxKjMm: 1.8,
    nominalVoltageV: 14,
    nominalCurrentA: 145,
    nominalTravelSpeedMmMin: 75, // HI_eff = 0.6 * 14 * 145 * 60 / (1000 * 75) = 0.9744 kJ/mm
    depositionRateKgHr: 0.7,
    consumableCostFactor: 1.95,
  },
};

export const WELDING_PROCESS_LIST: WeldingProcessSpec[] = [
  WELDING_PROCESSES.SAW,
  WELDING_PROCESSES.FCAW,
  WELDING_PROCESSES.SMAW,
  WELDING_PROCESSES.GTAW,
];

export const WELD_DEFECTS_CATALOG: Record<WeldDefectId, WeldDefectCatalogEntry> = {
  lack_of_fusion: {
    id: 'lack_of_fusion',
    nameAr: 'نقص الانصهار (Lack of Fusion)',
    nameEn: 'Lack of Fusion (LOF)',
    causeAr: 'دخل حراري أقل من الحد الأدنى للـ WPS أو سرعة لحام زائدة تمنع انصهار حافة اللوح.',
    detectionMethod: 'UT',
    api650Clause: 'API 650 Sec. 8.3 / 8.1',
    detectionNoteAr: 'يُكتشف بوضوح كمؤشر صدى حاد مرتفع السعة في فحص الموجات فوق الصوتية (UT A-Scan) أو كخط داكن على فيلم RT عند موازاة الشعاع.',
    preventionAr: 'خفض سرعة الحركة v أو رفع التيار I لإعادة HI_eff داخل نافذة WPS، مع تنظيف حافة الشطف.',
  },
  cold_crack: {
    id: 'cold_crack',
    nameAr: 'تشقق بارد هيدروجيني (HICC)',
    nameEn: 'Hydrogen-Induced Cold Crack',
    causeAr: 'اقتران ارتفاع المكافئ الكربوني CE_IIW والسماكة مع تبريد سريع ونقص تسخين مسبق أو رطوبة بالصهور/الأقطاب.',
    detectionMethod: 'MT',
    api650Clause: 'API 650 Sec. 8.2 / 7.2',
    detectionNoteAr: 'يظهر كإشارة مغناطيسية خطية حادة في منطقة الـ HAZ بعد التبريد (24–48 ساعة)، وكصدى تشقق عميق بـ UT.',
    preventionAr: 'رفع التسخين المسبق (≥ 100–150°C حسب CE والسماكة)، استخدام أقطاب منخفضة الهيدروجين E7018 مجففة، وإبقاء HI_eff متزناً.',
  },
  undercut: {
    id: 'undercut',
    nameAr: 'نحر / حزّ جانبي (Undercut)',
    nameEn: 'Undercut',
    causeAr: 'دخل حراري مفرط يتجاوز الحد الأعلى للـ WPS أو جهد قوس مرتفع يؤدي لإذابة حافة اللوح دون ملئها.',
    detectionMethod: 'VT',
    api650Clause: 'API 650 Sec. 8.5 / 7.2.1.6',
    detectionNoteAr: 'يُكتشف بالفحص البصري القياسي (VT) ويظهر كظل داكن متصل على طول إصبع اللحام (Weld Toe) في فيلم RT.',
    preventionAr: 'خفض الجهد V والتيار I أو زيادة سرعة الحركة v للعودة إلى داخل نافذة WPS.',
  },
  porosity: {
    id: 'porosity',
    nameAr: 'مسامية غازية (Porosity)',
    nameEn: 'Gas Porosity',
    causeAr: 'احتباس غازات (هيدروجين/نيتروجين) بسبب رطوبة الأقطاب/الصهور أو ضعف التغطية الغازية أو تلوث السطح بالزيت والصدأ.',
    detectionMethod: 'RT',
    api650Clause: 'API 650 Sec. 8.1 / ASME VIII UW-51',
    detectionNoteAr: 'تظهر كبقع دائرية داكنة منفردة أو عنقودية على فيلم التصوير الإشعاعي (RT Film) بانخفاض الكثافة.',
    preventionAr: 'تجفيف أقطاب E7018 بالفرن، إزالة الرطوبة/الصدأ والزيوت، وضبط معدل الغاز الواقي أو عمق بودرة SAW.',
  },
  slag_inclusion: {
    id: 'slag_inclusion',
    nameAr: 'شوائب خبث (Slag Inclusion)',
    nameEn: 'Slag Inclusion',
    causeAr: 'عدم إزالة طبقة الخبث بالكامل بين الأشواط في عمليات SAW/SMAW/FCAW أو زاوية شطف ضيقة.',
    detectionMethod: 'RT',
    api650Clause: 'API 650 Sec. 8.1 / 8.3',
    detectionNoteAr: 'تظهر كبقع داكنة غير منتظمة الشكل أو مستطيلة على فيلم RT ومؤشرات داخلية متفرقة بـ UT.',
    preventionAr: 'التنظيف الميكانيكي التام للخبث بين كل شوطين، وضمان زاوية شطف 60° وطاقة قوس مناسبة لصعود الخبث.',
    requiresSlagProcess: true,
    recommendedProcessIfUnsupported: 'SMAW',
  },
};

export const DEFAULT_WELDING_PARAMS: WeldingParams = {
  processId: 'SAW',
  voltageV: 30,
  currentA: 520,
  travelSpeedMmMin: 400,
  preheatC: 75,
  moistureRisk: false,
  slagTrapRisk: false,
};
