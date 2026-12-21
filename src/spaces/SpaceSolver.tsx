import React from 'react';
import { RotateCcw } from 'lucide-react';
import { STEEL_GRADES, TOP_ANGLES } from '../data/catalog';
import type { CorePhysicsResult, EconRates, TankInputs, TopAngleId } from '../data/types';
import { fmtUsd } from '../engine/physicsEngine';
import { HydrostaticProfileSvg } from '../components/HydrostaticProfileSvg';

export const SpaceSolver: React.FC<{
  inputs: TankInputs;
  econ: EconRates;
  calc: CorePhysicsResult;
  onPatchInputs: (p: Partial<TankInputs>) => void;
  onPatchEcon: (p: Partial<EconRates>) => void;
  onResetDefaults: () => void;
  onInspect: (key: string) => void;
}> = ({ inputs, econ, calc, onPatchInputs, onPatchEcon, onResetDefaults, onInspect }) => {
  return (
    <section aria-label="API 650 Structural and Welding Solver" className="deck-stack">
      <div className="space-header">
        <div className="space-title-group">
          <div className="eyebrow">03 · Parametric Structural Sizing &amp; Economics</div>
          <h2>API 650 1-Foot Method, Frangible Roof &amp; Live CoPQ Solver</h2>
          <div className="space-sub">
            All course thicknesses, hydrostatic stresses, welding heat input, and market unit costs recalculate instantaneously
          </div>
        </div>
        <button type="button" className="btn-sm" onClick={onResetDefaults}>
          <RotateCcw size={13} /> Reset Baseline
        </button>
      </div>

      {/* Parametric Tank Inputs */}
      <div className="surface-card">
        <div className="surface-head">
          <div>
            <div className="eyebrow">Editable Design Assumptions (design_assumption)</div>
            <h3 style={{ marginTop: '0.18rem' }}>Tank Geometry, Roof Joint &amp; Operating Inputs</h3>
          </div>
        </div>
        <div className="input-grid">
          <label className="field-lbl">
            <span>Diameter D <em>4–68 m</em></span>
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
            <span>Shell Height H <em>4.8–21.6 m</em></span>
            <input
              type="number"
              min={4.8}
              max={21.6}
              step={1.2}
              value={inputs.H}
              onChange={(e) => {
                const nh = Number(e.target.value);
                onPatchInputs({ H: nh, H_liq: Math.min(inputs.H_liq, nh - 0.3) });
              }}
            />
          </label>
          <label className="field-lbl">
            <span>Course Height h_c <em>1.0–4.0 m</em></span>
            <input
              type="number"
              min={1}
              max={4}
              step={0.2}
              value={inputs.courseHeight}
              onChange={(e) => onPatchInputs({ courseHeight: Number(e.target.value) })}
            />
          </label>
          <label className="field-lbl">
            <span>Liquid Level H_liq <em>m</em></span>
            <input
              type="number"
              min={1.5}
              max={inputs.H - 0.3}
              step={0.2}
              value={inputs.H_liq}
              onChange={(e) => onPatchInputs({ H_liq: Number(e.target.value) })}
            />
          </label>
          <label className="field-lbl">
            <span>Specific Gravity G <em>0.72–1.05</em></span>
            <input
              type="number"
              min={0.72}
              max={1.05}
              step={0.01}
              value={inputs.G}
              onChange={(e) => onPatchInputs({ G: Number(e.target.value) })}
            />
          </label>
          <label className="field-lbl">
            <span>Corrosion CA <em>0–4 mm</em></span>
            <input
              type="number"
              min={0}
              max={4}
              step={0.5}
              value={inputs.CA}
              onChange={(e) => onPatchInputs({ CA: Number(e.target.value) })}
            />
          </label>
          <label className="field-lbl">
            <span>Shell Steel Grade <em>API 650</em></span>
            <select
              value={inputs.steelGradeId}
              onChange={(e) =>
                onPatchInputs({ steelGradeId: e.target.value as TankInputs['steelGradeId'] })
              }
            >
              {STEEL_GRADES.map((g) => (
                <option key={g.id} value={g.id}>
                  {g.name} (S_d {g.sd} / S_t {g.st})
                </option>
              ))}
            </select>
          </label>
          <label className="field-lbl">
            <span>Top Curb Angle <em>Sec. 5.1.5.9</em></span>
            <select
              value={inputs.topAngleId}
              onChange={(e) => onPatchInputs({ topAngleId: e.target.value as TopAngleId })}
            >
              {Object.values(TOP_ANGLES).map((a) => (
                <option key={a.id} value={a.id}>
                  {a.label} ({a.areaMm2} mm²)
                </option>
              ))}
            </select>
          </label>
          <label className="field-lbl">
            <span>Roof Slope tan(θ) <em>&lt;= 0.167</em></span>
            <input
              type="number"
              min={0.031}
              max={0.333}
              step={0.01}
              value={Number(inputs.roofSlope.toFixed(4))}
              onChange={(e) => onPatchInputs({ roofSlope: Number(e.target.value) })}
            />
          </label>
          <label className="field-lbl">
            <span>Roof Fillet Weld <em>&lt;= 5 mm</em></span>
            <input
              type="number"
              min={2}
              max={16}
              step={1}
              value={inputs.wRoofMm}
              onChange={(e) => onPatchInputs({ wRoofMm: Number(e.target.value) })}
            />
          </label>
        </div>
      </div>

      {/* Hydrostatic Pressure & Shell Thickness Step-Down Visual + Frangible Check */}
      <div className="two-col">
        <HydrostaticProfileSvg calc={calc} />

        <div className="surface-card">
          <div className="surface-head">
            <div>
              <div className="eyebrow">API 650 Sec. 5.10.2.6 &amp; Fig. F-2</div>
              <h3 style={{ marginTop: '0.18rem' }}>Frangible Roof-to-Shell Verification</h3>
            </div>
            <span className={`status-pill ${calc.frangible.isFrangible ? 'ok' : 'warn'}`}>
              {calc.frangible.isFrangible ? 'FRANGIBLE PASS' : 'API 2000 REQ'}
            </span>
          </div>
          <table className="data-table">
            <tbody>
              <tr>
                <td>Shell Weight W_shell (UG-01 Newtons)</td>
                <td className="num">{calc.frangible.W_shell_N.toLocaleString()} N</td>
              </tr>
              <tr>
                <td>Max Allowable Compression Area A_max</td>
                <td className="num"><strong>{calc.frangible.A_max.toFixed(1)} mm²</strong></td>
              </tr>
              <tr>
                <td>Actual Participating Area A_actual</td>
                <td className="num"><strong>{calc.frangible.A_actual.toFixed(1)} mm²</strong></td>
              </tr>
              <tr>
                <td>Safety Margin Ratio (A_max / A_actual)</td>
                <td className="num">{calc.frangible.marginRatio.toFixed(2)}×</td>
              </tr>
              <tr>
                <td>Slope (&lt;= 1/6) &amp; Roof Fillet (&lt;= 5 mm)</td>
                <td className="num">
                  {calc.frangible.frangibleSlopeOk && calc.frangible.frangibleWeldOk ? 'PASS' : 'FAIL'}
                </td>
              </tr>
            </tbody>
          </table>
          <p className="hint-text">
            {calc.frangible.ifrExemptionNote
              ? 'Annex H.5.2.2 Note: Jet A-1 tank includes IFR perimeter vents preventing explosive vapor overpressure; Frangible check shown as structural verification.'
              : 'Conservative approximation: W_shell excludes roof framing weight.'}
          </p>
        </div>
      </div>

      {/* Ring-by-Ring Course Table */}
      <div className="surface-card">
        <div className="surface-head">
          <div>
            <div className="eyebrow">API 650 Sec. 5.6.3.2 (1-Foot Method — No E Factor)</div>
            <h3 style={{ marginTop: '0.18rem' }}>Ring-by-Ring Plate Schedule &amp; Hydrostatic Profile</h3>
          </div>
          <button
            type="button"
            className="btn-sm btn-subtle"
            onClick={() => onInspect('shell_sizing')}
          >
            Inspect Equations ⓘ
          </button>
        </div>
        <div className="table-scroll">
          <table className="data-table">
            <thead>
              <tr>
                <th>Course</th>
                <th className="num">z_bot (m)</th>
                <th className="num">H_eff (m)</th>
                <th className="num">t_d (mm)</th>
                <th className="num">t_t (mm)</th>
                <th className="num">t_nom (mm)</th>
                <th>Governing</th>
                <th className="num">P(z) (kPa)</th>
                <th className="num">Hoop (MPa)</th>
                <th className="num">Mass (t)</th>
              </tr>
            </thead>
            <tbody>
              {calc.courses.map((cr) => (
                <tr key={cr.i}>
                  <td><strong>Course {cr.i}</strong></td>
                  <td className="num">{cr.zBot.toFixed(2)}</td>
                  <td className="num">{cr.hEff.toFixed(2)}</td>
                  <td className="num">{cr.tD.toFixed(2)}</td>
                  <td className="num">{cr.tT.toFixed(2)}</td>
                  <td className="num" style={{ color: 'var(--copper-bright)', fontWeight: 700 }}>
                    {cr.tNom}
                  </td>
                  <td style={{ color: 'var(--ink-dim)' }}>{cr.governing}</td>
                  <td className="num">{cr.pKpa.toFixed(1)}</td>
                  <td className="num">{cr.hoopStressMpa.toFixed(1)}</td>
                  <td className="num">{(cr.massKg / 1000).toFixed(2)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      {/* Live Cost & CoPQ Breakdown + Editable Unit Rates */}
      <div className="two-col">
        <div className="surface-card">
          <div className="surface-head">
            <div>
              <div className="eyebrow">Editable Market Unit Rates (economic_assumption)</div>
              <h3 style={{ marginTop: '0.18rem' }}>CAPEX &amp; CoPQ Rate Card</h3>
            </div>
          </div>
          <div className="input-grid">
            <label className="field-lbl">
              <span>Steel Plate <em>$/t</em></span>
              <input
                type="number"
                step={20}
                value={econ.steelUsdPerTonne}
                onChange={(e) => onPatchEcon({ steelUsdPerTonne: Number(e.target.value) })}
              />
            </label>
            <label className="field-lbl">
              <span>Fabrication <em>$/t</em></span>
              <input
                type="number"
                step={25}
                value={econ.fabricationUsdPerTonne}
                onChange={(e) => onPatchEcon({ fabricationUsdPerTonne: Number(e.target.value) })}
              />
            </label>
            <label className="field-lbl">
              <span>Welder Labor <em>$/hr</em></span>
              <input
                type="number"
                step={2}
                value={econ.laborUsdPerHr}
                onChange={(e) => onPatchEcon({ laborUsdPerHr: Number(e.target.value) })}
              />
            </label>
            <label className="field-lbl">
              <span>RT Shot <em>$/shot</em></span>
              <input
                type="number"
                step={5}
                value={econ.rtShotUsd}
                onChange={(e) => onPatchEcon({ rtShotUsd: Number(e.target.value) })}
              />
            </label>
            <label className="field-lbl">
              <span>IFR Package <em>$/m²</em></span>
              <input
                type="number"
                step={5}
                value={econ.ifrUsdPerM2}
                onChange={(e) => onPatchEcon({ ifrUsdPerM2: Number(e.target.value) })}
              />
            </label>
            <label className="field-lbl">
              <span>Delay Cost <em>$/cycle</em></span>
              <input
                type="number"
                step={100}
                value={econ.delayUsdPerCycle}
                onChange={(e) => onPatchEcon({ delayUsdPerCycle: Number(e.target.value) })}
              />
            </label>
          </div>
        </div>

        <div className="surface-card">
          <div className="surface-head">
            <div>
              <div className="eyebrow">Live Economic Summary</div>
              <h3 style={{ marginTop: '0.18rem' }}>Total Project Cost &amp; CoPQ Impact</h3>
            </div>
            <strong className="mono" style={{ fontSize: '1.1rem', color: 'var(--copper-bright)' }}>
              {fmtUsd(calc.cost.totalUsd)}
            </strong>
          </div>
          <table className="data-table">
            <tbody>
              <tr>
                <td>Carbon Steel Plates ({calc.grade.name})</td>
                <td className="num">{fmtUsd(calc.cost.steelUsd)}</td>
              </tr>
              <tr>
                <td>Shop Fabrication &amp; Field Erection</td>
                <td className="num">{fmtUsd(calc.cost.fabricationUsd)}</td>
              </tr>
              <tr>
                <td>Product Package (IFR + EI 1541 + Sump)</td>
                <td className="num">{fmtUsd(calc.cost.productPackageUsd)}</td>
              </tr>
              <tr>
                <td>Welding Consumables + Welder Labor</td>
                <td className="num">
                  {fmtUsd(calc.cost.weldingConsumablesUsd + calc.cost.weldingLaborUsd)}
                </td>
              </tr>
              <tr>
                <td>Baseline NDT Program ({calc.cost.rtShotsBase} RT shots)</td>
                <td className="num">{fmtUsd(calc.cost.ndtInspectionUsd)}</td>
              </tr>
              <tr>
                <td style={{ color: calc.cost.copqRepairUsd > 0 ? 'var(--bad)' : 'var(--good)', fontWeight: 650 }}>
                  Cost of Poor Quality (CoPQ · {calc.cost.repairCycles} cycles)
                </td>
                <td
                  className="num"
                  style={{ color: calc.cost.copqRepairUsd > 0 ? 'var(--bad)' : 'var(--good)', fontWeight: 700 }}
                >
                  {fmtUsd(calc.cost.copqRepairUsd)} ({calc.cost.estimatedDelayDays} d)
                </td>
              </tr>
            </tbody>
          </table>
        </div>
      </div>
    </section>
  );
};
