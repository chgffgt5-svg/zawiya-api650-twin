import { useMemo, useReducer, useState } from 'react';
import {
  TwinContext,
  createInitialTwinState,
  deriveTwinState,
  twinReducer,
} from './state/twinStore.ts';
import { DeepDiveDrawer } from './components/DeepDiveDrawer.tsx';
import { DefenseDrawer } from './components/DefenseDrawer.tsx';
import { HeaderBar } from './components/HeaderBar.tsx';
import { PrintableReport } from './components/PrintableReport.tsx';
import { TelemetryStrip } from './components/TelemetryStrip.tsx';
import { DossierSpace } from './spaces/DossierSpace.tsx';
import { ErectionSpace } from './spaces/ErectionSpace.tsx';
import { NdtQualitySpace } from './spaces/NdtQualitySpace.tsx';
import { SizingSpace } from './spaces/SizingSpace.tsx';
import { WeldingLabSpace } from './spaces/WeldingLabSpace.tsx';

/**
 * Complete 5-Space Zawiya Refinery API 650 & ASME Section IX 3D Digital Twin.
 * Sequence: HeaderBar -> TelemetryStrip + StoryBar -> Spaces 01..05 -> Drawers & A4 Print Report.
 */
export function App() {
  const [state, dispatch] = useReducer(twinReducer, undefined, createInitialTwinState);
  const [costEditorOpen, setCostEditorOpen] = useState<boolean>(false);
  const derived = useMemo(() => deriveTwinState(state), [state]);

  const contextValue = useMemo(
    () => ({ state, derived, dispatch }),
    [state, derived]
  );

  return (
    <TwinContext.Provider value={contextValue}>
      <div className="app-shell">
        <HeaderBar />
        <TelemetryStrip
          costEditorOpen={costEditorOpen}
          onToggleCostEditor={() => setCostEditorOpen((open) => !open)}
        />

        <main style={{ display: 'flex', flexDirection: 'column', gap: '1.65rem' }}>
          <ErectionSpace />
          <SizingSpace
            costEditorOpen={costEditorOpen}
            onToggleCostEditor={() => setCostEditorOpen((open) => !open)}
          />
          <WeldingLabSpace />
          <NdtQualitySpace />
          <DossierSpace />
        </main>

        <DeepDiveDrawer />
        <DefenseDrawer />
      </div>

      <PrintableReport />
    </TwinContext.Provider>
  );
}

