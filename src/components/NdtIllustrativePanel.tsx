import React, { useState } from 'react';
import type { CorePhysicsResult } from '../data/types';

export const NdtIllustrativePanel: React.FC<{ calc: CorePhysicsResult }> = ({ calc }) => {
  const [mode, setMode] = useState<'RT' | 'UT' | 'MT'>('RT');
  const hasDefect = calc.activeDefects.length > 0;

  return (
    <div className="surface-card">
      <div className="surface-head">
        <div>
          <div className="eyebrow">Illustrative Educational Simulation (Not Field Readings)</div>
          <h3 style={{ marginTop: '0.18rem' }}>API 650 Sec. 8 NDT Signal Preview (RT / UT / MT)</h3>
        </div>
        <div style={{ display: 'flex', gap: '0.35rem' }}>
          {(['RT', 'UT', 'MT'] as const).map((m) => (
            <button
              key={m}
              type="button"
              className={`btn-sm ${mode === m ? 'btn-primary' : 'btn-subtle'}`}
              onClick={() => setMode(m)}
            >
              {m === 'RT' ? 'RT Film' : m === 'UT' ? 'UT A-Scan' : 'MT Yoke'}
            </button>
          ))}
        </div>
      </div>

      {mode === 'RT' && (
        <svg
          viewBox="0 0 560 155"
          style={{
            width: '100%',
            height: '155px',
            borderRadius: '10px',
            background: '#090c10',
            border: '1px solid var(--border)',
          }}
        >
          <rect x={0} y={0} width={560} height={155} fill="#10151c" />
          <rect x={20} y={48} width={520} height={56} fill="#2a3441" rx={4} />
          <text x={28} y={24} fill="#94a3b8" fontSize={10} fontFamily="monospace">
            SPOT RT FILM · API 650 SEC. 8.1 · IQI 2-2T · DENSITY 2.6
          </text>
          {/* IQI Wire markers */}
          {[470, 480, 490, 500, 510].map((x, idx) => (
            <line key={idx} x1={x} y1={56} x2={x} y2={96} stroke="#94a3b8" strokeOpacity={0.35} strokeWidth={1.1} />
          ))}
          {calc.defects.porosity &&
            [150, 172, 190, 214, 232, 255].map((x, idx) => (
              <circle
                key={idx}
                cx={x}
                cy={70 + (idx % 2) * 14}
                r={4.5}
                fill="#05070a"
                stroke="#f43f5e"
                strokeWidth={1.2}
              />
            ))}
          {calc.defects.slag_inclusion && (
            <path
              d="M 295 68 L 348 64 L 356 79 L 302 84 Z"
              fill="#05070a"
              stroke="#f59e0b"
              strokeWidth={1.3}
            />
          )}
          {calc.defects.undercut && (
            <line x1={80} y1={50} x2={260} y2={50} stroke="#f43f5e" strokeWidth={2.6} strokeDasharray="10 4" />
          )}
          {calc.defects.cold_crack && (
            <polyline
              points="370,62 385,73 398,66 416,82 430,76"
              fill="none"
              stroke="#f43f5e"
              strokeWidth={2}
            />
          )}
          {calc.defects.lack_of_fusion && (
            <line x1={120} y1={96} x2={240} y2={96} stroke="#fb7185" strokeWidth={2.2} />
          )}
          <text
            x={28}
            y={136}
            fill={hasDefect ? '#fb7185' : '#34d399'}
            fontSize={11}
            fontFamily="monospace"
            fontWeight="bold"
          >
            {hasDefect
              ? `RT REJECT: ${calc.activeDefects.map((d) => d.shortName).join(' + ')} (ASME VIII UW-51)`
              : 'RT FILM CLEAR — NO LINEAR OR ROUNDED INDICATIONS'}
          </text>
        </svg>
      )}

      {mode === 'UT' && (
        <svg
          viewBox="0 0 560 155"
          style={{
            width: '100%',
            height: '155px',
            borderRadius: '10px',
            background: '#081016',
            border: '1px solid var(--border)',
          }}
        >
          {/* Grid */}
          {[40, 80, 120].map((y) => (
            <line key={y} x1={20} y1={y} x2={540} y2={y} stroke="#1e3a4c" strokeWidth={0.8} />
          ))}
          {/* DAC Reject Gate Line */}
          <line x1={20} y1={58} x2={540} y2={58} stroke="#f59e0b" strokeDasharray="6 4" strokeWidth={1.2} />
          <text x={420} y={52} fill="#fbbf24" fontSize={9.5} fontFamily="monospace">
            DAC 80% REJECT GATE
          </text>
          <text x={26} y={20} fill="#7dd3fc" fontSize={10} fontFamily="monospace">
            UT A-SCAN · 4 MHz 60° SHEAR · API 650 SEC. 8.3 / ANNEX U
          </text>
          {/* Baseline + Initial Pulse + Defect Echo + Backwall Echo */}
          <polyline
            points={
              calc.defects.lack_of_fusion || calc.defects.cold_crack || calc.defects.slag_inclusion
                ? '20,124 44,124 52,32 62,124 220,124 236,36 250,124 468,124 478,76 488,124 540,124'
                : '20,124 44,124 52,32 62,124 468,124 478,44 488,124 540,124'
            }
            fill="none"
            stroke={
              calc.defects.lack_of_fusion || calc.defects.cold_crack || calc.defects.slag_inclusion
                ? '#fb7185'
                : '#34d399'
            }
            strokeWidth={2.2}
          />
          <text
            x={26}
            y={144}
            fill={
              calc.defects.lack_of_fusion || calc.defects.cold_crack || calc.defects.slag_inclusion
                ? '#fb7185'
                : '#34d399'
            }
            fontSize={10.5}
            fontFamily="monospace"
            fontWeight="bold"
          >
            {calc.defects.lack_of_fusion || calc.defects.cold_crack || calc.defects.slag_inclusion
              ? 'REFLECTOR > DAC GATE (PLANAR LOF / HICC / SLAG DETECTED)'
              : 'CLEAN BACKWALL ECHO — NO PLANAR REFLECTORS ABOVE DAC'}
          </text>
        </svg>
      )}

      {mode === 'MT' && (
        <svg
          viewBox="0 0 560 155"
          style={{
            width: '100%',
            height: '155px',
            borderRadius: '10px',
            background: '#0c1017',
            border: '1px solid var(--border)',
          }}
        >
          <rect x={20} y={40} width={520} height={74} fill="#313a47" rx={6} />
          <rect x={20} y={64} width={520} height={26} fill="#475569" />
          <text x={28} y={24} fill="#94a3b8" fontSize={10} fontFamily="monospace">
            AC MAGNETIC PARTICLE YOKE (MT) · API 650 SEC. 8.2 (SURFACE / TOE CRACKS)
          </text>
          {calc.defects.cold_crack && (
            <polyline
              points="180,64 205,58 228,65 256,56 286,64"
              fill="none"
              stroke="#f43f5e"
              strokeWidth={3}
            />
          )}
          {calc.defects.undercut && (
            <line x1={310} y1={90} x2={445} y2={90} stroke="#f59e0b" strokeWidth={2.8} />
          )}
          <text
            x={28}
            y={138}
            fill={calc.defects.cold_crack || calc.defects.undercut ? '#fb7185' : '#34d399'}
            fontSize={10.5}
            fontFamily="monospace"
            fontWeight="bold"
          >
            {calc.defects.cold_crack
              ? 'MT REJECT: LINEAR TOE CRACK INDICATION IN CGHAZ (HICC)'
              : calc.defects.undercut
                ? 'MT / VT ADVISORY: WELD TOE UNDERCUT GROOVE'
                : 'MT CLEAR — NO SURFACE-BREAKING LINEAR INDICATIONS'}
          </text>
        </svg>
      )}
    </div>
  );
};
