import type { SizingResult } from '../data/types.ts';

interface HydrostaticChartSvgProps {
  sizing: SizingResult;
  shellHeightM: number;
}

/**
 * Compact Dual Engineering SVG:
 * Left = Stepped API 650 shell course nominal thicknesses (t_nom [mm])
 * Right = Linear hydrostatic pressure distribution P(z) [kPa] & max hoop tension N_θ [kN/m].
 */
export function HydrostaticChartSvg({ sizing, shellHeightM }: HydrostaticChartSvgProps) {
  const courses = sizing.courses;
  const maxT = Math.max(10, sizing.maxCourseThicknessMm);
  const bottomPt = sizing.hydrostaticProfile[0];
  const maxP = Math.max(1, bottomPt?.pressureKpa ?? 100);
  const maxHoop = bottomPt?.hoopForceKnPerM ?? 0;

  const plotTop = 26;
  const plotBot = 184;
  const plotH = plotBot - plotTop;
  const safeH = Math.max(1, shellHeightM);

  const toY = (elevM: number) => plotBot - (Math.min(safeH, Math.max(0, elevM)) / safeH) * plotH;

  // Hydrostatic triangle coordinates (right panel x = 310..506)
  const pLeft = 312;
  const pMaxW = 188;
  const liqTopElev = sizing.hydrostaticProfile[sizing.hydrostaticProfile.length - 1]?.elevationM ?? safeH;
  const yLiqTop = toY(liqTopElev);

  return (
    <div className="svg-panel-frame">
      <div className="svg-panel-bar">
        <span className="svg-panel-title">تدرج سماكات الحلقات والضغط الهيدروستاتيكي</span>
        <span className="ltr-num svg-meta-chip">
          P_max = {maxP.toFixed(1)} kPa · N_θ = {maxHoop.toFixed(0)} kN/m
        </span>
      </div>

      <svg
        viewBox="0 0 540 212"
        className="weld-cross-svg"
        role="img"
        aria-label="رسم تدرج سماكات الحلقات والضغط الهيدروستاتيكي على ارتفاع الخزان"
      >
        <rect x="0" y="0" width="540" height="212" fill="#050709" />

        {/* Left Panel: Stepped Shell Courses t_nom [mm] */}
        <text x="132" y="16" textAnchor="middle" fill="#a3adb8" fontSize="10" fontFamily="var(--font-mono)">
          Shell Courses t_nom [mm]
        </text>
        <line x1="48" y1={plotTop} x2="48" y2={plotBot} stroke="rgba(255,255,255,0.22)" />
        <line x1="48" y1={plotBot} x2="236" y2={plotBot} stroke="rgba(255,255,255,0.22)" />

        {courses.map((c) => {
          const y1 = toY(c.topElevationM);
          const y2 = toY(c.bottomElevationM);
          const barH = Math.max(4, y2 - y1 - 2);
          const barW = Math.max(18, (c.tNomMm / maxT) * 168);
          const fillCol =
            c.governingMode === 'design'
              ? 'rgba(16, 185, 129, 0.45)'
              : c.governingMode === 'hydrotest'
                ? 'rgba(56, 189, 248, 0.45)'
                : 'rgba(163, 173, 184, 0.30)';
          const strokeCol =
            c.governingMode === 'design'
              ? '#34d399'
              : c.governingMode === 'hydrotest'
                ? '#38bdf8'
                : '#94a3b8';

          return (
            <g key={c.courseNumber}>
              <rect
                x={49}
                y={y1 + 1}
                width={barW}
                height={barH}
                rx={2}
                fill={fillCol}
                stroke={strokeCol}
                strokeWidth="1"
              />
              <text
                x="42"
                y={y1 + barH * 0.5 + 4}
                textAnchor="end"
                fill="#6c7784"
                fontSize="9.5"
                fontFamily="var(--font-mono)"
              >
                C{c.courseNumber}
              </text>
              <text
                x={49 + barW + 6}
                y={y1 + barH * 0.5 + 4}
                fill="#e2e8f0"
                fontSize="9.5"
                fontFamily="var(--font-mono)"
              >
                {c.tNomMm}mm
              </text>
            </g>
          );
        })}

        {/* Divider */}
        <line x1="274" y1="14" x2="274" y2="198" stroke="rgba(255,255,255,0.08)" strokeDasharray="3 3" />

        {/* Right Panel: Hydrostatic Pressure Triangle P(z) */}
        <text x="406" y="16" textAnchor="middle" fill="#a3adb8" fontSize="10" fontFamily="var(--font-mono)">
          Hydrostatic Pressure P(z) [kPa]
        </text>
        <line x1={pLeft} y1={plotTop} x2={pLeft} y2={plotBot} stroke="rgba(255,255,255,0.22)" />
        <line x1={pLeft} y1={plotBot} x2={pLeft + pMaxW + 10} y2={plotBot} stroke="rgba(255,255,255,0.22)" />

        {/* Liquid level dashed reference */}
        <line
          x1={pLeft}
          y1={yLiqTop}
          x2={pLeft + pMaxW}
          y2={yLiqTop}
          stroke="#38bdf8"
          strokeWidth="1"
          strokeDasharray="4 3"
          opacity="0.7"
        />

        {/* Pressure distribution wedge */}
        <polygon
          points={`${pLeft},${yLiqTop} ${pLeft + pMaxW},${plotBot} ${pLeft},${plotBot}`}
          fill="rgba(56, 189, 248, 0.22)"
          stroke="#38bdf8"
          strokeWidth="1.6"
        />

        {/* Axis labels */}
        <text x={pLeft - 6} y={yLiqTop + 3} textAnchor="end" fill="#38bdf8" fontSize="9" fontFamily="var(--font-mono)">
          {liqTopElev.toFixed(1)}m
        </text>
        <text x={pLeft - 6} y={plotBot + 3} textAnchor="end" fill="#6c7784" fontSize="9" fontFamily="var(--font-mono)">
          0m
        </text>
        <text x={pLeft + pMaxW} y={plotBot + 14} textAnchor="end" fill="#38bdf8" fontSize="9.5" fontFamily="var(--font-mono)">
          {maxP.toFixed(1)} kPa
        </text>
        <text x="132" y="201" textAnchor="middle" fill="#6c7784" fontSize="9" fontFamily="var(--font-mono)">
          Green = Design · Blue = Hydrotest · Gray = Sec. 5.6.1.1 Min
        </text>
      </svg>
    </div>
  );
}
