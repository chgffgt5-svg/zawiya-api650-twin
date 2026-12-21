import React from 'react';
import {
  AlertTriangle,
  CheckCircle2,
  FileCheck2,
  Printer,
  ShieldAlert,
} from 'lucide-react';
import {
  HONESTY_DISCLOSURES,
  STANDARDS_REGISTER,
  ZAWIYA_CONTEXT,
} from '../data/catalog';
import type { CorePhysicsResult } from '../data/types';
import { fmtUsd } from '../engine/physicsEngine';

export const SpaceVerdict: React.FC<{
  calc: CorePhysicsResult;
  onExportPdf: () => void;
  onOpenMtr: () => void;
}> = ({ calc, onExportPdf, onOpenMtr }) => {
  const statusTone = calc.hydrotestReady ? (calc.frangible.isFrangible ? 'ok' : 'warn') : 'bad';

  return (
    <section aria-label="Verdict and A4 Engineering Dossier" className="deck-stack">
      <div className="space-header">
        <div className="space-title-group">
          <div className="eyebrow">05 · Executive QA Release &amp; Printable A4 Dossier</div>
          <h2>Hydrotest Release Verdict, Honesty Disclosures &amp; Standards Register</h2>
        </div>
        <div className="no-print" style={{ display: 'flex', gap: '0.45rem', flexWrap: 'wrap' }}>
          <button type="button" className="btn-sm btn-active" onClick={onOpenMtr}>
            <FileCheck2 size={14} /> MTR / PQR Certificate
          </button>
          <button type="button" className="btn-primary btn-sm" onClick={onExportPdf}>
            <Printer size={14} /> Print / Save A4 Report PDF
          </button>
        </div>
      </div>

      {/* Executive Verdict Banner */}
      <div className={`verdict-banner ${statusTone}`}>
        <div style={{ display: 'flex', alignItems: 'center', gap: '0.75rem' }}>
          {statusTone === 'ok' && <CheckCircle2 size={26} color="var(--good)" />}
          {statusTone === 'warn' && <AlertTriangle size={26} color="var(--warn)" />}
          {statusTone === 'bad' && <ShieldAlert size={26} color="var(--bad)" />}
          <div>
            <strong style={{ fontSize: '1.08rem', display: 'block' }}>
              {calc.hydrotestReady
                ? 'APPROVED FOR HYDROTEST (API 650 Sec. 7.3.5 Gate Released)'
                : 'HOLD / REJECTED FOR HYDROTEST (Critical NDT or WPS Non-Conformance)'}
            </strong>
            <span style={{ fontSize: '0.83rem', color: 'var(--ink-dim)' }}>
              {calc.product.name} · D={calc.inputs.D} m × H={calc.inputs.H} m · {calc.grade.name} ·{' '}
              {calc.proc.shortName} (HI_eff={calc.HI_eff.toFixed(2)} kJ/mm) · CoPQ=
              {fmtUsd(calc.cost.copqRepairUsd)}
            </span>
          </div>
        </div>
        <div className="mono" style={{ fontWeight: 750, fontSize: '0.9rem' }}>
          Frangible: {calc.frangible.isFrangible ? 'PASS' : 'API 2000 REQ'}
        </div>
      </div>

      {/* Zawiya Context & Mandatory Honesty Disclosures */}
      <div className="two-col">
        <div className="surface-card">
          <div className="eyebrow">Verified Domain Context (verified_public_fact)</div>
          <h3 style={{ margin: '0.2rem 0 0.75rem' }}>Zawiya Oil Refinery (ARC / NOC, Libya)</h3>
          <table className="data-table">
            <tbody>
              <tr><td>Operator</td><td>{ZAWIYA_CONTEXT.operator}</td></tr>
              <tr><td>Original Design</td><td>{ZAWIYA_CONTEXT.designer}</td></tr>
              <tr><td>Location</td><td>{ZAWIYA_CONTEXT.location}</td></tr>
              <tr><td>Nominal Capacity</td><td>{ZAWIYA_CONTEXT.capacity}</td></tr>
              <tr><td>Primary Feedstock</td><td>{ZAWIYA_CONTEXT.feedstock}</td></tr>
              <tr><td>Governing Codes</td><td>{ZAWIYA_CONTEXT.codes}</td></tr>
            </tbody>
          </table>
        </div>

        <div className="surface-card">
          <div className="eyebrow">Engineering Honesty &amp; Model Boundaries</div>
          <h3 style={{ margin: '0.2rem 0 0.75rem' }}>Mandatory Technical Disclosures</h3>
          <div className="list-divided">
            {HONESTY_DISCLOSURES.map((d) => (
              <div key={d.id} className="list-row" style={{ cursor: 'default' }}>
                <div>
                  <strong style={{ fontSize: '0.84rem', color: 'var(--copper-bright)' }}>
                    {d.title}
                  </strong>
                  <p className="hint-text" style={{ color: 'var(--ink-dim)' }}>
                    {d.text}
                  </p>
                </div>
              </div>
            ))}
          </div>
        </div>
      </div>

      {/* Standards Register */}
      <div className="surface-card">
        <div className="eyebrow">Authoritative Reference Register</div>
        <h3 style={{ margin: '0.2rem 0 0.75rem' }}>
          Governing Codes &amp; Data Source Classifications
        </h3>
        <div className="table-scroll">
          <table className="data-table">
            <thead>
              <tr>
                <th>Standard / Code</th>
                <th>Applied Engineering Scope</th>
              </tr>
            </thead>
            <tbody>
              {STANDARDS_REGISTER.map((s) => (
                <tr key={s.code}>
                  <td><strong>{s.code}</strong></td>
                  <td style={{ color: 'var(--ink-dim)' }}>{s.scope}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </section>
  );
};
