import {
  DEFAULT_ECON,
  DEFAULT_INPUTS,
  DEFECT_CATALOG,
  PRODUCTS,
  STEEL_GRADES,
  TOP_ANGLES,
  WELD_FAMILIES,
  WELD_PROCESSES,
} from '../data/catalog';
import type {
  BevelSpec,
  ChemistryData,
  ChemistryLimitRow,
  CodeWarning,
  CorePhysicsResult,
  CourseResult,
  DefectId,
  EconRates,
  ModernizationDelta,
  MtrCheckResult,
  PqrTestRow,
  SeamRecord,
  SeamStatus,
  SteelGradeId,
  SteelGradeSpec,
  TankInputs,
  WeldFamilyId,
  WeldProcessId,
  WeldProcessSpec,
} from '../data/types';

export const STD_PLATES = [5, 6, 8, 10, 12, 14, 16, 18, 20, 22, 25, 28, 30, 32, 36, 40];
export const G_ACC = 9.80665;
export const RHO_STEEL = 7850;
export const BBL_PER_M3 = 6.28981;

export function getGrade(id: SteelGradeId): SteelGradeSpec {
  return STEEL_GRADES.find((g) => g.id === id) ?? STEEL_GRADES[1];
}

export function getProcess(id: WeldProcessId): WeldProcessSpec {
  return WELD_PROCESSES[id] ?? WELD_PROCESSES.SAW;
}

export function getMinNominalThickness(D: number): number {
  if (D < 15) return 5;
  if (D < 36) return 6;
  if (D <= 60) return 8;
  return 10;
}

export function pickCommercialPlate(tReq: number): number {
  for (const t of STD_PLATES) {
    if (t >= tReq - 1e-9) return t;
  }
  return Math.ceil(tReq);
}

export function computeChemistryCheck(
  grade: SteelGradeSpec,
  chem: ChemistryData,
  maxT: number
): MtrCheckResult {
  const rows: ChemistryLimitRow[] = [];
  if (grade.id === 'A283_C') {
    rows.push({ el: 'C', val: chem.C, limitStr: '<= 0.24%', pass: chem.C <= 0.24 });
    rows.push({ el: 'Mn', val: chem.Mn, limitStr: '<= 0.90%', pass: chem.Mn <= 0.90 });
    rows.push({ el: 'P', val: chem.P, limitStr: '<= 0.035%', pass: chem.P <= 0.035 });
    rows.push({ el: 'S', val: chem.S, limitStr: '<= 0.040%', pass: chem.S <= 0.040 });
    rows.push({ el: 'Si', val: chem.Si, limitStr: '<= 0.40%', pass: chem.Si <= 0.40 });
  } else if (grade.id === 'A36') {
    rows.push({ el: 'C', val: chem.C, limitStr: '<= 0.25%', pass: chem.C <= 0.25 });
    rows.push(
      maxT > 20
        ? { el: 'Mn', val: chem.Mn, limitStr: '0.80–1.20%', pass: chem.Mn >= 0.80 && chem.Mn <= 1.20 }
        : { el: 'Mn', val: chem.Mn, limitStr: '<= 1.20%', pass: chem.Mn <= 1.20 }
    );
    rows.push({ el: 'P', val: chem.P, limitStr: '<= 0.040%', pass: chem.P <= 0.040 });
    rows.push({ el: 'S', val: chem.S, limitStr: '<= 0.050%', pass: chem.S <= 0.050 });
    rows.push({ el: 'Si', val: chem.Si, limitStr: '<= 0.40%', pass: chem.Si <= 0.40 });
  } else if (grade.id === 'A516_60') {
    const cMax = maxT <= 12.5 ? 0.21 : 0.23;
    const mnMin = maxT <= 12.5 ? 0.60 : 0.85;
    const mnMax = maxT <= 12.5 ? 0.90 : 1.20;
    rows.push({ el: 'C', val: chem.C, limitStr: `<= ${cMax.toFixed(2)}%`, pass: chem.C <= cMax });
    rows.push({
      el: 'Mn',
      val: chem.Mn,
      limitStr: `${mnMin.toFixed(2)}–${mnMax.toFixed(2)}%`,
      pass: chem.Mn >= mnMin && chem.Mn <= mnMax,
    });
    rows.push({ el: 'P', val: chem.P, limitStr: '<= 0.025%', pass: chem.P <= 0.025 });
    rows.push({ el: 'S', val: chem.S, limitStr: '<= 0.025%', pass: chem.S <= 0.025 });
    rows.push({ el: 'Si', val: chem.Si, limitStr: '0.15–0.40%', pass: chem.Si >= 0.15 && chem.Si <= 0.40 });
  } else {
    const cMax = maxT <= 12.5 ? 0.27 : 0.28;
    rows.push({ el: 'C', val: chem.C, limitStr: `<= ${cMax.toFixed(2)}%`, pass: chem.C <= cMax });
    rows.push({ el: 'Mn', val: chem.Mn, limitStr: '0.85–1.20%', pass: chem.Mn >= 0.85 && chem.Mn <= 1.20 });
    rows.push({ el: 'P', val: chem.P, limitStr: '<= 0.025%', pass: chem.P <= 0.025 });
    rows.push({ el: 'S', val: chem.S, limitStr: '<= 0.025%', pass: chem.S <= 0.025 });
    rows.push({ el: 'Si', val: chem.Si, limitStr: '0.15–0.40%', pass: chem.Si >= 0.15 && chem.Si <= 0.40 });
  }
  return { rows, pass: rows.every((r) => r.pass) };
}

function safeNum(val: unknown, fallback: number): number {
  const n = Number(val);
  return Number.isFinite(n) ? n : fallback;
}

export function computeCorePhysics(
  rawInputs: Partial<TankInputs> = DEFAULT_INPUTS,
  rawEcon: Partial<EconRates> = DEFAULT_ECON,
  weldOverrides: Record<string, SeamStatus> = {},
  skipBaseline = false
): CorePhysicsResult {
  const econ: EconRates = { ...DEFAULT_ECON, ...rawEcon };
  const product = PRODUCTS[rawInputs.productId ?? DEFAULT_INPUTS.productId] ?? PRODUCTS.jet_a1;
  const grade = getGrade(rawInputs.steelGradeId ?? DEFAULT_INPUTS.steelGradeId);
  const proc = getProcess(rawInputs.processId ?? DEFAULT_INPUTS.processId);
  const topAngle = TOP_ANGLES[rawInputs.topAngleId ?? DEFAULT_INPUTS.topAngleId] ?? TOP_ANGLES.L75x75x10;

  const D = Math.max(4, Math.min(68, safeNum(rawInputs.D, 24)));
  const H = Math.max(4.8, Math.min(24, safeNum(rawInputs.H, 14.4)));
  const courseHeight = Math.max(1.0, Math.min(4.0, safeNum(rawInputs.courseHeight, 2.4)));
  const H_liq = Math.max(1.0, Math.min(H - 0.1, safeNum(rawInputs.H_liq, Math.min(13.8, H - 0.6))));
  const G = Math.max(0.65, Math.min(1.2, safeNum(rawInputs.G, 0.80)));
  const CA = Math.max(0, Math.min(6, safeNum(rawInputs.CA, 1.5)));
  const roofSlope = Math.max(1 / 32, Math.min(1 / 3, safeNum(rawInputs.roofSlope, 1 / 16)));
  const wRoofMm = Math.max(2, Math.min(16, safeNum(rawInputs.wRoofMm, 5)));

  const V = Math.max(8, Math.min(60, safeNum(rawInputs.V, proc.nomV)));
  const I = Math.max(40, Math.min(950, safeNum(rawInputs.I, proc.nomI)));
  const v = Math.max(25, Math.min(900, safeNum(rawInputs.v, proc.nomVelo))); // UG-02: mm/min
  const preheatC = Math.max(0, Math.min(250, safeNum(rawInputs.preheatC, 75)));
  const moistureRisk = Boolean(rawInputs.moistureRisk);
  const slagTrapRisk = Boolean(rawInputs.slagTrapRisk) && proc.producesSlag;

  const inputs: TankInputs = {
    productId: product.id,
    D,
    H,
    courseHeight,
    H_liq,
    G,
    CA,
    steelGradeId: grade.id,
    roofSlope,
    wRoofMm,
    topAngleId: topAngle.id,
    processId: proc.id,
    V,
    I,
    v,
    preheatC,
    moistureRisk,
    slagTrapRisk,
    customChemistry: rawInputs.customChemistry ?? null,
    forceRejectWeldId: rawInputs.forceRejectWeldId ?? null,
  };

  // 1. Structural Shell Sizing (API 650 Sec. 5.6.3.2 — NO E factor)
  const N = Math.max(1, Math.round(H / courseHeight));
  const dH = H / N;
  const tMin = getMinNominalThickness(D);
  const courses: CourseResult[] = [];

  for (let i = 1; i <= N; i++) {
    const zBot = (i - 1) * dH;
    const hI = Math.max(0, H_liq - zBot);
    const hEff = Math.max(0, hI - 0.3);
    const tD = (4.9 * D * hEff * G) / grade.sd + CA;
    const tT = (4.9 * D * hEff) / grade.st;
    const tReq = Math.max(tD, tT, tMin);
    let tNom = pickCommercialPlate(tReq);
    let governing =
      tD >= tT && tD >= tMin
        ? 'Design (t_d)'
        : tT >= tD && tT >= tMin
          ? 'Hydrotest (t_t)'
          : 'Min Nominal (t_min)';
    if (i >= 2 && tNom > courses[i - 2].tNom) {
      tNom = courses[i - 2].tNom;
      governing = 'Continuity';
    }
    const volM3 = Math.PI * D * dH * (tNom / 1000);
    const massKg = volM3 * RHO_STEEL;
    const pKpa = (G * 1000 * G_ACC * hI) / 1000;
    const hoopKnM = (pKpa * D) / 2;
    const hoopStressMpa = tNom > 0 ? hoopKnM / tNom : 0; // (kN/m) / mm = MPa
    courses.push({
      i,
      zBot,
      dH,
      hI,
      hEff,
      tD,
      tT,
      tMin,
      tReq,
      tNom,
      governing,
      volM3,
      massKg,
      pKpa,
      hoopKnM,
      hoopStressMpa,
    });
  }

  const maxTNom = courses.reduce((a, c) => Math.max(a, c.tNom), 5);
  const topTNom = courses[courses.length - 1].tNom;
  const mShellKg = courses.reduce((a, c) => a + c.massKg, 0);
  const W_shell_N = Math.round(mShellKg * G_ACC); // UG-01: Newtons

  const A_bot = (Math.PI / 4) * D * D;
  const mBotKg = A_bot * (6 / 1000) * RHO_STEEL;
  const mRoofKg = A_bot * Math.sqrt(1 + roofSlope * roofSlope) * (5 / 1000) * RHO_STEEL;
  const totalSteelMassTonnes = (mShellKg + mBotKg + mRoofKg) / 1000;
  const capM3 = A_bot * H_liq;
  const capBbl = capM3 * BBL_PER_M3;

  // Weld seam lengths
  const C_circ = Math.PI * D;
  const L_vert = Math.max(2, Math.ceil(C_circ / 9)) * H;
  const L_girth = Math.max(0, N - 1) * C_circ;
  const L_sb = C_circ;
  const L_bot = A_bot * 0.9;
  const totalWeldLengthM = L_vert + L_girth + 2 * L_sb + L_bot;

  // Code warnings
  const codeWarnings: CodeWarning[] = [];
  if (D > 61) {
    codeWarnings.push({
      id: 'vdp_required',
      severity: 'warn',
      clause: 'API 650 Sec. 5.6.3.1',
      msg: `Diameter D = ${D.toFixed(1)} m exceeds 61 m (200 ft) 1-Foot Method ceiling; Variable Design Point (Sec. 5.6.4) is mandatory.`,
    });
  }
  if (maxTNom > 40 && grade.id === 'A36') {
    codeWarnings.push({
      id: 'a36_max_thick',
      severity: 'bad',
      clause: 'API 650 Sec. 4.2.2',
      msg: `Course 1 plate (${maxTNom} mm) exceeds API 650 maximum 40 mm thickness limit for ASTM A36.`,
    });
  }

  // 2. Frangible Roof Joint (API 650 Sec. 5.10.2.6 & Fig. F-2)
  const A_max = W_shell_N / (1390 * roofSlope); // mm²
  const R_mm = (D * 1000) / 2;
  const W_h = Math.min(0.6 * Math.sqrt(R_mm * topTNom), 16 * topTNom);
  const thetaRad = Math.atan(roofSlope);
  const R_2 = R_mm / Math.max(Math.sin(thetaRad), 0.01);
  const W_c = 0.3 * Math.sqrt(R_2 * 5.0);
  const A_actual = topAngle.areaMm2 + W_h * topTNom + W_c * 5.0;
  const frangibleSlopeOk = roofSlope <= 1 / 6 + 1e-6;
  const frangibleWeldOk = wRoofMm <= 5.0 + 1e-6;
  const frangibleAreaOk = A_actual <= A_max;
  const isFrangible = frangibleSlopeOk && frangibleWeldOk && frangibleAreaOk;
  const marginRatio = A_actual > 0 ? A_max / A_actual : 0;

  // 3. Chemistry & Metallurgy (MTR + IIW 1967 CE_IIW)
  const chem: ChemistryData = rawInputs.customChemistry
    ? { ...grade.mtr, ...rawInputs.customChemistry }
    : { ...grade.mtr };
  const mtrCheck = computeChemistryCheck(grade, chem, maxTNom);
  const CE_IIW =
    chem.C + chem.Mn / 6 + (chem.Cr + chem.Mo + chem.V) / 5 + (chem.Ni + chem.Cu) / 15;
  const ceCategory: 'good' | 'moderate' | 'high' =
    CE_IIW < 0.40 ? 'good' : CE_IIW <= 0.45 ? 'moderate' : 'high';

  let requiredPreheatC = 10;
  if (CE_IIW > 0.45) requiredPreheatC = maxTNom >= 18 ? 150 : 125;
  else if (CE_IIW >= 0.40) requiredPreheatC = maxTNom >= 18 ? 100 : 75;
  else requiredPreheatC = maxTNom >= 25 ? 50 : 10;
  const preheatOk = preheatC >= requiredPreheatC;

  // 4. Welding Physics (ASME Sec. IX & EN 1011-1)
  const HI_nom = (V * I * 60) / (1000 * v);
  const HI_eff = proc.eta * HI_nom;
  const wpsSpan = proc.wpsMax - proc.wpsMin;
  let wpsStatus: 'PASS' | 'WARNING' | 'FAIL' = 'PASS';
  if (HI_eff < proc.wpsMin || HI_eff > proc.wpsMax) wpsStatus = 'FAIL';
  else if (HI_eff < proc.wpsMin + 0.10 * wpsSpan || HI_eff > proc.wpsMax - 0.10 * wpsSpan) {
    wpsStatus = 'WARNING';
  }

  const hiccScore = Math.min(
    100,
    Math.round(
      Math.max(0, (CE_IIW - 0.34) / 0.18) * 40 +
        Math.max(0, (maxTNom - 8) / 28) * 20 +
        (HI_eff < proc.wpsMin ? 20 : HI_eff < proc.wpsMin + 0.10 * wpsSpan ? 10 : 0) +
        (preheatOk ? 0 : 20) +
        (moistureRisk ? 18 : 0)
    )
  );

  // Bevel Geometry & Pass Count
  let bevel: BevelSpec;
  if (maxTNom <= 16) {
    const rootFace = 1.5;
    const rootGap = 2.0;
    const areaMm2 =
      2 * maxTNom +
      Math.pow(Math.max(0, maxTNom - rootFace), 2) * Math.tan(Math.PI / 6) +
      1.4 * maxTNom;
    const root = 1;
    const fill = Math.max(0, Math.ceil((maxTNom - 6) / 3.5));
    const cap = maxTNom >= 12 ? 2 : 1;
    bevel = {
      type: 'Single-V 60°',
      rootFace,
      rootGap,
      backGouge: false,
      areaMm2,
      root,
      fill,
      cap,
      totalPasses: root + fill + cap,
    };
  } else {
    const rootFace = 1.5;
    const rootGap = 2.0;
    const d = (maxTNom - rootFace) / 2;
    const areaMm2 = 2 * maxTNom + 2 * d * d * Math.tan(Math.PI / 6) + 1.6 * maxTNom;
    const root = 2;
    const fill = Math.max(2, Math.ceil((maxTNom - 10) / 3));
    const cap = 2;
    bevel = {
      type: 'Double-V 60°',
      rootFace,
      rootGap,
      backGouge: true,
      areaMm2,
      root,
      fill,
      cap,
      totalPasses: root + fill + cap,
    };
  }

  const hazWidthMm = Math.max(1.2, Math.min(8.0, 2.2 * Math.sqrt(Math.max(0.05, HI_eff))));
  const weldMetalMassKg = bevel.areaMm2 * 1e-6 * totalWeldLengthM * RHO_STEEL;
  const arcHours = weldMetalMassKg / Math.max(0.4, proc.depositionRateKgHr);

  // 5. Five-Defect Engine
  const defects: Record<DefectId, boolean> = {
    lack_of_fusion: HI_eff < proc.wpsMin,
    cold_crack: hiccScore >= 55 || (CE_IIW >= 0.40 && !preheatOk && moistureRisk),
    undercut: HI_eff > proc.wpsMax,
    porosity: moistureRisk,
    slag_inclusion: slagTrapRisk && proc.producesSlag,
  };
  const activeDefects = (Object.keys(defects) as DefectId[])
    .filter((k) => defects[k])
    .map((k) => DEFECT_CATALOG[k]);

  // 6. Digital Weld Passport (3D-Linked Seams)
  const seams: SeamRecord[] = [];
  const addSeam = (
    id: string,
    familyId: WeldFamilyId,
    course: number,
    angleDeg: number,
    yNorm: number,
    processOverride?: WeldProcessId
  ) => {
    const fam = WELD_FAMILIES[familyId];
    const usedProc = processOverride ?? fam.defaultProcess;
    const forcedReject = inputs.forceRejectWeldId === id;
    const override = weldOverrides[id];

    const affectedByActiveProc =
      (familyId === 'shell_girth' && proc.id === 'SAW') ||
      (familyId === 'shell_vertical' && (proc.id === 'SMAW' || proc.id === 'FCAW')) ||
      (familyId === 'shell_to_bottom' && proc.id === 'SMAW') ||
      (familyId === 'nozzle' && proc.id === 'GTAW') ||
      (familyId === 'bottom_lap' && proc.id === 'FCAW');

    let status: SeamStatus = 'PASS';
    let wpsCompliant = true;
    let reason = 'Qualified WPS & NDT cleared';

    if (override) {
      status = override;
      reason = override === 'REJECT' ? 'Manual NDT inspection reject' : 'Cleared after re-inspection';
    } else if (forcedReject) {
      status = 'REJECT';
      reason = 'Spot RT film reject — linear indication at T-Joint intersection';
    } else if (activeDefects.length > 0 && (affectedByActiveProc || id === 'G-C1C2-T1' || id === 'V-C1-01')) {
      status = 'REJECT';
      wpsCompliant = wpsStatus !== 'FAIL';
      reason = `Active ${activeDefects.map((d) => d.shortName).join(' + ')} (${activeDefects[0].primaryNdt})`;
    } else if (wpsStatus === 'FAIL' && affectedByActiveProc) {
      status = 'REJECT';
      wpsCompliant = false;
      reason = `HI_eff (${HI_eff.toFixed(2)} kJ/mm) outside ${proc.shortName} WPS envelope`;
    }

    seams.push({
      id,
      familyId,
      familyLabel: fam.label,
      course,
      angleDeg,
      yNorm,
      processId: usedProc,
      ndt: fam.ndt,
      clause: fam.clause,
      critical: fam.critical,
      status,
      wpsCompliant,
      reason,
    });
  };

  for (let i = 1; i <= N; i++) {
    const yMid = (i - 0.5) / N;
    const baseAng = (i * 52) % 360;
    addSeam(`V-C${i}-01`, 'shell_vertical', i, baseAng, yMid, proc.id === 'FCAW' ? 'FCAW' : 'SMAW');
    addSeam(`V-C${i}-02`, 'shell_vertical', i, (baseAng + 180) % 360, yMid, proc.id === 'FCAW' ? 'FCAW' : 'SMAW');
  }
  for (let i = 1; i < N; i++) {
    const yLine = i / N;
    addSeam(`G-C${i}C${i + 1}-T1`, 'shell_girth', i, 35 + i * 28, yLine, 'SAW');
    addSeam(`G-C${i}C${i + 1}-T2`, 'shell_girth', i, 215 + i * 28, yLine, 'SAW');
  }
  addSeam('SB-01', 'shell_to_bottom', 1, 25, 0.015, 'SMAW');
  addSeam('SB-02', 'shell_to_bottom', 1, 205, 0.015, 'SMAW');
  addSeam('B-LAP-01', 'bottom_lap', 0, 90, 0.005, 'FCAW');
  addSeam('B-LAP-02', 'bottom_lap', 0, 270, 0.005, 'FCAW');
  addSeam('NZ-INLET-01', 'nozzle', 1, 315, 0.12, 'GTAW');
  addSeam('NZ-MW-01', 'nozzle', 1, 255, 0.14, 'GTAW');
  addSeam('RF-CURB-01', 'roof_to_shell', N, 120, 0.99, 'SMAW');

  const criticalFailCount = seams.filter(
    (s) => s.critical && (s.status === 'REJECT' || !s.wpsCompliant)
  ).length;
  const hydrotestReady = criticalFailCount === 0 && activeDefects.length === 0;

  // 7. ASME IX (QW-451) PQR Qualification Matrix
  const tensilePass = !defects.lack_of_fusion && !defects.slag_inclusion && mtrCheck.pass;
  const bendPass =
    !defects.cold_crack && !defects.lack_of_fusion && !defects.slag_inclusion && !defects.undercut;
  const charpyRequired = maxTNom >= 16 || grade.id === 'A516_70';
  const charpyPass = !defects.cold_crack && HI_eff <= proc.wpsMax;
  const macroPass = activeDefects.length === 0;

  const pqrRows: PqrTestRow[] = [
    {
      id: 'tensile',
      test: 'Reduced-Section Transverse Tensile',
      clause: 'ASME IX QW-150',
      specimens: '2× specimens',
      criteria: `F_u >= ${grade.fuMin} MPa`,
      status: tensilePass ? 'PASS' : 'FAIL',
      note: tensilePass ? `MTR F_u = ${grade.mtr.fuMeas} MPa` : 'Cross-section discontinuity or MTR chemistry fail',
    },
    {
      id: 'bend',
      test: 'Guided Bend Test',
      clause: 'ASME IX QW-160 / QW-163',
      specimens: maxTNom >= 10 ? '4× Side Bend' : '2× Root + 2× Face Bend',
      criteria: 'No open defect > 3.2 mm (180°)',
      status: bendPass ? 'PASS' : 'FAIL',
      note: bendPass ? 'Ductile fusion line & HAZ' : 'Crack/LOF/Undercut opens in bend zone',
    },
    {
      id: 'charpy',
      test: 'Charpy V-Notch Impact',
      clause: 'API 650 Sec. 4.2.9 / 9.2.2',
      specimens: '3× WM + 3× HAZ',
      criteria: '>= 20 J avg @ MDMT',
      status: !charpyRequired ? 'NOT_REQUIRED' : charpyPass ? 'PASS' : 'FAIL',
      note: !charpyRequired
        ? 'Below thickness/grade mandatory threshold'
        : charpyPass
          ? 'Fine-grained HAZ toughness maintained'
          : 'Excessive HI_eff or HICC degrades HAZ toughness',
    },
    {
      id: 'macro',
      test: 'Macro-Etch Examination',
      clause: 'ASME IX QW-183',
      specimens: '1× full cross-section',
      criteria: 'Complete fusion, zero cracks/voids',
      status: macroPass ? 'PASS' : 'FAIL',
      note: macroPass ? 'Sound profile, smooth cap transition' : `Visible ${activeDefects.map((d) => d.shortName).join(', ')}`,
    },
  ];
  const pqrQualified = pqrRows.every((r) => r.status !== 'FAIL');

  // 8. Live Cost & CoPQ Engine (economic_assumption)
  const steelUsd = totalSteelMassTonnes * econ.steelUsdPerTonne * grade.costMultiplier;
  const fabricationUsd = totalSteelMassTonnes * econ.fabricationUsdPerTonne;
  const ifrUsd = product.requiresIfr ? A_bot * econ.ifrUsdPerM2 : 0;
  const ei1541Usd = product.requiresEi1541Lining
    ? (Math.PI * D * H * 0.25 + A_bot) * econ.ei1541UsdPerM2
    : 0;
  const sumpUsd = product.requiresSlopedBottomSump ? econ.sumpUsd : 0;
  const productPackageUsd = ifrUsd + ei1541Usd + sumpUsd;
  const weldingConsumablesUsd =
    weldMetalMassKg * econ.consumableUsdPerKg * proc.consumableCostFactor;
  const weldingLaborUsd = arcHours * econ.laborUsdPerHr;
  const rtShotsBase = Math.max(12, Math.round(L_vert / 10 + L_girth / 20));
  const ndtInspectionUsd = econ.ndtBaseUsd + rtShotsBase * econ.rtShotUsd;

  const rejectedCount = seams.filter((s) => s.status === 'REJECT').length;
  const weldRepairRatePct =
    seams.length > 0 ? Math.min(100, (rejectedCount / seams.length) * 100) : 0;
  const repairCycles = Math.max(0, Math.round((weldRepairRatePct / 100) * 26));
  const copqRepairUsd =
    repairCycles *
    (econ.repairCycleHours * econ.laborUsdPerHr +
      2 * econ.rtShotUsd +
      3.5 * econ.consumableUsdPerKg +
      econ.delayUsdPerCycle);
  const estimatedDelayDays = Math.round(repairCycles * 0.75 * 10) / 10;

  const totalUsd =
    steelUsd +
    fabricationUsd +
    productPackageUsd +
    weldingConsumablesUsd +
    weldingLaborUsd +
    ndtInspectionUsd +
    copqRepairUsd;

  let baselineTotalUsd = totalUsd;
  if (!skipBaseline) {
    const base = computeCorePhysics(DEFAULT_INPUTS, econ, {}, true);
    baselineTotalUsd = base.cost.totalUsd;
  }

  return {
    inputs,
    econ,
    product,
    grade,
    proc,
    topAngle,
    N,
    dH,
    tMin,
    courses,
    maxTNom,
    topTNom,
    mShellKg,
    W_shell_N,
    A_bot,
    mBotKg,
    mRoofKg,
    totalSteelMassTonnes,
    capM3,
    capBbl,
    L_vert,
    L_girth,
    L_sb,
    L_bot,
    totalWeldLengthM,
    codeWarnings,
    frangible: {
      W_shell_N,
      A_max,
      W_h,
      W_c,
      A_actual,
      isFrangible,
      frangibleSlopeOk,
      frangibleWeldOk,
      frangibleAreaOk,
      marginRatio,
      ifrExemptionNote: product.requiresIfr,
    },
    chem,
    mtrCheck,
    CE_IIW,
    ceCategory,
    requiredPreheatC,
    preheatOk,
    HI_nom,
    HI_eff,
    wpsStatus,
    hiccScore,
    bevel,
    hazWidthMm,
    weldMetalMassKg,
    arcHours,
    defects,
    activeDefects,
    seams,
    criticalFailCount,
    hydrotestReady,
    pqrRows,
    pqrQualified,
    cost: {
      steelUsd,
      fabricationUsd,
      ifrUsd,
      ei1541Usd,
      sumpUsd,
      productPackageUsd,
      weldingConsumablesUsd,
      weldingLaborUsd,
      rtShotsBase,
      ndtInspectionUsd,
      weldRepairRatePct,
      repairCycles,
      copqRepairUsd,
      estimatedDelayDays,
      totalUsd,
      baselineTotalUsd,
      deltaUsd: totalUsd - baselineTotalUsd,
    },
  };
}

export function computeModernizationDelta(
  inputs: TankInputs,
  econ: EconRates
): ModernizationDelta {
  const legacy = computeCorePhysics(
    {
      ...inputs,
      steelGradeId: 'A283_C',
      processId: 'SMAW',
      V: 24,
      I: 140,
      v: 120,
      preheatC: 50,
      moistureRisk: false,
      slagTrapRisk: false,
      customChemistry: null,
      forceRejectWeldId: null,
    },
    econ,
    {},
    true
  );

  const modern = computeCorePhysics(
    {
      ...inputs,
      steelGradeId: 'A516_70',
      processId: 'SAW',
      V: 30,
      I: 520,
      v: 400,
      preheatC: 100,
      moistureRisk: false,
      slagTrapRisk: false,
      customChemistry: null,
      forceRejectWeldId: null,
    },
    econ,
    {},
    true
  );

  return {
    legacy,
    modern,
    steelDeltaTonnes: modern.totalSteelMassTonnes - legacy.totalSteelMassTonnes,
    arcHoursDelta: modern.arcHours - legacy.arcHours,
    costDeltaUsd: modern.cost.totalUsd - legacy.cost.totalUsd,
    maxThicknessDeltaMm: modern.maxTNom - legacy.maxTNom,
  };
}

export function fmtUsd(n: number): string {
  const abs = Math.abs(n);
  const str = `$${Math.round(abs).toLocaleString('en-US')}`;
  return n < 0 ? `-${str}` : str;
}
