import {
  API650_MIN_SHELL_THICKNESS,
  COMMERCIAL_PLATE_THICKNESSES_MM,
  PHYSICAL_CONSTANTS,
  TOP_CURB_ANGLES,
} from '../data/standardsData.ts';
import { STEEL_GRADES } from '../data/steelMtrData.ts';
import type {
  CourseSizingResult,
  FrangibleResult,
  HydrostaticPoint,
  SizingResult,
  TankDesignInputs,
} from '../data/types.ts';

function clampFinite(value: number, fallback: number, min: number, max: number): number {
  if (!Number.isFinite(value)) return fallback;
  return Math.min(max, Math.max(min, value));
}

/**
 * API 650 Sec. 5.6.1.1 Minimum Nominal Shell Plate Thickness [mm].
 * Based strictly on nominal tank diameter D [m].
 */
export function getMinNominalShellThickness(diameterM: number): number {
  const d = clampFinite(diameterM, 24, 0.5, 200);
  for (const row of API650_MIN_SHELL_THICKNESS) {
    if (d < row.maxDiameterExclusiveM) return row.thicknessMm;
  }
  return 10;
}

/**
 * Rounds required thickness [mm] upward to nearest standard commercial plate thickness.
 * For thicknesses exceeding 40 mm, rounds up to the next even 2 mm increment.
 */
export function roundToCommercialPlate(reqMm: number): number {
  const safeReq = Number.isFinite(reqMm) && reqMm > 0 ? reqMm : 5;
  for (const plate of COMMERCIAL_PLATE_THICKNESSES_MM) {
    if (plate + 1e-9 >= safeReq) return plate;
  }
  return Math.ceil(safeReq / 2) * 2;
}

/**
 * Computes shell course thicknesses using API 650 Sec. 5.6.3.2 (1-Foot Method, SI units).
 * STRICT RULE: NO joint efficiency E factor (E = 1.0 implicitly for full-penetration butt welds).
 * Unit Guard UG-01: shellWeightN is returned strictly in Newtons [N].
 */
export function computeApi650Sizing(rawInputs: TankDesignInputs): SizingResult {
  const D = clampFinite(rawInputs.diameterM, 24, 1.0, 120);
  const H = clampFinite(rawInputs.shellHeightM, 14.4, 1.5, 40);
  const courseHNominal = clampFinite(rawInputs.courseHeightM, 2.4, 1.0, 4.0);
  const maxLiquidH = clampFinite(rawInputs.maxLiquidHeightM, H * 0.96, 0.3, H);
  const G = clampFinite(rawInputs.specificGravity, 0.8, 0.5, 2.0);
  const CA = clampFinite(rawInputs.corrosionAllowanceMm, 1.5, 0, 10);
  const grade = STEEL_GRADES[rawInputs.steelGradeId] ?? STEEL_GRADES.A36;

  const g = PHYSICAL_CONSTANTS.GRAVITY_M_S2.value;
  const rhoSteel = PHYSICAL_CONSTANTS.STEEL_DENSITY_KG_M3.value;
  const c1ft = PHYSICAL_CONSTANTS.API650_1FT_CONST_SI.value;
  const offsetM = PHYSICAL_CONSTANTS.API650_1FT_OFFSET_M.value;
  const max1ftD = PHYSICAL_CONSTANTS.API650_1FT_MAX_DIAMETER_M.value;
  const bottomT = PHYSICAL_CONSTANTS.BOTTOM_PLATE_THICKNESS_MM.value;
  const roofT = PHYSICAL_CONSTANTS.ROOF_PLATE_THICKNESS_MM.value;

  const tMin = getMinNominalShellThickness(D);
  const numCourses = Math.max(1, Math.round(H / courseHNominal));
  const actualCourseH = H / numCourses;

  const courses: CourseSizingResult[] = [];
  let shellSteelVolumeM3 = 0;

  for (let i = 1; i <= numCourses; i++) {
    const bottomElev = (i - 1) * actualCourseH;
    const topElev = i * actualCourseH;
    const liquidHeadM = Math.max(0, maxLiquidH - bottomElev);
    const effectiveHeadM = Math.max(0, liquidHeadM - offsetM);

    // API 650 Sec. 5.6.3.2 (SI) — NO E factor
    const tdMm = (c1ft * D * effectiveHeadM * G) / grade.sdMpa + CA;
    const ttMm = (c1ft * D * effectiveHeadM) / grade.stMpa;
    const tReqMm = Math.max(tdMm, ttMm, tMin);

    let governingMode: CourseSizingResult['governingMode'] = 'code_min';
    if (tdMm >= ttMm && tdMm >= tMin) {
      governingMode = 'design';
    } else if (ttMm >= tdMm && ttMm >= tMin) {
      governingMode = 'hydrotest';
    }

    const tNomMm = roundToCommercialPlate(tReqMm);
    const courseVolM3 = Math.PI * D * actualCourseH * (tNomMm / 1000);
    shellSteelVolumeM3 += courseVolM3;

    courses.push({
      courseNumber: i,
      bottomElevationM: round2(bottomElev),
      topElevationM: round2(topElev),
      liquidHeadM: round2(liquidHeadM),
      effectiveHeadM: round2(effectiveHeadM),
      tdMm: round2(tdMm),
      ttMm: round2(ttMm),
      tMinMm: tMin,
      tReqMm: round2(tReqMm),
      tNomMm,
      governingMode,
      courseMassKg: round2(courseVolM3 * rhoSteel),
    });
  }

  // Ensure monotonic non-increasing nominal thickness upward
  for (let i = 1; i < courses.length; i++) {
    const prev = courses[i - 1];
    const curr = courses[i];
    if (curr.tNomMm > prev.tNomMm) {
      curr.tNomMm = prev.tNomMm;
      curr.governingMode = 'continuity';
    }
  }

  const shellMassKg = shellSteelVolumeM3 * rhoSteel;
  // Unit Guard UG-01: W strictly in Newtons [N]
  const shellWeightN = shellMassKg * g;

  const bottomAreaM2 = (Math.PI / 4) * D * D;
  const bottomMassKg = bottomAreaM2 * (bottomT / 1000) * rhoSteel;
  const roofSlope = clampFinite(rawInputs.roofSlopeRatio, 1 / 16, 1 / 32, 1 / 3);
  const roofAreaFactor = Math.sqrt(1 + roofSlope * roofSlope);
  const roofMassKg = bottomAreaM2 * roofAreaFactor * (roofT / 1000) * rhoSteel;
  const totalSteelMassTonnes = (shellMassKg + bottomMassKg + roofMassKg) / 1000;

  const nominalCapacityM3 = bottomAreaM2 * maxLiquidH;
  const nominalCapacityBbl = nominalCapacityM3 * PHYSICAL_CONSTANTS.M3_TO_BBL.value;

  // Approximate weld seam lengths across standard 8-10 m rolled shell plates
  const circumM = Math.PI * D;
  const platesPerCourse = Math.max(2, Math.ceil(circumM / 9.0));
  const totalVerticalSeamM = platesPerCourse * H;
  const totalGirthSeamM = Math.max(0, numCourses - 1) * circumM;
  const totalShellToBottomM = circumM; // internal + external fillet = 2 * circumM effective, tracked as single seam length
  const totalBottomLapM = bottomAreaM2 * 0.9; // typical rectangular lap plates ~1.8-2.4m wide
  const totalWeldLengthM =
    totalVerticalSeamM + totalGirthSeamM + totalShellToBottomM * 2 + totalBottomLapM;

  // Hydrostatic pressure profile (bottom to top)
  const samples = 12;
  const hydrostaticProfile: HydrostaticPoint[] = [];
  for (let s = 0; s <= samples; s++) {
    const elev = (s / samples) * maxLiquidH;
    const depth = Math.max(0, maxLiquidH - elev);
    const pressureKpa = (G * 1000 * g * depth) / 1000;
    const hoopForceKnPerM = (pressureKpa * D) / 2;
    hydrostaticProfile.push({
      depthM: round2(depth),
      elevationM: round2(elev),
      pressureKpa: round2(pressureKpa),
      hoopForceKnPerM: round2(hoopForceKnPerM),
    });
  }

  const exceedsOneFootLimit = D > max1ftD;
  const warningsAr: string[] = [];
  if (exceedsOneFootLimit) {
    warningsAr.push(
      `القطر الاسمي (${D.toFixed(1)} m) يتجاوز حد صلاحية طريقة القدم الواحد (${max1ftD} m) وفق API 650 Sec. 5.6.3.1 — يجب استخدام طريقة نقطة التصميم المتغيرة (Sec. 5.6.4).`
    );
  }
  const maxCourseThicknessMm = courses.reduce((m, c) => Math.max(m, c.tNomMm), 0);
  if (maxCourseThicknessMm > 40 && grade.id === 'A36') {
    warningsAr.push(
      `سماكة الحلقة الأولى (${maxCourseThicknessMm} mm) تتجاوز الحد المسموح لـ ASTM A36 (40 mm) في API 650.`
    );
  }

  return {
    courses,
    numCourses,
    minNominalThicknessMm: tMin,
    maxCourseThicknessMm,
    shellSteelVolumeM3: round3(shellSteelVolumeM3),
    shellMassKg: round2(shellMassKg),
    shellWeightN: Math.round(shellWeightN),
    bottomAreaM2: round2(bottomAreaM2),
    bottomMassKg: round2(bottomMassKg),
    roofMassKg: round2(roofMassKg),
    totalSteelMassTonnes: round2(totalSteelMassTonnes),
    nominalCapacityM3: round1(nominalCapacityM3),
    nominalCapacityBbl: round1(nominalCapacityBbl),
    totalVerticalSeamM: round1(totalVerticalSeamM),
    totalGirthSeamM: round1(totalGirthSeamM),
    totalShellToBottomM: round1(totalShellToBottomM),
    totalBottomLapM: round1(totalBottomLapM),
    totalWeldLengthM: round1(totalWeldLengthM),
    hydrostaticProfile,
    exceedsOneFootLimit,
    warningsAr,
  };
}

/**
 * Verifies Frangible Roof joint per API 650 Sec. 5.10.2.6 (SI) & Fig. F-2 analytical participating area.
 * Unit Guard UG-01: W MUST be in Newtons [N] strictly -> A_max in [mm²].
 */
export function computeFrangibleRoof(
  inputs: TankDesignInputs,
  sizing: SizingResult
): FrangibleResult {
  const D = clampFinite(inputs.diameterM, 24, 1.0, 120);
  const tanTheta = clampFinite(inputs.roofSlopeRatio, 1 / 16, 0.01, 0.5);
  const weldMm = clampFinite(inputs.roofWeldSizeMm, 5, 2, 16);
  const topAngle = TOP_CURB_ANGLES[inputs.topAngleId] ?? TOP_CURB_ANGLES.L75x75x10;
  const theta = Math.atan(tanTheta);
  const roofAngleDeg = (theta * 180) / Math.PI;

  const frangibleConst = PHYSICAL_CONSTANTS.FRANGIBLE_SI_CONST_N_MM2.value;
  const maxSlope = PHYSICAL_CONSTANTS.FRANGIBLE_MAX_SLOPE.value;
  const maxWeld = PHYSICAL_CONSTANTS.FRANGIBLE_MAX_WELD_MM.value;
  const trMm = PHYSICAL_CONSTANTS.ROOF_PLATE_THICKNESS_MM.value;

  // Strict Unit Guard UG-01: shellWeightN is in Newtons [N]
  const W = sizing.shellWeightN;
  const aMaxMm2 = W / (frangibleConst * tanTheta);

  // Analytical participating area per API 650 Fig. F-2
  const rcMm = (D * 1000) / 2;
  const topCourse = sizing.courses[sizing.courses.length - 1];
  const tTopMm = topCourse ? topCourse.tNomMm : sizing.minNominalThicknessMm;
  const whMm = Math.min(0.6 * Math.sqrt(rcMm * tTopMm), 16 * tTopMm);
  const sinTheta = Math.max(Math.sin(theta), 0.01);
  const r2Mm = rcMm / sinTheta;
  const wcMm = 0.3 * Math.sqrt(r2Mm * trMm);
  const aActualMm2 = topAngle.areaMm2 + whMm * tTopMm + wcMm * trMm;

  const slopeOk = tanTheta <= maxSlope + 1e-6;
  const weldOk = weldMm <= maxWeld + 1e-6;
  const areaOk = aActualMm2 <= aMaxMm2;
  const isFrangible = slopeOk && weldOk && areaOk;
  const safetyMargin = aActualMm2 > 0 ? aMaxMm2 / aActualMm2 : 0;

  const smallDiameterNoteAr = !areaOk
    ? `السقف غير قابل للانفصال (A_actual = ${aActualMm2.toFixed(0)} mm² > A_max = ${aMaxMm2.toFixed(0)} mm²). في الأقطار الصغيرة ينخفض وزن الجدار W فلا تتحقق شرطية Frangible — يوصى بتوفير تنفيس طارئ وفق API 2000 أو التصميم وفق API 650 Annex F.`
    : null;

  const ifrVentNoteAr =
    inputs.productId === 'jet_a1'
      ? 'ملاحظة IFR (API 650 Annex H.5.2.2): خزانات Jet A-1 ذات السقف العائم الداخلي مزودة بفتحات تهوية محيطية مفتوحة تمنع انحصار الضغط الانفجاري؛ يُعرض تحقق Frangible كفحص هيكلي إضافي.'
      : null;

  return {
    shellWeightN: W,
    roofSlopeRatio: tanTheta,
    roofAngleDeg: round2(roofAngleDeg),
    roofWeldSizeMm: weldMm,
    angleAreaMm2: topAngle.areaMm2,
    whMm: round1(whMm),
    wcMm: round1(wcMm),
    aActualMm2: round1(aActualMm2),
    aMaxMm2: round1(aMaxMm2),
    safetyMargin: round2(safetyMargin),
    slopeOk,
    weldOk,
    areaOk,
    isFrangible,
    smallDiameterNoteAr,
    ifrVentNoteAr,
    conservativeNoteAr:
      'تقريب متحفّظ آمن: استخدام وزن الجدار W_shell وحده دون وزن هيكل السقف المحمول يخفض A_max قليلاً ويمنح هامش أمان إضافياً.',
  };
}

function round1(n: number): number {
  return Math.round(n * 10) / 10;
}
function round2(n: number): number {
  return Math.round(n * 100) / 100;
}
function round3(n: number): number {
  return Math.round(n * 1000) / 1000;
}
