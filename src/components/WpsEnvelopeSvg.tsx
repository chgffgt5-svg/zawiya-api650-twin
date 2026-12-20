import type { WeldingEvaluation } from '../data/types.ts';

interface WpsEnvelopeSvgProps {
  welding: WeldingEvaluation;
}

/**
 * Live ISA-101 WPS Heat Input Envelope Monitor (SVG).
 * Shows HI_eff within [wpsHiMinKjMm, wpsHiMaxKjMm], ±10% amber caution margins,
 * and crimson breach zones alongside ASME Sec. IX nominal arc energy (HI_nom).
 */
export function WpsEnvelopeSvg({ welding }: WpsEnvelopeSvgProps) {
  const { hiEffKjMm, hiNomKjMm, eta, wpsHiMinKjMm, wpsHiMaxKjMm, wpsStatus, process } = welding;

  const span = Math.max(0.5, wpsHiMaxKjMm - wpsHiMinKjMm);
  const scaleMin = Math.max(0, wpsHiMinKjMm - span * 0.65);
  const scaleMax = wpsHiMaxKjMm + span * 0.65;
  const totalRange = Math.max(0.5, scaleMax - scaleMin);

  const trackX = 28;
  const trackW = 464;
  const toX = (val: number) => {
    const clamped = Math.max(scaleMin, Math.min(scaleMax, val));
    return trackX + ((clamped - scaleMin) / totalRange) * trackW;
  };

  const margin = span * 0.1;
  const xMin = toX(wpsHiMinKjMm);
  const xMax = toX(wpsHiMaxKjMm);
  const xWarnLow = toX(wpsHiMinKjMm + margin);
  const xWarnHigh = toX(wpsHiMaxKjMm - margin);
  const xCurr = toX(hiEffKjMm);

  const statusColor =
    wpsStatus === 'FAIL' ? '#f43f5e' : wpsStatus === 'WARNING' ? '#f59e0b' : '#34d399';
  const statusLabelAr =
    wpsStatus === 'FAIL'
      ? 'خرق حدود WPS'
      : wpsStatus === 'WARNING'
        ? 'قريب من الحد (±10%)'
        : 'ضمن نافذة WPS';

  return (
    <div className="wps-envelope-wrap">
      <div className="wps-envelope-head">
        <div className="wps-head-left">
          <span className={`status-dot ${wpsStatus === 'FAIL' ? 'bad' : wpsStatus === 'WARNING' ? 'warn' : 'good'}`} />
          <span className="wps-title">نافذة الدخل الحراري الحية (WPS Envelope)</span>
          <span className="wps-badge ltr-num" style={{ color: statusColor }}>
            {statusLabelAr}
          </span>
        </div>
        <div className="wps-readouts ltr-num">
          <span>
            HI<sub>eff</sub> = <strong style={{ color: statusColor }}>{hiEffKjMm.toFixed(2)}</strong> kJ/mm
          </span>
          <span className="sep">·</span>
          <span title="طاقة القوس المرجعية بدون معامل الكفاءة (ASME Sec. IX)">
            HI<sub>nom</sub> (ASME IX) = <strong>{hiNomKjMm.toFixed(2)}</strong> kJ/mm
          </span>
          <span className="sep">·</span>
          <span>η = {eta.toFixed(1)}</span>
        </div>
      </div>

      <svg
        viewBox="0 0 520 82"
        className="wps-envelope-svg"
        role="img"
        aria-label={`مؤشر نافذة WPS للدخل الحراري الفعال ${hiEffKjMm.toFixed(2)} كيلو جول لكل مليمتر`}
      >
        {/* Background breach track */}
        <rect
          x={trackX}
          y={28}
          width={trackW}
          height={18}
          rx={5}
          fill="rgba(244, 63, 94, 0.14)"
          stroke="rgba(255,255,255,0.09)"
          strokeWidth={1}
        />

        {/* Amber ±10% inner warning bands */}
        <rect
          x={xMin}
          y={28}
          width={Math.max(2, xMax - xMin)}
          height={18}
          fill="rgba(245, 158, 11, 0.22)"
        />

        {/* Calm Emerald nominal pass core */}
        <rect
          x={xWarnLow}
          y={28}
          width={Math.max(2, xWarnHigh - xWarnLow)}
          height={18}
          fill="rgba(16, 185, 129, 0.28)"
        />

        {/* Min / Max WPS vertical limit ticks */}
        <line x1={xMin} y1={22} x2={xMin} y2={52} stroke="#f59e0b" strokeWidth={1.6} strokeDasharray="3 2" />
        <line x1={xMax} y1={22} x2={xMax} y2={52} stroke="#f59e0b" strokeWidth={1.6} strokeDasharray="3 2" />

        {/* Limit numeric labels (LTR) */}
        <text x={xMin} y={66} textAnchor="middle" fill="#a3adb8" fontSize="10.5" fontFamily="var(--font-mono)">
          Min {wpsHiMinKjMm.toFixed(1)}
        </text>
        <text x={xMax} y={66} textAnchor="middle" fill="#a3adb8" fontSize="10.5" fontFamily="var(--font-mono)">
          Max {wpsHiMaxKjMm.toFixed(1)}
        </text>
        <text
          x={(xMin + xMax) / 2}
          y={16}
          textAnchor="middle"
          fill="#6c7784"
          fontSize="9.5"
          fontFamily="var(--font-mono)"
        >
          WPS-ZW-{process.id}-P1 ({wpsHiMinKjMm.toFixed(1)}–{wpsHiMaxKjMm.toFixed(1)} kJ/mm)
        </text>

        {/* Live HI_eff needle & glowing diamond */}
        <line x1={xCurr} y1={21} x2={xCurr} y2={53} stroke={statusColor} strokeWidth={2.4} />
        <polygon
          points={`${xCurr},29 ${xCurr + 6},37 ${xCurr},45 ${xCurr - 6},37`}
          fill={statusColor}
          stroke="#000000"
          strokeWidth={1.2}
        />
      </svg>
    </div>
  );
}
