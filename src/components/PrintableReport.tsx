import { PRODUCT_SPECS } from '../data/standardsData.ts';
import { STEEL_GRADES } from '../data/steelMtrData.ts';
import { useTwinStore } from '../state/twinStore.ts';

/**
 * Dedicated Ink-Saving Light A4 Printable Engineering Dossier (@media print).
 * Hidden on screen; prints cleanly when user clicks Print/PDF (window.print()).
 */
export function PrintableReport() {
  const { derived } = useTwinStore();
  const { inputs, sizing, frangible, mtr, pqr, welding, welds, ndtSummary, kpis, cost } = derived;
  const prod = PRODUCT_SPECS[inputs.productId] ?? PRODUCT_SPECS.jet_a1;
  const grade = STEEL_GRADES[inputs.steelGradeId] ?? STEEL_GRADES.A36;

  return (
    <article className="print-only-report" dir="rtl" aria-hidden="true">
      <header className="pr-header">
        <div>
          <h1 className="pr-title">تقرير التصميم واللحام والفحص الهندسي — خزان مصفاة الزاوية</h1>
          <p className="pr-sub">
            شركة الزاوية لتكرير النفط (ARC / NOC) · تصميم Snamprogetti · API Standard 650 &amp; ASME BPVC Section IX
          </p>
        </div>
        <div className={`pr-stamp ltr-num ${pqr.finalStamp === 'APPROVED FOR HYDROTEST' ? 'ok' : 'fail'}`}>
          {pqr.finalStamp}
        </div>
      </header>

      <section className="pr-section">
        <h2>1. ملخص التصميم الإنشائي (API 650 Sec. 5.6.3 1-Foot Method — بدون معامل E)</h2>
        <div className="pr-kv-grid">
          <div>المنتج المخزّن: <strong>{prod.nameAr} ({prod.standardRef})</strong></div>
          <div>السبيكة: <strong className="ltr-num">{grade.name} ({grade.asmePNo})</strong></div>
          <div>الأبعاد (فرضية تصميمية): <strong className="ltr-num">D={inputs.diameterM}m × H={inputs.shellHeightM}m (H_liq={inputs.maxLiquidHeightM}m)</strong></div>
          <div>السعة الاسمية: <strong className="ltr-num">{sizing.nominalCapacityM3.toLocaleString('en-US')} m³ ({Math.round(sizing.nominalCapacityBbl).toLocaleString('en-US')} bbl)</strong></div>
          <div>إجمالي كتلة الفولاذ: <strong className="ltr-num">{sizing.totalSteelMassTonnes.toFixed(1)} t</strong></div>
          <div>السقف القابل للانفصال (Sec. 5.10.2.6): <strong className="ltr-num">{frangible.isFrangible ? 'PASS' : 'NON-FRANGIBLE'} (A_actual={frangible.aActualMm2} / A_max={frangible.aMaxMm2} mm²)</strong></div>
        </div>

        <table className="pr-table">
          <thead>
            <tr>
              <th>الحلقة</th>
              <th>H_i (m)</th>
              <th>t_d (mm)</th>
              <th>t_t (mm)</th>
              <th>t_min (mm)</th>
              <th>t_nom (mm)</th>
              <th>الحاكم</th>
            </tr>
          </thead>
          <tbody>
            {sizing.courses.map((c) => (
              <tr key={c.courseNumber}>
                <td className="ltr-num">C{c.courseNumber}</td>
                <td className="ltr-num">{c.liquidHeadM.toFixed(2)}</td>
                <td className="ltr-num">{c.tdMm.toFixed(2)}</td>
                <td className="ltr-num">{c.ttMm.toFixed(2)}</td>
                <td className="ltr-num">{c.tMinMm}</td>
                <td className="ltr-num"><strong>{c.tNomMm}</strong></td>
                <td>{c.governingMode}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </section>

      <section className="pr-section">
        <h2>2. شهادة المواد (MTR — EN 10204 3.1) وتأهيل إجراء اللحام (ASME IX PQR)</h2>
        <p className="pr-note">
          Heat No.: <strong className="ltr-num">{mtr.heatNo}</strong> (representative_mill_heat) ·{' '}
          <strong className="ltr-num">CE_IIW = {mtr.ceIiwPct.toFixed(3)}%</strong> ·{' '}
          <strong className="ltr-num">F_y = {mtr.fyMeasuredMpa} MPa / F_u = {mtr.fuMeasuredMpa} MPa</strong> ·{' '}
          Active Process: <strong className="ltr-num">{welding.process.id} ({welding.process.awsClass}) · HI_eff = {welding.hiEffKjMm.toFixed(2)} kJ/mm</strong>
        </p>
        <table className="pr-table">
          <thead>
            <tr>
              <th>اختبار PQR (QW-451)</th>
              <th>البند المعياري</th>
              <th>العينات</th>
              <th>النتيجة</th>
            </tr>
          </thead>
          <tbody>
            {pqr.tests.map((t) => (
              <tr key={t.id}>
                <td>{t.testNameAr}</td>
                <td className="ltr-num">{t.standardClause}</td>
                <td className="ltr-num">{t.specimenCount}</td>
                <td className="ltr-num"><strong>{t.resultStatus}</strong></td>
              </tr>
            ))}
          </tbody>
        </table>
      </section>

      <section className="pr-section">
        <h2>3. بوابات الفحص غير الإتلافي (API 650 Sec. 8) وجواز اللحام الرقمي</h2>
        <p className="pr-note">
          WPS Compliance: <strong className="ltr-num">{kpis.wpsCompliancePct}%</strong> ·{' '}
          FTT Yield: <strong className="ltr-num">{kpis.fttYieldPct}%</strong> ·{' '}
          Repair Rate: <strong className="ltr-num">{kpis.weldRepairRatePct}%</strong> ·{' '}
          Hydrotest Gate: <strong className="ltr-num">{kpis.hydrotestGate.status}</strong>
        </p>
        <table className="pr-table">
          <thead>
            <tr>
              <th>عائلة الوصلة</th>
              <th>طرق الفحص</th>
              <th>البند</th>
              <th>إجمالي</th>
              <th>PASS</th>
              <th>HOLD/REJECT</th>
            </tr>
          </thead>
          <tbody>
            {ndtSummary.map((n) => (
              <tr key={n.family}>
                <td>{n.labelAr}</td>
                <td className="ltr-num">{n.mandatoryMethods}</td>
                <td className="ltr-num">{n.api650Clause}</td>
                <td className="ltr-num">{n.totalWelds}</td>
                <td className="ltr-num">{n.passed}</td>
                <td className="ltr-num">{n.rejected}</td>
              </tr>
            ))}
          </tbody>
        </table>

        <table className="pr-table" style={{ marginTop: '8px' }}>
          <thead>
            <tr>
              <th>Weld ID</th>
              <th>الوصلة</th>
              <th>العملية</th>
              <th>WPS</th>
              <th>HI_eff</th>
              <th>الحالة</th>
            </tr>
          </thead>
          <tbody>
            {welds.slice(0, 14).map((w) => (
              <tr key={w.weldId}>
                <td className="ltr-num">{w.weldId}</td>
                <td>{w.familyLabelAr}</td>
                <td className="ltr-num">{w.processId}</td>
                <td className="ltr-num">{w.wpsNo}</td>
                <td className="ltr-num">{w.hiEffKjMm.toFixed(2)} kJ/mm</td>
                <td className="ltr-num"><strong>{w.ndtStatus}</strong></td>
              </tr>
            ))}
          </tbody>
        </table>
      </section>

      <section className="pr-section">
        <h2>4. ملخص التكلفة التقديرية وإفصاح الفرضيات</h2>
        <p className="pr-note">
          التكلفة الإجمالية التقديرية: <strong className="ltr-num">${cost.totalUsd.toLocaleString('en-US')}</strong> ·
          تكلفة سوء الجودة (CoPQ): <strong className="ltr-num">${cost.copqRepairUsd.toLocaleString('en-US')}</strong> ·
          حزمة Jet A-1 (IFR/EI 1541/Sump): <strong className="ltr-num">${cost.productPackageUsd.toLocaleString('en-US')}</strong>.
        </p>
        <p className="pr-disclaimer">
          إفصاح الشفافية الهندسية: أبعاد الخزان الفردية وأسعار السوق المرجعية وأرقام صهر الـ MTR هي فرضيات تصميمية واقتصادية تمثيلية قابلة للتعديل وليست سجلات تشغيلية منشورة لمصفاة الزاوية. المعايير المعتمدة: API 650 (13th Ed.), ASME BPVC Sec. IX, AWS A5.x, ASTM D1655/D3699/A36/A516/A283, EI 1541, JIG 1, EN 1011-1, IIW (1967), API 2000.
        </p>
      </section>
    </article>
  );
}
