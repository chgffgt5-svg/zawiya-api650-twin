import { describe, expect, it } from 'vitest';
import { MODERNIZATION_COMPARISON_ROWS } from '../data/modernizationData.ts';
import {
  applyModernizationPresetAction,
  applyWeldingFixAction,
  createInitialTwinState,
  deriveTwinState,
  resetToBaselineAction,
  twinReducer,
} from './twinStore.ts';

describe('Central Twin Store Integration (T02)', () => {
  it('initializes with zero baseline delta, READY hydrotest gate, and zero active defects', () => {
    const state = createInitialTwinState();
    const derived = deriveTwinState(state);

    expect(derived.cost.deltaUsd).toBe(0);
    expect(derived.kpis.hydrotestGate.status).toBe('READY');
    expect(derived.kpis.hydrotestGate.stamp).toBe('APPROVED FOR HYDROTEST');
    expect(derived.welding.activeDefects.length).toBe(0);
    expect(derived.mtr.allChemistryPass).toBe(true);
    expect(derived.pqr.finalStamp).toBe('APPROVED FOR HYDROTEST');
  });

  it('switches Kerosene <-> Jet A-1 and updates IFR / EI 1541 / Sump & Live Cost Delta', () => {
    const initial = createInitialTwinState();
    const jetDerived = deriveTwinState(initial);
    expect(jetDerived.cost.productPackageUsd).toBeGreaterThan(0);
    expect(jetDerived.frangible.ifrVentNoteAr).toContain('Annex H.5.2.2');

    const keroState = twinReducer(initial, { type: 'SET_PRODUCT', productId: 'kerosene' });
    const keroDerived = deriveTwinState(keroState);
    expect(keroDerived.cost.productPackageUsd).toBe(0);
    expect(keroDerived.cost.deltaUsd).toBeLessThan(0);
    expect(keroDerived.frangible.ifrVentNoteAr).toBeNull();
  });

  it('simulates all 5 defects (incl. GTAW slag-free auto-switch) and recovers cleanly with applyWeldingFix', () => {
    const initial = createInitialTwinState();

    // 1. Lack of fusion
    const lofState = twinReducer(initial, { type: 'SIMULATE_DEFECT', defectId: 'lack_of_fusion' });
    const lofDerived = deriveTwinState(lofState);
    expect(lofDerived.welding.activeDefects.some((d) => d.id === 'lack_of_fusion')).toBe(true);
    expect(lofDerived.kpis.hydrotestGate.status).toBe('HOLD');
    expect(lofDerived.cost.copqRepairUsd).toBeGreaterThan(0);
    expect(lofDerived.story.severity).toBe('alarm');

    // 2. Undercut
    const ucState = twinReducer(initial, { type: 'SIMULATE_DEFECT', defectId: 'undercut' });
    const ucDerived = deriveTwinState(ucState);
    expect(ucDerived.welding.activeDefects.some((d) => d.id === 'undercut')).toBe(true);
    expect(ucDerived.kpis.hydrotestGate.status).toBe('HOLD');

    // 3. Cold crack / HICC
    const ccState = twinReducer(initial, { type: 'SIMULATE_DEFECT', defectId: 'cold_crack' });
    const ccDerived = deriveTwinState(ccState);
    expect(ccDerived.welding.activeDefects.some((d) => d.id === 'cold_crack')).toBe(true);
    expect(ccDerived.kpis.hydrotestGate.status).toBe('HOLD');

    // 4. Porosity
    const porState = twinReducer(initial, { type: 'SIMULATE_DEFECT', defectId: 'porosity' });
    const porDerived = deriveTwinState(porState);
    expect(porDerived.welding.activeDefects.some((d) => d.id === 'porosity')).toBe(true);

    // 5. Slag inclusion from GTAW -> auto-switches to SMAW
    const gtawState = twinReducer(initial, {
      type: 'UPDATE_WELDING_PARAMS',
      patch: { processId: 'GTAW', voltageV: 14, currentA: 145, travelSpeedMmMin: 75 },
    });
    const slagState = twinReducer(gtawState, { type: 'SIMULATE_DEFECT', defectId: 'slag_inclusion' });
    const slagDerived = deriveTwinState(slagState);
    expect(slagState.weldingParams.processId).toBe('SMAW');
    expect(slagDerived.welding.activeDefects.some((d) => d.id === 'slag_inclusion')).toBe(true);
    expect(slagDerived.kpis.hydrotestGate.status).toBe('HOLD');

    // Apply Fix clears defects, drops CoPQ to 0, unlocks Hydrotest Gate
    const fixedState = twinReducer(ccState, applyWeldingFixAction());
    const fixedDerived = deriveTwinState(fixedState);
    expect(fixedDerived.welding.activeDefects.length).toBe(0);
    expect(fixedDerived.cost.copqRepairUsd).toBe(0);
    expect(fixedDerived.kpis.hydrotestGate.status).toBe('READY');
    expect(fixedDerived.pqr.finalStamp).toBe('APPROVED FOR HYDROTEST');
  });

  it('physically recomputes steel weight, arc hours, and cost between legacy_1974 and modern_api650 presets', () => {
    expect(MODERNIZATION_COMPARISON_ROWS.length).toBe(4);
    expect(MODERNIZATION_COMPARISON_ROWS.some((r) => r.codeReference.includes('Annex U'))).toBe(true);

    const initial = createInitialTwinState();
    const legacyState = twinReducer(initial, applyModernizationPresetAction('legacy_1974'));
    const modernState = twinReducer(initial, applyModernizationPresetAction('modern_api650'));

    const legacyDerived = deriveTwinState(legacyState);
    const modernDerived = deriveTwinState(modernState);

    expect(legacyState.activeModernizationPreset).toBe('legacy_1974');
    expect(modernState.activeModernizationPreset).toBe('modern_api650');

    // A516 Gr.70 (higher Sd) produces lighter shell steel mass than A283 Gr.C
    expect(modernDerived.sizing.totalSteelMassTonnes).toBeLessThan(
      legacyDerived.sizing.totalSteelMassTonnes
    );

    // SAW (6.5 kg/hr) reduces welding labor cost relative to manual SMAW (1.4 kg/hr)
    expect(modernDerived.cost.weldingLaborUsd).toBeLessThan(legacyDerived.cost.weldingLaborUsd);
    expect(modernDerived.cost.totalUsd).not.toBe(legacyDerived.cost.totalUsd);
  });

  it('handles deep-dive toggle, weld selection, defense scenario, set-baseline, and resetToBaseline', () => {
    let state = createInitialTwinState();

    state = twinReducer(state, { type: 'OPEN_DEEP_DIVE', topicId: 'frangible_roof' });
    expect(state.activeDeepDiveTopicId).toBe('frangible_roof');
    state = twinReducer(state, { type: 'OPEN_DEEP_DIVE', topicId: null });
    expect(state.activeDeepDiveTopicId).toBeNull();

    state = twinReducer(state, { type: 'SELECT_WELD', weldId: 'G-C1C2-T1' });
    expect(state.selectedWeldId).toBe('G-C1C2-T1');

    state = twinReducer(state, {
      type: 'APPLY_DEFENSE_SCENARIO',
      scenarioId: 'rt_reject_hydrotest_hold',
    });
    const scenDerived = deriveTwinState(state);
    expect(scenDerived.kpis.hydrotestGate.status).toBe('HOLD');
    expect(state.activeSpace).toBe(4);
    expect(state.activeStage).toBe(7);

    state = twinReducer(state, { type: 'SET_CURRENT_AS_BASELINE' });
    expect(deriveTwinState(state).cost.deltaUsd).toBe(0);

    state = twinReducer(state, resetToBaselineAction());
    const resetDerived = deriveTwinState(state);
    expect(resetDerived.cost.deltaUsd).toBe(0);
    expect(resetDerived.kpis.hydrotestGate.status).toBe('READY');
    expect(state.selectedWeldId).toBeNull();
  });
});
