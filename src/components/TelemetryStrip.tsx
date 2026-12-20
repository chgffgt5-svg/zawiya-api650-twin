import { ChevronDown, ChevronUp, Info } from 'lucide-react';
import { useTwinStore } from '../state/twinStore.ts';

interface TelemetryStripProps {
  costEditorOpen: boolean;
  onToggleCostEditor: () => void;
}

/**
 * Top ISA-101 Architectural KPI Strip (4 actionable refinery KPIs)
 * + integrated single-line Plain-Language Live Story Bar (Cause → Impact → Decision).
 */
export function TelemetryStrip({
  costEditorOpen,
  onToggleCostEditor,
}: TelemetryStripProps) {
  const { derived, dispatch } = useTwinStore();
  const { cost, kpis, story } = derived;

  const deltaSign = cost.deltaUsd > 0 ? '+' : cost.deltaUsd < 0 ? '-' : '';
  const deltaAbs = Math.abs(cost.deltaUsd).toLocaleString('en-US');
  const deltaTone =
    cost.deltaUsd > 0 ? 'var(--warn)' : cost.deltaUsd < 0 ? 'var(--good)' : 'var(--ink-muted)';

  const wpsColor =
    kpis.wpsCompliancePct < 100 ? 'var(--bad)' : 'var(--good)';
  const repairColor =
    kpis.repairSeverity === 'alarm'
      ? 'var(--bad)'
      : kpis.repairSeverity === 'caution'
        ? 'var(--warn)'
        : 'var(--good)';
  const gateColor = kpis.hydrotestGate.status === 'HOLD' ? 'var(--bad)' : 'var(--good)';

  const storyDotClass =
    story.severity === 'alarm' ? 'bad' : story.severity === 'caution' ? 'warn' : 'good';

  return (
    <section className="top-telemetry-wrap" aria-label="مؤشرات الأداء الصناعية ISA-101 وشريط الحالة">
      <div className="telemetry-strip">
        {/* KPI 1: Live Cost & Delta */}
        <div className="telemetry-cell">
          <div className="kpi-label-row">
            <span className="telemetry-label">التكلفة التقديرية الحية (Live Cost)</span>
            <button
              type="button"
              className="mini-info-btn"
              onClick={() => dispatch({ type: 'OPEN_DEEP_DIVE', topicId: 'live_cost' })}
              aria-label="تفاصيل حساب التكلفة الحية"
              title="تفاصيل معادلة التكلفة والفرضيات الاقتصادية"
            >
              <Info size={13} />
            </button>
          </div>

          <div className="kpi-main-line">
            <span className="telemetry-value ltr-num">
              ${cost.totalUsd.toLocaleString('en-US')}
            </span>
            <span className="kpi-delta-chip ltr-num" style={{ color: deltaTone }}>
              {cost.deltaUsd === 0
                ? 'Δ $0 (مرجع)'
                : `${deltaSign}$${deltaAbs} (${deltaSign}${Math.abs(cost.deltaPct)}%)`}
            </span>
          </div>

          <button
            type="button"
            className="cost-toggle-link"
            onClick={onToggleCostEditor}
            aria-expanded={costEditorOpen}
          >
            <span>{costEditorOpen ? 'إخفاء تفصيل التكلفة والأسعار' : 'تفصيل التكلفة وأسعار السوق'}</span>
            {costEditorOpen ? <ChevronUp size={13} /> : <ChevronDown size={13} />}
          </button>
        </div>

        {/* KPI 2: WPS Compliance % */}
        <div className="telemetry-cell">
          <div className="kpi-label-row">
            <span className="telemetry-label">الامتثال لحدود WPS</span>
            <button
              type="button"
              className="mini-info-btn"
              onClick={() => dispatch({ type: 'OPEN_DEEP_DIVE', topicId: 'heat_input' })}
              aria-label="تفاصيل حدود الدخل الحراري WPS"
              title="تفاصيل الدخل الحراري HI_eff و WPS"
            >
              <Info size={13} />
            </button>
          </div>
          <span className="telemetry-value ltr-num" style={{ color: wpsColor }}>
            {kpis.wpsCompliancePct.toFixed(1)}%
          </span>
          <span className="telemetry-sub ltr-num">
            HI_eff = {derived.welding.hiEffKjMm.toFixed(2)} kJ/mm ({derived.welding.process.id})
          </span>
        </div>

        {/* KPI 3: Welding Quality (FTT Yield + Repair Rate) */}
        <div className="telemetry-cell">
          <span className="telemetry-label">جودة اللحام (FTT Yield / Repair Rate)</span>
          <div className="kpi-main-line">
            <span className="telemetry-value ltr-num">{kpis.fttYieldPct.toFixed(1)}%</span>
            <span className="kpi-delta-chip ltr-num" style={{ color: repairColor }}>
              إصلاح {kpis.weldRepairRatePct.toFixed(1)}%
            </span>
          </div>
          <span className="telemetry-sub ltr-num">
            CoPQ: ${cost.copqRepairUsd.toLocaleString('en-US')}
            {cost.estimatedDelayDays > 0 ? ` · تأخير ${cost.estimatedDelayDays} يوم` : ' · بدون إعادة عمل'}
          </span>
        </div>

        {/* KPI 4: Hydrotest Gate Interlock */}
        <div className="telemetry-cell">
          <div className="kpi-label-row">
            <span className="telemetry-label">بوابة الاختبار الهيدروستاتيكي</span>
            <button
              type="button"
              className="mini-info-btn"
              onClick={() => dispatch({ type: 'OPEN_DEEP_DIVE', topicId: 'ndt_hydrotest' })}
              aria-label="تفاصيل قفل بوابة الهيدروتست"
              title="تفاصيل بوابات API 650 Sec. 7.3 & Sec. 8"
            >
              <Info size={13} />
            </button>
          </div>
          <span className="telemetry-value ltr-num" style={{ color: gateColor }}>
            {kpis.hydrotestGate.status === 'READY'
              ? 'READY'
              : `HOLD — ${kpis.hydrotestGate.blockingWeldIds.length} Open NDTs`}
          </span>
          <span className="telemetry-sub ltr-num">{kpis.hydrotestGate.stamp}</span>
        </div>
      </div>

      {/* Single-line Plain-Language Live Story Bar */}
      <div className={`story-bar tone-${storyDotClass}`} role="status" aria-live="polite">
        <span className={`status-dot ${storyDotClass}`} aria-hidden="true" />
        <span className="story-bar-label">الخلاصة الحية:</span>
        <span className="story-bar-text">{story.fullLineAr}</span>
      </div>
    </section>
  );
}
