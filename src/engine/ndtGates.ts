import { WELDING_PROCESSES } from '../data/weldingData.ts';
import type {
  HydrotestGateResult,
  KpiMetrics,
  NdtGateSummary,
  NdtStatus,
  SeverityLevel,
  SizingResult,
  TankDesignInputs,
  WeldFamily,
  WeldingEvaluation,
  WeldPassportRecord,
} from '../data/types.ts';

const FAMILY_META: Record<
  WeldFamily,
  { labelAr: string; methods: string[]; clause: string; critical: boolean }
> = {
  shell_vertical: {
    labelAr: 'اللحامات الرأسية للجدار (3G)',
    methods: ['VT', 'Spot RT / UT'],
    clause: 'API 650 Sec. 8.1.2 / 8.3',
    critical: true,
  },
  shell_girth: {
    labelAr: 'اللحامات الأفقية وتقاطعات T-Joint (2G)',
    methods: ['VT', 'Spot RT (T-Joint)'],
    clause: 'API 650 Sec. 8.1.2',
    critical: true,
  },
  shell_to_bottom: {
    labelAr: 'وصلة القاع مع الجدار (T-Joint)',
    methods: ['VT', 'MT/PT', 'Diesel / VacBox'],
    clause: 'API 650 Sec. 7.2.4 / 7.3.3',
    critical: true,
  },
  bottom_lap: {
    labelAr: 'لحامات ألواح القاع المتراكبة',
    methods: ['VT', 'Vacuum Box'],
    clause: 'API 650 Sec. 7.3.3 / 8.6',
    critical: true,
  },
  nozzle: {
    labelAr: 'الفوهات وفتحات الدخول (Nozzles)',
    methods: ['VT', 'MT/PT', 'Air-Soap Pad'],
    clause: 'API 650 Sec. 7.3.4 / 8.2',
    critical: true,
  },
  roof_to_shell: {
    labelAr: 'وصلة السقف بالزاوية العلوية',
    methods: ['VT', 'Air/Vacuum Soap'],
    clause: 'API 650 Sec. 7.3.7',
    critical: false,
  },
};

/**
 * Generates traceable Digital Weld Passport records aligned with real welding positions:
 * - Girth seams (2G): SAW/AGW
 * - Vertical seams (3G): SMAW or FCAW (never SAW!)
 * - Shell-to-bottom (2F): SMAW (E7018)
 * - Bottom lap (1F): FCAW (E71T-1)
 * - Nozzle root: GTAW (ER70S-6)
 */
export function generateInitialWeldRegistry(
  _inputs: TankDesignInputs,
  sizing: SizingResult,
  weldingEval: WeldingEvaluation,
  statusOverrides?: Record<string, NdtStatus>,
  forceRejectWeldId?: string | null
): WeldPassportRecord[] {
  const welds: WeldPassportRecord[] = [];
  const primaryActiveDef = weldingEval.activeDefects[0]?.id ?? null;
  const activeProcessId = weldingEval.process.id;

  const buildRecord = (
    weldId: string,
    family: WeldFamily,
    courseNumber: number | null,
    jointPosition: WeldPassportRecord['jointPosition'],
    processId: WeldPassportRecord['processId'],
    lengthM: number
  ): WeldPassportRecord => {
    const proc = WELDING_PROCESSES[processId];
    const meta = FAMILY_META[family];
    const isControlledByLab = processId === activeProcessId;
    const hiEff = isControlledByLab
      ? weldingEval.hiEffKjMm
      : Math.round(((proc.wpsHiMinKjMm + proc.wpsHiMaxKjMm) / 2) * 100) / 100;
    const wpsCompliant = isControlledByLab ? weldingEval.wpsStatus !== 'FAIL' : true;

    let ndtStatus: NdtStatus = statusOverrides?.[weldId] ?? 'PASS';
    let defectId = isControlledByLab ? primaryActiveDef : null;
    if (forceRejectWeldId && weldId === forceRejectWeldId) {
      ndtStatus = 'REJECT';
      defectId = defectId ?? 'lack_of_fusion';
    } else if (isControlledByLab && (!wpsCompliant || weldingEval.activeDefects.some((d) => d.severity === 'alarm')) && !statusOverrides?.[weldId]) {
      ndtStatus = 'REPAIR_REQUIRED';
    }

    return {
      weldId,
      family,
      familyLabelAr: meta.labelAr,
      courseNumber,
      jointPosition,
      processId,
      wpsNo: `WPS-ZW-${processId}-P1`,
      awsClass: proc.awsClass,
      lengthM: Math.round(lengthM * 10) / 10,
      hiEffKjMm: hiEff,
      wpsHiMinKjMm: proc.wpsHiMinKjMm,
      wpsHiMaxKjMm: proc.wpsHiMaxKjMm,
      ceIiwPct: weldingEval.ceIiwPct,
      requiredNdt: meta.methods,
      api650Clause: meta.clause,
      criticalForHydrotest: meta.critical,
      wpsCompliant,
      ndtStatus,
      activeDefectId: ndtStatus === 'PASS' ? null : defectId,
      noteAr:
        ndtStatus === 'REJECT'
          ? 'مرفوض في فحص NDT — مطلوب إزالة العيب وإعادة اللحام وإعادة الفحص قبل الهيدروتست.'
          : ndtStatus === 'REPAIR_REQUIRED'
            ? 'خارج نافذة WPS أو عيب نشط — راجع مختبر اللحام واضغط Apply Fix.'
            : 'مطابق لإجراءات WPS واجتاز بوابة الفحص.',
    };
  };

  // Vertical shell seams (3G) — staggered positions using SMAW/FCAW (never SAW)
  const vProc = activeProcessId === 'FCAW' ? 'FCAW' : 'SMAW';
  const coursesToTrack = Math.min(sizing.numCourses, 6);
  for (let c = 1; c <= coursesToTrack; c++) {
    const ch = sizing.shellSteelVolumeM3 > 0 ? sizing.courses[c - 1]?.topElevationM - sizing.courses[c - 1]?.bottomElevationM : 2.4;
    welds.push(buildRecord(`V-C${c}-01`, 'shell_vertical', c, '3G', vProc, ch));
    welds.push(buildRecord(`V-C${c}-02`, 'shell_vertical', c, '3G', vProc, ch));
  }

  // Horizontal girth seams (2G) — SAW/AGW + critical T-joint intersections
  const circumM = Math.max(12, sizing.totalShellToBottomM);
  for (let c = 1; c < coursesToTrack; c++) {
    welds.push(buildRecord(`G-C${c}C${c + 1}-T1`, 'shell_girth', c, '2G', 'SAW', circumM / 2));
    welds.push(buildRecord(`G-C${c}C${c + 1}-T2`, 'shell_girth', c, '2G', 'SAW', circumM / 2));
  }

  // Shell-to-bottom T-joint (critical)
  welds.push(buildRecord('SB-01', 'shell_to_bottom', 1, '2F', 'SMAW', circumM / 2));
  welds.push(buildRecord('SB-02', 'shell_to_bottom', 1, '2F', 'SMAW', circumM / 2));

  // Bottom lap seams
  welds.push(buildRecord('B-LAP-01', 'bottom_lap', null, '1G', 'FCAW', sizing.totalBottomLapM / 2));
  welds.push(buildRecord('B-LAP-02', 'bottom_lap', null, '1G', 'FCAW', sizing.totalBottomLapM / 2));

  // Nozzles & manway (GTAW root)
  welds.push(buildRecord('NZ-INLET-01', 'nozzle', 1, '2F', 'GTAW', 2.4));
  welds.push(buildRecord('NZ-MW-01', 'nozzle', 1, '2F', 'GTAW', 2.8));

  // Roof-to-shell fillet
  welds.push(buildRecord('RF-CURB-01', 'roof_to_shell', coursesToTrack, '2F', 'SMAW', circumM));

  return welds;
}

export function evaluateNdtAndKpis(welds: WeldPassportRecord[]): {
  ndtSummary: NdtGateSummary[];
  kpis: KpiMetrics;
} {
  const families: WeldFamily[] = [
    'shell_vertical',
    'shell_girth',
    'shell_to_bottom',
    'bottom_lap',
    'nozzle',
    'roof_to_shell',
  ];

  const ndtSummary: NdtGateSummary[] = families.map((family) => {
    const meta = FAMILY_META[family];
    const items = welds.filter((w) => w.family === family);
    const passed = items.filter((w) => w.ndtStatus === 'PASS').length;
    const pending = items.filter((w) => w.ndtStatus === 'PENDING').length;
    const rejected = items.filter((w) => w.ndtStatus === 'REJECT' || w.ndtStatus === 'REPAIR_REQUIRED').length;
    const wpsBreached = items.filter((w) => !w.wpsCompliant).length;
    const gateStatus: NdtGateSummary['gateStatus'] =
      rejected > 0 || wpsBreached > 0 ? 'HOLD' : pending > 0 ? 'PENDING' : 'PASS';

    return {
      family,
      labelAr: meta.labelAr,
      mandatoryMethods: meta.methods.join(' + '),
      api650Clause: meta.clause,
      critical: meta.critical,
      totalWelds: items.length,
      passed,
      pending,
      rejected,
      wpsBreached,
      gateStatus,
    };
  });

  const total = Math.max(1, welds.length);
  const wpsOkCount = welds.filter((w) => w.wpsCompliant).length;
  const passedCount = welds.filter((w) => w.ndtStatus === 'PASS').length;
  const repairCount = welds.filter(
    (w) => w.ndtStatus === 'REJECT' || w.ndtStatus === 'REPAIR_REQUIRED'
  ).length;

  const wpsCompliancePct = Math.round((wpsOkCount / total) * 1000) / 10;
  const fttYieldPct = Math.round((passedCount / total) * 1000) / 10;
  const weldRepairRatePct = Math.round((repairCount / total) * 1000) / 10;
  const repairSeverity: SeverityLevel =
    weldRepairRatePct > 5 ? 'alarm' : weldRepairRatePct > 2 ? 'caution' : 'nominal';

  const blockingWelds = welds.filter(
    (w) =>
      w.criticalForHydrotest &&
      (w.ndtStatus === 'REJECT' || w.ndtStatus === 'REPAIR_REQUIRED' || !w.wpsCompliant)
  );

  const hydrotestGate: HydrotestGateResult =
    blockingWelds.length === 0
      ? {
          status: 'READY',
          stamp: 'APPROVED FOR HYDROTEST',
          blockingWeldIds: [],
          blockingReasonAr: 'جميع بوابات NDT الحرجة ونافذة WPS مستوفاة — جاهز للاختبار الهيدروستاتيكي (Sec. 7.3.5).',
        }
      : {
          status: 'HOLD',
          stamp: 'REJECTED',
          blockingWeldIds: blockingWelds.map((w) => w.weldId),
          blockingReasonAr: `مقفول — توجد ${blockingWelds.length} وصلة حرجة غير مجتازة (${blockingWelds
            .slice(0, 3)
            .map((w) => w.weldId)
            .join(', ')}${blockingWelds.length > 3 ? '…' : ''}).`,
        };

  return {
    ndtSummary,
    kpis: {
      wpsCompliancePct,
      fttYieldPct,
      weldRepairRatePct,
      repairSeverity,
      hydrotestGate,
    },
  };
}
