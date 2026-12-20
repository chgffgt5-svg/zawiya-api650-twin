import type { ActiveDefectInfo, WeldDefectId, WeldingEvaluation } from '../data/types.ts';

interface WeldCrossSectionSvgProps {
  welding: WeldingEvaluation;
  thicknessMm: number;
}

type NdtPreviewMode = 'RT' | 'UT' | 'MT';

function resolveNdtPreviewMode(defects: ActiveDefectInfo[]): {
  mode: NdtPreviewMode;
  primaryDefect: ActiveDefectInfo | null;
} {
  if (defects.length === 0) {
    return { mode: 'RT', primaryDefect: null };
  }
  const primary = defects[0];
  if (primary.id === 'lack_of_fusion' || primary.id === 'cold_crack') {
    return { mode: 'UT', primaryDefect: primary };
  }
  if (primary.id === 'undercut') {
    return { mode: 'MT', primaryDefect: primary };
  }
  return { mode: 'RT', primaryDefect: primary };
}

/**
 * Live Parametric SVG Weld Cross-Section (FZ / HAZ / BM) with Scientific Inferno Thermal Scale
 * + 5 Physical Defect Renderings + Illustrative NDT Detection Preview (RT Film / UT A-Scan / MT).
 */
export function WeldCrossSectionSvg({ welding, thicknessMm }: WeldCrossSectionSvgProps) {
  const { bevel, hazWidthMm, activeDefects, hiEffKjMm } = welding;
  const isDoubleV = bevel.grooveType === 'Double-V 60°';

  const hasDefect = (id: WeldDefectId) => activeDefects.some((d) => d.id === id);
  const hasLof = hasDefect('lack_of_fusion');
  const hasColdCrack = hasDefect('cold_crack');
  const hasUndercut = hasDefect('undercut');
  const hasPorosity = hasDefect('porosity');
  const hasSlag = hasDefect('slag_inclusion');

  // Parametric plate & bevel coordinates inside 560x250 viewBox
  const cx = 280;
  const plateTop = 62;
  const plateH = Math.min(126, Math.max(74, 58 + thicknessMm * 3.1));
  const plateBot = plateTop + plateH;
  const plateMid = (plateTop + plateBot) * 0.5;

  // Bevel opening width scaled smoothly with plate thickness (60° included angle)
  const halfTopOpen = isDoubleV
    ? Math.min(54, Math.max(30, plateH * 0.36))
    : Math.min(72, Math.max(38, plateH * 0.54));
  const halfRoot = 11;

  // HAZ band thickness scaled live with hazWidthMm (proportional to sqrt(HI_eff))
  const hazPx = Math.min(44, Math.max(12, hazWidthMm * 5.2));

  // Build FZ & HAZ polygons for Single-V vs Double-V
  const fzPath = isDoubleV
    ? `M ${cx - halfTopOpen} ${plateTop}
       Q ${cx} ${plateTop - 16} ${cx + halfTopOpen} ${plateTop}
       L ${cx + halfRoot} ${plateMid}
       L ${cx + halfTopOpen} ${plateBot}
       Q ${cx} ${plateBot + 15} ${cx - halfTopOpen} ${plateBot}
       L ${cx - halfRoot} ${plateMid} Z`
    : `M ${cx - halfTopOpen} ${plateTop}
       Q ${cx} ${plateTop - 18} ${cx + halfTopOpen} ${plateTop}
       L ${cx + halfRoot} ${plateBot}
       Q ${cx} ${plateBot + 8} ${cx - halfRoot} ${plateBot} Z`;

  const hazLeftPath = isDoubleV
    ? `M ${cx - halfTopOpen - hazPx} ${plateTop}
       L ${cx - halfTopOpen} ${plateTop}
       L ${cx - halfRoot} ${plateMid}
       L ${cx - halfTopOpen} ${plateBot}
       L ${cx - halfTopOpen - hazPx} ${plateBot}
       L ${cx - halfRoot - hazPx * 0.85} ${plateMid} Z`
    : `M ${cx - halfTopOpen - hazPx} ${plateTop}
       L ${cx - halfTopOpen} ${plateTop}
       L ${cx - halfRoot} ${plateBot}
       L ${cx - halfRoot - hazPx * 0.85} ${plateBot} Z`;

  const hazRightPath = isDoubleV
    ? `M ${cx + halfTopOpen} ${plateTop}
       L ${cx + halfTopOpen + hazPx} ${plateTop}
       L ${cx + halfRoot + hazPx * 0.85} ${plateMid}
       L ${cx + halfTopOpen + hazPx} ${plateBot}
       L ${cx + halfTopOpen} ${plateBot}
       L ${cx + halfRoot} ${plateMid} Z`
    : `M ${cx + halfTopOpen} ${plateTop}
       L ${cx + halfTopOpen + hazPx} ${plateTop}
       L ${cx + halfRoot + hazPx * 0.85} ${plateBot}
       L ${cx + halfRoot} ${plateBot} Z`;

  const leftPlatePath = isDoubleV
    ? `M 38 ${plateTop} L ${cx - halfTopOpen} ${plateTop} L ${cx - halfRoot} ${plateMid} L ${cx - halfTopOpen} ${plateBot} L 38 ${plateBot} Z`
    : `M 38 ${plateTop} L ${cx - halfTopOpen} ${plateTop} L ${cx - halfRoot} ${plateBot} L 38 ${plateBot} Z`;

  const rightPlatePath = isDoubleV
    ? `M ${cx + halfTopOpen} ${plateTop} L 522 ${plateTop} L 522 ${plateBot} L ${cx + halfTopOpen} ${plateBot} L ${cx + halfRoot} ${plateMid} Z`
    : `M ${cx + halfTopOpen} ${plateTop} L 522 ${plateTop} L 522 ${plateBot} L ${cx + halfRoot} ${plateBot} Z`;

  const { mode: ndtMode, primaryDefect } = resolveNdtPreviewMode(activeDefects);

  return (
    <div className="weld-svg-stack">
      {/* 1. Parametric FZ / HAZ / BM Cross-Section (Inferno Scientific Colormap) */}
      <div className="svg-panel-frame">
        <div className="svg-panel-bar">
          <span className="svg-panel-title">
            مقطع وصلة اللحام الحي (<span className="ltr-num">FZ / HAZ / BM</span> · تدرج{' '}
            <span className="ltr-num">Inferno</span>)
          </span>
          <span className="ltr-num svg-meta-chip">
            {bevel.grooveType} · t = {thicknessMm} mm · HAZ ≈ {hazWidthMm.toFixed(1)} mm
          </span>
        </div>

        <svg
          viewBox="0 0 560 246"
          className="weld-cross-svg"
          role="img"
          aria-label="مقطع عرضي تفاعلي لوصلة اللحام يوضح منطقة الانصهار ومنطقة التأثر الحراري والعيوب"
        >
          <defs>
            {/* Scientific Inferno Thermal Gradient for Fusion Zone */}
            <radialGradient id="infernoFzGrad" cx="50%" cy="38%" r="68%">
              <stop offset="0%" stopColor="#fcffa4" />
              <stop offset="34%" stopColor="#fca50a" />
              <stop offset="68%" stopColor="#dd513a" />
              <stop offset="100%" stopColor="#932667" />
            </radialGradient>

            {/* Inferno Thermal Decay for Left/Right HAZ */}
            <linearGradient id="infernoHazLeft" x1="100%" y1="0%" x2="0%" y2="0%">
              <stop offset="0%" stopColor="#bc3754" stopOpacity="0.92" />
              <stop offset="48%" stopColor="#57106e" stopOpacity="0.82" />
              <stop offset="100%" stopColor="#1b222c" stopOpacity="0.15" />
            </linearGradient>
            <linearGradient id="infernoHazRight" x1="0%" y1="0%" x2="100%" y2="0%">
              <stop offset="0%" stopColor="#bc3754" stopOpacity="0.92" />
              <stop offset="48%" stopColor="#57106e" stopOpacity="0.82" />
              <stop offset="100%" stopColor="#1b222c" stopOpacity="0.15" />
            </linearGradient>

            {/* Steel Base Metal Gradient */}
            <linearGradient id="baseMetalGrad" x1="0%" y1="0%" x2="0%" y2="100%">
              <stop offset="0%" stopColor="#27303b" />
              <stop offset="50%" stopColor="#1b222b" />
              <stop offset="100%" stopColor="#232b35" />
            </linearGradient>
          </defs>

          {/* Subtle engineering blueprint grid */}
          <rect x="0" y="0" width="560" height="246" fill="#050709" />
          <line x1={cx} y1={18} x2={cx} y2={228} stroke="rgba(255,255,255,0.08)" strokeDasharray="4 4" />

          {/* Left & Right Base Metal Plates (BM) */}
          <path d={leftPlatePath} fill="url(#baseMetalGrad)" stroke="rgba(255,255,255,0.22)" strokeWidth="1.2" />
          <path d={rightPlatePath} fill="url(#baseMetalGrad)" stroke="rgba(255,255,255,0.22)" strokeWidth="1.2" />

          {/* Left & Right HAZ Thermal Bands */}
          <path d={hazLeftPath} fill="url(#infernoHazLeft)" />
          <path d={hazRightPath} fill="url(#infernoHazRight)" />

          {/* Fusion Zone (FZ) */}
          <path d={fzPath} fill="url(#infernoFzGrad)" stroke="rgba(252,255,164,0.65)" strokeWidth="1.2" />

          {/* Pass Layer Curves (Root / Fill / Cap stratification) */}
          {!isDoubleV ? (
            <>
              <path
                d={`M ${cx - halfTopOpen * 0.78} ${plateTop + plateH * 0.28} Q ${cx} ${plateTop + plateH * 0.36} ${cx + halfTopOpen * 0.78} ${plateTop + plateH * 0.28}`}
                fill="none"
                stroke="rgba(13,8,24,0.45)"
                strokeWidth="1.4"
              />
              <path
                d={`M ${cx - halfTopOpen * 0.48} ${plateTop + plateH * 0.64} Q ${cx} ${plateTop + plateH * 0.72} ${cx + halfTopOpen * 0.48} ${plateTop + plateH * 0.64}`}
                fill="none"
                stroke="rgba(13,8,24,0.45)"
                strokeWidth="1.4"
              />
            </>
          ) : (
            <>
              <path
                d={`M ${cx - halfTopOpen * 0.65} ${plateTop + plateH * 0.22} Q ${cx} ${plateTop + plateH * 0.30} ${cx + halfTopOpen * 0.65} ${plateTop + plateH * 0.22}`}
                fill="none"
                stroke="rgba(13,8,24,0.45)"
                strokeWidth="1.4"
              />
              <path
                d={`M ${cx - halfTopOpen * 0.65} ${plateBot - plateH * 0.22} Q ${cx} ${plateBot - plateH * 0.30} ${cx + halfTopOpen * 0.65} ${plateBot - plateH * 0.22}`}
                fill="none"
                stroke="rgba(13,8,24,0.45)"
                strokeWidth="1.4"
              />
            </>
          )}

          {/* ===== LIVE PHYSICAL DEFECT OVERLAYS ===== */}
          {/* 1. Lack of Fusion (LOF): sharp linear separation on sidewall bevel */}
          {hasLof && (
            <g>
              <line
                x1={cx + halfTopOpen - 4}
                y1={plateTop + 14}
                x2={cx + halfRoot + 5}
                y2={isDoubleV ? plateMid - 4 : plateBot - 16}
                stroke="#000000"
                strokeWidth="4.6"
                strokeLinecap="round"
              />
              <line
                x1={cx + halfTopOpen - 4}
                y1={plateTop + 14}
                x2={cx + halfRoot + 5}
                y2={isDoubleV ? plateMid - 4 : plateBot - 16}
                stroke="#f43f5e"
                strokeWidth="2.1"
                strokeDasharray="6 3"
              />
              <text x={cx + halfTopOpen + 16} y={plateTop + 30} fill="#fda4af" fontSize="10.5" fontFamily="var(--font-mono)">
                LOF (Sidewall)
              </text>
            </g>
          )}

          {/* 2. Cold Crack / HICC: jagged underbead/toe crack propagating in HAZ */}
          {hasColdCrack && (
            <g>
              <polyline
                points={`${cx - halfTopOpen - 2},${plateTop + 8} ${cx - halfTopOpen - 10},${plateTop + 26} ${cx - halfTopOpen - 5},${plateTop + 42} ${cx - halfTopOpen - 16},${plateTop + 62} ${cx - halfTopOpen - 10},${plateTop + 76}`}
                fill="none"
                stroke="#000000"
                strokeWidth="4.2"
                strokeLinejoin="round"
              />
              <polyline
                points={`${cx - halfTopOpen - 2},${plateTop + 8} ${cx - halfTopOpen - 10},${plateTop + 26} ${cx - halfTopOpen - 5},${plateTop + 42} ${cx - halfTopOpen - 16},${plateTop + 62} ${cx - halfTopOpen - 10},${plateTop + 76}`}
                fill="none"
                stroke="#f43f5e"
                strokeWidth="2.0"
                strokeLinejoin="round"
              />
              <text x={cx - halfTopOpen - hazPx - 64} y={plateTop + 50} fill="#fda4af" fontSize="10.5" fontFamily="var(--font-mono)">
                HICC (HAZ)
              </text>
            </g>
          )}

          {/* 3. Undercut: eroded notch at Cap Toe */}
          {hasUndercut && (
            <g>
              <path
                d={`M ${cx + halfTopOpen - 3} ${plateTop} Q ${cx + halfTopOpen + 5} ${plateTop + 15} ${cx + halfTopOpen + 14} ${plateTop}`}
                fill="#050709"
                stroke="#f43f5e"
                strokeWidth="2.2"
              />
              <path
                d={`M ${cx - halfTopOpen + 3} ${plateTop} Q ${cx - halfTopOpen - 5} ${plateTop + 14} ${cx - halfTopOpen - 13} ${plateTop}`}
                fill="#050709"
                stroke="#f43f5e"
                strokeWidth="2.2"
              />
              <text x={cx + halfTopOpen + 12} y={plateTop - 8} fill="#fda4af" fontSize="10.5" fontFamily="var(--font-mono)">
                Undercut (Cap Toe)
              </text>
            </g>
          )}

          {/* 4. Porosity: clustered gas pores inside FZ */}
          {hasPorosity && (
            <g>
              {[
                [cx - 12, plateTop + 24, 4.2],
                [cx - 2, plateTop + 31, 3.3],
                [cx + 11, plateTop + 21, 3.8],
                [cx + 4, plateTop + 44, 4.6],
                [cx - 15, plateTop + 41, 2.9],
                [cx + 16, plateTop + 35, 2.7],
              ].map(([px, py, pr], i) => (
                <circle
                  key={i}
                  cx={px}
                  cy={py}
                  r={pr}
                  fill="#050709"
                  stroke="#f59e0b"
                  strokeWidth="1.5"
                />
              ))}
              <text x={cx} y={plateTop - 24} textAnchor="middle" fill="#fde68a" fontSize="10.5" fontFamily="var(--font-mono)">
                Gas Porosity (FZ)
              </text>
            </g>
          )}

          {/* 5. Slag Inclusion: irregular dark pocket trapped between fill passes */}
          {hasSlag && (
            <g>
              <polygon
                points={`${cx - 14},${plateMid - 5} ${cx + 8},${plateMid - 9} ${cx + 16},${plateMid + 2} ${cx + 3},${plateMid + 9} ${cx - 12},${plateMid + 5}`}
                fill="#090a0d"
                stroke="#f43f5e"
                strokeWidth="1.8"
              />
              <text x={cx} y={plateBot + 26} textAnchor="middle" fill="#fda4af" fontSize="10.5" fontFamily="var(--font-mono)">
                Slag Inclusion (Inter-pass)
              </text>
            </g>
          )}

          {/* Dimension & Zone Labels */}
          <text x="96" y={plateMid + 4} textAnchor="middle" fill="#a3adb8" fontSize="11" fontFamily="var(--font-mono)">
            BM (Parent)
          </text>
          <text x="464" y={plateMid + 4} textAnchor="middle" fill="#a3adb8" fontSize="11" fontFamily="var(--font-mono)">
            BM (Parent)
          </text>
          <text x={cx} y={plateTop + 18} textAnchor="middle" fill="#09090b" fontWeight="700" fontSize="11" fontFamily="var(--font-mono)">
            FZ
          </text>
          <text
            x={cx - halfTopOpen - hazPx * 0.5}
            y={plateBot + 16}
            textAnchor="middle"
            fill="#d8b4fe"
            fontSize="10"
            fontFamily="var(--font-mono)"
          >
            HAZ
          </text>
          <text
            x={cx + halfTopOpen + hazPx * 0.5}
            y={plateBot + 16}
            textAnchor="middle"
            fill="#d8b4fe"
            fontSize="10"
            fontFamily="var(--font-mono)"
          >
            HAZ
          </text>

          {/* Thickness dimension arrow on left edge */}
          <line x1="22" y1={plateTop} x2="22" y2={plateBot} stroke="#6c7784" strokeWidth="1.2" />
          <line x1="17" y1={plateTop} x2="27" y2={plateTop} stroke="#6c7784" strokeWidth="1.2" />
          <line x1="17" y1={plateBot} x2="27" y2={plateBot} stroke="#6c7784" strokeWidth="1.2" />
          <text
            x="16"
            y={plateMid}
            fill="#a3adb8"
            fontSize="10"
            fontFamily="var(--font-mono)"
            textAnchor="middle"
            transform={`rotate(-90 16 ${plateMid})`}
          >
            t = {thicknessMm}mm
          </text>

          {/* Inferno scale legend bottom-right */}
          <text x="410" y="236" fill="#6c7784" fontSize="9.5" fontFamily="var(--font-mono)">
            HI={hiEffKjMm.toFixed(2)} kJ/mm · {bevel.totalPasses} passes
          </text>
        </svg>
      </div>

      {/* 2. Illustrative NDT Detection Preview (RT Film / UT A-Scan Echo / MT Indication) */}
      <div className="svg-panel-frame">
        <div className="svg-panel-bar">
          <span className="svg-panel-title">
            معاينة كشف الفحص:{' '}
            <strong className="ltr-num" style={{ color: primaryDefect ? 'var(--bad)' : 'var(--good)' }}>
              {ndtMode === 'UT'
                ? 'UT A-Scan Echo (Sec. 8.3)'
                : ndtMode === 'MT'
                  ? 'MT Magnetic Indication (Sec. 8.2)'
                  : 'RT Radiographic Film (Sec. 8.1)'}
            </strong>
          </span>
          <span className="ndt-honesty-tag">محاكاة توضيحية لمؤشر الفحص (Illustrative)</span>
        </div>

        <svg
          viewBox="0 0 560 108"
          className="ndt-preview-svg"
          role="img"
          aria-label="محاكاة توضيحية لكيفية ظهور العيب في فحص RT أو UT أو MT"
        >
          <rect x="0" y="0" width="560" height="108" fill="#050709" />

          {ndtMode === 'UT' && (
            <g>
              {/* Oscilloscope grid */}
              {[24, 48, 72, 92].map((gy) => (
                <line key={gy} x1="28" y1={gy} x2="532" y2={gy} stroke="rgba(255,255,255,0.07)" />
              ))}
              {[110, 210, 310, 410, 510].map((gx) => (
                <line key={gx} x1={gx} y1="14" x2={gx} y2="94" stroke="rgba(255,255,255,0.07)" />
              ))}

              {/* DAC Rejection Gate Curve */}
              <path
                d="M 55 34 Q 240 44 520 62"
                fill="none"
                stroke="#f59e0b"
                strokeWidth="1.2"
                strokeDasharray="5 3"
              />
              <text x="456" y="54" fill="#f59e0b" fontSize="9.5" fontFamily="var(--font-mono)">
                DAC Gate (80%)
              </text>

              {/* UT A-Scan Trace with Initial Pulse, High-Amplitude Defect Echo, and Backwall */}
              <polyline
                points={
                  hasLof || hasColdCrack
                    ? '28,92 52,92 60,20 68,92 246,92 258,24 270,92 462,92 470,42 478,92 532,92'
                    : '28,92 52,92 60,20 68,92 462,92 470,26 478,92 532,92'
                }
                fill="none"
                stroke={hasLof || hasColdCrack ? '#f43f5e' : '#34d399'}
                strokeWidth="2.1"
                strokeLinejoin="round"
              />

              <text x="60" y="15" textAnchor="middle" fill="#a3adb8" fontSize="9.5" fontFamily="var(--font-mono)">
                IP
              </text>
              {(hasLof || hasColdCrack) && (
                <text x="258" y="18" textAnchor="middle" fill="#fda4af" fontSize="10" fontFamily="var(--font-mono)">
                  DEFECT ECHO ({hasColdCrack ? 'HICC' : 'LOF'} &gt; DAC)
                </text>
              )}
              <text x="470" y="18" textAnchor="middle" fill="#a3adb8" fontSize="9.5" fontFamily="var(--font-mono)">
                Backwall
              </text>
            </g>
          )}

          {ndtMode === 'RT' && (
            <g>
              {/* Dark X-Ray film strip with brighter weld reinforcement band */}
              <rect x="28" y="18" width="504" height="72" rx="4" fill="#12161c" stroke="rgba(255,255,255,0.14)" />
              <rect x="28" y="34" width="504" height="40" fill="#2c3440" opacity="0.88" />
              {/* IQI Penetrameter wire indicator on left */}
              <g stroke="#94a3b8" strokeWidth="1" opacity="0.65">
                <line x1="48" y1="36" x2="48" y2="72" />
                <line x1="54" y1="36" x2="54" y2="72" />
                <line x1="60" y1="36" x2="60" y2="72" />
              </g>
              <text x="54" y="29" textAnchor="middle" fill="#94a3b8" fontSize="8.5" fontFamily="var(--font-mono)">
                IQI
              </text>

              {hasPorosity && (
                <g>
                  {[210, 224, 236, 248, 260, 276].map((px, i) => (
                    <circle
                      key={i}
                      cx={px}
                      cy={48 + ((i * 7) % 15)}
                      r={3 + (i % 3)}
                      fill="#040507"
                      stroke="#f59e0b"
                      strokeWidth="1"
                    />
                  ))}
                  <text x="245" y="98" textAnchor="middle" fill="#fde68a" fontSize="9.5" fontFamily="var(--font-mono)">
                    Dark Circular Low-Density Indications (Gas Porosity)
                  </text>
                </g>
              )}

              {hasSlag && (
                <g>
                  <path
                    d="M 295 50 L 336 47 L 352 55 L 330 61 L 298 58 Z"
                    fill="#040507"
                    stroke="#f43f5e"
                    strokeWidth="1.2"
                  />
                  <text x="325" y="98" textAnchor="middle" fill="#fda4af" fontSize="9.5" fontFamily="var(--font-mono)">
                    Elongated Irregular Dark Density (Slag Inclusion)
                  </text>
                </g>
              )}

              {!hasPorosity && !hasSlag && (
                <text x="280" y="58" textAnchor="middle" fill="#34d399" fontSize="11" fontFamily="var(--font-mono)">
                  CLEAN RT FILM — UNIFORM WELD DENSITY (API 650 Sec. 8.1 PASS)
                </text>
              )}
            </g>
          )}

          {ndtMode === 'MT' && (
            <g>
              {/* Magnetized steel surface strip with magnetic particle buildup at Cap Toe */}
              <rect x="28" y="18" width="504" height="72" rx="4" fill="#171e26" stroke="rgba(255,255,255,0.14)" />
              <rect x="28" y="38" width="504" height="32" fill="#2a3543" />
              {/* Yoke poles N / S */}
              <rect x="44" y="24" width="22" height="14" rx="2" fill="#334155" />
              <text x="55" y="34" textAnchor="middle" fill="#e2e8f0" fontSize="9.5" fontFamily="var(--font-mono)">
                N
              </text>
              <rect x="44" y="70" width="22" height="14" rx="2" fill="#334155" />
              <text x="55" y="80" textAnchor="middle" fill="#e2e8f0" fontSize="9.5" fontFamily="var(--font-mono)">
                S
              </text>

              {/* Linear crimson/fluorescent magnetic particle accumulation along weld toe */}
              <path
                d="M 150 38 Q 220 36 280 38 T 420 38"
                fill="none"
                stroke="#f43f5e"
                strokeWidth="3.5"
                strokeLinecap="round"
              />
              <text x="286" y="98" textAnchor="middle" fill="#fda4af" fontSize="9.5" fontFamily="var(--font-mono)">
                Linear Magnetic Flux Leakage Indication along Weld Cap Toe (Undercut / Toe Crack)
              </text>
            </g>
          )}
        </svg>
      </div>
    </div>
  );
}
