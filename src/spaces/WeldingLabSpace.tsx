import {
  AlertTriangle,
  CheckCircle2,
  Flame,
  Info,
  ShieldAlert,
  Wrench,
} from 'lucide-react';
import { STEEL_GRADES } from '../data/steelMtrData.ts';
import type { WeldDefectId, WeldingProcessId } from '../data/types.ts';
import {
  WELD_DEFECTS_CATALOG,
  WELDING_PROCESSES,
  WELDING_PROCESS_LIST,
} from '../data/weldingData.ts';
import { applyWeldingFixAction, useTwinStore } from '../state/twinStore.ts';
import { WeldCrossSectionSvg } from '../components/WeldCrossSectionSvg.tsx';
import { WpsEnvelopeSvg } from '../components/WpsEnvelopeSvg.tsx';

const PROCESS_SLIDER_RANGES: Record<
  WeldingProcessId,
  {
    vMin: number;
    vMax: number;
    iMin: number;
    iMax: number;
    sMin: number;
    sMax: number;
  }
> = {
  SAW: { vMin: 20, vMax: 42, iMin: 260, iMax: 760, sMin: 200, sMax: 650 },
  FCAW: { vMin: 18, vMax: 34, iMin: 120, iMax: 340, sMin: 100, sMax: 400 },
  SMAW: { vMin: 18, vMax: 32, iMin: 80, iMax: 240, sMin: 60, sMax: 260 },
  GTAW: { vMin: 10, vMax: 22, iMin: 70, iMax: 240, sMin: 40, sMax: 180 },
};

const QUICK_DEFECT_IDS: WeldDefectId[] = [
  'lack_of_fusion',
  'cold_crack',
  'undercut',
  'porosity',
  'slag_inclusion',
];

export function WeldingLabSpace() {
  const { state, derived, dispatch } = useTwinStore();
  const { welding, sizing, mtr, kpis } = derived;
  const params = state.weldingParams;
  const activeProc = welding.process;
  const ranges = PROCESS_SLIDER_RANGES[activeProc.id];
  const steelSpec = STEEL_GRADES[state.inputs.steelGradeId] ?? STEEL_GRADES.A36;

  const handleSelectProcess = (procId: WeldingProcessId) => {
    const next = WELDING_PROCESSES[procId];
    dispatch({
      type: 'UPDATE_WELDING_PARAMS',
      patch: {
        processId: next.id,
        voltageV: next.nominalVoltageV,
        currentA: next.nominalCurrentA,
        travelSpeedMmMin: next.nominalTravelSpeedMmMin,
        slagTrapRisk: next.producesSlag ? params.slagTrapRisk : false,
      },
    });
  };

  const hasAnyDefect = welding.activeDefects.length > 0;
  const needsFix =
    hasAnyDefect || welding.wpsStatus === 'FAIL' || kpis.hydrotestGate.status === 'HOLD';
  const primaryDefect = welding.activeDefects[0] ?? null;
  const maxArcHours = Math.max(
    1,
    ...welding.processComparison.map((row) => row.arcHours)
  );

  return (
    <section
      className="welding-lab-space"
      aria-label="المساحة 03 — مختبر فيزياء اللحام وحلقة العيب والتفادي"
    >
      {/* Space 03 Header */}
      <div className="space-section-head">
        <div>
          <span className="eyebrow-tag">المساحة 03 · مختبر اللحام والميتالورجيا (ASME Sec. IX)</span>
          <h2 className="space-heading">
            نافذة الدخل الحراري (WPS)، مقطع الـ HAZ الحي، وحلقة العيب ← الكشف ← التفادي
          </h2>
        </div>

        <div className="deep-dive-triggers">
          <button
            type="button"
            className="info-icon-btn"
            onClick={() => dispatch({ type: 'OPEN_DEEP_DIVE', topicId: 'heat_input' })}
            title="عرض معادلة الدخل الحراري HI_eff و HI_nom وملاحظة النموذج 3D"
            aria-label="تفاصيل معادلة الدخل الحراري"
          >
            <Info size={14} />
            <span className="ltr-num">HI / WPS</span>
          </button>
          <button
            type="button"
            className="info-icon-btn"
            onClick={() => dispatch({ type: 'OPEN_DEEP_DIVE', topicId: 'ce_iiw' })}
            title="عرض معادلة المكافئ الكربوني CE_IIW والربط مع شهادة MTR"
            aria-label="تفاصيل المكافئ الكربوني CE_IIW"
          >
            <Info size={14} />
            <span className="ltr-num">CE_IIW</span>
          </button>
        </div>
      </div>

      {/* Live Process Selector Strip (Respects SAW 2G & GTAW Slag-Free physical constraints) */}
      <div className="process-selector-grid" role="radiogroup" aria-label="اختيار عملية اللحام">
        {WELDING_PROCESS_LIST.map((proc) => {
          const isSelected = proc.id === activeProc.id;
          return (
            <button
              key={proc.id}
              type="button"
              role="radio"
              aria-checked={isSelected}
              className={`process-card-btn ${isSelected ? 'active' : ''}`}
              onClick={() => handleSelectProcess(proc.id)}
            >
              <div className="process-card-top">
                <strong className="ltr-num">{proc.id === 'SAW' ? 'SAW / AGW' : proc.id}</strong>
                <span className="ltr-num process-aws-tag">
                  {proc.awsClass} · {proc.asmeFNo} · η={proc.thermalEfficiencyEta.toFixed(1)}
                </span>
              </div>
              <span className="process-card-joints">{proc.tankJointsAr}</span>
              <span className="process-card-pos">{proc.positionsAr}</span>
            </button>
          );
        })}
      </div>

      {/* Architectural Telemetry Strip: Live Metallurgy, Bevel Prep & HICC Risk */}
      <div className="telemetry-strip">
        <div className="telemetry-cell">
          <span className="telemetry-label">المكافئ الكربوني (من شهادة MTR الحية)</span>
          <span
            className="telemetry-value ltr-num"
            style={{
              color:
                welding.ceRiskBand === 'high'
                  ? 'var(--bad)'
                  : welding.ceRiskBand === 'moderate'
                    ? 'var(--warn)'
                    : 'var(--good)',
            }}
          >
            CE_IIW = {welding.ceIiwPct.toFixed(3)}%
          </span>
          <span className="telemetry-sub ltr-num">
            {steelSpec.name} · Heat {mtr.heatNo}
          </span>
        </div>

        <div className="telemetry-cell">
          <span className="telemetry-label">خطر التشقق البارد الهيدروجيني (HICC)</span>
          <span
            className="telemetry-value ltr-num"
            style={{
              color:
                welding.hiccRiskScore >= 55
                  ? 'var(--bad)'
                  : welding.hiccRiskScore >= 35
                    ? 'var(--warn)'
                    : 'var(--good)',
            }}
          >
            {welding.hiccRiskScore} / 100
          </span>
          <span className="telemetry-sub">
            التسخين المسبق المطلوب:{' '}
            <span className="ltr-num">≥ {welding.requiredPreheatC}°C</span> (
            {welding.preheatOk ? 'مطابق' : 'غير كافٍ'})
          </span>
        </div>

        <div className="telemetry-cell">
          <span className="telemetry-label">تجهيز الحافة التلقائي (من سماكة الحلقة 1)</span>
          <span className="telemetry-value ltr-num">{welding.bevel.grooveType}</span>
          <span className="telemetry-sub">
            سماكة اللوح <span className="ltr-num">{sizing.maxCourseThicknessMm} mm</span> ·{' '}
            {welding.bevel.backGougeRequired ? 'يتطلب Back-Gouge' : 'بدون Back-Gouge'}
          </span>
        </div>

        <div className="telemetry-cell">
          <span className="telemetry-label">توزيع الأشواط (Root / Fill / Cap)</span>
          <span className="telemetry-value ltr-num">
            {welding.bevel.rootPasses}R / {welding.bevel.fillPasses}F / {welding.bevel.capPasses}C (
            {welding.bevel.totalPasses})
          </span>
          <span className="telemetry-sub ltr-num">
            كتلة معدن اللحام: {welding.weldMetalMassKg.toLocaleString('en-US')} kg
          </span>
        </div>
      </div>

      {/* Main 2-Column Lab Deck: Left = Parameters + WPS + Defect Loop | Right = Live Inferno SVG + NDT Preview */}
      <div className="welding-lab-deck">
        {/* Column 1: Parameter Sliders, WPS Envelope, Quick Defect Loop & Diagnosis Card */}
        <div className="lab-panel-col">
          <div className="lab-surface">
            <div className="lab-surface-head">
              <div style={{ display: 'flex', alignItems: 'center', gap: '0.45rem' }}>
                <Flame size={16} style={{ color: 'var(--emerald-bright)' }} />
                <h3 className="panel-subtitle">معاملات القوس الكهربائي الحية</h3>
              </div>
              <span className="ltr-num meta-muted">
                WPS-ZW-{activeProc.id}-P1 · {activeProc.awsSpec}
              </span>
            </div>

            <div className="slider-grid">
              <label className="slider-field">
                <div className="slider-label-row">
                  <span>تيار اللحام (I)</span>
                  <strong className="ltr-num">{params.currentA} A</strong>
                </div>
                <input
                  type="range"
                  className="emerald-slider"
                  min={ranges.iMin}
                  max={ranges.iMax}
                  step={5}
                  value={params.currentA}
                  onChange={(e) =>
                    dispatch({
                      type: 'UPDATE_WELDING_PARAMS',
                      patch: { currentA: Number(e.target.value) },
                    })
                  }
                />
              </label>

              <label className="slider-field">
                <div className="slider-label-row">
                  <span>جهد القوس (V)</span>
                  <strong className="ltr-num">{params.voltageV} V</strong>
                </div>
                <input
                  type="range"
                  className="emerald-slider"
                  min={ranges.vMin}
                  max={ranges.vMax}
                  step={1}
                  value={params.voltageV}
                  onChange={(e) =>
                    dispatch({
                      type: 'UPDATE_WELDING_PARAMS',
                      patch: { voltageV: Number(e.target.value) },
                    })
                  }
                />
              </label>

              <label className="slider-field">
                <div className="slider-label-row">
                  <span>سرعة الحركة (v — UG-02)</span>
                  <strong className="ltr-num">{params.travelSpeedMmMin} mm/min</strong>
                </div>
                <input
                  type="range"
                  className="emerald-slider"
                  min={ranges.sMin}
                  max={ranges.sMax}
                  step={5}
                  value={params.travelSpeedMmMin}
                  onChange={(e) =>
                    dispatch({
                      type: 'UPDATE_WELDING_PARAMS',
                      patch: { travelSpeedMmMin: Number(e.target.value) },
                    })
                  }
                />
              </label>

              <label className="slider-field">
                <div className="slider-label-row">
                  <span>التسخين المسبق (T_preheat)</span>
                  <strong
                    className="ltr-num"
                    style={{ color: welding.preheatOk ? 'var(--ink)' : 'var(--bad)' }}
                  >
                    {params.preheatC} °C
                  </strong>
                </div>
                <input
                  type="range"
                  className="emerald-slider"
                  min={10}
                  max={200}
                  step={5}
                  value={params.preheatC}
                  onChange={(e) =>
                    dispatch({
                      type: 'UPDATE_WELDING_PARAMS',
                      patch: { preheatC: Number(e.target.value) },
                    })
                  }
                />
              </label>
            </div>

            {/* Process Risk Condition Toggles */}
            <div className="risk-toggles-row">
              <label className="risk-checkbox">
                <input
                  type="checkbox"
                  checked={params.moistureRisk}
                  onChange={(e) =>
                    dispatch({
                      type: 'UPDATE_WELDING_PARAMS',
                      patch: { moistureRisk: e.target.checked },
                    })
                  }
                />
                <span>رطوبة أقطاب/صهور أو ضعف حماية غازية (Porosity / HICC)</span>
              </label>

              <label className="risk-checkbox">
                <input
                  type="checkbox"
                  checked={params.slagTrapRisk}
                  onChange={(e) =>
                    dispatch({
                      type: 'UPDATE_WELDING_PARAMS',
                      patch: { slagTrapRisk: e.target.checked },
                    })
                  }
                />
                <span>
                  عدم تنظيف الخبث بين الأشواط{' '}
                  {!activeProc.producesSlag && (
                    <em style={{ color: 'var(--ink-muted)' }}>(GTAW خالٍ من الخبث)</em>
                  )}
                </span>
              </label>
            </div>

            {/* Live SVG WPS Envelope Monitor */}
            <WpsEnvelopeSvg welding={welding} />
          </div>

          {/* 5-Defect Quick Simulation & Diagnosis / Apply Fix Loop */}
          <div className="lab-surface">
            <div className="lab-surface-head">
              <h3 className="panel-subtitle">محاكاة سريعة للعيوب الخمسة وحلقة التفادي</h3>
              <span className="meta-muted">انقر لمحاكاة العيب فورياً على المقطع والـ 3D</span>
            </div>

            <div className="defect-quick-row">
              {QUICK_DEFECT_IDS.map((defId) => {
                const entry = WELD_DEFECTS_CATALOG[defId];
                const isActive = welding.activeDefects.some((d) => d.id === defId);
                return (
                  <button
                    key={defId}
                    type="button"
                    className={`defect-sim-btn ${isActive ? 'active-alarm' : ''}`}
                    onClick={() => dispatch({ type: 'SIMULATE_DEFECT', defectId: defId })}
                  >
                    <span>{entry.nameAr}</span>
                  </button>
                );
              })}
            </div>

            {welding.gtawSlagGuardNoteAr && (
              <div className="inline-guard-note" role="note">
                <AlertTriangle size={15} style={{ color: 'var(--warn)', flexShrink: 0 }} />
                <span>{welding.gtawSlagGuardNoteAr}</span>
              </div>
            )}

            {/* Concise Diagnosis Card + Apply Fix CTA */}
            {primaryDefect ? (
              <div className="diagnosis-card alarm">
                <div className="diagnosis-head">
                  <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
                    <ShieldAlert size={18} style={{ color: 'var(--bad)' }} />
                    <strong>{primaryDefect.nameAr}</strong>
                  </div>
                  <span className="ltr-num diagnosis-clause">
                    {primaryDefect.detectionMethod} · {primaryDefect.api650Clause}
                  </span>
                </div>

                <div className="diagnosis-body">
                  <p>
                    <strong>السبب الفيزيائي:</strong> {primaryDefect.causeAr}
                  </p>
                  <p>
                    <strong>الكشف وفق API 650:</strong> {primaryDefect.detectionNoteAr}
                  </p>
                  <p>
                    <strong>إجراء التفادي:</strong> {primaryDefect.preventionAr}
                  </p>
                </div>

                <div className="diagnosis-footer">
                  <button
                    type="button"
                    className="apply-fix-btn"
                    onClick={() => dispatch(applyWeldingFixAction())}
                  >
                    <Wrench size={15} />
                    <span>تطبيق الحل الوقائي (Apply Fix)</span>
                  </button>
                  <span className="meta-muted">
                    يُعيد المعاملات لداخل WPS ويزيل العيب ويخفض CoPQ ويفتح بوابة الهيدروتست
                  </span>
                </div>
              </div>
            ) : (
              <div className="diagnosis-card nominal">
                <div className="diagnosis-head">
                  <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
                    <CheckCircle2 size={17} style={{ color: 'var(--good)' }} />
                    <strong>وصلة اللحام سليمة ومطابقة لـ WPS</strong>
                  </div>
                  {needsFix && (
                    <button
                      type="button"
                      className="apply-fix-btn compact"
                      onClick={() => dispatch(applyWeldingFixAction())}
                    >
                      <Wrench size={14} />
                      <span>إعادة ضبط وإغلاق بوابات NDT</span>
                    </button>
                  )}
                </div>
                <p className="meta-muted" style={{ margin: '0.35rem 0 0' }}>
                  الدخل الحراري الفعّال (<span className="ltr-num">{welding.hiEffKjMm.toFixed(2)} kJ/mm</span>) والتسخين المسبق (
                  <span className="ltr-num">{params.preheatC}°C</span>) ضمن الحدود الآمنة — لا توجد عيوب نشطة في المقطع العرضي.
                </p>
              </div>
            )}
          </div>
        </div>

        {/* Column 2: Parametric Inferno Cross-Section SVG + NDT Detection Preview */}
        <div className="lab-panel-col">
          <WeldCrossSectionSvg
            welding={welding}
            thicknessMm={sizing.maxCourseThicknessMm}
          />
        </div>
      </div>

      {/* Live 4-Process Quantitative Comparison on Total Tank Weld Meters */}
      <div className="lab-surface">
        <div className="lab-surface-head">
          <div>
            <h3 className="panel-subtitle">
              مقارنة عملية حية لطرق اللحام على أمتار لحام الخزان الحالية
            </h3>
            <span className="meta-muted">
              إجمالي أطوال اللحام المحسوبة:{' '}
              <span className="ltr-num">{sizing.totalWeldLengthM.toLocaleString('en-US')} m</span> ·
              كتلة معدن الحشو:{' '}
              <span className="ltr-num">{welding.weldMetalMassKg.toLocaleString('en-US')} kg</span>{' '}
              (أسعار الوحدة: فرضيات اقتصادية قابلة للتعديل)
            </span>
          </div>
        </div>

        <div className="table-scroll">
          <table className="eng-table">
            <thead>
              <tr>
                <th>العملية وسلك AWS</th>
                <th>ملاءمة الوضع الرأسي (3G)</th>
                <th>معدل الترسيب</th>
                <th>وزن السلك المستهلك</th>
                <th>ساعات القوس المقدّرة</th>
                <th>التكلفة المباشرة</th>
                <th>الفرق مقابل SAW</th>
              </tr>
            </thead>
            <tbody>
              {welding.processComparison.map((row) => {
                const isActive = row.processId === activeProc.id;
                const barPct = Math.min(100, Math.round((row.arcHours / maxArcHours) * 100));
                return (
                  <tr key={row.processId} className={isActive ? 'active-row' : ''}>
                    <td>
                      <div style={{ display: 'flex', flexDirection: 'column', gap: '2px' }}>
                        <strong>{row.label}</strong>
                        <span className="ltr-num meta-muted">{row.awsClass}</span>
                      </div>
                    </td>
                    <td>
                      <span
                        className={`table-pill ${row.suitableForVertical3G ? 'good' : 'warn'}`}
                      >
                        {row.suitableForVertical3G ? 'مناسب (3G/2G)' : 'أفقي 2G فقط'}
                      </span>
                    </td>
                    <td className="ltr-num">{row.depositionRateKgHr.toFixed(1)} kg/hr</td>
                    <td className="ltr-num">{row.weldMetalKg.toLocaleString('en-US')} kg</td>
                    <td>
                      <div className="hours-bar-cell">
                        <span className="ltr-num">{row.arcHours.toLocaleString('en-US')} hr</span>
                        <div className="hours-bar-track">
                          <div
                            className="hours-bar-fill"
                            style={{
                              width: `${barPct}%`,
                              background:
                                row.processId === 'SAW'
                                  ? 'var(--emerald)'
                                  : isActive
                                    ? 'var(--info)'
                                    : 'rgba(163, 173, 184, 0.45)',
                            }}
                          />
                        </div>
                      </div>
                    </td>
                    <td className="ltr-num">
                      ${row.estimatedCostUsd.toLocaleString('en-US')}
                    </td>
                    <td
                      className="ltr-num"
                      style={{
                        color:
                          row.costDeltaVsSawUsd === 0
                            ? 'var(--good)'
                            : row.costDeltaVsSawUsd > 0
                              ? 'var(--warn)'
                              : 'var(--ink)',
                      }}
                    >
                      {row.costDeltaVsSawUsd === 0
                        ? 'المرجع الأسرع (2G)'
                        : `+$${row.costDeltaVsSawUsd.toLocaleString('en-US')}`}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>
    </section>
  );
}
