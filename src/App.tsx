import { useCallback, useEffect, useMemo, useState } from 'react';
import {
  DEFAULT_ECON,
  DEFAULT_INPUTS,
  THEME_CYCLE,
  WELD_PROCESSES,
} from './data/catalog';
import type {
  CamPresetId,
  DefectId,
  DefenseScenario,
  EconRates,
  SeamStatus,
  SpaceId,
  TankInputs,
  ThemeId,
  WeldProcessId,
} from './data/types';
import {
  computeCorePhysics,
  computeModernizationDelta,
  getProcess,
} from './engine/physicsEngine';
import { AppHeader } from './components/AppHeader';
import {
  CompareModal,
  DefenseDrawer,
  MtrPqrModal,
  RefPopover,
} from './components/Modals';
import { SpaceMacroNdt } from './spaces/SpaceMacroNdt';
import { SpacePassport } from './spaces/SpacePassport';
import { SpaceSolver } from './spaces/SpaceSolver';
import { SpaceVerdict } from './spaces/SpaceVerdict';
import { SpaceYard3D } from './spaces/SpaceYard3D';

export function App() {
  const [activeSpace, setActiveSpace] = useState<SpaceId>('yard');
  const [inputs, setInputs] = useState<TankInputs>(DEFAULT_INPUTS);
  const [econ, setEcon] = useState<EconRates>(DEFAULT_ECON);
  const [weldOverrides, setWeldOverrides] = useState<Record<string, SeamStatus>>({});

  // Space 01 3D Fabrication Controls
  const [stage, setStage] = useState<number>(3);
  const [buildProgress, setBuildProgress] = useState<number>(0.72);
  const [hydrotestFillPct, setHydrotestFillPct] = useState<number>(82);
  const [autoBuild, setAutoBuild] = useState<boolean>(false);
  const [playing, setPlaying] = useState<boolean>(true);
  const [cutaway, setCutaway] = useState<boolean>(false);
  const [thermalMode, setThermalMode] = useState<boolean>(false);
  const [splitMode, setSplitMode] = useState<boolean>(false);
  const [splitPct, setSplitPct] = useState<number>(50);
  const [camPreset, setCamPreset] = useState<CamPresetId>('iso');
  const [camTrigger, setCamTrigger] = useState<number>(0);
  const [tourStep, setTourStep] = useState<number | null>(null);
  const [selectedSeamId, setSelectedSeamId] = useState<string | null>('G-C1C2-T1');
  const [focusSeamSignal, setFocusSeamSignal] = useState<number>(0);

  // Modals, Popovers, Theme & Secret Defense Drawer
  const [theme, setTheme] = useState<ThemeId>(() => {
    try {
      const saved = localStorage.getItem('zawiya_api650_theme') as ThemeId | null;
      return saved && THEME_CYCLE.includes(saved) ? saved : 'dark';
    } catch {
      return 'dark';
    }
  });
  const [fontScale, setFontScale] = useState<number>(() => {
    try {
      const saved = Number(localStorage.getItem('zawiya_api650_fs'));
      return Number.isFinite(saved) && saved >= 90 && saved <= 150 ? saved : 100;
    } catch {
      return 100;
    }
  });
  const [inspectKey, setInspectKey] = useState<string | null>(null);
  const [mtrOpen, setMtrOpen] = useState<boolean>(false);
  const [compareOpen, setCompareOpen] = useState<boolean>(false);
  const [secretEnabled, setSecretEnabled] = useState<boolean>(false);
  const [drawerOpen, setDrawerOpen] = useState<boolean>(false);
  const [drawerKey, setDrawerKey] = useState<string | null>(null);

  const calc = useMemo(
    () => computeCorePhysics(inputs, econ, weldOverrides, false),
    [inputs, econ, weldOverrides]
  );
  const modDelta = useMemo(() => computeModernizationDelta(inputs, econ), [inputs, econ]);

  useEffect(() => {
    document.documentElement.setAttribute('data-theme', theme);
    try {
      localStorage.setItem('zawiya_api650_theme', theme);
    } catch {
      // ignore storage errors
    }
  }, [theme]);

  useEffect(() => {
    const clamped = Math.max(90, Math.min(150, Math.round(fontScale / 5) * 5));
    document.documentElement.style.setProperty('--fs', `${(15 * clamped) / 100}px`);
    try {
      localStorage.setItem('zawiya_api650_fs', String(clamped));
    } catch {
      // ignore
    }
  }, [fontScale]);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const tag = (e.target as HTMLElement | null)?.tagName;
      if (
        !(tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT') &&
        e.shiftKey &&
        (e.key === 'D' || e.key === 'd' || e.code === 'KeyD')
      ) {
        e.preventDefault();
        setInspectKey(null);
        setSecretEnabled((prev) => {
          const next = !prev;
          setDrawerOpen(next);
          return next;
        });
      } else if (e.key === 'Escape') {
        if (inspectKey) setInspectKey(null);
        else if (mtrOpen) setMtrOpen(false);
        else if (compareOpen) setCompareOpen(false);
        else if (drawerOpen) setDrawerOpen(false);
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [inspectKey, mtrOpen, compareOpen, drawerOpen]);

  const patchInputs = useCallback((p: Partial<TankInputs>) => {
    setInputs((prev) => ({ ...prev, ...p }));
  }, []);

  const patchEcon = useCallback((p: Partial<EconRates>) => {
    setEcon((prev) => ({ ...prev, ...p }));
  }, []);

  const selectProcess = useCallback((pid: WeldProcessId) => {
    const pr = getProcess(pid);
    setInputs((prev) => ({
      ...prev,
      processId: pid,
      V: pr.nomV,
      I: pr.nomI,
      v: pr.nomVelo,
      slagTrapRisk: pr.producesSlag ? prev.slagTrapRisk : false,
    }));
  }, []);

  const injectDefect = useCallback((defectId: DefectId) => {
    setInputs((prev) => {
      const pr = getProcess(prev.processId);
      if (defectId === 'lack_of_fusion') {
        return {
          ...prev,
          V: Math.round(pr.nomV * 0.78 * 2) / 2,
          I: Math.round(pr.nomI * 0.6),
          v: Math.round(pr.nomVelo * 1.45),
        };
      }
      if (defectId === 'cold_crack') {
        return {
          ...prev,
          steelGradeId: 'A516_70',
          preheatC: 15,
          moistureRisk: true,
          customChemistry: { C: 0.25, Mn: 1.18 },
          V: Math.round(pr.nomV * 0.85 * 2) / 2,
          I: Math.round(pr.nomI * 0.72),
          v: Math.round(pr.nomVelo * 1.32),
        };
      }
      if (defectId === 'undercut') {
        return {
          ...prev,
          V: Math.round(pr.nomV * 1.24 * 2) / 2,
          I: Math.round(pr.nomI * 1.25),
          v: Math.round(pr.nomVelo * 0.72),
        };
      }
      if (defectId === 'porosity') {
        return { ...prev, V: pr.nomV, I: pr.nomI, v: pr.nomVelo, moistureRisk: true };
      }
      if (defectId === 'slag_inclusion') {
        if (!pr.producesSlag) {
          const sm = WELD_PROCESSES.SMAW;
          return {
            ...prev,
            processId: 'SMAW',
            V: sm.nomV,
            I: sm.nomI,
            v: sm.nomVelo,
            slagTrapRisk: true,
          };
        }
        return { ...prev, slagTrapRisk: true };
      }
      return prev;
    });
  }, []);

  const applyFix = useCallback(() => {
    setInputs((prev) => {
      const pr = getProcess(prev.processId);
      const cleanCalc = computeCorePhysics(
        { ...prev, customChemistry: null, moistureRisk: false, slagTrapRisk: false },
        econ,
        {},
        true
      );
      return {
        ...prev,
        V: pr.nomV,
        I: pr.nomI,
        v: pr.nomVelo,
        preheatC: Math.max(cleanCalc.requiredPreheatC, 50),
        moistureRisk: false,
        slagTrapRisk: false,
        customChemistry: null,
        forceRejectWeldId: null,
      };
    });
    setWeldOverrides({});
  }, [econ]);

  const applyModernPreset = useCallback((presetId: 'legacy_1974' | 'modern_api650') => {
    if (presetId === 'legacy_1974') {
      setInputs((prev) => ({
        ...prev,
        steelGradeId: 'A283_C',
        processId: 'SMAW',
        V: 24,
        I: 140,
        v: 120,
        preheatC: 50,
        moistureRisk: false,
        slagTrapRisk: false,
        customChemistry: null,
        forceRejectWeldId: null,
      }));
    } else {
      setInputs((prev) => ({
        ...prev,
        steelGradeId: 'A516_70',
        processId: 'SAW',
        V: 30,
        I: 520,
        v: 400,
        preheatC: 100,
        moistureRisk: false,
        slagTrapRisk: false,
        customChemistry: null,
        forceRejectWeldId: null,
      }));
    }
    setWeldOverrides({});
  }, []);

  const applyScenario = useCallback((sc: DefenseScenario) => {
    setInputs(sc.patch);
    setWeldOverrides({});
    setAutoBuild(false);
    setStage(sc.stage);
    if (sc.stage === 6 || sc.stage === 7) setCutaway(true);
    setActiveSpace('yard');
    if (sc.patch.forceRejectWeldId) setSelectedSeamId(sc.patch.forceRejectWeldId);
  }, []);

  const resetAll = useCallback(() => {
    setInputs(DEFAULT_INPUTS);
    setEcon(DEFAULT_ECON);
    setWeldOverrides({});
    setStage(3);
    setBuildProgress(0.72);
    setHydrotestFillPct(82);
    setAutoBuild(false);
    setCutaway(false);
    setThermalMode(false);
    setSplitMode(false);
    setTourStep(null);
    setCamPreset('iso');
    setCamTrigger((c) => c + 1);
  }, []);

  const onInspect = useCallback(
    (key: string) => {
      if (secretEnabled && drawerOpen) {
        setDrawerKey(key);
        setDrawerOpen(true);
      } else {
        setInspectKey(key);
      }
    },
    [secretEnabled, drawerOpen]
  );

  const exportPdf = useCallback(() => {
    setActiveSpace('verdict');
    setTimeout(() => window.print(), 180);
  }, []);

  return (
    <>
      <AppHeader
        activeSpace={activeSpace}
        onSelectSpace={setActiveSpace}
        theme={theme}
        onCycleTheme={() =>
          setTheme((t) => THEME_CYCLE[(THEME_CYCLE.indexOf(t) + 1) % THEME_CYCLE.length])
        }
        fontScale={fontScale}
        onFontScale={(v) => setFontScale(Math.max(90, Math.min(150, v)))}
        onResetAll={resetAll}
        onOpenMtr={() => setMtrOpen(true)}
        onOpenCompare={() => setCompareOpen(true)}
        onExportPdf={exportPdf}
        secretEnabled={secretEnabled}
        onSetSecretEnabled={(v) => {
          setSecretEnabled(v);
          if (!v) setDrawerOpen(false);
        }}
        onOpenSecretDrawer={() => setDrawerOpen(true)}
        calc={calc}
      />

      <main className={`app-main ${drawerOpen ? 'defense-open' : ''}`}>
        {activeSpace === 'yard' && (
          <SpaceYard3D
            inputs={inputs}
            calc={calc}
            stage={stage}
            setStage={setStage}
            buildProgress={buildProgress}
            setBuildProgress={setBuildProgress}
            hydrotestFillPct={hydrotestFillPct}
            setHydrotestFillPct={setHydrotestFillPct}
            autoBuild={autoBuild}
            setAutoBuild={setAutoBuild}
            playing={playing}
            setPlaying={setPlaying}
            cutaway={cutaway}
            setCutaway={setCutaway}
            thermalMode={thermalMode}
            setThermalMode={setThermalMode}
            splitMode={splitMode}
            setSplitMode={setSplitMode}
            splitPct={splitPct}
            setSplitPct={setSplitPct}
            camPreset={camPreset}
            setCamPreset={setCamPreset}
            camTrigger={camTrigger}
            setCamTrigger={setCamTrigger}
            tourStep={tourStep}
            setTourStep={setTourStep}
            selectedSeamId={selectedSeamId}
            focusSeamSignal={focusSeamSignal}
            onSelectSeam={setSelectedSeamId}
            onJumpPassport={() => setActiveSpace('passport')}
            onPatchInputs={patchInputs}
            onSelectProcess={selectProcess}
            onInjectDefect={injectDefect}
            onApplyFix={applyFix}
            onInspect={onInspect}
          />
        )}

        {activeSpace === 'macro' && (
          <SpaceMacroNdt
            calc={calc}
            onInjectDefect={injectDefect}
            onApplyFix={applyFix}
          />
        )}

        {activeSpace === 'solver' && (
          <SpaceSolver
            inputs={inputs}
            econ={econ}
            calc={calc}
            onPatchInputs={patchInputs}
            onPatchEcon={patchEcon}
            onResetDefaults={resetAll}
            onInspect={onInspect}
          />
        )}

        {activeSpace === 'passport' && (
          <SpacePassport
            calc={calc}
            selectedSeamId={selectedSeamId}
            onSelectSeamAndInspect3D={(id) => {
              setSelectedSeamId(id);
              setActiveSpace('yard');
              setFocusSeamSignal((n) => n + 1);
            }}
            onToggleSeamReject={(id, st) => {
              if (inputs.forceRejectWeldId === id && st === 'PASS') {
                patchInputs({ forceRejectWeldId: null });
              }
              setWeldOverrides((prev) => ({ ...prev, [id]: st }));
            }}
            onApplyGrade={(gid) => patchInputs({ steelGradeId: gid })}
            onOpenMtr={() => setMtrOpen(true)}
          />
        )}

        {activeSpace === 'verdict' && (
          <SpaceVerdict
            calc={calc}
            onExportPdf={exportPdf}
            onOpenMtr={() => setMtrOpen(true)}
          />
        )}

        <footer className="hint-text" style={{ textAlign: 'center', marginTop: '1.8rem' }}>
          Zawiya Oil Refinery (ARC/NOC, 1974) · API 650 Storage Tank &amp; ASME Sec. IX Welding Digital Twin · 100% Offline Zero-CDN Single-File Bundle
        </footer>
      </main>

      <RefPopover inspectKey={inspectKey} calc={calc} onClose={() => setInspectKey(null)} />
      <MtrPqrModal open={mtrOpen} calc={calc} onClose={() => setMtrOpen(false)} />
      <CompareModal
        open={compareOpen}
        delta={modDelta}
        onApplyPreset={applyModernPreset}
        onClose={() => setCompareOpen(false)}
      />
      <DefenseDrawer
        open={drawerOpen}
        selectedKey={drawerKey}
        calc={calc}
        onSelectKey={setDrawerKey}
        onApplyScenario={applyScenario}
        onClose={() => setDrawerOpen(false)}
      />
    </>
  );
}
