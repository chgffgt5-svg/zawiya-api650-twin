import { useState } from 'react';
import {
  CheckCircle2,
  FileCheck2,
  Printer,
  Search,
  ShieldAlert,
} from 'lucide-react';
import type { NdtStatus } from '../data/types.ts';
import { useTwinStore } from '../state/twinStore.ts';

const STANDARDS_REFERENCES = [
  { code: 'API Standard 650 (13th Ed.)', descAr: 'تصميم وتصنيع ولحام وفحص خزانات تخزين النفط الملحومة (Sec. 5.6.3, 5.6.1.1, 5.10.2.6, 7.3, 8, Annex H, Annex U).' },
  { code: 'ASME BPVC Section IX', descAr: 'تأهيل إجراءات اللحام واللحامين (WPS / PQR — QW-451 الشد والثني الموجّه والماكرو).' },
  { code: 'AWS A5.1 / A5.17 / A5.18 / A5.20', descAr: 'تصنيفات معادن الحشو القياسية (E7018, F7A2-EM12K, ER70S-6, E71T-1).' },
  { code: 'ASTM A36 / A283 Gr.C / A516 Gr.60 & 70 / A6', descAr: 'حدود التركيب الكيميائي والخواص الميكانيكية لألواح الفولاذ وشهادات MTR (EN 10204 3.1).' },
  { code: 'ASTM D1655 / DEF STAN 91-091 & ASTM D3699', descAr: 'مواصفات وقود الطائرات Jet A-1 والكيروسين (الكثافة، نقطة الوميض، نقطة التجمد، والكبريت).' },
  { code: 'EI 1541 & JIG 1', descAr: 'بطانة الإيبوكسي الفاتحة الداخلية لخزانات وقود الطائرات، وميل القاع نحو حوض تصريف الماء (Sump).' },
  { code: 'EN 1011-1 / ISO/TR 18491 & IIW (1967)', descAr: 'معاملات الكفاءة الحرارية للقوس η (SAW/SMAW/FCAW/GTAW) ومعادلة المكافئ الكربوني CE_IIW.' },
  { code: 'API Standard 2000', descAr: 'التنفيس الطبيعي والطارئ للخزانات الجوية ومنخفضة الضغط (التوصية عند فشل Frangible في الأقطار الصغيرة).' },
];

/**
 * Space 05 — Digital Weld Passport Registry (2-way synced with 3D TankScene3D),
 * Live MTR (ASTM A6 / EN 10204 3.1) + ASME Sec. IX PQR Qualification Table,
 * Printable A4 Report CTA, and Standards & References Accordion.
 */
export function DossierSpace() {
  const { state, derived, dispatch } = useTwinStore();
  const { welds, mtr, pqr } = derived;
  const [statusFilter, setStatusFilter] = useState<'ALL' | 'PASS' | 'HOLD'>('ALL');
  const [searchQuery, setSearchQuery] = useState<string>('');

  const filteredWelds = welds.filter((w) => {
    const isHold = w.ndtStatus === 'REJECT' || w.ndtStatus === 'REPAIR_REQUIRED' || !w.wpsCompliant;
    if (statusFilter === 'PASS' && isHold) return false;
    if (statusFilter === 'HOLD' && !isHold) return false;
    if (searchQuery.trim()) {
      const q = searchQuery.trim().toLowerCase();
      return (
        w.weldId.toLowerCase().includes(q) ||
        w.processId.toLowerCase().includes(q) ||
        w.familyLabelAr.toLowerCase().includes(q)
      );
    }
    return true;
  });

  const selectedWeld = state.selectedWeldId
    ? welds.find((w) => w.weldId === state.selectedWeldId) ?? null
    : null;

  const toggleWeldStatus = (weldId: string, current: NdtStatus) => {
    const next: NdtStatus = current === 'PASS' ? 'REJECT' : 'PASS';
    dispatch({ type: 'SET_WELD_NDT_STATUS', weldId, status: next });
  };

  const stampApproved = pqr.finalStamp === 'APPROVED FOR HYDROTEST';

  return (
    <section
      className="dossier-space"
      aria-label="المساحة 05 — جواز اللحام الرقمي وشهادة MTR/PQR وتقرير الفحص"
    >
      <div className="space-section-head">
        <div>
          <span className="eyebrow-tag">المساحة 05 · التتبع الرقمي وشهادات المواد والتأهيل (MTR / PQR / Report)</span>
          <h2 className="space-heading">
            سجل جواز اللحام الرقمي (Weld Passport)، شهادة MTR و ASME IX PQR، وتقرير الطباعة A4
          </h2>
        </div>

        <button
          type="button"
          className="apply-fix-btn"
          onClick={() => window.print()}
        >
          <Printer size={15} />
          <span>طباعة / تصدير تقرير الفحص A4 (PDF)</span>
        </button>
      </div>

      {/* 1. Digital Weld Passport Registry (Bidirectionally synced with 3D Raycaster) */}
      <div className="lab-surface">
        <div className="lab-surface-head">
          <div>
            <h3 className="panel-subtitle">سجل جواز اللحام الرقمي (Digital Weld Passport — مترابط مع الـ 3D)</h3>
            <span className="meta-muted">
              انقر على أي وصلة لإبرازها في المشهد ثلاثي الأبعاد وفتح بطاقة تتبعها الكاملة
            </span>
          </div>

          <div className="passport-filters">
            <div className="search-input-wrap">
              <Search size={14} style={{ color: 'var(--ink-muted)' }} />
              <input
                type="text"
                className="passport-search-input"
                placeholder="بحث برقم الوصلة (مثل SB-01)..."
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
              />
            </div>

            <div className="segmented-pill" role="group" aria-label="تصفية الوصلات">
              <button
                type="button"
                className={`seg-btn ${statusFilter === 'ALL' ? 'active' : ''}`}
                onClick={() => setStatusFilter('ALL')}
              >
                الكل ({welds.length})
              </button>
              <button
                type="button"
                className={`seg-btn ${statusFilter === 'PASS' ? 'active' : ''}`}
                onClick={() => setStatusFilter('PASS')}
              >
                مطابق
              </button>
              <button
                type="button"
                className={`seg-btn ${statusFilter === 'HOLD' ? 'active' : ''}`}
                onClick={() => setStatusFilter('HOLD')}
              >
                رفض / إصلاح
              </button>
            </div>
          </div>
        </div>

        {selectedWeld && (
          <div className="selected-passport-banner">
            <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', flexWrap: 'wrap' }}>
              <FileCheck2 size={16} style={{ color: 'var(--emerald-bright)' }} />
              <strong>جواز الوصلة المحددة:</strong>
              <span className="ltr-num" style={{ color: 'var(--emerald-bright)', fontWeight: 700 }}>
                {selectedWeld.weldId}
              </span>
              <span>· {selectedWeld.familyLabelAr}</span>
              <span className="ltr-num">
                ({selectedWeld.processId} · {selectedWeld.awsClass} · {selectedWeld.wpsNo} · HI={selectedWeld.hiEffKjMm.toFixed(2)} kJ/mm)
              </span>
            </div>
            <span className="meta-muted">{selectedWeld.noteAr}</span>
          </div>
        )}

        <div className="table-scroll">
          <table className="eng-table">
            <thead>
              <tr>
                <th>Weld ID</th>
                <th>نوع الوصلة والوضع</th>
                <th>العملية و AWS</th>
                <th>رقم WPS</th>
                <th>HI_eff</th>
                <th>فحوصات NDT المطلوبة</th>
                <th>الحالة</th>
                <th>إجراء فحص حي</th>
              </tr>
            </thead>
            <tbody>
              {filteredWelds.map((w) => {
                const isSel = state.selectedWeldId === w.weldId;
                const isFail =
                  w.ndtStatus === 'REJECT' || w.ndtStatus === 'REPAIR_REQUIRED' || !w.wpsCompliant;
                return (
                  <tr
                    key={w.weldId}
                    className={`${isSel ? 'active-row' : ''} clickable-row`}
                    onClick={() => dispatch({ type: 'SELECT_WELD', weldId: isSel ? null : w.weldId })}
                  >
                    <td className="ltr-num">
                      <strong>{w.weldId}</strong>
                    </td>
                    <td>
                      <span>{w.familyLabelAr}</span>{' '}
                      <span className="ltr-num meta-muted">({w.jointPosition})</span>
                    </td>
                    <td className="ltr-num">
                      {w.processId} · {w.awsClass}
                    </td>
                    <td className="ltr-num">{w.wpsNo}</td>
                    <td className="ltr-num">{w.hiEffKjMm.toFixed(2)} kJ/mm</td>
                    <td className="ltr-num">{w.requiredNdt.join(' + ')}</td>
                    <td>
                      <span className={`table-pill ltr-num ${isFail ? 'bad' : 'good'}`}>
                        {isFail ? w.ndtStatus : 'PASS'}
                      </span>
                    </td>
                    <td onClick={(e) => e.stopPropagation()}>
                      <button
                        type="button"
                        className="row-action-btn"
                        onClick={() => toggleWeldStatus(w.weldId, w.ndtStatus)}
                      >
                        {w.ndtStatus === 'PASS' ? 'تسجيل رفض RT' : 'اعتماد PASS'}
                      </button>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>

      {/* 2. Live MTR (ASTM A6 / EN 10204 3.1) + ASME Sec. IX PQR Qualification Table */}
      <div className="welding-lab-deck">
        {/* Live MTR Card */}
        <div className="lab-surface">
          <div className="lab-surface-head">
            <div>
              <h3 className="panel-subtitle">شهادة اختبار المواد الحية (MTR — EN 10204 3.1)</h3>
              <span className="ltr-num meta-muted">
                {mtr.standardRef} · Heat {mtr.heatNo}
              </span>
            </div>
            <span className="assumption-pill ltr-num">representative_mill_heat</span>
          </div>

          <div className="frangible-metrics-grid">
            <div>
              <span className="kv-label">السبيكة والمجموعة (ASME IX)</span>
              <strong className="ltr-num">
                {mtr.steelName} ({mtr.asmePNo})
              </strong>
            </div>
            <div>
              <span className="kv-label">المكافئ الكربوني المسحوب (CE_IIW)</span>
              <strong className="ltr-num" style={{ color: 'var(--emerald-bright)' }}>
                {mtr.ceIiwPct.toFixed(3)}%
              </strong>
            </div>
            <div>
              <span className="kv-label">إجهاد الخضوع والشد المقاس (MTR)</span>
              <strong className="ltr-num">
                F_y = {mtr.fyMeasuredMpa} MPa · F_u = {mtr.fuMeasuredMpa} MPa
              </strong>
            </div>
            <div>
              <span className="kv-label">الاستطالة ومطابقة الكيمياء</span>
              <strong className="ltr-num" style={{ color: mtr.allChemistryPass ? 'var(--good)' : 'var(--bad)' }}>
                El = {mtr.elongationPct}% · {mtr.allChemistryPass ? 'ASTM PASS' : 'OUT OF SPEC'}
              </strong>
            </div>
          </div>

          <div className="table-scroll">
            <table className="eng-table compact-table">
              <thead>
                <tr>
                  <th>العنصر</th>
                  <th>القيمة المقاسة (MTR)</th>
                  <th>حدود ASTM (Heat Analysis)</th>
                  <th>المطابقة</th>
                </tr>
              </thead>
              <tbody>
                {mtr.elementChecks.map((el) => (
                  <tr key={el.symbol}>
                    <td className="ltr-num">
                      <strong>{el.symbol}</strong>
                    </td>
                    <td className="ltr-num">{el.measuredPct.toFixed(3)}%</td>
                    <td className="ltr-num">{el.limitLabel}</td>
                    <td>
                      <span className={`table-pill ltr-num ${el.withinLimit ? 'good' : 'bad'}`}>
                        {el.withinLimit ? 'PASS' : 'FAIL'}
                      </span>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>

        {/* ASME Section IX PQR Qualification Tests + Final Gate Stamp */}
        <div className="lab-surface">
          <div className="lab-surface-head">
            <div>
              <h3 className="panel-subtitle">اختبارات تأهيل إجراء اللحام (ASME Sec. IX PQR)</h3>
              <span className="ltr-num meta-muted">
                {pqr.pqrNo} · {pqr.wpsNo} · Range: {pqr.qualifiedRangeMm}
              </span>
            </div>
            <div
              className={`final-gate-stamp ltr-num ${stampApproved ? 'approved' : 'rejected'}`}
            >
              {stampApproved ? <CheckCircle2 size={15} /> : <ShieldAlert size={15} />}
              <span>{pqr.finalStamp}</span>
            </div>
          </div>

          <div className="table-scroll">
            <table className="eng-table compact-table">
              <thead>
                <tr>
                  <th>الاختبار (QW-451 / API 650)</th>
                  <th>العينات</th>
                  <th>المتطلب والنتيجة</th>
                  <th>الحالة</th>
                </tr>
              </thead>
              <tbody>
                {pqr.tests.map((test) => (
                  <tr key={test.id}>
                    <td>
                      <strong>{test.testNameAr}</strong>
                      <span className="ltr-num meta-muted" style={{ display: 'block', fontSize: '0.7rem' }}>
                        {test.standardClause}
                      </span>
                    </td>
                    <td className="ltr-num">{test.specimenCount}</td>
                    <td className="meta-muted" style={{ fontSize: '0.75rem' }}>
                      {test.detailAr}
                    </td>
                    <td>
                      <span
                        className={`table-pill ltr-num ${
                          test.resultStatus === 'FAIL'
                            ? 'bad'
                            : test.resultStatus === 'PASS'
                              ? 'good'
                              : ''
                        }`}
                      >
                        {test.resultStatus}
                      </span>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      </div>

      {/* 3. Standards & References Collapsible Accordion */}
      <details className="lab-surface references-accordion">
        <summary className="references-summary">
          <span>المراجع والمعايير الهندسية المعتمدة (API / ASME / ASTM / AWS / EI / IIW)</span>
          <span className="ltr-num meta-muted">{STANDARDS_REFERENCES.length} معايير موثقة</span>
        </summary>
        <div className="references-grid">
          {STANDARDS_REFERENCES.map((ref) => (
            <div key={ref.code} className="ref-item-row">
              <strong className="ltr-num" style={{ color: 'var(--emerald-bright)', fontSize: '0.8rem' }}>
                {ref.code}
              </strong>
              <span className="meta-muted">{ref.descAr}</span>
            </div>
          ))}
        </div>
      </details>
    </section>
  );
}
