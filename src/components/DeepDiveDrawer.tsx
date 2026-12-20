import { useEffect } from 'react';
import { BookOpen, X } from 'lucide-react';
import { DEEP_DIVE_TOPICS } from '../data/deepDiveTopics.ts';
import { STEEL_GRADES } from '../data/steelMtrData.ts';
import type { DeepDiveTopic, DerivedTwinState } from '../data/types.ts';
import { useTwinStore } from '../state/twinStore.ts';

function buildLiveSubstitutions(
  topicId: DeepDiveTopic['id'],
  derived: DerivedTwinState
): Array<{ labelAr: string; valueLtr: string }> {
  const { inputs, sizing, frangible, welding, mtr, kpis, cost } = derived;
  const c1 = sizing.courses[0];
  const grade = STEEL_GRADES[inputs.steelGradeId] ?? STEEL_GRADES.A36;

  switch (topicId) {
    case 'one_foot_method':
      return [
        {
          labelAr: 'المعطيات النشطة (الحلقة 1)',
          valueLtr: `D = ${inputs.diameterM.toFixed(1)} m · H₁ = ${c1?.liquidHeadM.toFixed(2) ?? 0} m · G = ${inputs.specificGravity.toFixed(2)} · CA = ${inputs.corrosionAllowanceMm.toFixed(1)} mm`,
        },
        {
          labelAr: 'إجهادات السبيكة (Table 5-2a)',
          valueLtr: `${grade.name}: S_d = ${grade.sdMpa} MPa · S_t = ${grade.stMpa} MPa (E = 1.0 ضمنياً)`,
        },
        {
          labelAr: 'التعويض الحي — الحلقة 1',
          valueLtr: `t_d = ${c1?.tdMm.toFixed(2)} mm · t_t = ${c1?.ttMm.toFixed(2)} mm · t_min = ${c1?.tMinMm} mm → t_nom = ${c1?.tNomMm} mm`,
        },
      ];

    case 'frangible_roof':
      return [
        {
          labelAr: 'وزن الجدار المتحفّظ (UG-01)',
          valueLtr: `W_shell = ${frangible.shellWeightN.toLocaleString('en-US')} N · tan θ = ${frangible.roofSlopeRatio.toFixed(4)} (${frangible.roofAngleDeg.toFixed(2)}°)`,
        },
        {
          labelAr: 'المساحة القصوى المسموحة (A_max)',
          valueLtr: `A_max = ${frangible.shellWeightN.toLocaleString('en-US')} / (1390 × ${frangible.roofSlopeRatio.toFixed(4)}) = ${frangible.aMaxMm2.toFixed(1)} mm²`,
        },
        {
          labelAr: 'المساحة المشاركة الفعلية (Fig. F-2)',
          valueLtr: `A_actual = ${frangible.aActualMm2.toFixed(1)} mm² (W_h=${frangible.whMm}mm, W_c=${frangible.wcMm}mm) → ${frangible.isFrangible ? 'PASS' : 'NON-FRANGIBLE'}`,
        },
      ];

    case 'heat_input':
      return [
        {
          labelAr: 'معاملات القوس الحية (UG-02)',
          valueLtr: `${welding.process.id} (η=${welding.eta.toFixed(1)}) · V=${welding.hiNomKjMm > 0 ? Math.round((welding.hiNomKjMm * 1000 * welding.process.nominalTravelSpeedMmMin) / 60) : 0} W_ref · HI_nom=${welding.hiNomKjMm.toFixed(2)} kJ/mm`,
        },
        {
          labelAr: 'الدخل الحراري الفعّال مقابل WPS',
          valueLtr: `HI_eff = ${welding.hiEffKjMm.toFixed(2)} kJ/mm  |  WPS: [${welding.wpsHiMinKjMm.toFixed(1)} – ${welding.wpsHiMaxKjMm.toFixed(1)}] → ${welding.wpsStatus}`,
        },
        {
          labelAr: 'عرض HAZ وتجهيز الحافة',
          valueLtr: `HAZ ≈ ${welding.hazWidthMm.toFixed(1)} mm · ${welding.bevel.grooveType} (${welding.bevel.totalPasses} passes)`,
        },
      ];

    case 'ce_iiw':
      return [
        {
          labelAr: 'كيمياء شهادة MTR الحية',
          valueLtr: `${mtr.steelName} (${mtr.heatNo}): C=${mtr.chemistry.C}% · Mn=${mtr.chemistry.Mn}% · Cr=${mtr.chemistry.Cr}% · Ni=${mtr.chemistry.Ni}%`,
        },
        {
          labelAr: 'النتيجة المحسوبة (IIW 1967)',
          valueLtr: `CE_IIW = ${welding.ceIiwPct.toFixed(3)}% · HICC Score = ${welding.hiccRiskScore}/100 · Min Preheat ≥ ${welding.requiredPreheatC}°C`,
        },
      ];

    case 'ndt_hydrotest':
      return [
        {
          labelAr: 'حالة بوابة الهيدروتست (Sec. 7.3.5)',
          valueLtr: `${kpis.hydrotestGate.status} (${kpis.hydrotestGate.stamp}) · Blocking Welds = ${kpis.hydrotestGate.blockingWeldIds.length}`,
        },
        {
          labelAr: 'مؤشرات الجودة الحية',
          valueLtr: `WPS Compliance = ${kpis.wpsCompliancePct}% · FTT Yield = ${kpis.fttYieldPct}% · Repair Rate = ${kpis.weldRepairRatePct}%`,
        },
      ];

    case 'live_cost':
      return [
        {
          labelAr: 'التكلفة الإجمالية والفرق المرجعي',
          valueLtr: `Total = $${cost.totalUsd.toLocaleString('en-US')} · Baseline = $${cost.baselineTotalUsd.toLocaleString('en-US')} · Δ = ${cost.deltaUsd >= 0 ? '+' : '-'}$${Math.abs(cost.deltaUsd).toLocaleString('en-US')}`,
        },
        {
          labelAr: 'توزيع المكونات الحية',
          valueLtr: `Steel $${cost.steelUsd.toLocaleString('en-US')} · Fab $${cost.fabricationUsd.toLocaleString('en-US')} · Product Pkg $${cost.productPackageUsd.toLocaleString('en-US')} · CoPQ $${cost.copqRepairUsd.toLocaleString('en-US')}`,
        },
      ];
  }
}

/**
 * Single-Click (ⓘ) Engineering Deep-Dive Drawer.
 * Opens on any single click of an (ⓘ) icon across Spaces 01–03; closes via X, backdrop, or Escape.
 */
export function DeepDiveDrawer() {
  const { state, derived, dispatch } = useTwinStore();
  const topicId = state.activeDeepDiveTopicId;

  useEffect(() => {
    if (!topicId) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        dispatch({ type: 'OPEN_DEEP_DIVE', topicId: null });
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [topicId, dispatch]);

  if (!topicId) return null;
  const topic = DEEP_DIVE_TOPICS[topicId];
  if (!topic) return null;

  const liveRows = buildLiveSubstitutions(topicId, derived);

  return (
    <div
      className="drawer-backdrop"
      role="presentation"
      onClick={() => dispatch({ type: 'OPEN_DEEP_DIVE', topicId: null })}
    >
      <aside
        className="deep-dive-drawer"
        role="dialog"
        aria-modal="true"
        aria-labelledby="deep-dive-title"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="drawer-header">
          <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
            <BookOpen size={17} style={{ color: 'var(--emerald-bright)' }} />
            <div>
              <span className="eyebrow-tag" style={{ marginBottom: 0 }}>
                الفحص العلمي والمرجع القياسي
              </span>
              <h3 id="deep-dive-title" className="drawer-title">
                {topic.titleAr}
              </h3>
            </div>
          </div>

          <button
            type="button"
            className="icon-close-btn"
            onClick={() => dispatch({ type: 'OPEN_DEEP_DIVE', topicId: null })}
            aria-label="إغلاق درج الفحص العلمي"
          >
            <X size={15} />
          </button>
        </div>

        <div className="drawer-body">
          <div className="drawer-clause-badge ltr-num">{topic.clauseRef}</div>

          <div className="drawer-formula-box ltr-num">{topic.formulaLatexText}</div>

          <div className="drawer-section">
            <h4>التعويض الحي من الحالة الحالية</h4>
            <div className="drawer-live-list">
              {liveRows.map((row) => (
                <div key={row.labelAr} className="drawer-live-row">
                  <span className="kv-label">{row.labelAr}</span>
                  <span className="ltr-num drawer-live-val">{row.valueLtr}</span>
                </div>
              ))}
            </div>
          </div>

          <div className="drawer-section">
            <h4>المبرر الهندسي (لماذا اختيرت هذه المواصفة؟)</h4>
            <p className="drawer-text">{topic.rationaleAr}</p>
          </div>

          <div className="drawer-section">
            <h4>ملاحظات الكود والأمانة الهندسية</h4>
            <ul className="drawer-notes-list">
              {topic.notesAr.map((note, idx) => (
                <li key={idx}>{note}</li>
              ))}
            </ul>
          </div>
        </div>
      </aside>
    </div>
  );
}
