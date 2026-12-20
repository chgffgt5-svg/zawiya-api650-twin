import {
  AlertTriangle,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  Factory,
  Info,
  ShieldAlert,
  Sparkles,
} from 'lucide-react';
import { COST_ASSUMPTION_LABELS } from '../data/economicDefaults.ts';
import {
  MODERNIZATION_COMPARISON_ROWS,
  MODERNIZATION_PRESETS,
} from '../data/modernizationData.ts';
import { PRODUCT_SPECS, TOP_CURB_ANGLES } from '../data/standardsData.ts';
import { STEEL_GRADES, STEEL_GRADE_LIST } from '../data/steelMtrData.ts';
import type { CostAssumptions, SteelGradeId, TopAngleId } from '../data/types.ts';
import {
  applyModernizationPresetAction,
  useTwinStore,
} from '../state/twinStore.ts';
import { HydrostaticChartSvg } from '../components/HydrostaticChartSvg.tsx';

interface SizingSpaceProps {
  costEditorOpen: boolean;
  onToggleCostEditor: () => void;
}

const ROOF_SLOPE_OPTIONS: Array<{ label: string; value: number }> = [
  { label: '1:16 (3.58°)', value: 1 / 16 },
  { label: '1:12 (4.76°)', value: 1 / 12 },
  { label: '1:8 (7.13°)', value: 1 / 8 },
  { label: '1:6 (9.46° — حد أقصى)', value: 1 / 6 },
  { label: '1:5 (11.31° — يتجاوز الحد)', value: 1 / 5 },
];

export function SizingSpace({ costEditorOpen, onToggleCostEditor }: SizingSpaceProps) {
  const { state, derived, dispatch } = useTwinStore();
  const { inputs, sizing, frangible, cost, welding } = derived;
  const grade = STEEL_GRADES[inputs.steelGradeId] ?? STEEL_GRADES.A36;

  const costSegments = [
    { labelAr: 'ألواح الفولاذ', value: cost.steelUsd, color: '#38bdf8' },
    { labelAr: 'التصنيع والتشييد', value: cost.fabricationUsd, color: '#10b981' },
    { labelAr: 'حزمة Jet A-1 (IFR/EI 1541/Sump)', value: cost.productPackageUsd, color: '#a78bfa' },
    { labelAr: 'اللحام والمستهلكات', value: cost.weldingConsumablesUsd + cost.weldingLaborUsd, color: '#f59e0b' },
    { labelAr: 'فحوصات NDT', value: cost.ndtInspectionUsd, color: '#64748b' },
    { labelAr: 'تكلفة سوء الجودة (CoPQ)', value: cost.copqRepairUsd, color: '#f43f5e' },
  ].filter((seg) => seg.value > 0);

  const safeTotalCost = Math.max(1, cost.totalUsd);

  return (
    <section
      className="sizing-space"
      aria-label="المساحة 02 — سياق مصفاة الزاوية وتصميم API 650 ومقارنة التحديث"
    >
      {/* 1. Compact 1-Line Verified Zawiya Refinery Context Strip */}
      <div className="zawiya-context-strip" role="region" aria-label="سياق مصفاة الزاوية الموثق">
        <div className="zawiya-context-main">
          <Factory size={15} style={{ color: 'var(--emerald-bright)', flexShrink: 0 }} />
          <span>
            <strong>مصفاة الزاوية (ARC / NOC)</strong> · تصميم <span className="ltr-num">Snamprogetti</span> ·{' '}
            <span className="ltr-num">~40–50 km</span> غرب طرابلس ·{' '}
            <span className="ltr-num">~120,000 bbl/d</span> · تغذية خام الشرارة ·{' '}
            <span className="ltr-num">API 650 / 653 / ASME IX</span>
          </span>
        </div>
        <span className="assumption-pill">أبعاد الخزان: فرضية تصميمية قابلة للتعديل</span>
      </div>

      {/* Space 02 Header */}
      <div className="space-section-head">
        <div>
          <span className="eyebrow-tag">المساحة 02 · التصميم الإنشائي (API 650 1-Foot Method)</span>
          <h2 className="space-heading">
            مقارنة المنتج، سماكات الحلقات، تحقق السقف القابل للانفصال، ومقارنة التحديث
          </h2>
        </div>

        <div className="deep-dive-triggers">
          <button
            type="button"
            className="info-icon-btn"
            onClick={() => dispatch({ type: 'OPEN_DEEP_DIVE', topicId: 'one_foot_method' })}
            title="معادلة API 650 Sec. 5.6.3.2 (بدون E) والحد الأدنى Sec. 5.6.1.1"
          >
            <Info size={14} />
            <span className="ltr-num">API 650 1-Foot</span>
          </button>
          <button
            type="button"
            className="info-icon-btn"
            onClick={() => dispatch({ type: 'OPEN_DEEP_DIVE', topicId: 'frangible_roof' })}
            title="معادلة السقف القابل للانفصال API 650 Sec. 5.10.2.6 وملاحظة W_shell"
          >
            <Info size={14} />
            <span className="ltr-num">Frangible 5.10.2.6</span>
          </button>
        </div>
      </div>

      {/* 2. Live Kerosene (ASTM D3699) vs Jet A-1 (ASTM D1655) Comparison Strip */}
      <div className="product-compare-grid">
        {(['jet_a1', 'kerosene'] as const).map((pid) => {
          const spec = PRODUCT_SPECS[pid];
          const isSelected = inputs.productId === pid;
          return (
            <button
              key={pid}
              type="button"
              className={`product-spec-card ${isSelected ? 'active' : ''}`}
              onClick={() => dispatch({ type: 'SET_PRODUCT', productId: pid })}
            >
              <div className="process-card-top">
                <strong>{spec.nameAr}</strong>
                <span className="ltr-num process-aws-tag">{spec.standardRef}</span>
              </div>
              <div className="product-spec-meta ltr-num">
                <span>ρ₁₅°C: {spec.densityRangeKgM3}</span>
                <span>·</span>
                <span>Flash ≥ {spec.flashPointMinC}°C</span>
                {spec.freezingPointMaxC !== null && (
                  <>
                    <span>·</span>
                    <span>Freeze ≤ {spec.freezingPointMaxC}°C</span>
                  </>
                )}
              </div>
              <div className="product-feature-tags">
                <span className={`table-pill ${spec.requiresIfr ? 'good' : ''}`}>
                  {spec.requiresIfr ? 'IFR داخلي (Annex H)' : 'سقف مخروطي ثابت'}
                </span>
                <span className={`table-pill ${spec.requiresEi1541Lining ? 'good' : ''}`}>
                  {spec.requiresEi1541Lining ? 'بطانة إيبوكسي EI 1541' : 'بدون بطانة طيران'}
                </span>
                <span className={`table-pill ${spec.requiresSlopedBottomSump ? 'good' : ''}`}>
                  {spec.requiresSlopedBottomSump ? 'قاع مائل + حوض Sump' : 'قاع قياسي'}
                </span>
              </div>
            </button>
          );
        })}
      </div>

      {/* 3. Main 2-Column API 650 Design Deck */}
      <div className="welding-lab-deck">
        {/* Left Col: Live Design Inputs (ZERO Joint Efficiency E!) + Frangible Roof Card */}
        <div className="lab-panel-col">
          <div className="lab-surface">
            <div className="lab-surface-head">
              <h3 className="panel-subtitle">مدخلات طريقة القدم الواحد (Sec. 5.6.3 — بدون معامل E)</h3>
              <span className="ltr-num meta-muted">
                {grade.name} · S_d={grade.sdMpa} / S_t={grade.stMpa} MPa
              </span>
            </div>

            {sizing.exceedsOneFootLimit && (
              <div className="inline-guard-note" role="alert">
                <AlertTriangle size={15} style={{ color: 'var(--warn)', flexShrink: 0 }} />
                <span>{sizing.warningsAr[0]}</span>
              </div>
            )}

            <div className="slider-grid">
              <label className="slider-field">
                <div className="slider-label-row">
                  <span>القطر الاسمي للخزان (D)</span>
                  <strong className="ltr-num">{inputs.diameterM.toFixed(1)} m</strong>
                </div>
                <input
                  type="range"
                  className="emerald-slider"
                  min={4}
                  max={68}
                  step={1}
                  value={inputs.diameterM}
                  onChange={(e) =>
                    dispatch({ type: 'UPDATE_INPUTS', patch: { diameterM: Number(e.target.value) } })
                  }
                />
              </label>

              <label className="slider-field">
                <div className="slider-label-row">
                  <span>ارتفاع الجدار الكلي (H)</span>
                  <strong className="ltr-num">{inputs.shellHeightM.toFixed(1)} m</strong>
                </div>
                <input
                  type="range"
                  className="emerald-slider"
                  min={4.8}
                  max={21.6}
                  step={1.2}
                  value={inputs.shellHeightM}
                  onChange={(e) => {
                    const nextH = Number(e.target.value);
                    dispatch({
                      type: 'UPDATE_INPUTS',
                      patch: {
                        shellHeightM: nextH,
                        maxLiquidHeightM: Math.min(inputs.maxLiquidHeightM, Number((nextH - 0.5).toFixed(1))),
                      },
                    });
                  }}
                />
              </label>

              <label className="slider-field">
                <div className="slider-label-row">
                  <span>أقصى ارتفاع للسائل (H_liq)</span>
                  <strong className="ltr-num">{inputs.maxLiquidHeightM.toFixed(1)} m</strong>
                </div>
                <input
                  type="range"
                  className="emerald-slider"
                  min={2.0}
                  max={Math.max(2.5, Number((inputs.shellHeightM - 0.3).toFixed(1)))}
                  step={0.2}
                  value={inputs.maxLiquidHeightM}
                  onChange={(e) =>
                    dispatch({
                      type: 'UPDATE_INPUTS',
                      patch: { maxLiquidHeightM: Number(e.target.value) },
                    })
                  }
                />
              </label>

              <label className="slider-field">
                <div className="slider-label-row">
                  <span>الكثافة النوعية (G)</span>
                  <strong className="ltr-num">{inputs.specificGravity.toFixed(2)}</strong>
                </div>
                <input
                  type="range"
                  className="emerald-slider"
                  min={0.72}
                  max={1.05}
                  step={0.01}
                  value={inputs.specificGravity}
                  onChange={(e) =>
                    dispatch({
                      type: 'UPDATE_INPUTS',
                      patch: { specificGravity: Number(e.target.value) },
                    })
                  }
                />
              </label>

              <label className="slider-field">
                <div className="slider-label-row">
                  <span>سماحية التآكل (CA)</span>
                  <strong className="ltr-num">{inputs.corrosionAllowanceMm.toFixed(1)} mm</strong>
                </div>
                <input
                  type="range"
                  className="emerald-slider"
                  min={0}
                  max={4.0}
                  step={0.5}
                  value={inputs.corrosionAllowanceMm}
                  onChange={(e) =>
                    dispatch({
                      type: 'UPDATE_INPUTS',
                      patch: { corrosionAllowanceMm: Number(e.target.value) },
                    })
                  }
                />
              </label>

              <label className="slider-field">
                <div className="slider-label-row">
                  <span>سبيكة فولاذ الجدار (Table 5-2a)</span>
                  <strong className="ltr-num">{grade.asmePNo}</strong>
                </div>
                <select
                  className="eng-select"
                  value={inputs.steelGradeId}
                  onChange={(e) =>
                    dispatch({
                      type: 'UPDATE_INPUTS',
                      patch: { steelGradeId: e.target.value as SteelGradeId },
                    })
                  }
                >
                  {STEEL_GRADE_LIST.map((g) => (
                    <option key={g.id} value={g.id}>
                      {g.name} (Sd={g.sdMpa} / St={g.stMpa} MPa)
                    </option>
                  ))}
                </select>
              </label>

              <label className="slider-field">
                <div className="slider-label-row">
                  <span>ميل السقف المخروطي (tan θ)</span>
                  <strong className="ltr-num">{frangible.roofAngleDeg.toFixed(2)}°</strong>
                </div>
                <select
                  className="eng-select"
                  value={inputs.roofSlopeRatio}
                  onChange={(e) =>
                    dispatch({
                      type: 'UPDATE_INPUTS',
                      patch: { roofSlopeRatio: Number(e.target.value) },
                    })
                  }
                >
                  {ROOF_SLOPE_OPTIONS.map((opt) => (
                    <option key={opt.label} value={opt.value}>
                      {opt.label}
                    </option>
                  ))}
                </select>
              </label>

              <label className="slider-field">
                <div className="slider-label-row">
                  <span>الزاوية العلوية ولحام السقف</span>
                  <strong className="ltr-num">w = {inputs.roofWeldSizeMm} mm</strong>
                </div>
                <div style={{ display: 'flex', gap: '0.4rem' }}>
                  <select
                    className="eng-select"
                    style={{ flex: 1 }}
                    value={inputs.topAngleId}
                    onChange={(e) =>
                      dispatch({
                        type: 'UPDATE_INPUTS',
                        patch: { topAngleId: e.target.value as TopAngleId },
                      })
                    }
                  >
                    {Object.values(TOP_CURB_ANGLES).map((ang) => (
                      <option key={ang.id} value={ang.id}>
                        {ang.label} ({ang.areaMm2} mm²)
                      </option>
                    ))}
                  </select>
                  <select
                    className="eng-select"
                    style={{ width: '82px' }}
                    aria-label="حجم لحام السقف"
                    value={inputs.roofWeldSizeMm}
                    onChange={(e) =>
                      dispatch({
                        type: 'UPDATE_INPUTS',
                        patch: { roofWeldSizeMm: Number(e.target.value) },
                      })
                    }
                  >
                    {[4, 5, 6, 8].map((w) => (
                      <option key={w} value={w}>
                        {w} mm
                      </option>
                    ))}
                  </select>
                </div>
              </label>
            </div>
          </div>

          {/* Frangible Roof Verification Card (API 650 Sec. 5.10.2.6 SI) */}
          <div className={`lab-surface ${frangible.isFrangible ? '' : 'surface-alarm-border'}`}>
            <div className="lab-surface-head">
              <div style={{ display: 'flex', alignItems: 'center', gap: '0.45rem' }}>
                {frangible.isFrangible ? (
                  <CheckCircle2 size={17} style={{ color: 'var(--good)' }} />
                ) : (
                  <ShieldAlert size={17} style={{ color: 'var(--bad)' }} />
                )}
                <h3 className="panel-subtitle">تحقق السقف القابل للانفصال (API 650 Sec. 5.10.2.6)</h3>
              </div>
              <span
                className={`table-pill ltr-num ${frangible.isFrangible ? 'good' : 'bad'}`}
              >
                {frangible.isFrangible ? 'FRANGIBLE PASS' : 'NON-FRANGIBLE'}
              </span>
            </div>

            <div className="frangible-metrics-grid">
              <div>
                <span className="kv-label">وزن الجدار W_shell (UG-01)</span>
                <strong className="ltr-num">{frangible.shellWeightN.toLocaleString('en-US')} N</strong>
              </div>
              <div>
                <span className="kv-label">المساحة القصوى A_max</span>
                <strong className="ltr-num" style={{ color: 'var(--emerald-bright)' }}>
                  {frangible.aMaxMm2.toFixed(1)} mm²
                </strong>
              </div>
              <div>
                <span className="kv-label">المساحة الفعلية A_actual (Fig. F-2)</span>
                <strong
                  className="ltr-num"
                  style={{ color: frangible.areaOk ? 'var(--ink)' : 'var(--bad)' }}
                >
                  {frangible.aActualMm2.toFixed(1)} mm²
                </strong>
              </div>
              <div>
                <span className="kv-label">شرط الميل واللحام</span>
                <strong className="ltr-num">
                  {frangible.slopeOk ? '✓ θ≤9.46°' : '✕ θ>9.46°'} ·{' '}
                  {frangible.weldOk ? '✓ w≤5mm' : '✕ w>5mm'}
                </strong>
              </div>
            </div>

            {frangible.smallDiameterNoteAr && (
              <div className="inline-guard-note" role="alert">
                <AlertTriangle size={15} style={{ color: 'var(--warn)', flexShrink: 0 }} />
                <span>{frangible.smallDiameterNoteAr}</span>
              </div>
            )}

            {frangible.ifrVentNoteAr && (
              <p className="meta-muted" style={{ margin: 0 }}>
                {frangible.ifrVentNoteAr}
              </p>
            )}
          </div>
        </div>

        {/* Right Col: Shell Course Table + Dual Hydrostatic/Thickness SVG */}
        <div className="lab-panel-col">
          <HydrostaticChartSvg sizing={sizing} shellHeightM={inputs.shellHeightM} />

          <div className="lab-surface">
            <div className="lab-surface-head">
              <h3 className="panel-subtitle">جدول سماكات الحلقات الأسطوانية (C1 – C{sizing.numCourses})</h3>
              <span className="ltr-num meta-muted">
                Sec. 5.6.1.1 Min = {sizing.minNominalThicknessMm} mm · Total Steel ={' '}
                {sizing.totalSteelMassTonnes.toFixed(1)} t
              </span>
            </div>

            <div className="table-scroll">
              <table className="eng-table compact-table">
                <thead>
                  <tr>
                    <th>الحلقة</th>
                    <th>عمود السائل H_i</th>
                    <th>t_d (التصميم)</th>
                    <th>t_t (الهيدروتست)</th>
                    <th>t_min</th>
                    <th>t_nom المعتمد</th>
                    <th>الحاكم</th>
                  </tr>
                </thead>
                <tbody>
                  {sizing.courses.map((c) => (
                    <tr key={c.courseNumber}>
                      <td className="ltr-num">
                        <strong>C{c.courseNumber}</strong>
                      </td>
                      <td className="ltr-num">{c.liquidHeadM.toFixed(2)} m</td>
                      <td className="ltr-num">{c.tdMm.toFixed(2)} mm</td>
                      <td className="ltr-num">{c.ttMm.toFixed(2)} mm</td>
                      <td className="ltr-num">{c.tMinMm} mm</td>
                      <td className="ltr-num">
                        <strong style={{ color: 'var(--emerald-bright)' }}>{c.tNomMm} mm</strong>
                      </td>
                      <td>
                        <span
                          className={`table-pill ${
                            c.governingMode === 'design'
                              ? 'good'
                              : c.governingMode === 'hydrotest'
                                ? 'info'
                                : ''
                          }`}
                        >
                          {c.governingMode === 'design'
                            ? 'التصميم'
                            : c.governingMode === 'hydrotest'
                              ? 'الهيدروتست'
                              : c.governingMode === 'continuity'
                                ? 'تدرج إنشائي'
                                : 'الحد الأدنى'}
                        </span>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      </div>

      {/* 4. Collapsible Live Cost Breakdown & Editable Market Unit Rates */}
      <div className="lab-surface">
        <div className="lab-surface-head">
          <div>
            <h3 className="panel-subtitle">توزيع التكلفة الحية ومحرر أسعار السوق المرجعية</h3>
            <span className="meta-muted">
              الإجمالي:{' '}
              <strong className="ltr-num" style={{ color: 'var(--ink)' }}>
                ${cost.totalUsd.toLocaleString('en-US')}
              </strong>{' '}
              · الفرضيات الاقتصادية قابلة للتعديل الحي (<span className="ltr-num">economic_assumption</span>)
            </span>
          </div>
          <button
            type="button"
            className="info-icon-btn"
            onClick={onToggleCostEditor}
            aria-expanded={costEditorOpen}
          >
            <span>{costEditorOpen ? 'طي محرر الأسعار' : 'تعديل أسعار السوق'}</span>
            {costEditorOpen ? <ChevronUp size={14} /> : <ChevronDown size={14} />}
          </button>
        </div>

        {/* Stacked Cost Distribution Bar */}
        <div className="cost-stacked-bar" role="img" aria-label="توزيع نسب التكلفة التقديرية للخزان">
          {costSegments.map((seg) => (
            <div
              key={seg.labelAr}
              className="cost-bar-seg"
              style={{
                width: `${(seg.value / safeTotalCost) * 100}%`,
                background: seg.color,
              }}
              title={`${seg.labelAr}: $${seg.value.toLocaleString('en-US')}`}
            />
          ))}
        </div>

        <div className="cost-legend-row">
          {costSegments.map((seg) => (
            <div key={seg.labelAr} className="cost-legend-item">
              <span className="cost-swatch" style={{ background: seg.color }} />
              <span>{seg.labelAr}:</span>
              <strong className="ltr-num">${seg.value.toLocaleString('en-US')}</strong>
            </div>
          ))}
        </div>

        {costEditorOpen && (
          <div className="cost-rates-grid">
            {(Object.keys(COST_ASSUMPTION_LABELS) as Array<keyof CostAssumptions>).map((key) => {
              const meta = COST_ASSUMPTION_LABELS[key];
              return (
                <label key={key} className="rate-input-field">
                  <span className="kv-label">
                    {meta.value} (<span className="ltr-num">{meta.unit}</span>)
                  </span>
                  <input
                    type="number"
                    className="eng-num-input ltr-num"
                    min={0}
                    step={key === 'consumableUsdPerKg' ? 0.2 : 10}
                    value={state.costAssumptions[key]}
                    onChange={(e) => {
                      const nextVal = Number(e.target.value);
                      if (Number.isFinite(nextVal) && nextVal >= 0) {
                        dispatch({
                          type: 'UPDATE_COST_ASSUMPTIONS',
                          patch: { [key]: nextVal },
                        });
                      }
                    }}
                  />
                </label>
              );
            })}
          </div>
        )}
      </div>

      {/* 5. Integrated Modernization Comparison: Legacy 1974 vs Modern API 650 */}
      <div className="lab-surface">
        <div className="lab-surface-head">
          <div>
            <div style={{ display: 'flex', alignItems: 'center', gap: '0.45rem' }}>
              <Sparkles size={15} style={{ color: 'var(--emerald-bright)' }} />
              <h3 className="panel-subtitle">
                مقارنة التحديث الهندسي: التشييد التقليدي (عهد 1974) مقابل البدائل الحديثة في API 650
              </h3>
            </div>
            <span className="meta-muted">
              تبديل فوري للسبيكة وطريقة اللحام لتُحسب الفروق في وزن الفولاذ وساعات القوس والتكلفة فيزيائياً بدون نسب مفترضة
            </span>
          </div>

          <div className="segmented-pill" role="group" aria-label="تبديل أسلوب التشييد">
            {(['legacy_1974', 'modern_api650'] as const).map((presetId) => {
              const preset = MODERNIZATION_PRESETS[presetId];
              const isAct = state.activeModernizationPreset === presetId;
              return (
                <button
                  key={presetId}
                  type="button"
                  className={`seg-btn ${isAct ? 'active' : ''}`}
                  onClick={() => dispatch(applyModernizationPresetAction(presetId))}
                >
                  {preset.titleAr}
                </button>
              );
            })}
          </div>
        </div>

        <div className="modern-live-strip">
          <span>
            السبيكة النشطة: <strong className="ltr-num">{grade.name}</strong>
          </span>
          <span>·</span>
          <span>
            الكتلة الكلية للفولاذ:{' '}
            <strong className="ltr-num">{sizing.totalSteelMassTonnes.toFixed(1)} t</strong>
          </span>
          <span>·</span>
          <span>
            العملية النشطة: <strong className="ltr-num">{welding.process.id}</strong> (
            <span className="ltr-num">
              {Math.round(welding.weldMetalMassKg / welding.process.depositionRateKgHr)} hr
            </span>
            )
          </span>
          <span>·</span>
          <span>
            أثر التكلفة مقابل المرجع:{' '}
            <strong className="ltr-num">
              {cost.deltaUsd >= 0 ? '+' : '-'}${Math.abs(cost.deltaUsd).toLocaleString('en-US')}
            </strong>
          </span>
        </div>

        <div className="table-scroll">
          <table className="eng-table">
            <thead>
              <tr>
                <th>المجال</th>
                <th>الأسلوب التقليدي (عهد 1974)</th>
                <th>البديل الحديث المعتمد في الكود</th>
                <th>البند المعياري</th>
                <th>القيد / الشرط الهندسي</th>
              </tr>
            </thead>
            <tbody>
              {MODERNIZATION_COMPARISON_ROWS.map((row) => (
                <tr key={row.id}>
                  <td>
                    <strong>{row.domainAr}</strong>
                  </td>
                  <td className="meta-muted">{row.legacy1974Ar}</td>
                  <td style={{ color: 'var(--emerald-bright)', fontWeight: 600 }}>
                    {row.modernApi650Ar}
                  </td>
                  <td className="ltr-num">{row.codeReference}</td>
                  <td className="meta-muted">{row.constraintNoteAr}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </section>
  );
}
