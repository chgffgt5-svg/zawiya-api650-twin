import { describe, expect, it } from 'vitest';
import { DEFAULT_COST_ASSUMPTIONS } from '../data/economicDefaults.ts';
import { DEFAULT_TANK_INPUTS } from '../data/standardsData.ts';
import { STEEL_GRADES } from '../data/steelMtrData.ts';
import type { TankDesignInputs } from '../data/types.ts';
import {
  computeApi650Sizing,
  computeFrangibleRoof,
  getMinNominalShellThickness,
} from './api650Sizing.ts';
import { computeTankCost } from './costEngine.ts';
import { generateLiveMtr, generatePqrMatrix } from './mtrPqrEngine.ts';
import { evaluateNdtAndKpis, generateInitialWeldRegistry } from './ndtGates.ts';
import { generatePlainLanguageStory } from './storyEngine.ts';
import {
  computeBevelAndPasses,
  computeCarbonEquivalentIIW,
  computeHeatInput,
  computeSafeFixParams,
  evaluateWelding,
} from './weldingPhysics.ts';

describe('Worked Example Verification (ASTM A516 Gr.70)', () => {
  const workedInputs: TankDesignInputs = {
    productId: 'jet_a1',
    diameterM: 24.0,
    shellHeightM: 14.4,
    courseHeightM: 2.4,
    maxLiquidHeightM: 13.8,
    specificGravity: 0.8,
    corrosionAllowanceMm: 1.5,
    steelGradeId: 'A516_70',
    roofSlopeRatio: 1 / 16,
    roofWeldSizeMm: 5,
    topAngleId: 'L75x75x10',
  };

  it('matches hand calculations for API 650 1-Foot Method (no E factor)', () => {
    const sizing = computeApi650Sizing(workedInputs);
    const c1 = sizing.courses[0];

    expect(c1.tdMm).toBeCloseTo(8.84, 1);
    expect(c1.ttMm).toBeCloseTo(8.14, 1);
    expect(c1.tMinMm).toBe(6);
    expect(c1.tNomMm).toBe(10);
    expect(c1.governingMode).toBe('design');

    expect(sizing.courses.map((c) => c.tNomMm)).toEqual([10, 8, 8, 6, 6, 6]);
    expect(sizing.exceedsOneFootLimit).toBe(false);
    // Unit Guard UG-01: W strictly in Newtons [N]
    expect(sizing.shellWeightN).toBeGreaterThan(612900);
    expect(sizing.shellWeightN).toBeLessThan(613000);
    // Ensure jointEfficiency does not exist on input contract
    expect('jointEfficiency' in workedInputs).toBe(false);
  });

  it('matches hand calculations for Frangible Roof SI (API 650 Sec. 5.10.2.6)', () => {
    const sizing = computeApi650Sizing(workedInputs);
    const frang = computeFrangibleRoof(workedInputs, sizing);

    expect(frang.aMaxMm2).toBeCloseTo(7055.4, 0);
    expect(frang.aActualMm2).toBeLessThan(frang.aMaxMm2);
    expect(frang.slopeOk).toBe(true);
    expect(frang.weldOk).toBe(true);
    expect(frang.areaOk).toBe(true);
    expect(frang.isFrangible).toBe(true);
    expect(frang.ifrVentNoteAr).toContain('Annex H.5.2.2');
    expect(frang.conservativeNoteAr).toContain('متحفّظ');
  });

  it('matches hand calculations for HI_eff / HI_nom (Unit Guard UG-02) & CE_IIW', () => {
    const saw = computeHeatInput('SAW', 30, 520, 400);
    expect(saw.eta).toBe(1.0);
    expect(saw.hiEffKjMm).toBeCloseTo(2.34, 3);
    expect(saw.hiNomKjMm).toBeCloseTo(2.34, 3);

    const smaw = computeHeatInput('SMAW', 24, 140, 120);
    expect(smaw.eta).toBe(0.8);
    expect(smaw.hiEffKjMm).toBeCloseTo(1.344, 3);
    expect(smaw.hiNomKjMm).toBeCloseTo(1.68, 3);

    const ce = computeCarbonEquivalentIIW(STEEL_GRADES.A516_70.representativeChemistry);
    expect(ce).toBeCloseTo(0.44, 3);
  });
});

describe('API 650 Boundary Conditions & Frangible Small-Diameter Failure', () => {
  it('enforces Sec. 5.6.1.1 minimum nominal thickness boundaries', () => {
    expect(getMinNominalShellThickness(14.9)).toBe(5);
    expect(getMinNominalShellThickness(15.0)).toBe(6);
    expect(getMinNominalShellThickness(35.9)).toBe(6);
    expect(getMinNominalShellThickness(36.0)).toBe(8);
    expect(getMinNominalShellThickness(60.0)).toBe(8);
    expect(getMinNominalShellThickness(62.0)).toBe(10);
  });

  it('flags D > 61 m as exceeding 1-Foot Method validity', () => {
    const sizing = computeApi650Sizing({ ...DEFAULT_TANK_INPUTS, diameterM: 64 });
    expect(sizing.exceedsOneFootLimit).toBe(true);
    expect(sizing.warningsAr.length).toBeGreaterThan(0);
  });

  it('fails Frangible Roof on small diameter tank (D=6m, H=6m) with API 2000 note', () => {
    const smallInputs: TankDesignInputs = {
      ...DEFAULT_TANK_INPUTS,
      productId: 'kerosene',
      diameterM: 6,
      shellHeightM: 6,
      courseHeightM: 2,
      maxLiquidHeightM: 5.5,
      topAngleId: 'L50x50x5',
    };
    const sizing = computeApi650Sizing(smallInputs);
    const frang = computeFrangibleRoof(smallInputs, sizing);

    expect(frang.areaOk).toBe(false);
    expect(frang.isFrangible).toBe(false);
    expect(frang.smallDiameterNoteAr).toContain('API 2000');
  });
});

describe('Live MTR Chemistry & ASME IX PQR Qualification', () => {
  it('passes all 4 representative mill heats against ASTM heat analysis limits', () => {
    (['A283_C', 'A36', 'A516_60', 'A516_70'] as const).forEach((gradeId) => {
      const mtr = generateLiveMtr(gradeId, 12);
      expect(mtr.allChemistryPass).toBe(true);
      expect(mtr.classification).toBe('representative_mill_heat');
    });
  });

  it('fails MTR when Carbon or Sulfur exceeds ASTM A516 Gr.70 limits', () => {
    const mtr = generateLiveMtr('A516_70', 12, { C: 0.31, S: 0.04 });
    expect(mtr.allChemistryPass).toBe(false);
    const cCheck = mtr.elementChecks.find((e) => e.symbol === 'C');
    const sCheck = mtr.elementChecks.find((e) => e.symbol === 'S');
    expect(cCheck?.withinLimit).toBe(false);
    expect(sCheck?.withinLimit).toBe(false);
  });

  it('switches PQR bend specimens from Root/Face (<10mm) to 4x Side Bend (>=10mm)', () => {
    const evalOk = evaluateWelding(
      { processId: 'SAW', voltageV: 30, currentA: 520, travelSpeedMmMin: 400, preheatC: 100, moistureRisk: false, slagTrapRisk: false },
      'A36',
      10,
      200,
      DEFAULT_COST_ASSUMPTIONS
    );
    const pqrThin = generatePqrMatrix('A36', 8, evalOk, true, true);
    const pqrThick = generatePqrMatrix('A36', 12, evalOk, true, true);
    expect(pqrThin.tests.find((t) => t.id === 'guided_bend')?.specimenCount).toContain('جذر');
    expect(pqrThick.tests.find((t) => t.id === 'guided_bend')?.specimenCount).toContain('جانبي');
    expect(pqrThick.finalStamp).toBe('APPROVED FOR HYDROTEST');
  });
});

describe('Welding Defects, GTAW Slag-Free Guard & Apply Fix Loop', () => {
  it('triggers all 5 core defects and clears them with computeSafeFixParams', () => {
    const lof = evaluateWelding(
      { processId: 'SAW', voltageV: 22, currentA: 300, travelSpeedMmMin: 450, preheatC: 75, moistureRisk: false, slagTrapRisk: false },
      'A36', 12, 200, DEFAULT_COST_ASSUMPTIONS
    );
    expect(lof.activeDefects.some((d) => d.id === 'lack_of_fusion')).toBe(true);

    const undercut = evaluateWelding(
      { processId: 'SAW', voltageV: 36, currentA: 650, travelSpeedMmMin: 300, preheatC: 75, moistureRisk: false, slagTrapRisk: false },
      'A36', 12, 200, DEFAULT_COST_ASSUMPTIONS
    );
    expect(undercut.activeDefects.some((d) => d.id === 'undercut')).toBe(true);

    const hicc = evaluateWelding(
      { processId: 'SMAW', voltageV: 22, currentA: 110, travelSpeedMmMin: 200, preheatC: 15, moistureRisk: true, slagTrapRisk: false },
      'A516_70', 22, 200, DEFAULT_COST_ASSUMPTIONS
    );
    expect(hicc.activeDefects.some((d) => d.id === 'cold_crack')).toBe(true);
    expect(hicc.activeDefects.some((d) => d.id === 'porosity')).toBe(true);

    const slag = evaluateWelding(
      { processId: 'SMAW', voltageV: 24, currentA: 140, travelSpeedMmMin: 120, preheatC: 75, moistureRisk: false, slagTrapRisk: true },
      'A36', 12, 200, DEFAULT_COST_ASSUMPTIONS
    );
    expect(slag.activeDefects.some((d) => d.id === 'slag_inclusion')).toBe(true);

    // Apply Fix clears all defects
    const safeParams = computeSafeFixParams('SMAW', hicc.ceIiwPct, 22);
    const fixed = evaluateWelding(safeParams, 'A516_70', 22, 200, DEFAULT_COST_ASSUMPTIONS);
    expect(fixed.activeDefects.length).toBe(0);
    expect(fixed.wpsStatus).toBe('PASS');
    expect(fixed.preheatOk).toBe(true);
  });

  it('prevents slag inclusion on flux-free GTAW and returns explanatory guard note', () => {
    const gtawSlag = evaluateWelding(
      { processId: 'GTAW', voltageV: 14, currentA: 145, travelSpeedMmMin: 75, preheatC: 60, moistureRisk: false, slagTrapRisk: true },
      'A36', 10, 180, DEFAULT_COST_ASSUMPTIONS
    );
    expect(gtawSlag.activeDefects.some((d) => d.id === 'slag_inclusion')).toBe(false);
    expect(gtawSlag.gtawSlagGuardNoteAr).toContain('Slag-free');
  });

  it('links thickness to Single-V vs Double-V bevel preparation', () => {
    expect(computeBevelAndPasses(12).grooveType).toBe('Single-V 60°');
    expect(computeBevelAndPasses(20).grooveType).toBe('Double-V 60°');
    expect(computeBevelAndPasses(20).backGougeRequired).toBe(true);
  });
});

describe('NDT Gates, Hydrotest Interlock, Live Cost & Story Engine', () => {
  it('assigns SAW only to 2G girth seams and SMAW/FCAW to 3G vertical seams', () => {
    const sizing = computeApi650Sizing(DEFAULT_TANK_INPUTS);
    const welding = evaluateWelding(
      { processId: 'SAW', voltageV: 30, currentA: 520, travelSpeedMmMin: 400, preheatC: 75, moistureRisk: false, slagTrapRisk: false },
      DEFAULT_TANK_INPUTS.steelGradeId, 10, sizing.totalWeldLengthM, DEFAULT_COST_ASSUMPTIONS
    );
    const welds = generateInitialWeldRegistry(DEFAULT_TANK_INPUTS, sizing, welding);
    expect(welds.filter((w) => w.family === 'shell_vertical').every((w) => w.processId !== 'SAW')).toBe(true);
    expect(welds.filter((w) => w.family === 'shell_girth').every((w) => w.processId === 'SAW')).toBe(true);
  });

  it('locks Hydrotest Gate on critical RT reject and computes positive CoPQ delta', () => {
    const sizing = computeApi650Sizing(DEFAULT_TANK_INPUTS);
    const welding = evaluateWelding(
      { processId: 'SAW', voltageV: 30, currentA: 520, travelSpeedMmMin: 400, preheatC: 75, moistureRisk: false, slagTrapRisk: false },
      DEFAULT_TANK_INPUTS.steelGradeId, 10, sizing.totalWeldLengthM, DEFAULT_COST_ASSUMPTIONS
    );
    const weldsOk = generateInitialWeldRegistry(DEFAULT_TANK_INPUTS, sizing, welding);
    const evalOk = evaluateNdtAndKpis(weldsOk);
    expect(evalOk.kpis.hydrotestGate.status).toBe('READY');

    const weldsFail = generateInitialWeldRegistry(DEFAULT_TANK_INPUTS, sizing, welding, undefined, 'G-C1C2-T1');
    const evalFail = evaluateNdtAndKpis(weldsFail);
    expect(evalFail.kpis.hydrotestGate.status).toBe('HOLD');
    expect(evalFail.kpis.hydrotestGate.stamp).toBe('REJECTED');

    const baseCost = computeTankCost(DEFAULT_TANK_INPUTS, sizing, welding, evalOk.kpis, DEFAULT_COST_ASSUMPTIONS);
    const failCost = computeTankCost(DEFAULT_TANK_INPUTS, sizing, welding, evalFail.kpis, DEFAULT_COST_ASSUMPTIONS, baseCost.totalUsd);
    expect(failCost.copqRepairUsd).toBeGreaterThan(baseCost.copqRepairUsd);
    expect(failCost.deltaUsd).toBeGreaterThan(0);

    const keroCost = computeTankCost(
      { ...DEFAULT_TANK_INPUTS, productId: 'kerosene' },
      sizing,
      welding,
      evalOk.kpis,
      DEFAULT_COST_ASSUMPTIONS,
      baseCost.totalUsd
    );
    expect(keroCost.totalUsd).toBeLessThan(baseCost.totalUsd);

    const story = generatePlainLanguageStory(sizing, computeFrangibleRoof(DEFAULT_TANK_INPUTS, sizing), welding, evalFail.kpis);
    expect(story.severity).toBe('alarm');
  });

  it('guards against zero, negative, NaN, and Infinity inputs', () => {
    const badSizing = computeApi650Sizing({
      ...DEFAULT_TANK_INPUTS,
      diameterM: Number.NaN,
      shellHeightM: -5,
      maxLiquidHeightM: Number.POSITIVE_INFINITY,
      specificGravity: 0,
      roofSlopeRatio: 0,
    });
    expect(Number.isFinite(badSizing.shellWeightN)).toBe(true);
    expect(badSizing.courses.every((c) => Number.isFinite(c.tdMm) && c.tdMm >= 0)).toBe(true);

    const badHi = computeHeatInput('SAW', Number.NaN, 0, 0);
    expect(Number.isFinite(badHi.hiEffKjMm)).toBe(true);
    expect(Number.isFinite(badHi.hiNomKjMm)).toBe(true);
  });
});
