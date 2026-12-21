import React from 'react';
import type { CorePhysicsResult } from '../data/types';

/**
 * Interactive SVG chart visualizing the API 650 hydrostatic pressure P(z),
 * hoop force N_theta(z), and course-by-course nominal plate thickness step-down.
 */
export const HydrostaticProfileSvg: React.FC<{ calc: CorePhysicsResult }> = ({ calc }) => {
  const maxP = Math.max(10, ...calc.courses.map((c) => c.pKpa));
  const maxT = Math.max(10, calc.maxTNom);
  const W = 560;
  const H = 220;
  const padL = 54;
  const padR = 24;
  const padT = 22;
  const padB = 34;
  const plotW = W - padL - padR;
  const plotH = H - padT - padB;

  const halfW = plotW * 0.46;
  const rightX0 = padL + plotW * 0.54;

  // Hydrostatic pressure triangle points (z=0 at bottom -> z=H_liq at top)
  const zTopFrac = Math.min(1, calc.inputs.H_liq / calc.inputs.H);
  const yBot = padT + plotH;
  const yLiqTop = yBot - zTopFrac * plotH;
  const pMaxX = padL + (calc.courses[0].pKpa / maxP) * halfW;

  return (
    <div className="surface-card">
      <div className="surface-head">
        <div>
          <div className="eyebrow">API 650 Sec. 5.6.3 Visual Profile</div>
          <h3 style={{ marginTop: '0.18rem' }}>
            Hydrostatic Pressure P(z) &amp; Shell Thickness Step-Down
          </h3>
        </div>
        <span className="mono" style={{ fontSize: '0.75rem', color: 'var(--ink-dim)' }}>
          Peak P = {calc.courses[0].pKpa.toFixed(1)} kPa · N_θ = {calc.courses[0].hoopKnM.toFixed(0)} kN/m
        </span>
      </div>

      <svg
        viewBox={`0 0 ${W} ${H}`}
        style={{
          width: '100%',
          height: 'auto',
          borderRadius: '10px',
          background: 'var(--bg-subtle)',
          border: '1px solid var(--border)',
        }}
      >
        {/* Left panel: Hydrostatic pressure profile */}
        <text x={padL} y={14} fill="var(--ink-muted)" fontSize={9.5} fontFamily="monospace">
          HYDROSTATIC PRESSURE P(z) [kPa]
        </text>
        <line x1={padL} y1={padT} x2={padL} y2={yBot} stroke="var(--border-strong)" strokeWidth={1.2} />
        <line x1={padL} y1={yBot} x2={padL + halfW} y2={yBot} stroke="var(--border-strong)" strokeWidth={1.2} />

        {/* Pressure fill polygon */}
        <polygon
          points={`${padL},${yBot} ${pMaxX},${yBot} ${padL},${yLiqTop}`}
          fill="rgba(56, 189, 248, 0.22)"
          stroke="#38bdf8"
          strokeWidth={2}
        />
        {/* H_liq dashed line */}
        <line
          x1={padL}
          y1={yLiqTop}
          x2={padL + halfW}
          y2={yLiqTop}
          stroke="#38bdf8"
          strokeDasharray="4 3"
          strokeWidth={1}
        />
        <text
          x={padL + halfW - 2}
          y={Math.max(padT + 11, yLiqTop - 4)}
          fill="#7dd3fc"
          fontSize={9}
          fontFamily="monospace"
          textAnchor="end"
        >
          H_liq = {calc.inputs.H_liq.toFixed(1)} m
        </text>
        <text x={pMaxX - 4} y={yBot + 14} fill="#7dd3fc" fontSize={9.5} fontFamily="monospace" textAnchor="end">
          {calc.courses[0].pKpa.toFixed(1)} kPa
        </text>
        <text x={padL - 6} y={yBot} fill="var(--ink-muted)" fontSize={9} fontFamily="monospace" textAnchor="end">
          0 m
        </text>
        <text x={padL - 6} y={padT + 6} fill="var(--ink-muted)" fontSize={9} fontFamily="monospace" textAnchor="end">
          {calc.inputs.H.toFixed(1)}m
        </text>

        {/* Right panel: Course-by-course thickness step-down */}
        <text x={rightX0} y={14} fill="var(--ink-muted)" fontSize={9.5} fontFamily="monospace">
          COURSE PLATE THICKNESS t_nom [mm]
        </text>
        <line x1={rightX0} y1={padT} x2={rightX0} y2={yBot} stroke="var(--border-strong)" strokeWidth={1.2} />
        <line x1={rightX0} y1={yBot} x2={W - padR} y2={yBot} stroke="var(--border-strong)" strokeWidth={1.2} />

        {calc.courses.map((cr, idx) => {
          const bandH = plotH / calc.N;
          const yTopC = yBot - (idx + 1) * bandH;
          const barW = Math.max(14, (cr.tNom / maxT) * (W - padR - rightX0 - 44));
          return (
            <g key={cr.i}>
              <rect
                x={rightX0 + 2}
                y={yTopC + 2}
                width={barW}
                height={Math.max(6, bandH - 4)}
                rx={3}
                fill={idx === 0 ? 'var(--copper)' : 'rgba(217, 119, 66, 0.58)'}
              />
              <text
                x={rightX0 + barW + 7}
                y={yTopC + bandH / 2 + 3.5}
                fill="var(--ink)"
                fontSize={9.5}
                fontFamily="monospace"
              >
                C{cr.i}: {cr.tNom}mm
              </text>
            </g>
          );
        })}
      </svg>
    </div>
  );
};
