import { createContext, useContext } from 'react';
import type { Dispatch } from 'react';
import { DEFENSE_SCENARIOS } from '../data/defenseScenarios.ts';
import { DEFAULT_COST_ASSUMPTIONS } from '../data/economicDefaults.ts';
import { MODERNIZATION_PRESETS } from '../data/modernizationData.ts';
import type { ModernizationPresetId } from '../data/modernizationData.ts';
import { DEFAULT_TANK_INPUTS, PRODUCT_SPECS } from '../data/standardsData.ts';
import type {
  CostAssumptions,
  DeepDiveTopic,
  DerivedTwinState,
  NdtStatus,
  ProductId,
  TankDesignInputs,
  WeldDefectId,
  WeldingParams,
} from '../data/types.ts';
import { DEFAULT_WELDING_PARAMS, WELDING_PROCESSES } from '../data/weldingData.ts';
import { computeApi650Sizing, computeFrangibleRoof } from '../engine/api650Sizing.ts';
import { computeTankCost } from '../engine/costEngine.ts';
import { generateLiveMtr, generatePqrMatrix } from '../engine/mtrPqrEngine.ts';
import { evaluateNdtAndKpis, generateInitialWeldRegistry } from '../engine/ndtGates.ts';
import { generatePlainLanguageStory } from '../engine/storyEngine.ts';
import { computeSafeFixParams, evaluateWelding } from '../engine/weldingPhysics.ts';

export interface TwinStoreState {
  inputs: TankDesignInputs;
  weldingParams: WeldingParams;
  costAssumptions: CostAssumptions;
  baselineTotalUsd: number;
  weldStatusOverrides: Record<string, NdtStatus>;
  forceRejectWeldId: string | null;
  selectedWeldId: string | null;
  activeSpace: 1 | 2 | 3 | 4 | 5;
  activeStage: number;
  activeDeepDiveTopicId: DeepDiveTopic['id'] | null;
  activeModernizationPreset: ModernizationPresetId | 'custom';
  defenseDrawerOpen: boolean;
}

export type TwinAction =
  | { type: 'SET_PRODUCT'; productId: ProductId }
  | { type: 'UPDATE_INPUTS'; patch: Partial<TankDesignInputs> }
  | { type: 'UPDATE_WELDING_PARAMS'; patch: Partial<WeldingParams> }
  | { type: 'UPDATE_COST_ASSUMPTIONS'; patch: Partial<CostAssumptions> }
  | { type: 'SIMULATE_DEFECT'; defectId: WeldDefectId }
  | { type: 'APPLY_WELDING_FIX' }
  | { type: 'SET_WELD_NDT_STATUS'; weldId: string; status: NdtStatus }
  | { type: 'SELECT_WELD'; weldId: string | null }
  | { type: 'SET_ACTIVE_SPACE'; space: 1 | 2 | 3 | 4 | 5 }
  | { type: 'SET_ACTIVE_STAGE'; stage: number }
  | { type: 'OPEN_DEEP_DIVE'; topicId: DeepDiveTopic['id'] | null }
  | { type: 'TOGGLE_DEFENSE_DRAWER'; open?: boolean }
  | { type: 'APPLY_DEFENSE_SCENARIO'; scenarioId: string }
  | { type: 'APPLY_MODERNIZATION_PRESET'; presetId: ModernizationPresetId }
  | { type: 'SET_CURRENT_AS_BASELINE' }
  | { type: 'RESET_TO_BASELINE' };

/**
 * Single Source of Truth derivation pipeline.
 * Runs all pure engine calculations deterministically with zero side effects.
 */
export function deriveTwinState(state: TwinStoreState): DerivedTwinState {
  const sizing = computeApi650Sizing(state.inputs);
  const frangible = computeFrangibleRoof(state.inputs, sizing);
  const welding = evaluateWelding(
    state.weldingParams,
    state.inputs.steelGradeId,
    sizing.maxCourseThicknessMm,
    sizing.totalWeldLengthM,
    state.costAssumptions
  );
  const mtr = generateLiveMtr(
    state.inputs.steelGradeId,
    sizing.maxCourseThicknessMm,
    state.weldingParams.customChemistry
  );
  const welds = generateInitialWeldRegistry(
    state.inputs,
    sizing,
    welding,
    state.weldStatusOverrides,
    state.forceRejectWeldId
  );
  const { ndtSummary, kpis } = evaluateNdtAndKpis(welds);
  const pqr = generatePqrMatrix(
    state.inputs.steelGradeId,
    sizing.maxCourseThicknessMm,
    welding,
    kpis.hydrotestGate.status === 'READY',
    mtr.allChemistryPass
  );
  const cost = computeTankCost(
    state.inputs,
    sizing,
    welding,
    kpis,
    state.costAssumptions,
    state.baselineTotalUsd
  );
  const story = generatePlainLanguageStory(sizing, frangible, welding, kpis);

  return {
    inputs: state.inputs,
    sizing,
    frangible,
    mtr,
    pqr,
    welding,
    welds,
    ndtSummary,
    kpis,
    cost,
    story,
  };
}

export function createInitialTwinState(): TwinStoreState {
  const baseState: TwinStoreState = {
    inputs: { ...DEFAULT_TANK_INPUTS },
    weldingParams: { ...DEFAULT_WELDING_PARAMS },
    costAssumptions: { ...DEFAULT_COST_ASSUMPTIONS },
    baselineTotalUsd: 0,
    weldStatusOverrides: {},
    forceRejectWeldId: null,
    selectedWeldId: null,
    activeSpace: 1,
    activeStage: 6,
    activeDeepDiveTopicId: null,
    activeModernizationPreset: 'custom',
    defenseDrawerOpen: false,
  };
  const derived = deriveTwinState(baseState);
  return {
    ...baseState,
    baselineTotalUsd: derived.cost.totalUsd,
  };
}

function clampStage(stage: number): number {
  if (!Number.isFinite(stage)) return 1;
  return Math.max(1, Math.min(7, Math.round(stage)));
}

export function twinReducer(state: TwinStoreState, action: TwinAction): TwinStoreState {
  switch (action.type) {
    case 'SET_PRODUCT': {
      const spec = PRODUCT_SPECS[action.productId];
      if (!spec) return state;
      return {
        ...state,
        inputs: {
          ...state.inputs,
          productId: action.productId,
          specificGravity: spec.defaultSpecificGravity,
        },
      };
    }

    case 'UPDATE_INPUTS':
      return {
        ...state,
        inputs: { ...state.inputs, ...action.patch },
        activeModernizationPreset: 'custom',
      };

    case 'UPDATE_WELDING_PARAMS':
      return {
        ...state,
        weldingParams: { ...state.weldingParams, ...action.patch },
        activeModernizationPreset: 'custom',
      };

    case 'UPDATE_COST_ASSUMPTIONS':
      return {
        ...state,
        costAssumptions: { ...state.costAssumptions, ...action.patch },
      };

    case 'SIMULATE_DEFECT': {
      const proc = WELDING_PROCESSES[state.weldingParams.processId] ?? WELDING_PROCESSES.SAW;
      if (action.defectId === 'lack_of_fusion') {
        return {
          ...state,
          weldingParams: {
            ...state.weldingParams,
            voltageV: Math.max(12, Math.round(proc.nominalVoltageV * 0.78)),
            currentA: Math.max(60, Math.round(proc.nominalCurrentA * 0.6)),
            travelSpeedMmMin: Math.round(proc.nominalTravelSpeedMmMin * 1.45),
            moistureRisk: false,
            slagTrapRisk: false,
          },
          activeModernizationPreset: 'custom',
        };
      }
      if (action.defectId === 'undercut') {
        return {
          ...state,
          weldingParams: {
            ...state.weldingParams,
            voltageV: Math.round(proc.nominalVoltageV * 1.24),
            currentA: Math.round(proc.nominalCurrentA * 1.25),
            travelSpeedMmMin: Math.max(40, Math.round(proc.nominalTravelSpeedMmMin * 0.72)),
            moistureRisk: false,
            slagTrapRisk: false,
          },
          activeModernizationPreset: 'custom',
        };
      }
      if (action.defectId === 'cold_crack') {
        // Ensure coupled 4-factor HICC risk crosses >= 55 threshold reliably
        return {
          ...state,
          inputs: {
            ...state.inputs,
            steelGradeId: 'A516_70',
          },
          weldingParams: {
            ...state.weldingParams,
            voltageV: Math.max(12, Math.round(proc.nominalVoltageV * 0.85)),
            currentA: Math.max(60, Math.round(proc.nominalCurrentA * 0.72)),
            travelSpeedMmMin: Math.round(proc.nominalTravelSpeedMmMin * 1.35),
            preheatC: 15,
            moistureRisk: true,
            slagTrapRisk: false,
            customChemistry: { C: 0.25, Mn: 1.18 },
          },
          activeModernizationPreset: 'custom',
        };
      }
      if (action.defectId === 'porosity') {
        return {
          ...state,
          weldingParams: {
            ...state.weldingParams,
            voltageV: proc.nominalVoltageV,
            currentA: proc.nominalCurrentA,
            travelSpeedMmMin: proc.nominalTravelSpeedMmMin,
            preheatC: Math.max(state.weldingParams.preheatC, 75),
            moistureRisk: true,
            slagTrapRisk: false,
            customChemistry: undefined,
          },
          activeModernizationPreset: 'custom',
        };
      }
      // slag_inclusion: respect GTAW slag-free rule by auto-switching to SMAW
      const slagProc = proc.producesSlag ? proc : WELDING_PROCESSES.SMAW;
      return {
        ...state,
        weldingParams: {
          processId: slagProc.id,
          voltageV: slagProc.nominalVoltageV,
          currentA: slagProc.nominalCurrentA,
          travelSpeedMmMin: slagProc.nominalTravelSpeedMmMin,
          preheatC: Math.max(state.weldingParams.preheatC, 75),
          moistureRisk: false,
          slagTrapRisk: true,
          customChemistry: undefined,
        },
        activeModernizationPreset: 'custom',
      };
    }

    case 'APPLY_WELDING_FIX': {
      const sizing = computeApi650Sizing(state.inputs);
      const mtr = generateLiveMtr(state.inputs.steelGradeId, sizing.maxCourseThicknessMm);
      const safeParams = computeSafeFixParams(
        state.weldingParams.processId,
        mtr.ceIiwPct,
        sizing.maxCourseThicknessMm
      );
      const cleanedOverrides: Record<string, NdtStatus> = {};
      for (const [id, st] of Object.entries(state.weldStatusOverrides)) {
        cleanedOverrides[id] = st === 'REJECT' || st === 'REPAIR_REQUIRED' ? 'PASS' : st;
      }
      return {
        ...state,
        weldingParams: {
          ...safeParams,
          customChemistry: undefined,
        },
        weldStatusOverrides: cleanedOverrides,
        forceRejectWeldId: null,
      };
    }

    case 'SET_WELD_NDT_STATUS':
      return {
        ...state,
        weldStatusOverrides: {
          ...state.weldStatusOverrides,
          [action.weldId]: action.status,
        },
        forceRejectWeldId:
          state.forceRejectWeldId === action.weldId && action.status === 'PASS'
            ? null
            : state.forceRejectWeldId,
      };

    case 'SELECT_WELD':
      return { ...state, selectedWeldId: action.weldId };

    case 'SET_ACTIVE_SPACE':
      return { ...state, activeSpace: action.space };

    case 'SET_ACTIVE_STAGE':
      return { ...state, activeStage: clampStage(action.stage) };

    case 'OPEN_DEEP_DIVE':
      return { ...state, activeDeepDiveTopicId: action.topicId };

    case 'TOGGLE_DEFENSE_DRAWER':
      return {
        ...state,
        defenseDrawerOpen:
          action.open !== undefined ? action.open : !state.defenseDrawerOpen,
      };

    case 'APPLY_DEFENSE_SCENARIO': {
      const scenario = DEFENSE_SCENARIOS.find((s) => s.id === action.scenarioId);
      if (!scenario) return state;
      return {
        ...state,
        inputs: { ...state.inputs, ...scenario.inputsPatch },
        weldingParams: {
          ...state.weldingParams,
          ...scenario.weldingPatch,
          customChemistry: undefined,
        },
        weldStatusOverrides: {},
        forceRejectWeldId: scenario.forceRejectWeldId ?? null,
        activeSpace: scenario.targetSpace,
        activeStage: clampStage(scenario.targetStage ?? state.activeStage),
        activeModernizationPreset: 'custom',
        defenseDrawerOpen: false,
      };
    }

    case 'APPLY_MODERNIZATION_PRESET': {
      const preset = MODERNIZATION_PRESETS[action.presetId];
      if (!preset) return state;
      return {
        ...state,
        inputs: {
          ...state.inputs,
          steelGradeId: preset.steelGradeId,
        },
        weldingParams: {
          processId: preset.processId,
          voltageV: preset.voltageV,
          currentA: preset.currentA,
          travelSpeedMmMin: preset.travelSpeedMmMin,
          preheatC: preset.preheatC,
          moistureRisk: false,
          slagTrapRisk: false,
          customChemistry: undefined,
        },
        weldStatusOverrides: {},
        forceRejectWeldId: null,
        activeModernizationPreset: action.presetId,
      };
    }

    case 'SET_CURRENT_AS_BASELINE': {
      const current = deriveTwinState(state);
      return {
        ...state,
        baselineTotalUsd: current.cost.totalUsd,
      };
    }

    case 'RESET_TO_BASELINE':
      return createInitialTwinState();

    default:
      return state;
  }
}

export const applyWeldingFixAction = (): TwinAction => ({ type: 'APPLY_WELDING_FIX' });
export const applyModernizationPresetAction = (presetId: ModernizationPresetId): TwinAction => ({
  type: 'APPLY_MODERNIZATION_PRESET',
  presetId,
});
export const resetToBaselineAction = (): TwinAction => ({ type: 'RESET_TO_BASELINE' });

export interface TwinContextValue {
  state: TwinStoreState;
  derived: DerivedTwinState;
  dispatch: Dispatch<TwinAction>;
}

export const TwinContext = createContext<TwinContextValue | null>(null);

export function useTwinStore(): TwinContextValue {
  const ctx = useContext(TwinContext);
  if (!ctx) {
    throw new Error('useTwinStore must be used inside TwinContext.Provider');
  }
  return ctx;
}
