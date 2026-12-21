import { describe, expect, it } from 'vitest';
import { DEFAULT_ECON, DEFAULT_INPUTS } from '../data/catalog';
import { computeCorePhysics, computeModernizationDelta } from './physicsEngine';

describe('Zawiya API 650 Physics Engine — Blueprint Verification Benchmarks', () => {
  it('passes Test Case 1: A516_70, D=24m, H=14.4m, H_liq=13.8m, G=0.80, CA=1.5mm', () => {
    const res = computeCorePhysics(
      {
        ...DEFAULT_INPUTS,
        steelGradeId: 'A516_70',
        D: 24.0,
        H: 14.4,
        courseHeight: 2.4,
        H_liq: 13.8,
        G: 0.80,
        CA: 1.5,
        roofSlope: 1 / 16,
        topAngleId: 'L75x75x10',
        processId: 'SAW',
        V: 30,
        I: 520,
        v: 400,
        preheatC: 100,
      },
      DEFAULT_ECON
    );

    expect(res.courses[0].tD).toBeCloseTo(8.84, 2);
    expect(res.courses[0].tT).toBeCloseTo(8.14, 2);
    expect(res.courses[0].tMin).toBe(6);
    expect(res.courses[0].tNom).toBe(10);
    expect(res.W_shell_N).toBe(612936);
    expect(res.frangible.A_max).toBeCloseTo(7055.4, 0);
    expect(res.frangible.isFrangible).toBe(true);
    expect(res.CE_IIW).toBeCloseTo(0.440, 3);
    expect(res.HI_eff).toBeCloseTo(2.34, 2);
    expect(res.wpsStatus).toBe('PASS');
    expect(res.hydrotestReady).toBe(true);
  });

  it('computes SMAW HI_eff = 1.344 kJ/mm for 24V / 140A / 120 mm/min (eta=0.8)', () => {
    const res = computeCorePhysics({
      ...DEFAULT_INPUTS,
      processId: 'SMAW',
      V: 24,
      I: 140,
      v: 120,
      preheatC: 50,
    });
    expect(res.HI_eff).toBeCloseTo(1.344, 3);
    expect(res.wpsStatus).toBe('PASS');
  });

  it('passes Test Case 2: Small-diameter D=6m, H=6m, A36, L50x50x5 is non-frangible', () => {
    const res = computeCorePhysics({
      ...DEFAULT_INPUTS,
      productId: 'kerosene',
      D: 6,
      H: 6,
      courseHeight: 2.0,
      H_liq: 5.5,
      steelGradeId: 'A36',
      topAngleId: 'L50x50x5',
    });
    expect(res.frangible.isFrangible).toBe(false);
    expect(res.frangible.A_actual).toBeGreaterThan(res.frangible.A_max);
  });

  it('enforces GTAW slag-free physics guard and Hydrotest Gate interlock', () => {
    const gtaw = computeCorePhysics({
      ...DEFAULT_INPUTS,
      processId: 'GTAW',
      V: 14,
      I: 145,
      v: 75,
      slagTrapRisk: true,
    });
    expect(gtaw.defects.slag_inclusion).toBe(false);

    const hold = computeCorePhysics({
      ...DEFAULT_INPUTS,
      forceRejectWeldId: 'G-C1C2-T1',
    });
    expect(hold.hydrotestReady).toBe(false);
    expect(hold.criticalFailCount).toBeGreaterThan(0);
    expect(hold.cost.copqRepairUsd).toBeGreaterThan(0);
  });

  it('triggers all 5 defects cleanly and stays NaN-free under extreme inputs', () => {
    const lof = computeCorePhysics({ ...DEFAULT_INPUTS, V: 22, I: 300, v: 580 });
    expect(lof.defects.lack_of_fusion).toBe(true);

    const undercut = computeCorePhysics({ ...DEFAULT_INPUTS, V: 38, I: 680, v: 260 });
    expect(undercut.defects.undercut).toBe(true);

    const hicc = computeCorePhysics({
      ...DEFAULT_INPUTS,
      D: 32,
      H: 16.8,
      H_liq: 16.0,
      steelGradeId: 'A516_70',
      processId: 'SMAW',
      V: 22,
      I: 120,
      v: 180,
      preheatC: 15,
      moistureRisk: true,
    });
    expect(hicc.defects.cold_crack).toBe(true);
    expect(hicc.defects.porosity).toBe(true);

    const extreme = computeCorePhysics({
      ...DEFAULT_INPUTS,
      D: 68,
      H: 21.6,
      H_liq: 21.0,
      CA: 4.0,
      V: 0,
      I: 0,
      v: 0,
    });
    expect(Number.isFinite(extreme.HI_eff)).toBe(true);
    expect(Number.isFinite(extreme.frangible.A_max)).toBe(true);
    expect(extreme.codeWarnings.some((w) => w.id === 'vdp_required')).toBe(true);
  });

  it('computes Modernization Delta dynamically (Legacy 1974 vs Modern API 650)', () => {
    const delta = computeModernizationDelta(DEFAULT_INPUTS, DEFAULT_ECON);
    expect(delta.modern.totalSteelMassTonnes).toBeLessThan(delta.legacy.totalSteelMassTonnes);
    expect(delta.modern.arcHours).toBeLessThan(delta.legacy.arcHours);
  });
});
