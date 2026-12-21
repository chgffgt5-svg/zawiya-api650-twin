import React, { useState } from 'react';
import { Flame, Wrench } from 'lucide-react';
import { DEFECT_CATALOG } from '../data/catalog';
import type { CorePhysicsResult, DefectId } from '../data/types';
import { NdtIllustrativePanel } from '../components/NdtIllustrativePanel';
import { WeldMacro3D } from '../scene3d/WeldMacro3D';

export const SpaceMacroNdt: React.FC<{
  calc: CorePhysicsResult;
  onInjectDefect: (id: DefectId) => void;
  onApplyFix: () => void;
}> = ({ calc, onInjectDefect, onApplyFix }) => {
  const [thermalOverlay, setThermalOverlay] = useState(false);

  return (
    <section aria-label="Weld Macro Cross-Section and NDT Lab" className="deck-stack">
      <div className="space-header">
        <div className="space-title-group">
          <div className="eyebrow">02 · 3D Metallographic Specimen &amp; API 650 Sec. 8 NDT</div>
          <h2>3D Weld Macro Geometry, HAZ Profile &amp; Defect-to-Fix Lab</h2>
          <div className="space-sub">
            Orbit and zoom the 3D cutaway multi-pass steel specimen — hover over BM, FGHAZ, CGHAZ, FZ, or 3D defects to probe in real time
          </div>
        </div>
        <div style={{ display: 'flex', gap: '0.45rem', flexWrap: 'wrap' }}>
          <button
            type="button"
            className={`btn-sm ${thermalOverlay ? 'btn-active' : 'btn-subtle'}`}
            onClick={() => setThermalOverlay((v) => !v)}
          >
            <Flame size={14} /> Thermal HAZ Map
          </button>
          <button type="button" className="btn-primary btn-sm" onClick={onApplyFix}>
            <Wrench size={14} /> Apply Fix
          </button>
        </div>
      </div>

      <div className="surface-card">
        <WeldMacro3D calc={calc} thermalOverlay={thermalOverlay} />
        <div className="demo-pills">
          <button
            type="button"
            className={`btn-sm ${calc.defects.lack_of_fusion ? 'btn-danger' : 'btn-subtle'}`}
            onClick={() => onInjectDefect('lack_of_fusion')}
          >
            Inject Lack of Fusion
          </button>
          <button
            type="button"
            className={`btn-sm ${calc.defects.cold_crack ? 'btn-danger' : 'btn-subtle'}`}
            onClick={() => onInjectDefect('cold_crack')}
          >
            Inject HICC Cold Crack
          </button>
          <button
            type="button"
            className={`btn-sm ${calc.defects.undercut ? 'btn-danger' : 'btn-subtle'}`}
            onClick={() => onInjectDefect('undercut')}
          >
            Inject Undercut
          </button>
          <button
            type="button"
            className={`btn-sm ${calc.defects.porosity ? 'btn-danger' : 'btn-subtle'}`}
            onClick={() => onInjectDefect('porosity')}
          >
            Inject Gas Porosity
          </button>
          <button
            type="button"
            className={`btn-sm ${calc.defects.slag_inclusion ? 'btn-danger' : 'btn-subtle'}`}
            onClick={() => onInjectDefect('slag_inclusion')}
          >
            Inject Slag Inclusion
          </button>
        </div>
      </div>

      <div className="two-col">
        <NdtIllustrativePanel calc={calc} />
        <div className="surface-card">
          <div className="surface-head">
            <div>
              <div className="eyebrow">Governing Course 1 Bevel Schedule</div>
              <h3 style={{ marginTop: '0.18rem' }}>Joint Prep, Pass Count &amp; Weld Metal Mass</h3>
            </div>
          </div>
          <table className="data-table">
            <tbody>
              <tr>
                <td>Bevel Profile</td>
                <td className="num"><strong>{calc.bevel.type}</strong></td>
              </tr>
              <tr>
                <td>Max Plate Thickness (Course 1)</td>
                <td className="num">{calc.maxTNom} mm</td>
              </tr>
              <tr>
                <td>Root Face / Root Gap / Back-Gouge</td>
                <td className="num">
                  {calc.bevel.rootFace} mm / {calc.bevel.rootGap} mm /{' '}
                  {calc.bevel.backGouge ? 'Required' : 'No'}
                </td>
              </tr>
              <tr>
                <td>Weld Pass Schedule (Root / Fill / Cap)</td>
                <td className="num">
                  {calc.bevel.root} / {calc.bevel.fill} / {calc.bevel.cap} ({calc.bevel.totalPasses}{' '}
                  total)
                </td>
              </tr>
              <tr>
                <td>Effective HAZ Width</td>
                <td className="num">{calc.hazWidthMm.toFixed(2)} mm</td>
              </tr>
              <tr>
                <td>Total Tank Weld Length / Metal Mass</td>
                <td className="num">
                  {calc.totalWeldLengthM.toFixed(0)} m / {calc.weldMetalMassKg.toFixed(0)} kg
                </td>
              </tr>
              <tr>
                <td>Estimated Arc Hours ({calc.proc.shortName})</td>
                <td className="num">
                  {calc.arcHours.toFixed(1)} hr @ {calc.proc.depositionRateKgHr} kg/hr
                </td>
              </tr>
            </tbody>
          </table>
        </div>
      </div>

      <div className="surface-card">
        <div className="surface-head">
          <div>
            <div className="eyebrow">Defect-to-Fix Engineering Loop</div>
            <h3 style={{ marginTop: '0.18rem' }}>
              Five-Defect Status Matrix (Detection, Root Cause &amp; Prevention)
            </h3>
          </div>
        </div>
        <div className="table-scroll">
          <table className="data-table">
            <thead>
              <tr>
                <th>Defect</th>
                <th>Status</th>
                <th>Primary NDT</th>
                <th>API 650 Clause</th>
                <th>Engineering Prevention</th>
              </tr>
            </thead>
            <tbody>
              {Object.values(DEFECT_CATALOG).map((d) => {
                const active = calc.defects[d.id];
                return (
                  <tr key={d.id}>
                    <td><strong>{d.name}</strong></td>
                    <td style={{ color: active ? 'var(--bad)' : 'var(--good)', fontWeight: 700 }}>
                      {active ? 'ACTIVE ALARM' : 'CLEAR'}
                    </td>
                    <td className="mono">{d.primaryNdt}</td>
                    <td className="mono" style={{ color: 'var(--ink-dim)' }}>{d.clause}</td>
                    <td style={{ color: 'var(--ink-dim)' }}>{active ? d.cause : d.prevention}</td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>
    </section>
  );
};
