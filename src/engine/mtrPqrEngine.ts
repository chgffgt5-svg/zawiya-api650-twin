import { STEEL_GRADES } from '../data/steelMtrData.ts';
import type {
  ChemLimit,
  MtrCertificate,
  MtrElementCheck,
  PqrDossier,
  PqrTestItem,
  SteelChemistry,
  SteelGradeId,
  WeldingEvaluation,
} from '../data/types.ts';
import { computeCarbonEquivalentIIW } from './weldingPhysics.ts';

function formatLimit(limit: ChemLimit): string {
  if (limit.min !== undefined && limit.max !== undefined) {
    return `${limit.min.toFixed(2)}–${limit.max.toFixed(2)}%`;
  }
  if (limit.max !== undefined) return `≤ ${limit.max.toFixed(3)}%`.replace(/0+%$/, '%').replace(/\.%$/, '%');
  if (limit.min !== undefined) return `≥ ${limit.min.toFixed(2)}%`;
  return '—';
}

/**
 * Generates a live Material Test Report (ASTM A6 / EN 10204 3.1) linked directly to CE_IIW.
 */
export function generateLiveMtr(
  steelGradeId: SteelGradeId,
  thicknessMm: number,
  customChemistry?: Partial<SteelChemistry>
): MtrCertificate {
  const grade = STEEL_GRADES[steelGradeId] ?? STEEL_GRADES.A36;
  const chemistry: SteelChemistry = {
    ...grade.representativeChemistry,
    ...(customChemistry ?? {}),
  };
  const limits = grade.getLimitsForThickness(thicknessMm);
  const keys: Array<keyof SteelChemistry> = ['C', 'Mn', 'P', 'S', 'Si'];

  const elementChecks: MtrElementCheck[] = keys.map((symbol) => {
    const val = chemistry[symbol];
    const limit = limits[symbol] ?? {};
    const passMin = limit.min === undefined || val + 1e-9 >= limit.min;
    const passMax = limit.max === undefined || val - 1e-9 <= limit.max;
    return {
      symbol,
      measuredPct: Math.round(val * 1000) / 1000,
      limitLabel: formatLimit(limit),
      withinLimit: passMin && passMax,
    };
  });

  return {
    certificateNo: `MTR-EN10204-3.1-${grade.id}`,
    standardRef: `${grade.astmSpec} / ASTM A6 / EN 10204 3.1`,
    heatNo: grade.representativeHeatNo,
    steelGradeId: grade.id,
    steelName: grade.name,
    asmePNo: grade.asmePNo,
    thicknessMm,
    chemistry,
    elementChecks,
    allChemistryPass: elementChecks.every((c) => c.withinLimit),
    fyMeasuredMpa: grade.representativeYieldMpa,
    fuMeasuredMpa: grade.representativeTensileMpa,
    elongationPct: grade.representativeElongationPct,
    ceIiwPct: computeCarbonEquivalentIIW(chemistry),
    classification: 'representative_mill_heat',
  };
}

/**
 * Generates ASME BPVC Section IX PQR qualification tests matrix (Table QW-451)
 * + API 650 Sec. 4.2.9 impact check + final hydrotest gate stamp.
 */
export function generatePqrMatrix(
  steelGradeId: SteelGradeId,
  thicknessMm: number,
  weldingEval: WeldingEvaluation,
  hydrotestReady: boolean,
  mtrAllPass: boolean
): PqrDossier {
  const grade = STEEL_GRADES[steelGradeId] ?? STEEL_GRADES.A36;
  const t = Math.max(5, thicknessMm);
  const useSideBend = t >= 10;
  const hasColdCrack = weldingEval.activeDefects.some((d) => d.id === 'cold_crack');
  const hasLofOrSlag = weldingEval.activeDefects.some(
    (d) => d.id === 'lack_of_fusion' || d.id === 'slag_inclusion'
  );
  const hasUndercut = weldingEval.activeDefects.some((d) => d.id === 'undercut');
  const cvnRequired = t >= 16 || grade.id === 'A516_70';

  const tests: PqrTestItem[] = [
    {
      id: 'tensile',
      testNameAr: 'اختبار الشد المستعرض (Transverse Tensile)',
      testNameEn: 'Reduced-Section Tensile',
      standardClause: 'ASME Sec. IX QW-451.1 / QW-150',
      requirementAr: `F_u ≥ ${grade.fuMinMpa} MPa (كسر في المعدن الأساس أو أعلى من الحد الأدنى)`,
      specimenCount: '2× عينات',
      resultStatus: hasLofOrSlag || !mtrAllPass ? 'FAIL' : 'PASS',
      detailAr:
        hasLofOrSlag || !mtrAllPass
          ? 'تأثرت مقاومة الشد بسبب نقص انصهار/خبث أو تجاوز كيمياء اللوح.'
          : `مطابق — F_u المقاس النموذجي ≈ ${grade.representativeTensileMpa} MPa.`,
    },
    {
      id: 'guided_bend',
      testNameAr: useSideBend
        ? 'اختبار الثني الجانبي الموجّه (Side Bend)'
        : 'اختبار ثني الجذر والوجه الموجّه (Root & Face Bend)',
      testNameEn: useSideBend ? '4× Side Bend (QW-160)' : '2× Root + 2× Face Bend (QW-160)',
      standardClause: 'ASME Sec. IX QW-451.1 / QW-163',
      requirementAr: 'لا يوجد شرخ مفتوح > 3.2 mm في أي اتجاه بعد الثني 180°',
      specimenCount: useSideBend ? '4× ثني جانبي' : '2× جذر + 2× وجه',
      resultStatus: hasColdCrack || hasLofOrSlag || hasUndercut ? 'FAIL' : 'PASS',
      detailAr:
        hasColdCrack || hasLofOrSlag || hasUndercut
          ? 'ظهور تشقق/فتح في منطقة الثني نتيجة عيب نشط بالوصلة أو HAZ.'
          : 'مطابق — اجتازت العينات زاوية الثني 180° دون شقوق.',
    },
    {
      id: 'cvn_impact',
      testNameAr: 'اختبار الصدم شاربي (Charpy V-Notch)',
      testNameEn: 'CVN Impact Toughness',
      standardClause: 'API 650 Sec. 4.2.9 / Sec. 9.2.2',
      requirementAr: cvnRequired
        ? 'مطلوب للسماكات/الخدمة الحساسة — طاقة امتصاص ≥ 20 J (طولي/عرضي حسب المجموعة)'
        : 'غير إلزامي للسماكة الحالية والخدمة الاعتيادية',
      specimenCount: cvnRequired ? '3× عينات (WM + HAZ)' : '—',
      resultStatus: !cvnRequired ? 'NOT_REQUIRED' : weldingEval.hiEffKjMm > weldingEval.wpsHiMaxKjMm || hasColdCrack ? 'FAIL' : 'PASS',
      detailAr: !cvnRequired
        ? 'خارج نطاق إلزام CVN للظروف التصميمية الافتراضية.'
        : weldingEval.hiEffKjMm > weldingEval.wpsHiMaxKjMm || hasColdCrack
          ? 'تدهور متانة الـ HAZ بسبب دخل حراري مفرط أو خطر HICC.'
          : 'مطابق — متانة منطقة HAZ ضمن متطلبات API 650.',
    },
    {
      id: 'macro_etch',
      testNameAr: 'الفحص الماكروسكوبي للمقطع (Macro-Etch)',
      testNameEn: 'Macro Examination',
      standardClause: 'ASME Sec. IX QW-183 / API 650 Sec. 7.2',
      requirementAr: 'اندماج كامل وخلوّ من الشقوق والفجوات بين الأشواط',
      specimenCount: '1× مقطع عرضي',
      resultStatus: weldingEval.activeDefects.length > 0 ? 'FAIL' : 'PASS',
      detailAr:
        weldingEval.activeDefects.length > 0
          ? `تم رصد ${weldingEval.activeDefects.length} عيب/مخالفة في محاكاة المقطع العرضي.`
          : 'مطابق — تداخل أشواط نظيف وتدرج HAZ متزن.',
    },
  ];

  const allTestsPass = tests.every((item) => item.resultStatus !== 'FAIL');
  const finalStamp: PqrDossier['finalStamp'] =
    allTestsPass && hydrotestReady && mtrAllPass ? 'APPROVED FOR HYDROTEST' : 'REJECTED';

  return {
    pqrNo: `PQR-ZW-${weldingEval.process.id}-01`,
    wpsNo: `WPS-ZW-${weldingEval.process.id}-P1`,
    codeRef: 'ASME BPVC Sec. IX / API 650 Sec. 9',
    processId: weldingEval.process.id,
    pNo: grade.asmePNo,
    fNo: weldingEval.process.asmeFNo,
    thicknessMm: t,
    qualifiedRangeMm: `${Math.max(1.5, Math.round(t * 0.5))} – ${Math.min(50, Math.round(t * 2))} mm`,
    tests,
    allTestsPass,
    finalStamp,
  };
}
