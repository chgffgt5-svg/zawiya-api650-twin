import { useCallback, useState } from 'react';
import {
  Compass,
  Eye,
  Flame,
  Layers,
  Pause,
  Play,
  RotateCcw,
  ShieldAlert,
  X,
} from 'lucide-react';
import { PRODUCT_SPECS } from '../data/standardsData.ts';
import { STEEL_GRADES } from '../data/steelMtrData.ts';
import { useTwinStore } from '../state/twinStore.ts';
import {
  TankScene3D,
  type CameraAngleInfo,
  type HoveredWeldInfo,
} from '../scene3d/TankScene3D.tsx';

interface ErectionStageMeta {
  stage: number;
  shortAr: string;
  detailAr: string;
}

const ERECTION_STAGES: ErectionStageMeta[] = [
  {
    stage: 1,
    shortAr: 'القاعدة والقاع',
    detailAr: 'Ringwall خرساني + مسامير تثبيت + لوح حلقي وألواح قاع متراكبة',
  },
  {
    stage: 2,
    shortAr: 'الحلقة 1 ولحام T-Joint',
    detailAr: 'تركيب الحلقة الأولى ولحام القاع-الجدار بعملية SMAW (E7018)',
  },
  {
    stage: 3,
    shortAr: 'حلقات الجدار (AGW/SAW)',
    detailAr: 'تشييد الحلقات المتدرجة ولحام الوصلات الأفقية بعربة AGW/SAW',
  },
  {
    stage: 4,
    shortAr: 'الزاوية والسقف / IFR',
    detailAr: 'حلقة الرياح + الزاوية العلوية + السقف المخروطي والسقف العائم IFR',
  },
  {
    stage: 5,
    shortAr: 'الفوهات والسلم اللولبي',
    detailAr: 'فتحات التفتيش المبرغية وألواح التقوية Repads والفوهات والسلم',
  },
  {
    stage: 6,
    shortAr: 'البطانة الداخلية EI 1541',
    detailAr: 'طلاء الإيبوكسي الأبيض اللامع المقاوم لوقود الطائرات Jet A-1',
  },
  {
    stage: 7,
    shortAr: 'الاختبار الهيدروستاتيكي',
    detailAr: 'تعبئة مياه الاختبار والتحقق من الهبوط وبوابة API 650 Sec. 7.3.5',
  },
];

export function ErectionSpace() {
  const { state, derived, dispatch } = useTwinStore();
  const [cutaway, setCutaway] = useState<boolean>(false);
  const [weldMapOverlay, setWeldMapOverlay] = useState<boolean>(false);
  const [isPlaying, setIsPlaying] = useState<boolean>(true);
  const [resetCamSignal, setResetCamSignal] = useState<number>(0);
  const [hoveredWeld, setHoveredWeld] = useState<HoveredWeldInfo | null>(null);
  const [cameraInfo, setCameraInfo] = useState<CameraAngleInfo>({
    azimuthDeg: 44,
    polarDeg: 64,
    qualityLabel: 'PC ULTRA · PBR',
  });

  const handleSelectWeld = useCallback(
    (weldId: string | null) => {
      dispatch({ type: 'SELECT_WELD', weldId });
    },
    [dispatch]
  );

  const activeStageMeta =
    ERECTION_STAGES.find((s) => s.stage === state.activeStage) ?? ERECTION_STAGES[5];
  const productSpec = PRODUCT_SPECS[derived.inputs.productId] ?? PRODUCT_SPECS.jet_a1;
  const steelSpec = STEEL_GRADES[derived.inputs.steelGradeId] ?? STEEL_GRADES.A36;

  const selectedRecord = state.selectedWeldId
    ? derived.welds.find((w) => w.weldId === state.selectedWeldId) ?? null
    : null;
  const hoveredRecord = hoveredWeld
    ? derived.welds.find((w) => w.weldId === hoveredWeld.weldId) ?? null
    : null;

  const isWeldingStage = state.activeStage === 2 || state.activeStage === 3;
  const gateHold = derived.kpis.hydrotestGate.status === 'HOLD';
  const hasDefect = derived.welding.activeDefects.length > 0;

  return (
    <section className="erection-space" aria-label="المساحة 01 — التوأم الرقمي الحي ومراحل التشييد">
      <div className="hero-stage-frame">
        <TankScene3D
          derived={derived}
          activeStage={state.activeStage}
          cutaway={cutaway}
          weldMapOverlay={weldMapOverlay}
          isPlaying={isPlaying}
          selectedWeldId={state.selectedWeldId}
          resetCameraSignal={resetCamSignal}
          onSelectWeld={handleSelectWeld}
          onHoverWeld={setHoveredWeld}
          onCameraAngleChange={setCameraInfo}
        />

        {/* Top Floating Frosted-Glass HUD */}
        <div className="hud-top-bar">
          {/* Right cluster in RTL: Stage & Tank Identity */}
          <div className="hud-cluster">
            <div className="glass-pill">
              <span
                className={`status-dot ${gateHold || hasDefect ? 'bad' : 'good'}`}
                aria-hidden="true"
              />
              <span>
                مرحلة <span className="ltr-num">{state.activeStage}/7</span> · {activeStageMeta.shortAr}
              </span>
            </div>

            <div className="glass-pill">
              <span>{productSpec.nameAr}</span>
              <span>·</span>
              <span className="ltr-num">
                Ø{derived.inputs.diameterM.toFixed(1)}m × {derived.inputs.shellHeightM.toFixed(1)}m
              </span>
              <span>·</span>
              <span className="ltr-num">{steelSpec.name}</span>
            </div>

            <div className="glass-pill">
              <span className="ltr-num" style={{ color: 'var(--emerald-bright)', fontSize: '0.72rem' }}>
                {cameraInfo.qualityLabel}
              </span>
            </div>
          </div>

          {/* Left cluster in RTL: View Toggles, Camera Readout & Semantic Excursion Pill */}
          <div className="hud-cluster">
            {(gateHold || hasDefect) && (
              <div className="glass-pill status-pill-alarm" role="status">
                <ShieldAlert size={15} />
                <span>
                  {gateHold
                    ? `بوابة الهيدروتست مقفولة (${derived.kpis.hydrotestGate.blockingWeldIds.length})`
                    : derived.welding.activeDefects[0]?.nameAr}
                </span>
              </div>
            )}

            <button
              type="button"
              className={`hud-btn ${cutaway ? 'active' : ''}`}
              onClick={() => setCutaway((v) => !v)}
              aria-pressed={cutaway}
            >
              <Eye size={15} />
              <span>تشريح (Cutaway)</span>
            </button>

            <button
              type="button"
              className={`hud-btn ${weldMapOverlay ? 'active' : ''}`}
              onClick={() => setWeldMapOverlay((v) => !v)}
              aria-pressed={weldMapOverlay}
            >
              <Layers size={15} />
              <span>خريطة اللحامات</span>
            </button>

            <button
              type="button"
              className="hud-btn"
              onClick={() => setResetCamSignal((n) => n + 1)}
              title="إعادة ضبط زاوية الكاميرا"
            >
              <RotateCcw size={14} />
              <span>ضبط الكاميرا</span>
            </button>

            <div className="glass-pill" title="زاوية دوران وميل الكاميرا">
              <Compass size={14} style={{ color: 'var(--emerald-bright)' }} />
              <span className="ltr-num">
                {cameraInfo.azimuthDeg}° · {cameraInfo.polarDeg}°
              </span>
            </div>
          </div>
        </div>

        {/* Raycaster Hover Tooltip */}
        {hoveredWeld && hoveredRecord && (
          <div
            className="weld-hover-tooltip"
            style={{ left: `${hoveredWeld.x}px`, top: `${hoveredWeld.y}px` }}
          >
            <span className="ltr-num" style={{ fontWeight: 700, color: 'var(--emerald-bright)' }}>
              {hoveredRecord.weldId}
            </span>{' '}
            · <span className="ltr-num">{hoveredRecord.processId}</span> ·{' '}
            <span className="ltr-num">{hoveredRecord.hiEffKjMm.toFixed(2)} kJ/mm</span> ·{' '}
            <span>{hoveredRecord.ndtStatus}</span>
          </div>
        )}

        {/* Selected Weld Mini-Passport Floating Card */}
        {selectedRecord && (
          <aside className="glass-card selected-weld-card" aria-label="بطاقة تتبع الوصلة المختارة">
            <div className="selected-weld-header">
              <div style={{ display: 'flex', alignItems: 'center', gap: '0.45rem' }}>
                <span
                  className={`status-dot ${
                    selectedRecord.ndtStatus === 'REJECT' ||
                    selectedRecord.ndtStatus === 'REPAIR_REQUIRED' ||
                    !selectedRecord.wpsCompliant
                      ? 'bad'
                      : selectedRecord.ndtStatus === 'PENDING'
                        ? 'warn'
                        : 'good'
                  }`}
                />
                <strong className="ltr-num">{selectedRecord.weldId}</strong>
                <span style={{ fontSize: '0.73rem', color: 'var(--ink-dim)' }}>
                  ({selectedRecord.familyLabelAr})
                </span>
              </div>
              <button
                type="button"
                className="icon-close-btn"
                onClick={() => handleSelectWeld(null)}
                aria-label="إغلاق بطاقة الوصلة"
              >
                <X size={14} />
              </button>
            </div>

            <div className="selected-weld-grid">
              <div>
                <span className="kv-label">العملية وسلك الحشو</span>
                <span className="kv-val ltr-num">
                  {selectedRecord.processId} · {selectedRecord.awsClass}
                </span>
              </div>
              <div>
                <span className="kv-label">رقم الإجراء والوضع</span>
                <span className="kv-val ltr-num">
                  {selectedRecord.wpsNo} ({selectedRecord.jointPosition})
                </span>
              </div>
              <div>
                <span className="kv-label">الدخل الحراري الفعّال</span>
                <span className="kv-val ltr-num">
                  {selectedRecord.hiEffKjMm.toFixed(2)} kJ/mm
                </span>
              </div>
              <div>
                <span className="kv-label">فحوصات API 650 المطلوبة</span>
                <span className="kv-val ltr-num">{selectedRecord.requiredNdt.join(' + ')}</span>
              </div>
            </div>
          </aside>
        )}

        {/* Weld Map ISA-101 Semantic Legend */}
        {weldMapOverlay && (
          <div className="glass-pill weld-map-legend">
            <span>
              <span className="status-dot good" /> مطابق (PASS)
            </span>
            <span>
              <span className="status-dot warn" /> قيد الفحص (PENDING)
            </span>
            <span>
              <span className="status-dot bad" /> رفض / إصلاح (HOLD)
            </span>
            <span style={{ color: 'var(--ink-dim)' }}>· انقر على أي وصلة للفحص</span>
          </div>
        )}

        {/* Bottom Floating Transport & 7-Stage Stepper Dock ( Desktop overlay; clean static below canvas on <=680px ) */}
        <div className="hud-bottom-dock">
          <div className="dock-top-row">
            <div className="dock-transport">
              <button
                type="button"
                className={`hud-btn ${isPlaying ? 'active' : ''}`}
                onClick={() => setIsPlaying((p) => !p)}
              >
                {isPlaying ? <Pause size={14} /> : <Play size={14} />}
                <span>{isPlaying ? 'إيقاف مؤقت' : 'تشغيل المحاكاة'}</span>
              </button>
              <span style={{ fontSize: '0.77rem', color: 'var(--ink-dim)' }}>
                {activeStageMeta.detailAr}
              </span>
            </div>

            {isWeldingStage && (
              <div className="arc-telemetry-strip">
                <Flame size={14} style={{ color: 'var(--inferno-1050)' }} />
                <span>
                  {state.activeStage === 2 ? 'ماسك SMAW (E7018 · 2F)' : 'عربة AGW/SAW (EM12K · 2G)'}
                </span>
                <span>·</span>
                <span className="ltr-num">HI = {derived.welding.hiEffKjMm.toFixed(2)} kJ/mm</span>
                <span>·</span>
                <span className="ltr-num">
                  v = {derived.welding.process.nominalTravelSpeedMmMin} mm/min
                </span>
                <span>·</span>
                <span title="تدرج التبريد الحراري من 1400°C حتى التصلب وأكسدة HAZ">
                  تبريد الحوض <span className="thermal-swatch-bar" />
                </span>
              </div>
            )}
          </div>

          <div className="stage-stepper-row" role="tablist" aria-label="مراحل تشييد الخزان السبع">
            {ERECTION_STAGES.map((item) => {
              const isActive = state.activeStage === item.stage;
              return (
                <button
                  key={item.stage}
                  type="button"
                  role="tab"
                  aria-selected={isActive}
                  className={`stage-step-btn ${isActive ? 'active' : ''}`}
                  onClick={() => {
                    dispatch({ type: 'SET_ACTIVE_STAGE', stage: item.stage });
                    if (item.stage === 6 && derived.inputs.productId === 'jet_a1') {
                      setCutaway(true);
                    }
                  }}
                >
                  <span className="stage-step-num">0{item.stage}</span>
                  <span>{item.shortAr}</span>
                </button>
              );
            })}
          </div>
        </div>
      </div>

      {/* Architectural Telemetry Strip (1-level nesting, ISA-101 calm summary) */}
      <div className="telemetry-strip">
        <div className="telemetry-cell">
          <span className="telemetry-label">السعة الاسمية للخزان</span>
          <span className="telemetry-value ltr-num">
            {derived.sizing.nominalCapacityM3.toLocaleString('en-US')} m³
          </span>
          <span className="telemetry-sub ltr-num">
            ≈ {Math.round(derived.sizing.nominalCapacityBbl).toLocaleString('en-US')} bbl ·{' '}
            {derived.sizing.numCourses} حلقات
          </span>
        </div>

        <div className="telemetry-cell">
          <div className="kpi-label-row">
            <span className="telemetry-label">تدرج سماكات الجدار (API 650 1-Foot)</span>
            <button
              type="button"
              className="mini-info-btn"
              onClick={() => dispatch({ type: 'OPEN_DEEP_DIVE', topicId: 'one_foot_method' })}
              aria-label="تفاصيل حساب سماكات الجدار"
              title="عرض معادلة API 650 1-Foot Method"
            >
              <span className="ltr-num" style={{ fontSize: '0.72rem', fontWeight: 700 }}>ⓘ</span>
            </button>
          </div>
          <span className="telemetry-value ltr-num">
            {derived.sizing.maxCourseThicknessMm} →{' '}
            {derived.sizing.courses[derived.sizing.courses.length - 1]?.tNomMm ?? 6} mm
          </span>
          <span className="telemetry-sub ltr-num">
            كتلة الفولاذ الكلية: {derived.sizing.totalSteelMassTonnes.toFixed(1)} t
          </span>
        </div>

        <div className="telemetry-cell">
          <span className="telemetry-label">الامتثال لـ WPS والقبول من أول مرة</span>
          <span className="telemetry-value ltr-num">
            {derived.kpis.wpsCompliancePct.toFixed(1)}% · FTT {derived.kpis.fttYieldPct.toFixed(1)}%
          </span>
          <span className="telemetry-sub ltr-num">
            CE_IIW = {derived.welding.ceIiwPct.toFixed(3)}% ({steelSpec.name})
          </span>
        </div>

        <div className="telemetry-cell">
          <span className="telemetry-label">بوابة الاختبار الهيدروستاتيكي (Sec. 7.3.5)</span>
          <span
            className="telemetry-value ltr-num"
            style={{ color: gateHold ? 'var(--bad)' : 'var(--good)' }}
          >
            {derived.kpis.hydrotestGate.status}
          </span>
          <span className="telemetry-sub">{productSpec.roofTypeAr}</span>
        </div>
      </div>
    </section>
  );
}
