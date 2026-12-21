import React, { useMemo, useState } from 'react';
import { Crosshair, FileCheck2, Search } from 'lucide-react';
import { STEEL_GRADES } from '../data/catalog';
import type { CorePhysicsResult, SeamStatus, SteelGradeId } from '../data/types';

export const SpacePassport: React.FC<{
  calc: CorePhysicsResult;
  selectedSeamId: string | null;
  onSelectSeamAndInspect3D: (id: string) => void;
  onToggleSeamReject: (id: string, nextStatus: SeamStatus) => void;
  onApplyGrade: (gid: SteelGradeId) => void;
  onOpenMtr: () => void;
}> = ({
  calc,
  selectedSeamId,
  onSelectSeamAndInspect3D,
  onToggleSeamReject,
  onApplyGrade,
  onOpenMtr,
}) => {
  const [statusFilter, setStatusFilter] = useState<'ALL' | 'PASS' | 'REJECT'>('ALL');
  const [query, setQuery] = useState('');

  const filteredSeams = useMemo(() => {
    const q = query.trim().toLowerCase();
    return calc.seams.filter((s) => {
      if (statusFilter !== 'ALL' && s.status !== statusFilter) return false;
      if (!q) return true;
      return (
        s.id.toLowerCase().includes(q) ||
        s.familyLabel.toLowerCase().includes(q) ||
        s.processId.toLowerCase().includes(q) ||
        s.ndt.toLowerCase().includes(q)
      );
    });
  }, [calc.seams, statusFilter, query]);

  return (
    <section aria-label="Digital Weld Passport and Traceability" className="deck-stack">
      <div className="space-header">
        <div className="space-title-group">
          <div className="eyebrow">04 · Bidirectional 3D-Linked Traceability &amp; API 650 Sec. 8 Gates</div>
          <h2>Digital Weld Passport, Seam NDT Ledger &amp; Steel MTR Selector</h2>
          <div className="space-sub">
            Every tank seam is uniquely tagged and linked to the 3D Tank Yard — toggling any critical seam to REJECT immediately locks the Hydrotest Gate
          </div>
        </div>
        <button type="button" className="btn-primary btn-sm" onClick={onOpenMtr}>
          <FileCheck2 size={14} /> Open MTR &amp; PQR Certificate
        </button>
      </div>

      {/* Filter & Instant Search Toolbar */}
      <div className="feature-subbar">
        <div style={{ display: 'flex', gap: '0.4rem', flexWrap: 'wrap' }}>
          {(['ALL', 'PASS', 'REJECT'] as const).map((f) => (
            <button
              key={f}
              type="button"
              className={`btn-sm ${statusFilter === f ? 'btn-active' : 'btn-subtle'}`}
              onClick={() => setStatusFilter(f)}
            >
              {f === 'ALL'
                ? `All Seams (${calc.seams.length})`
                : f === 'PASS'
                  ? `PASS (${calc.seams.filter((s) => s.status === 'PASS').length})`
                  : `REJECT (${calc.seams.filter((s) => s.status === 'REJECT').length})`}
            </button>
          ))}
        </div>

        <div style={{ display: 'flex', alignItems: 'center', gap: '0.45rem', flex: '1 1 240px', maxWidth: 340 }}>
          <Search size={15} color="var(--ink-muted)" />
          <input
            type="search"
            placeholder="Search Weld ID, family, process, NDT..."
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            style={{ width: '100%' }}
          />
        </div>
      </div>

      {/* Weld Passport Ledger Table */}
      <div className="surface-card">
        <div className="table-scroll">
          <table className="data-table">
            <thead>
              <tr>
                <th>Weld ID</th>
                <th>Joint Family</th>
                <th>Process</th>
                <th>Mandatory NDT</th>
                <th>Status</th>
                <th>Finding</th>
                <th>Actions</th>
              </tr>
            </thead>
            <tbody>
              {filteredSeams.map((s) => (
                <tr
                  key={s.id}
                  className={`clickable ${selectedSeamId === s.id ? 'selected' : ''}`}
                >
                  <td className="mono"><strong>{s.id}</strong></td>
                  <td>
                    {s.familyLabel}
                    {s.critical && (
                      <span className="mono" style={{ marginLeft: '0.35rem', fontSize: '0.68rem', color: 'var(--copper-bright)' }}>
                        [CRIT]
                      </span>
                    )}
                  </td>
                  <td className="mono">{s.processId}</td>
                  <td className="mono" style={{ fontSize: '0.78rem', color: 'var(--ink-dim)' }}>
                    {s.ndt}
                  </td>
                  <td
                    style={{
                      fontWeight: 700,
                      color: s.status === 'PASS' ? 'var(--good)' : 'var(--bad)',
                    }}
                  >
                    {s.status}
                  </td>
                  <td style={{ fontSize: '0.79rem', color: 'var(--ink-dim)' }}>{s.reason}</td>
                  <td>
                    <div style={{ display: 'flex', gap: '0.35rem' }}>
                      <button
                        type="button"
                        className="btn-sm btn-subtle"
                        onClick={() => onSelectSeamAndInspect3D(s.id)}
                        title="Focus 3D camera directly on this weld seam"
                      >
                        <Crosshair size={13} /> 3D
                      </button>
                      <button
                        type="button"
                        className={`btn-sm ${s.status === 'PASS' ? 'btn-danger' : 'btn-active'}`}
                        onClick={() => onToggleSeamReject(s.id, s.status === 'PASS' ? 'REJECT' : 'PASS')}
                      >
                        {s.status === 'PASS' ? 'Reject' : 'Clear'}
                      </button>
                    </div>
                  </td>
                </tr>
              ))}
              {filteredSeams.length === 0 && (
                <tr>
                  <td colSpan={7} style={{ textAlign: 'center', color: 'var(--ink-muted)', padding: '1.4rem' }}>
                    No weld seams match "{query}".
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Quick Steel Grade / MTR Heat Switcher */}
      <div className="surface-card">
        <div className="surface-head">
          <div>
            <div className="eyebrow">Representative Mill Heats (representative_mill_heat)</div>
            <h3 style={{ marginTop: '0.18rem' }}>ASTM Plate Grade &amp; EN 10204 3.1 Heat Selection</h3>
          </div>
        </div>
        <div style={{ display: 'flex', flexWrap: 'wrap', gap: '0.5rem' }}>
          {STEEL_GRADES.map((g) => (
            <button
              key={g.id}
              type="button"
              className={`btn-sm ${calc.grade.id === g.id ? 'btn-primary' : 'btn-subtle'}`}
              onClick={() => onApplyGrade(g.id)}
            >
              {g.name} · {g.heatNo} (S_d {g.sd} MPa)
            </button>
          ))}
        </div>
      </div>
    </section>
  );
};
