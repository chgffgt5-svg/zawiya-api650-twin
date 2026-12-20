import type {
  ProductId,
  ProductSpec,
  TaggedValue,
  TankDesignInputs,
  TopAngleId,
  TopCurbAngleSpec,
} from './types.ts';

/**
 * Verified physical & code constants. Zero invented numbers.
 */
export const PHYSICAL_CONSTANTS = {
  GRAVITY_M_S2: {
    value: 9.80665,
    unit: 'm/s²',
    source: 'ISO 80000-3 / NIST Standard Gravity',
    classification: 'standard',
  } as TaggedValue<number>,
  STEEL_DENSITY_KG_M3: {
    value: 7850,
    unit: 'kg/m³',
    source: 'API 650 / Structural Carbon Steel Reference',
    classification: 'standard',
  } as TaggedValue<number>,
  API650_1FT_CONST_SI: {
    value: 4.9,
    unit: 'mm·MPa/(m²)',
    source: 'API Standard 650 (13th Ed.)',
    clause: 'Sec. 5.6.3.2',
    classification: 'standard',
    noteAr: 'تفترض المعادلة لحامات تناكبية كاملة الاختراق (E = 1.0 ضمنياً) ولا تقبل معامل كفاءة الوصلة E.',
  } as TaggedValue<number>,
  API650_1FT_OFFSET_M: {
    value: 0.3,
    unit: 'm',
    source: 'API Standard 650 (13th Ed.)',
    clause: 'Sec. 5.6.3.2',
    classification: 'standard',
  } as TaggedValue<number>,
  API650_1FT_MAX_DIAMETER_M: {
    value: 61,
    unit: 'm',
    source: 'API Standard 650 (13th Ed.)',
    clause: 'Sec. 5.6.3.1',
    classification: 'standard',
    noteAr: 'فوق قطر 61 م (200 قدم) يُلزم الكود باستخدام طريقة نقطة التصميم المتغيرة (Sec. 5.6.4).',
  } as TaggedValue<number>,
  FRANGIBLE_SI_CONST_N_MM2: {
    value: 1390,
    unit: 'N/mm²',
    source: 'API Standard 650 (13th Ed., SI)',
    clause: 'Sec. 5.10.2.6',
    classification: 'standard',
    noteAr: 'المكافئ المتري للثابت 201,000 psi. يتطلب إدخال وزن الجدار W بوحدة نيوتن (N) حصراً.',
  } as TaggedValue<number>,
  FRANGIBLE_MAX_SLOPE: {
    value: 1 / 6,
    unit: 'ratio',
    source: 'API Standard 650 (13th Ed.)',
    clause: 'Sec. 5.10.2.6',
    classification: 'standard',
  } as TaggedValue<number>,
  FRANGIBLE_MAX_WELD_MM: {
    value: 5,
    unit: 'mm',
    source: 'API Standard 650 (13th Ed.)',
    clause: 'Sec. 5.10.2.6',
    classification: 'standard',
  } as TaggedValue<number>,
  ROOF_PLATE_THICKNESS_MM: {
    value: 5,
    unit: 'mm',
    source: 'API Standard 650 (13th Ed.)',
    clause: 'Sec. 5.10.2.2',
    classification: 'standard',
  } as TaggedValue<number>,
  BOTTOM_PLATE_THICKNESS_MM: {
    value: 6,
    unit: 'mm',
    source: 'API Standard 650 (13th Ed.)',
    clause: 'Sec. 5.4.1',
    classification: 'standard',
  } as TaggedValue<number>,
  M3_TO_BBL: {
    value: 6.28981,
    unit: 'bbl/m³',
    source: 'API MPMS / ISO Conversion Factor',
    classification: 'standard',
  } as TaggedValue<number>,
} as const;

/**
 * Verified public facts about Zawiya Refinery (Libya).
 * Zero unpublished tank capacities/dimensions included here.
 */
export const ZAWIYA_REFINERY_FACTS: Array<TaggedValue<string> & { labelAr: string }> = [
  {
    labelAr: 'المشغّل',
    value: 'شركة الزاوية لتكرير النفط (ARC) — المؤسسة الوطنية للنفط (NOC)',
    unit: '—',
    source: 'NOC / ARC Public Profile',
    classification: 'verified_public_fact',
  },
  {
    labelAr: 'الموقع',
    value: 'ساحل البحر المتوسط، ~40–50 كم غرب طرابلس، ليبيا',
    unit: '—',
    source: 'NOC / S&P Global / Reuters',
    classification: 'verified_public_fact',
  },
  {
    labelAr: 'الطاقة التصميمية',
    value: '~120,000 برميل/يوم (وحدتا تقطير جوي)',
    unit: 'bbl/day',
    source: 'NOC / Argus Media / S&P Global',
    classification: 'verified_public_fact',
  },
  {
    labelAr: 'التغذية الرئيسية',
    value: 'خام حقل الشرارة (El Sharara) عبر خط الأنابيب',
    unit: '—',
    source: 'NOC / Argus Media',
    classification: 'verified_public_fact',
  },
  {
    labelAr: 'سعات وأبعاد الخزانات الفردية',
    value: 'غير منشورة للعامة — فرضيات تصميمية قابلة للتعديل الحي',
    unit: '—',
    source: 'إفصاح الشفافية الهندسية',
    classification: 'design_assumption',
  },
];

export const PRODUCT_SPECS: Record<ProductId, ProductSpec> = {
  kerosene: {
    id: 'kerosene',
    nameAr: 'كيروسين (Kerosene)',
    nameEn: 'Kerosene (Grades 1-K / 2-K)',
    standardRef: 'ASTM D3699',
    densityRangeKgM3: '780–840 kg/m³',
    defaultSpecificGravity: 0.8,
    flashPointMinC: 38,
    freezingPointMaxC: null,
    sulfurMaxPct: '≤ 0.04% (1-K) / ≤ 0.30% (2-K)',
    requiresIfr: false,
    requiresEi1541Lining: false,
    requiresSlopedBottomSump: false,
    requiresFloatingSuction: false,
    roofTypeAr: 'سقف مخروطي ثابت (Fixed Cone Roof)',
    summaryAr: 'تخزين قياسي بكربون ستيل مع حماية قاع اعتيادية دون اشتراط سقف عائم داخلي.',
    classification: 'standard',
  },
  jet_a1: {
    id: 'jet_a1',
    nameAr: 'وقود طائرات (Jet A-1)',
    nameEn: 'Jet A-1 Aviation Turbine Fuel',
    standardRef: 'ASTM D1655 / DEF STAN 91-091 / EI 1541',
    densityRangeKgM3: '775–840 kg/m³',
    defaultSpecificGravity: 0.8,
    flashPointMinC: 38,
    freezingPointMaxC: -47,
    sulfurMaxPct: '≤ 0.30% mass',
    requiresIfr: true,
    requiresEi1541Lining: true,
    requiresSlopedBottomSump: true,
    requiresFloatingSuction: true,
    roofTypeAr: 'سقف مخروطي + سقف عائم داخلي (IFR — API 650 Annex H)',
    summaryAr: 'يُفعّل تلقائياً: سقف عائم داخلي IFR، بطانة إيبوكسي فاتحة وفق EI 1541، وقاع مائل مع حوض تصريف ماء (JIG 1).',
    classification: 'standard',
  },
};

/** API 650 Sec. 5.6.1.1 Minimum Nominal Shell Plate Thickness. */
export const API650_MIN_SHELL_THICKNESS = [
  { maxDiameterExclusiveM: 15, thicknessMm: 5, label: 'D < 15 m → 5 mm (3/16 in)' },
  { maxDiameterExclusiveM: 36, thicknessMm: 6, label: '15 ≤ D < 36 m → 6 mm (1/4 in)' },
  { maxDiameterExclusiveM: 60.0001, thicknessMm: 8, label: '36 ≤ D ≤ 60 m → 8 mm (5/16 in)' },
  { maxDiameterExclusiveM: Infinity, thicknessMm: 10, label: 'D > 60 m → 10 mm (3/8 in)' },
] as const;

export const COMMERCIAL_PLATE_THICKNESSES_MM: readonly number[] = [
  5, 6, 8, 10, 12, 14, 16, 18, 20, 22, 25, 28, 30, 32, 36, 40,
];

/** API 650 Sec. 5.1.5.9(e) typical top curb angles. */
export const TOP_CURB_ANGLES: Record<TopAngleId, TopCurbAngleSpec> = {
  L50x50x5: {
    id: 'L50x50x5',
    label: 'L 50 × 50 × 5 mm',
    areaMm2: 475,
    recommendedDiameterAr: 'D ≤ 11 m',
    clause: 'API 650 Sec. 5.1.5.9(e)',
  },
  L50x50x6: {
    id: 'L50x50x6',
    label: 'L 50 × 50 × 6 mm',
    areaMm2: 564,
    recommendedDiameterAr: '11 m < D ≤ 18 m',
    clause: 'API 650 Sec. 5.1.5.9(e)',
  },
  L75x75x10: {
    id: 'L75x75x10',
    label: 'L 75 × 75 × 10 mm',
    areaMm2: 1400,
    recommendedDiameterAr: 'D > 18 m',
    clause: 'API 650 Sec. 5.1.5.9(e)',
  },
};

/** Default design assumption tank geometry (editable live in Space 02). */
export const DEFAULT_TANK_INPUTS: TankDesignInputs = {
  productId: 'jet_a1',
  diameterM: 24.0,
  shellHeightM: 14.4,
  courseHeightM: 2.4,
  maxLiquidHeightM: 13.8,
  specificGravity: 0.8,
  corrosionAllowanceMm: 1.5,
  steelGradeId: 'A36',
  roofSlopeRatio: 1 / 16,
  roofWeldSizeMm: 5,
  topAngleId: 'L75x75x10',
};
