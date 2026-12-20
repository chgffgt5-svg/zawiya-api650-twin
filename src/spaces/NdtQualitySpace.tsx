import {
  CheckCircle2,
  Info,
  Lock,
  ShieldAlert,
  ShieldCheck,
  Wrench,
} from 'lucide-react';
import { applyWeldingFixAction, useTwinStore } from '../state/twinStore.ts';

/**
 * Space 04 — NDT Gates Matrix (API 650 Sec. 8), Hydrotest Gate Interlock (Sec. 7.3.5),
 * and Cost of Poor Quality (CoPQ) / Repair Impact Simulator.
 */
export function NdtQualitySpace() {
  const { state, derived, dispatch } = useTwinStore();
  const { ndtSummary, kpis, cost, welding, sizing } = derived;
  const gateHold = kpis.hydrotestGate.status === 'HOLD';

  const repairCycles = Math.max(0, Math.round((kpis.weldRepairRatePct / 100) * 26));
  const reworkHours = repairCycles * state.costAssumptions.repairCycleHours;
  const rtRetakes = repairCycles * 2;

  return (
    <section
      className="ndt-quality-space"
      aria-label="المساحة 04 — بوابات الفحص غير الإتلافي وتكلفة سوء الجودة"
    >
      <div className="space-section-head">
        <div>
          <span className="eyebrow-tag">المساحة 04 · بوابات الجودة والفحص غير الإتلافي (API 650 Sec. 8)</span>
          <h2 className="space-heading">
            مصفوفة بوابات NDT، قفل الاختبار الهيدروستاتيكي، ومحاكاة تكلفة سوء الجودة (CoPQ)
          </h2>
        </div>

        <div className="deep-dive-triggers">
          <button
            type="button"
            className="info-icon-btn"
            onClick={() => dispatch({ type: 'OPEN_DEEP_DIVE', topicId: 'ndt_hydrotest' })}
            title="تفاصيل بوابات API 650 Sec. 7.3 & Sec. 8 وقفل الهيدروتست"
          >
            <Info size={14} />
            <span className="ltr-num">API 650 Sec. 8</span>
          </button>
          <button
            type="button"
            className="info-icon-btn"
            onClick={() => dispatch({ type: 'OPEN_DEEP_DIVE', topicId: 'live_cost' })}
            title="تفاصيل حساب CoPQ وتكلفة الإصلاح"
          >
            <Info size={14} />
            <span className="ltr-num">CoPQ Model</span>
          </button>
        </div>
      </div>

      {/* Top 2-Column Interlock & CoPQ Deck */}
      <div className="welding-lab-deck">
        {/* Hydrotest Gate Interlock Card */}
        <div className={`lab-surface ${gateHold ? 'surface-alarm-border' : ''}`}>
          <div className="lab-surface-head">
            <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
              {gateHold ? (
                <Lock size={18} style={{ color: 'var(--bad)' }} />
              ) : (
                <ShieldCheck size={18} style={{ color: 'var(--good)' }} />
              )}
              <h3 className="panel-subtitle">إقفال بوابة الاختبار الهيدروستاتيكي (Sec. 7.3.5)</h3>
            </div>
            <span className={`table-pill ltr-num ${gateHold ? 'bad' : 'good'}`}>
              {gateHold ? 'LOCKED / HOLD' : 'READY / APPROVED'}
            </span>
          </div>

          <p className="meta-muted" style={{ margin: 0 }}>
            {kpis.hydrotestGate.blockingReasonAr}
          </p>

          {gateHold ? (
            <div className="interlock-block-box">
              <div className="interlock-chips">
                {kpis.hydrotestGate.blockingWeldIds.map((wid) => (
                  <button
                    key={wid}
                    type="button"
                    className="blocking-weld-chip ltr-num"
                    onClick={() => dispatch({ type: 'SELECT_WELD', weldId: wid })}
                    title="انقر لتحديد الوصلة في سجل الجواز والمشهد الـ 3D"
                  >
                    <ShieldAlert size={13} />
                    <span>{wid}</span>
                  </button>
                ))}
              </div>
              <div style={{ display: 'flex', alignItems: 'center', flexWrap: 'wrap', gap: '0.6rem', marginTop: '0.55rem' }}>
                <button
                  type="button"
                  className="apply-fix-btn compact"
                  onClick={() => dispatch(applyWeldingFixAction())}
                >
                  <Wrench size={14} />
                  <span>إغلاق العيوب وفتح بوابة الهيدروتست</span>
                </button>
                <span className="meta-muted">
                  يُصلح الوصلات المخالفة ويعيد معاملات WPS إلى النطاق الآمن
                </span>
              </div>
            </div>
          ) : (
            <div className="diagnosis-card nominal" style={{ padding: '0.65rem 0.8rem' }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: '0.45rem', fontSize: '0.8rem' }}>
                <CheckCircle2 size={16} style={{ color: 'var(--good)' }} />
                <span>
                  الختم النشط: <strong className="ltr-num">{kpis.hydrotestGate.stamp}</strong> — لا توجد وصلات حرجة معلّقة.
                </span>
              </div>
            </div>
          )}
        </div>

        {/* CoPQ & Repair Impact Panel */}
        <div className="lab-surface">
          <div className="lab-surface-head">
            <h3 className="panel-subtitle">محاكاة أثر الإصلاح وتكلفة سوء الجودة (CoPQ)</h3>
            <span className="ltr-num meta-muted">
              Repair Rate = {kpis.weldRepairRatePct.toFixed(1)}%
            </span>
          </div>

          <div className="frangible-metrics-grid">
            <div>
              <span className="kv-label">كمية معدن اللحام المستهلك</span>
              <strong className="ltr-num">{welding.weldMetalMassKg.toLocaleString('en-US')} kg</strong>
            </div>
            <div>
              <span className="kv-label">ساعات إعادة العمل (Rework)</span>
              <strong
                className="ltr-num"
                style={{ color: reworkHours > 0 ? 'var(--bad)' : 'var(--good)' }}
              >
                {reworkHours} hr ({repairCycles} دورة)
              </strong>
            </div>
            <div>
              <span className="kv-label">أفلام RT المعادة وتأخير الجدول</span>
              <strong className="ltr-num">
                {rtRetakes} shots · +{cost.estimatedDelayDays} يوم
              </strong>
            </div>
            <div>
              <span className="kv-label">الغرامة المالية المباشرة (CoPQ)</span>
              <strong
                className="ltr-num"
                style={{ color: cost.copqRepairUsd > 0 ? 'var(--bad)' : 'var(--good)' }}
              >
                ${cost.copqRepairUsd.toLocaleString('en-US')}
              </strong>
            </div>
          </div>

          <p className="meta-muted" style={{ margin: 0 }}>
            إجمالي أطوال اللحام الخاضعة للفحص:{' '}
            <span className="ltr-num">{sizing.totalWeldLengthM.toLocaleString('en-US')} m</span> · تكلفة برنامج الفحص الأساسي:{' '}
            <span className="ltr-num">${cost.ndtInspectionUsd.toLocaleString('en-US')}</span> (فرضيات سوقية قابلة للتعديل).
          </p>
        </div>
      </div>

      {/* API 650 Sec. 8 NDT Gates Matrix Table */}
      <div className="lab-surface">
        <div className="lab-surface-head">
          <div>
            <h3 className="panel-subtitle">مصفوفة بوابات الفحص غير الإتلافي حسب عائلة الوصلة</h3>
            <span className="meta-muted">
              يشمل خيار <span className="ltr-num">API 650 Annex U (Encoded PAUT/TOFD)</span> لوصلات الجدار التناكبية بشرط المسح المشفّر وموافقة المالك
            </span>
          </div>
        </div>

        <div className="table-scroll">
          <table className="eng-table">
            <thead>
              <tr>
                <th>عائلة الوصلة</th>
                <th>طرق الفحص الإلزامية</th>
                <th>بند API 650</th>
                <th>عدد الوصلات</th>
                <th>مطابق (PASS)</th>
                <th>رفض / إصلاح</th>
                <th>حالة البوابة</th>
              </tr>
            </thead>
            <tbody>
              {ndtSummary.map((row) => (
                <tr key={row.family}>
                  <td>
                    <strong>{row.labelAr}</strong>
                    {row.critical && (
                      <span className="meta-muted" style={{ display: 'block', fontSize: '0.7rem' }}>
                        حرجة لإقفال الهيدروتست
                      </span>
                    )}
                  </td>
                  <td className="ltr-num">
                    {row.mandatoryMethods}
                    {(row.family === 'shell_vertical' || row.family === 'shell_girth') && (
                      <span className="meta-muted" style={{ display: 'block', fontSize: '0.7rem' }}>
                        أو Annex U: Encoded PAUT/TOFD
                      </span>
                    )}
                  </td>
                  <td className="ltr-num">{row.api650Clause}</td>
                  <td className="ltr-num">{row.totalWelds}</td>
                  <td className="ltr-num" style={{ color: 'var(--good)' }}>
                    {row.passed}
                  </td>
                  <td
                    className="ltr-num"
                    style={{ color: row.rejected > 0 ? 'var(--bad)' : 'var(--ink-muted)' }}
                  >
                    {row.rejected}
                  </td>
                  <td>
                    <span
                      className={`table-pill ltr-num ${
                        row.gateStatus === 'HOLD'
                          ? 'bad'
                          : row.gateStatus === 'PENDING'
                            ? 'warn'
                            : 'good'
                      }`}
                    >
                      {row.gateStatus}
                    </span>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </section>
  );
}
