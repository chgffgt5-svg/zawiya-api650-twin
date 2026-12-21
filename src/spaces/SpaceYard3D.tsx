import React, { useEffect, useRef } from 'react';
import {
  AlertTriangle,
  Compass,
  Eye,
  Flame,
  Layers,
  Pause,
  Play,
  RotateCcw,
  SplitSquareHorizontal,
  Wrench,
  X,
} from 'lucide-react';
import {
  FAB_STAGES,
  STEEL_GRADES,
  TANK_CAM_PRESETS,
  TOUR_STATIONS,
  WELD_PROCESSES,
} from '../data/catalog';
import type {
  CamPresetId,
  CorePhysicsResult,
  DefectId,
  TankInputs,
  WeldProcessId,
} from '../data/types';
import { fmtUsd } from '../engine/physicsEngine';
import { TankYard3D } from '../scene3d/TankYard3D';

export interface SpaceYard3DProps {
  inputs: TankInputs;
  calc: CorePhysicsResult;
  stage: number;
  setStage: React.Dispatch<React.SetStateAction<number>>;
  buildProgress: number;
  setBuildProgress: React.Dispatch<React.SetStateAction<number>>;
  hydrotestFillPct: number;
  setHydrotestFillPct: React.Dispatch<React.SetStateAction<number>>;
  autoBuild: boolean;
  setAutoBuild: React.Dispatch<React.SetStateAction<boolean>>;
  playing: boolean;
  setPlaying: React.Dispatch<React.SetStateAction<boolean>>;
  cutaway: boolean;
  setCutaway: React.Dispatch<React.SetStateAction<boolean>>;
  thermalMode: boolean;
  setThermalMode: React.Dispatch<React.SetStateAction<boolean>>;
  splitMode: boolean;
  setSplitMode: React.Dispatch<React.SetStateAction<boolean>>;
  splitPct: number;
  setSplitPct: React.Dispatch<React.SetStateAction<number>>;
  camPreset: CamPresetId;
  setCamPreset: React.Dispatch<React.SetStateAction<CamPresetId>>;
  camTrigger: number;
  setCamTrigger: React.Dispatch<React.SetStateAction<number>>;
  tourStep: number | null;
  setTourStep: React.Dispatch<React.SetStateAction<number | null>>;
  selectedSeamId: string | null;
  focusSeamSignal: number;
  onSelectSeam: (id: string) => void;
  onJumpPassport: () => void;
  onPatchInputs: (patch: Partial<TankInputs>) => void;
  onSelectProcess: (pid: WeldProcessId) => void;
  onInjectDefect: (defectId: DefectId) => void;
  onApplyFix: () => void;
  onInspect: (key: string) => void;
}

export const SpaceYard3D: React.FC<SpaceYard3DProps> = ({
  inputs,
  calc,
  stage,
  setStage,
  buildProgress,
  setBuildProgress,
  hydrotestFillPct,
  setHydrotestFillPct,
  autoBuild,
  setAutoBuild,
  playing,
  setPlaying,
  cutaway,
  setCutaway,
  thermalMode,
  setThermalMode,
  splitMode,
  setSplitMode,
  splitPct,
  setSplitPct,
  camPreset,
  setCamPreset,
  camTrigger,
  setCamTrigger,
  tourStep,
  setTourStep,
  selectedSeamId,
  focusSeamSignal,
  onSelectSeam,
  onJumpPassport,
  onPatchInputs,
  onSelectProcess,
  onInjectDefect,
  onApplyFix,
  onInspect,
}) => {
  const stageMeta = FAB_STAGES.find((s) => s.id === stage) ?? FAB_STAGES[2];
  const selectedSeam = calc.seams.find((s) => s.id === selectedSeamId) ?? calc.seams[0];
  const draggingRef = useRef(false);

  // Split curtain drag handler
  useEffect(() => {
    const onMove = (e: PointerEvent) => {
      if (!draggingRef.current) return;
      const el = document.getElementById('tank-hero-stage');
      if (!el) return;
      const rect = el.getBoundingClientRect();
      const pct = Math.max(8, Math.min(92, ((e.clientX - rect.left) / rect.width) * 100));
      setSplitPct(pct);
    };
    const onUp = () => {
      draggingRef.current = false;
    };
    window.addEventListener('pointermove', onMove);
    window.addEventListener('pointerup', onUp);
    return () => {
      window.removeEventListener('pointermove', onMove);
      window.removeEventListener('pointerup', onUp);
    };
  }, [setSplitPct]);

  // Progressive Auto-Build S1 -> S7 sequence!
  useEffect(() => {
    if (!autoBuild) return;
    const tick = setInterval(() => {
      setStage((curStage) => {
        if (curStage === 3) {
          // Advance course-by-course in Stage 3 before moving to Stage 4
          let nextStage = 3;
          setBuildProgress((p) => {
            if (p < 0.99) return Math.min(1, p + 0.14);
            nextStage = 4;
            return 1;
          });
          return nextStage;
        }
        if (curStage === 7) {
          // Fill hydrotest water progressively if gate APPROVED
          if (calc.hydrotestReady) {
            setHydrotestFillPct((f) => {
              if (f < 100) return Math.min(100, f + 15);
              setAutoBuild(false);
              return 100;
            });
          } else {
            setAutoBuild(false);
          }
          return 7;
        }
        const nxt = curStage + 1;
        if (nxt === 3) setBuildProgress(0.15);
        if (nxt === 6 || nxt === 7) setCutaway(true);
        if (nxt === 7) setHydrotestFillPct(calc.hydrotestReady ? 15 : 0);
        return nxt;
      });
    }, 1150);
    return () => clearInterval(tick);
  }, [autoBuild, calc.hydrotestReady, setAutoBuild, setBuildProgress, setCutaway, setHydrotestFillPct, setStage]);

  // Auto Tour timer
  useEffect(() => {
    if (tourStep === null) return;
    const st = TOUR_STATIONS[tourStep];
    if (!st) {
      setTourStep(null);
      return;
    }
    setAutoBuild(false);
    setStage(st.stage);
    if (st.stage === 3) setBuildProgress(0.85);
    if (st.stage === 7) setHydrotestFillPct(calc.hydrotestReady ? 85 : 0);
    setCutaway(st.cutaway);
    setThermalMode(st.thermal);
    setCamPreset(st.preset);
    setCamTrigger((c) => c + 1);
    const id = setTimeout(() => {
      setTourStep((prev) => (prev === null ? null : prev + 1 < TOUR_STATIONS.length ? prev + 1 : null));
    }, 5200);
    return () => clearTimeout(id);
  }, [tourStep]);

  const stopTour = () => {
    if (tourStep !== null) setTourStep(null);
  };

  const handleSelectStage = (stId: number) => {
    stopTour();
    setAutoBuild(false);
    setStage(stId);
    // Smart interior visibility for internal stages S6 (EI 1541) & S7 (Hydrotest)
    if (stId === 6 || stId === 7) {
      setCutaway(true);
    }
    if (stId === 7 && hydrotestFillPct === 0 && calc.hydrotestReady) {
      setHydrotestFillPct(82);
    }
  };

  const handleToggleAutoBuild = () => {
    stopTour();
    if (autoBuild) {
      setAutoBuild(false);
    } else {
      setPlaying(true);
      if (stage >= 7) {
        setStage(1);
        setBuildProgress(0);
        setHydrotestFillPct(0);
        setCutaway(false);
      }
      setAutoBuild(true);
    }
  };

  const coursesBuiltCount =
    stage === 1
      ? 0
      : stage === 2
        ? 1
        : stage === 3
          ? Math.min(calc.N, Math.max(1, Math.ceil(1 + buildProgress * Math.max(1, calc.N - 1))))
          : calc.N;

  return (
    <section aria-label="Tank Yard 3D Fabrication Simulator" className="deck-stack">
      {/* 1. DOMINANT 3D HERO STAGE */}
      <div className="hero-mobile-wrap">
        <div id="tank-hero-stage" className="hero-stage">
          <TankYard3D
            calc={calc}
            stage={stage}
            buildProgress={buildProgress}
            hydrotestFillPct={hydrotestFillPct}
            playing={playing}
            cutaway={cutaway}
            thermalMode={thermalMode}
            splitMode={splitMode}
            splitPct={splitPct}
            camPreset={camPreset}
            camTrigger={camTrigger}
            selectedSeamId={selectedSeamId}
            focusSeamSignal={focusSeamSignal}
            onSelectSeam={onSelectSeam}
            onUserInteract={stopTour}
            onInspect={onInspect}
          />

          {/* Top HUD Overlay */}
          <div className="hud-top">
            <div className="hud-group">
              <span className="glass-pill mono">
                <span className={`status-dot-sm ${calc.hydrotestReady ? 'ok' : 'bad'}`} />
                {stageMeta.code} · {stageMeta.label} ({coursesBuiltCount}/{calc.N} Courses)
              </span>
              {calc.activeDefects.length > 0 && (
                <button
                  type="button"
                  className="glass-alarm"
                  onClick={onApplyFix}
                  title="Restore qualified WPS parameters and clear active weld defects"
                >
                  <AlertTriangle size={13} /> {calc.activeDefects.length} Active Defect(s) · Apply Fix
                </button>
              )}
              {!calc.hydrotestReady && calc.activeDefects.length === 0 && (
                <button type="button" className="glass-alarm" onClick={onApplyFix}>
                  <AlertTriangle size={13} /> Hydrotest HOLD (RT Reject) · Clear
                </button>
              )}
            </div>

            <div className="hud-group">
              <button
                type="button"
                className={`glass-btn ${cutaway ? 'active' : ''}`}
                onClick={() => setCutaway((v) => !v)}
                title="Cut open tank shell & roof to inspect IFR & EI 1541 lining"
              >
                <Eye size={13} /> Cutaway
              </button>
              <button
                type="button"
                className={`glass-btn ${thermalMode ? 'active' : ''}`}
                onClick={() => setThermalMode((v) => !v)}
                title="Toggle FLIR thermal HAZ / hydrostatic hoop stress view"
              >
                <Flame size={13} /> Thermal/Stress
              </button>
              <button
                type="button"
                className={`glass-btn ${splitMode ? 'active' : ''}`}
                onClick={() => setSplitMode((v) => !v)}
                title="Drag split curtain: Legacy 1974 (A283-C + SMAW) vs Modern API 650"
              >
                <SplitSquareHorizontal size={13} /> 1974 | Modern
              </button>
              <button
                type="button"
                className={`glass-btn ${tourStep !== null ? 'active' : ''}`}
                onClick={() => setTourStep(tourStep !== null ? null : 0)}
                title="4-Station Guided Camera Walkthrough"
              >
                <Compass size={13} /> {tourStep !== null ? 'Stop Tour' : 'Auto Tour'}
              </button>
              <select
                className="dock-select"
                value={camPreset}
                aria-label="Camera viewpoint"
                onChange={(e) => {
                  setCamPreset(e.target.value as CamPresetId);
                  setCamTrigger((c) => c + 1);
                }}
              >
                {(Object.keys(TANK_CAM_PRESETS) as CamPresetId[]).map((k) => (
                  <option key={k} value={k}>
                    {TANK_CAM_PRESETS[k].label}
                  </option>
                ))}
              </select>
            </div>
          </div>

          {/* Auto Tour Caption */}
          {tourStep !== null && TOUR_STATIONS[tourStep] && (
            <div className="tour-caption-pill">
              <Compass size={14} color="var(--copper-bright)" />
              <span>{TOUR_STATIONS[tourStep].caption}</span>
              <button
                type="button"
                className="btn-icon"
                style={{ width: 24, height: 24, minHeight: 24 }}
                onClick={() => setTourStep(null)}
              >
                <X size={12} />
              </button>
            </div>
          )}

          {/* Split-Screen Draggable Curtain */}
          {splitMode && (
            <div className="split-curtain-overlay">
              <div className="split-label-left">LEGACY 1974 · A283-C (Thicker) + SMAW</div>
              <div className="split-label-right">
                MODERN API 650 · {calc.grade.name} + {calc.proc.shortName}
              </div>
              <div
                className="split-curtain-line"
                style={{ left: `${splitPct}%` }}
                onPointerDown={() => {
                  draggingRef.current = true;
                }}
              >
                <div className="split-curtain-handle">&lt;&gt;</div>
              </div>
            </div>
          )}

          {/* Bottom 7-Stage Build Control Dock */}
          <div className="hud-bottom-dock">
            {/* Contextual Notice when S6 selected with Kerosene */}
            {stage === 6 && !calc.product.requiresEi1541Lining && (
              <div className="dock-notice-pill">
                Note: Kerosene (ASTM D3699) does not require EI 1541 internal epoxy lining — switch to Jet A-1 to inspect aviation lining.
              </div>
            )}

            {/* Contextual Progressive Course Scrubber (Stage 3) or Hydrotest Fill Control (Stage 7) */}
            {stage === 3 && (
              <div className="dock-scrubber-row">
                <span className="mono" style={{ color: 'var(--copper-bright)', fontWeight: 650 }}>
                  Course Erection ({coursesBuiltCount}/{calc.N})
                </span>
                <input
                  type="range"
                  min={0}
                  max={1}
                  step={0.02}
                  value={buildProgress}
                  onChange={(e) => {
                    setAutoBuild(false);
                    setBuildProgress(Number(e.target.value));
                  }}
                />
                <span className="mono" style={{ color: '#cbd5e1' }}>
                  Active Girth Seam: C{Math.max(1, coursesBuiltCount - 1)}–C{coursesBuiltCount} (AGW/SAW)
                </span>
              </div>
            )}

            {stage === 7 && (
              <div className="dock-scrubber-row">
                <span
                  className="mono"
                  style={{
                    color: calc.hydrotestReady ? '#38bdf8' : '#fb7185',
                    fontWeight: 650,
                  }}
                >
                  {calc.hydrotestReady
                    ? `Hydrotest Water Fill: ${Math.round(hydrotestFillPct)}% (${((hydrotestFillPct / 100) * calc.inputs.H_liq).toFixed(1)} m)`
                    : 'HYDROTEST GATE LOCKED (0% — Resolve NDT/WPS Defects First)'}
                </span>
                <input
                  type="range"
                  min={0}
                  max={100}
                  step={1}
                  disabled={!calc.hydrotestReady}
                  value={calc.hydrotestReady ? hydrotestFillPct : 0}
                  onChange={(e) => {
                    setAutoBuild(false);
                    setHydrotestFillPct(Number(e.target.value));
                  }}
                />
                {!calc.hydrotestReady && (
                  <button type="button" className="btn-primary btn-sm" onClick={onApplyFix}>
                    Apply Fix &amp; Unlock
                  </button>
                )}
              </div>
            )}

            {thermalMode && (
              <div className="flir-pill">
                <span>{stage === 7 ? 'Low Hoop' : 'Ambient'}</span>
                <span className="flir-bar" />
                <span>
                  {stage === 7
                    ? `${calc.courses[0].hoopStressMpa.toFixed(0)} MPa Peak`
                    : `HAZ ${calc.hazWidthMm.toFixed(1)} mm`}
                </span>
              </div>
            )}

            <div className="dock-bar">
              <div className="dock-transport">
                <button
                  type="button"
                  className={`glass-btn ${autoBuild ? 'active' : ''}`}
                  onClick={handleToggleAutoBuild}
                  title="Automatically build the tank step-by-step from S1 Foundation to S7 Hydrotest"
                >
                  {autoBuild ? <Pause size={13} /> : <Play size={13} />}
                  {autoBuild ? ' Pause Build' : ' Auto-Build S1→S7'}
                </button>
                <button
                  type="button"
                  className="glass-btn"
                  onClick={() => setPlaying((p) => !p)}
                  title="Pause or resume welding arc & water animation"
                >
                  {playing ? 'Arc On' : 'Arc Paused'}
                </button>
                <button
                  type="button"
                  className="glass-btn"
                  onClick={() => {
                    setCamPreset('iso');
                    setCamTrigger((c) => c + 1);
                  }}
                  title="Reset Camera"
                >
                  <RotateCcw size={13} />
                </button>
              </div>

              <div className="dock-stages" role="tablist" aria-label="7 Tank Fabrication Stages">
                {FAB_STAGES.map((st) => (
                  <button
                    key={st.id}
                    type="button"
                    className={`stage-step ${stage === st.id ? 'active' : ''}`}
                    onClick={() => handleSelectStage(st.id)}
                    title={st.desc}
                  >
                    <span className="step-t">{st.code}</span>
                    <span>{st.short}</span>
                  </button>
                ))}
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* 2. FOUR-CELL PRIMARY KPI STRIP */}
      <div className="metric-strip">
        <button
          type="button"
          className={`metric-cell ${calc.wpsStatus === 'FAIL' ? 'fault' : ''}`}
          data-inspect="hi_eff"
          onClick={() => onInspect('hi_eff')}
        >
          <span className="metric-k">
            Effective Heat Input (HI_eff)
            <span
              className={`status-dot-sm ${
                calc.wpsStatus === 'PASS' ? 'ok' : calc.wpsStatus === 'WARNING' ? 'warn' : 'bad'
              }`}
            />
          </span>
          <span className="metric-v">{calc.HI_eff.toFixed(2)} kJ/mm</span>
          <span className="metric-sub">
            {calc.proc.shortName} WPS {calc.proc.wpsMin}–{calc.proc.wpsMax} · HAZ{' '}
            {calc.hazWidthMm.toFixed(1)} mm
          </span>
        </button>

        <button
          type="button"
          className="metric-cell"
          data-inspect="shell_sizing"
          onClick={() => onInspect('shell_sizing')}
        >
          <span className="metric-k">
            Course 1 Plate &amp; Total Steel
            <span className={`status-dot-sm ${calc.codeWarnings.length ? 'warn' : 'ok'}`} />
          </span>
          <span className="metric-v">
            {calc.courses[0].tNom} mm · {calc.totalSteelMassTonnes.toFixed(1)} t
          </span>
          <span className="metric-sub">
            {calc.N} courses · {Math.round(calc.capBbl).toLocaleString()} bbl · {calc.grade.name}
          </span>
        </button>

        <button
          type="button"
          className={`metric-cell ${calc.defects.cold_crack ? 'fault' : ''}`}
          data-inspect="ce_iiw"
          onClick={() => onInspect('ce_iiw')}
        >
          <span className="metric-k">
            Weldability CE_IIW &amp; HICC
            <span
              className={`status-dot-sm ${
                calc.defects.cold_crack ? 'bad' : calc.ceCategory === 'good' ? 'ok' : 'warn'
              }`}
            />
          </span>
          <span className="metric-v">
            {calc.CE_IIW.toFixed(3)}% · {calc.hiccScore}/100
          </span>
          <span className="metric-sub">
            Preheat {calc.inputs.preheatC} °C (Req &gt;= {calc.requiredPreheatC} °C)
          </span>
        </button>

        <button
          type="button"
          className={`metric-cell ${!calc.hydrotestReady ? 'fault' : ''}`}
          data-inspect="hydrotest_gate"
          onClick={() => onInspect('hydrotest_gate')}
        >
          <span className="metric-k">
            Hydrotest Gate &amp; CoPQ
            <span className={`status-dot-sm ${calc.hydrotestReady ? 'ok' : 'bad'}`} />
          </span>
          <span className="metric-v">
            {calc.hydrotestReady ? 'APPROVED' : `HOLD · ${fmtUsd(calc.cost.copqRepairUsd)}`}
          </span>
          <span className="metric-sub">
            Total {fmtUsd(calc.cost.totalUsd)} · Delay {calc.cost.estimatedDelayDays} d
          </span>
        </button>
      </div>

      {/* 3. SPLIT CONTROL DECK */}
      <div className="split-wide">
        {/* Left: Interactive Welding Physics & 5-Defect Lab */}
        <div className="surface-card">
          <div className="surface-head">
            <div>
              <div className="eyebrow">ASME Sec. IX · EN 1011-1 Interactive Welding Lab</div>
              <h3 style={{ marginTop: '0.18rem' }}>
                Arc Parameters, WPS Envelope &amp; 5-Defect Simulator
              </h3>
            </div>
            <button type="button" className="btn-primary btn-sm" onClick={onApplyFix}>
              <Wrench size={14} /> Apply Fix
            </button>
          </div>

          <div style={{ display: 'flex', flexWrap: 'wrap', gap: '0.4rem', marginBottom: '0.95rem' }}>
            {Object.values(WELD_PROCESSES).map((p) => (
              <button
                key={p.id}
                type="button"
                className={`btn-sm ${inputs.processId === p.id ? 'btn-active' : 'btn-subtle'}`}
                onClick={() => onSelectProcess(p.id)}
              >
                {p.shortName} · {p.filler} (η {p.eta.toFixed(1)})
              </button>
            ))}
          </div>

          <div className="two-col" style={{ gap: '0.9rem' }}>
            <div>
              <div className="rpm-control-row">
                <span style={{ fontSize: '0.8rem', color: 'var(--ink-dim)' }}>Arc Voltage (V)</span>
                <span className="mono" style={{ fontWeight: 650 }}>
                  {calc.inputs.V.toFixed(1)} V
                </span>
              </div>
              <input
                className="rpm-slider"
                type="range"
                min={calc.proc.vMin}
                max={calc.proc.vMax}
                step={0.5}
                value={calc.inputs.V}
                onChange={(e) => onPatchInputs({ V: Number(e.target.value) })}
              />
              <div className="slider-scale">
                <span>{calc.proc.vMin} V</span>
                <span>Nom {calc.proc.nomV} V</span>
                <span>{calc.proc.vMax} V</span>
              </div>
            </div>

            <div>
              <div className="rpm-control-row">
                <span style={{ fontSize: '0.8rem', color: 'var(--ink-dim)' }}>Welding Current (I)</span>
                <span className="mono" style={{ fontWeight: 650 }}>
                  {Math.round(calc.inputs.I)} A
                </span>
              </div>
              <input
                className="rpm-slider"
                type="range"
                min={calc.proc.iMin}
                max={calc.proc.iMax}
                step={5}
                value={calc.inputs.I}
                onChange={(e) => onPatchInputs({ I: Number(e.target.value) })}
              />
              <div className="slider-scale">
                <span>{calc.proc.iMin} A</span>
                <span>Nom {calc.proc.nomI} A</span>
                <span>{calc.proc.iMax} A</span>
              </div>
            </div>

            <div>
              <div className="rpm-control-row">
                <span style={{ fontSize: '0.8rem', color: 'var(--ink-dim)' }}>
                  Travel Speed (v, mm/min)
                </span>
                <span className="mono" style={{ fontWeight: 650 }}>
                  {Math.round(calc.inputs.v)} mm/min
                </span>
              </div>
              <input
                className="rpm-slider"
                type="range"
                min={calc.proc.velMin}
                max={calc.proc.velMax}
                step={5}
                value={calc.inputs.v}
                onChange={(e) => onPatchInputs({ v: Number(e.target.value) })}
              />
              <div className="slider-scale">
                <span>{calc.proc.velMin}</span>
                <span>Nom {calc.proc.nomVelo}</span>
                <span>{calc.proc.velMax}</span>
              </div>
            </div>

            <div>
              <div className="rpm-control-row">
                <span style={{ fontSize: '0.8rem', color: 'var(--ink-dim)' }}>
                  Preheat Temp (T_preheat)
                </span>
                <span
                  className="mono"
                  style={{ fontWeight: 650, color: calc.preheatOk ? 'var(--good)' : 'var(--bad)' }}
                >
                  {Math.round(calc.inputs.preheatC)} °C
                </span>
              </div>
              <input
                className="rpm-slider"
                type="range"
                min={10}
                max={200}
                step={5}
                value={calc.inputs.preheatC}
                onChange={(e) => onPatchInputs({ preheatC: Number(e.target.value) })}
              />
              <div className="slider-scale">
                <span>10 °C</span>
                <span>Req &gt;= {calc.requiredPreheatC} °C</span>
                <span>200 °C</span>
              </div>
            </div>
          </div>

          <div className="demo-pills">
            <span className="eyebrow" style={{ width: '100%', marginBottom: '0.15rem' }}>
              Inject Realistic Field Weld Defect (Live 3D + 3D Macro + NDT + CoPQ Coupling)
            </span>
            <button
              type="button"
              className={`btn-sm ${calc.defects.lack_of_fusion ? 'btn-danger' : 'btn-subtle'}`}
              onClick={() => onInjectDefect('lack_of_fusion')}
            >
              Lack of Fusion (LOF)
            </button>
            <button
              type="button"
              className={`btn-sm ${calc.defects.cold_crack ? 'btn-danger' : 'btn-subtle'}`}
              onClick={() => onInjectDefect('cold_crack')}
            >
              Cold Crack (HICC)
            </button>
            <button
              type="button"
              className={`btn-sm ${calc.defects.undercut ? 'btn-danger' : 'btn-subtle'}`}
              onClick={() => onInjectDefect('undercut')}
            >
              Undercut (High HI)
            </button>
            <button
              type="button"
              className={`btn-sm ${calc.defects.porosity ? 'btn-danger' : 'btn-subtle'}`}
              onClick={() => onInjectDefect('porosity')}
            >
              Porosity (Moisture)
            </button>
            <button
              type="button"
              className={`btn-sm ${calc.defects.slag_inclusion ? 'btn-danger' : 'btn-subtle'}`}
              onClick={() => onInjectDefect('slag_inclusion')}
            >
              Slag Inclusion
            </button>
          </div>
          <p className="hint-text">
            Position constraint: {calc.proc.positions}. Active filler: {calc.proc.filler} (
            {calc.proc.awsSpec}, {calc.proc.fNo}).
          </p>
        </div>

        {/* Right: Tank Configuration & Selected 3D Seam Card */}
        <div className="deck-stack">
          <div className="surface-card">
            <div className="surface-head">
              <div>
                <div className="eyebrow">Zawiya Tank Configuration</div>
                <h3 style={{ marginTop: '0.18rem' }}>Product, Steel &amp; Geometry</h3>
              </div>
              <div style={{ display: 'flex', gap: '0.3rem' }}>
                <button
                  type="button"
                  className={`btn-sm ${inputs.productId === 'jet_a1' ? 'btn-primary' : 'btn-subtle'}`}
                  onClick={() => onPatchInputs({ productId: 'jet_a1' })}
                >
                  Jet A-1
                </button>
                <button
                  type="button"
                  className={`btn-sm ${inputs.productId === 'kerosene' ? 'btn-primary' : 'btn-subtle'}`}
                  onClick={() => onPatchInputs({ productId: 'kerosene' })}
                >
                  Kerosene
                </button>
              </div>
            </div>

            <div className="input-grid">
              <label className="field-lbl">
                <span>
                  Diameter D <em>4–68 m</em>
                </span>
                <input
                  type="number"
                  min={4}
                  max={68}
                  step={1}
                  value={inputs.D}
                  onChange={(e) => onPatchInputs({ D: Number(e.target.value) })}
                />
              </label>
              <label className="field-lbl">
                <span>
                  Shell Height H <em>4.8–21.6 m</em>
                </span>
                <input
                  type="number"
                  min={4.8}
                  max={21.6}
                  step={1.2}
                  value={inputs.H}
                  onChange={(e) => {
                    const nh = Number(e.target.value);
                    onPatchInputs({ H: nh, H_liq: Math.min(inputs.H_liq, nh - 0.4) });
                  }}
                />
              </label>
              <label className="field-lbl">
                <span>
                  Steel Grade <em>ASTM</em>
                </span>
                <select
                  value={inputs.steelGradeId}
                  onChange={(e) =>
                    onPatchInputs({ steelGradeId: e.target.value as TankInputs['steelGradeId'] })
                  }
                >
                  {STEEL_GRADES.map((g) => (
                    <option key={g.id} value={g.id}>
                      {g.name} (S_d {g.sd})
                    </option>
                  ))}
                </select>
              </label>
              <label className="field-lbl">
                <span>
                  Corrosion CA <em>mm</em>
                </span>
                <input
                  type="number"
                  min={0}
                  max={4}
                  step={0.5}
                  value={inputs.CA}
                  onChange={(e) => onPatchInputs({ CA: Number(e.target.value) })}
                />
              </label>
            </div>

            {!calc.frangible.isFrangible && (
              <div className="validation-msg" style={{ color: 'var(--warn)', marginTop: '0.75rem' }}>
                Non-Frangible Roof Joint (A_actual {calc.frangible.A_actual.toFixed(0)} &gt; A_max{' '}
                {calc.frangible.A_max.toFixed(0)} mm²): Install API 2000 emergency venting or design
                per Annex F.
              </div>
            )}
            {calc.codeWarnings.map((w) => (
              <div
                key={w.id}
                className="validation-msg"
                style={{ color: w.severity === 'bad' ? 'var(--bad)' : 'var(--warn)' }}
              >
                {w.clause}: {w.msg}
              </div>
            ))}
          </div>

          {selectedSeam && (
            <div className="surface-card">
              <div className="surface-head">
                <div>
                  <div className="eyebrow">3D-Linked Digital Weld Passport</div>
                  <h3 style={{ marginTop: '0.18rem' }}>Seam {selectedSeam.id}</h3>
                </div>
                <span className={`status-pill ${selectedSeam.status === 'PASS' ? 'ok' : 'bad'}`}>
                  {selectedSeam.status}
                </span>
              </div>
              <div
                style={{
                  fontSize: '0.82rem',
                  color: 'var(--ink-dim)',
                  display: 'flex',
                  flexDirection: 'column',
                  gap: '0.28rem',
                }}
              >
                <div>
                  <strong style={{ color: 'var(--ink)' }}>Joint: </strong>
                  {selectedSeam.familyLabel}
                </div>
                <div>
                  <strong style={{ color: 'var(--ink)' }}>Process &amp; NDT: </strong>
                  {selectedSeam.processId} · {selectedSeam.ndt} ({selectedSeam.clause})
                </div>
                <div>
                  <strong style={{ color: 'var(--ink)' }}>Finding: </strong>
                  {selectedSeam.reason}
                </div>
              </div>
              <div style={{ marginTop: '0.75rem', display: 'flex', gap: '0.45rem' }}>
                <button type="button" className="btn-sm btn-active" onClick={onJumpPassport}>
                  <Layers size={13} /> Open Full Weld Passport
                </button>
              </div>
            </div>
          )}
        </div>
      </div>
    </section>
  );
};
