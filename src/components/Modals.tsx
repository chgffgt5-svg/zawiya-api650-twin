import React, { useState } from 'react';
import {
  CheckCircle2,
  GitCompare,
  Printer,
  ShieldAlert,
  Sparkles,
  X,
} from 'lucide-react';
import {
  DEFENSE_QA,
  DEFENSE_SCENARIOS,
  INSPECT_MAP,
  MODERNIZATION_ROWS,
} from '../data/catalog';
import type {
  CorePhysicsResult,
  DefenseScenario,
  ModernizationDelta,
} from '../data/types';
import { fmtUsd } from '../engine/physicsEngine';

/* ---------- 1. EN 10204 3.1 MTR & ASME IX PQR MODAL ---------- */
export const MtrPqrModal: React.FC<{
  open: boolean;
  calc: CorePhysicsResult;
  onClose: () => void;
}> = ({ open, calc, onClose }) => {
  if (!open) return null;
  const printMtr = () => {
    document.body.classList.add('mtr-print-only');
    window.print();
    setTimeout(() => document.body.classList.remove('mtr-print-only'), 300);
  };

  return (
    <div className="modal-backdrop mtr-backdrop" onClick={onClose}>
      <div className="modal-box mtr-sheet" onClick={(e) => e.stopPropagation()}>
        <div className="surface-head">
          <div>
            <div className="eyebrow">
              EN 10204 3.1 Representative Mill Test Report &amp; ASME IX QW-451 PQR
            </div>
            <h3 style={{ marginTop: '0.2rem' }}>
              {calc.grade.name} · Heat {calc.grade.heatNo} ({calc.grade.pNo})
            </h3>
          </div>
          <div className="no-print" style={{ display: 'flex', gap: '0.45rem' }}>
            <button type="button" className="btn-sm btn-primary" onClick={printMtr}>
              <Printer size={14} /> Print Certificate
            </button>
            <button type="button" className="btn-icon" onClick={onClose}>
              <X size={15} />
            </button>
          </div>
        </div>

        <div className="two-col" style={{ marginTop: '0.8rem' }}>
          <div className="surface-card">
            <div className="eyebrow">ASTM Chemical Heat Analysis (wt%)</div>
            <h3 style={{ margin: '0.2rem 0 0.65rem' }}>
              CE_IIW = {calc.CE_IIW.toFixed(3)}% ({calc.mtrCheck.pass ? 'PASS' : 'FAIL'})
            </h3>
            <table className="data-table">
              <thead>
                <tr>
                  <th>Element</th>
                  <th className="num">Measured</th>
                  <th>ASTM Limit (t={calc.maxTNom}mm)</th>
                  <th>Check</th>
                </tr>
              </thead>
              <tbody>
                {calc.mtrCheck.rows.map((r) => (
                  <tr key={r.el}>
                    <td><strong>{r.el}</strong></td>
                    <td className="num">{r.val.toFixed(3)}%</td>
                    <td className="mono">{r.limitStr}</td>
                    <td style={{ color: r.pass ? 'var(--good)' : 'var(--bad)', fontWeight: 700 }}>
                      {r.pass ? 'PASS' : 'FAIL'}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          <div className="surface-card">
            <div className="eyebrow">ASME BPVC Sec. IX QW-451 PQR Matrix</div>
            <h3 style={{ margin: '0.2rem 0 0.65rem' }}>
              Qualification: {calc.pqrQualified ? 'QUALIFIED' : 'DISQUALIFIED'}
            </h3>
            <table className="data-table">
              <thead>
                <tr>
                  <th>Test</th>
                  <th>Specimens</th>
                  <th>Status</th>
                </tr>
              </thead>
              <tbody>
                {calc.pqrRows.map((row) => (
                  <tr key={row.id}>
                    <td>
                      <strong>{row.test}</strong>
                      <div className="hint-text">{row.clause} · {row.note}</div>
                    </td>
                    <td className="mono" style={{ fontSize: '0.76rem' }}>{row.specimens}</td>
                    <td
                      style={{
                        fontWeight: 700,
                        color:
                          row.status === 'PASS'
                            ? 'var(--good)'
                            : row.status === 'FAIL'
                              ? 'var(--bad)'
                              : 'var(--ink-muted)',
                      }}
                    >
                      {row.status}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      </div>
    </div>
  );
};

/* ---------- 2. MODERNIZATION COMPARE MODAL (1974 vs MODERN API 650) ---------- */
export const CompareModal: React.FC<{
  open: boolean;
  delta: ModernizationDelta;
  onApplyPreset: (id: 'legacy_1974' | 'modern_api650') => void;
  onClose: () => void;
}> = ({ open, delta, onApplyPreset, onClose }) => {
  if (!open) return null;
  return (
    <div className="modal-backdrop" onClick={onClose}>
      <div className="modal-box" onClick={(e) => e.stopPropagation()}>
        <div className="surface-head">
          <div>
            <div className="eyebrow">
              Zawiya Refinery Modernization Proposal · Physics-Computed Deltas
            </div>
            <h3 style={{ marginTop: '0.2rem' }}>
              <GitCompare size={16} /> Legacy 1974 Practice vs. Modern API 650 / ASME IX
            </h3>
          </div>
          <button type="button" className="btn-icon" onClick={onClose}>
            <X size={15} />
          </button>
        </div>

        <div className="metric-strip" style={{ margin: '0.8rem 0 1.1rem' }}>
          <div className="metric-cell">
            <span className="metric-k">Course 1 Plate</span>
            <span className="metric-v">
              {delta.legacy.maxTNom} → {delta.modern.maxTNom} mm
            </span>
            <span className="metric-sub">
              Delta: {delta.maxThicknessDeltaMm > 0 ? '+' : ''}
              {delta.maxThicknessDeltaMm} mm
            </span>
          </div>
          <div className="metric-cell">
            <span className="metric-k">Total Steel Mass</span>
            <span className="metric-v">
              {delta.legacy.totalSteelMassTonnes.toFixed(1)} → {delta.modern.totalSteelMassTonnes.toFixed(1)} t
            </span>
            <span className="metric-sub">
              {delta.steelDeltaTonnes.toFixed(1)} t steel reduction
            </span>
          </div>
          <div className="metric-cell">
            <span className="metric-k">Estimated Arc Hours</span>
            <span className="metric-v">
              {delta.legacy.arcHours.toFixed(0)} → {delta.modern.arcHours.toFixed(0)} hr
            </span>
            <span className="metric-sub">SMAW 1.4 vs SAW 6.5 kg/hr</span>
          </div>
          <div className="metric-cell">
            <span className="metric-k">Total Cost Delta</span>
            <span className="metric-v">{fmtUsd(delta.costDeltaUsd)}</span>
            <span className="metric-sub">
              Modern {fmtUsd(delta.modern.cost.totalUsd)}
            </span>
          </div>
        </div>

        <div className="table-scroll">
          <table className="data-table">
            <thead>
              <tr>
                <th>Domain</th>
                <th>Legacy 1974 (Zawiya Era)</th>
                <th>Modern API 650 / ASME IX</th>
                <th>Code Clause &amp; Engineering Constraint</th>
              </tr>
            </thead>
            <tbody>
              {MODERNIZATION_ROWS.map((r) => (
                <tr key={r.domain}>
                  <td><strong>{r.domain}</strong></td>
                  <td style={{ color: 'var(--ink-dim)' }}>{r.legacy}</td>
                  <td style={{ color: 'var(--ink)' }}>{r.modern}</td>
                  <td>
                    <span className="mono" style={{ color: 'var(--copper-bright)', fontSize: '0.76rem' }}>
                      {r.clause}
                    </span>
                    <div className="hint-text">{r.constraint}</div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>

        <div style={{ display: 'flex', gap: '0.55rem', marginTop: '1rem', justifyContent: 'flex-end', flexWrap: 'wrap' }}>
          <button
            type="button"
            className="btn-subtle"
            onClick={() => {
              onApplyPreset('legacy_1974');
              onClose();
            }}
          >
            Load Legacy 1974 (A283-C + SMAW)
          </button>
          <button
            type="button"
            className="btn-primary"
            onClick={() => {
              onApplyPreset('modern_api650');
              onClose();
            }}
          >
            <CheckCircle2 size={14} /> Apply Modern API 650 (A516 Gr.70 + SAW)
          </button>
        </div>
      </div>
    </div>
  );
};

/* ---------- 3. ON-DEMAND ENGINEERING INSPECT POPOVER ---------- */
export const RefPopover: React.FC<{
  inspectKey: string | null;
  calc: CorePhysicsResult;
  onClose: () => void;
}> = ({ inspectKey, calc, onClose }) => {
  if (!inspectKey) return null;
  const topic = INSPECT_MAP[inspectKey];
  if (!topic) return null;

  return (
    <div className="ref-popover-backdrop" onClick={onClose}>
      <div className="ref-popover" onClick={(e) => e.stopPropagation()}>
        <div className="surface-head" style={{ marginBottom: '0.55rem' }}>
          <div>
            <div className="eyebrow">
              {topic.clause} · [{topic.tag}]
            </div>
            <h3 style={{ marginTop: '0.18rem' }}>{topic.title}</h3>
          </div>
          <button type="button" className="btn-icon" onClick={onClose}>
            <X size={15} />
          </button>
        </div>
        <div className="eq-formula">{topic.formula}</div>
        <p style={{ fontSize: '0.84rem', color: 'var(--ink-dim)', margin: '0.5rem 0' }}>
          {topic.englishBody}
        </p>
        <div
          className="mono"
          style={{
            fontSize: '0.78rem',
            padding: '0.55rem 0.72rem',
            borderRadius: '8px',
            background: 'var(--copper-soft)',
            color: 'var(--copper-bright)',
          }}
        >
          {topic.liveSummary(calc)}
        </div>
      </div>
    </div>
  );
};

/* ---------- 4. HIDDEN DEFENSE SCENARIO & Q&A DRAWER (Shift + D) ---------- */
export const DefenseDrawer: React.FC<{
  open: boolean;
  selectedKey: string | null;
  calc: CorePhysicsResult;
  onSelectKey: (k: string | null) => void;
  onApplyScenario: (sc: DefenseScenario) => void;
  onClose: () => void;
}> = ({ open, selectedKey, calc, onSelectKey, onApplyScenario, onClose }) => {
  const [tab, setTab] = useState<'scenarios' | 'qa'>('scenarios');
  if (!open) return null;

  const topic = selectedKey ? INSPECT_MAP[selectedKey] : null;

  return (
    <aside className="defense-drawer no-print" aria-label="Defense Presenter Drawer">
      <div className="defense-head">
        <div>
          <strong style={{ fontSize: '0.94rem', color: 'var(--copper-bright)' }}>
            درج المناقشة السري (Shift + D)
          </strong>
          <div style={{ fontSize: '0.75rem', color: 'var(--ink-muted)' }}>
            سيناريوهات فورية + إجابات هندسية أمام لجنة المناقشة
          </div>
        </div>
        <button type="button" className="btn-icon" onClick={onClose}>
          <X size={15} />
        </button>
      </div>

      <div className="defense-tabs">
        <button
          type="button"
          className={`btn-sm ${tab === 'scenarios' ? 'btn-primary' : 'btn-subtle'}`}
          onClick={() => setTab('scenarios')}
        >
          <Sparkles size={13} /> 5 سيناريوهات
        </button>
        <button
          type="button"
          className={`btn-sm ${tab === 'qa' ? 'btn-primary' : 'btn-subtle'}`}
          onClick={() => setTab('qa')}
        >
          <ShieldAlert size={13} /> أسئلة اللجنة (Q&amp;A)
        </button>
      </div>

      <div className="defense-body">
        {topic && (
          <div className="defense-block">
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
              <h4>{topic.arabicTitle}</h4>
              <button
                type="button"
                className="btn-icon"
                style={{ width: 22, height: 22, minHeight: 22 }}
                onClick={() => onSelectKey(null)}
              >
                <X size={11} />
              </button>
            </div>
            <p>{topic.arabicBody}</p>
            <div className="ltr-code" style={{ marginTop: '0.45rem' }}>
              {topic.liveSummary(calc)}
            </div>
          </div>
        )}

        {tab === 'scenarios' ? (
          DEFENSE_SCENARIOS.map((sc) => (
            <div key={sc.id} className="defense-block">
              <div className="ltr-code" style={{ marginBottom: '0.35rem', fontWeight: 700, color: 'var(--copper-bright)' }}>
                {sc.title}
              </div>
              <p style={{ fontSize: '0.78rem', color: 'var(--ink-dim)', direction: 'ltr', textAlign: 'left' }}>
                {sc.subtitle}
              </p>
              <button
                type="button"
                className="btn-sm btn-active"
                style={{ marginTop: '0.55rem', width: '100%' }}
                onClick={() => onApplyScenario(sc)}
              >
                تشغيل هذا السيناريو الآن
              </button>
            </div>
          ))
        ) : (
          DEFENSE_QA.map((item, idx) => (
            <details key={idx} className="qa-card" open={idx === 0}>
              <summary>{item.q}</summary>
              <p>{item.a}</p>
            </details>
          ))
        )}
      </div>
    </aside>
  );
};
