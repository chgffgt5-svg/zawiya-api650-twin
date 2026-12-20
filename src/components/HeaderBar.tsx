import { BookmarkCheck, Printer, RotateCcw } from 'lucide-react';
import { resetToBaselineAction, useTwinStore } from '../state/twinStore.ts';

/**
 * Compact ISA-101 Header Bar:
 * Brand identity, Kerosene <-> Jet A-1 quick switcher, global compliance pill,
 * Reset/Lock Baseline, and Print A4 Report button. Zero visible DefenseDrawer button.
 */
export function HeaderBar() {
  const { state, derived, dispatch } = useTwinStore();
  const gateHold = derived.kpis.hydrotestGate.status === 'HOLD';
  const hasDefect = derived.welding.activeDefects.length > 0;
  const hasCaution =
    !derived.frangible.isFrangible ||
    derived.sizing.exceedsOneFootLimit ||
    derived.welding.wpsStatus === 'WARNING';

  const statusTone = gateHold || hasDefect ? 'bad' : hasCaution ? 'warn' : 'good';
  const statusLabel =
    gateHold || hasDefect
      ? 'تجاوز حرج — HOLD'
      : hasCaution
        ? 'تنبيه هندسي'
        : 'مطابق للمعايير (PASS)';

  return (
    <header className="mini-shell-header">
      <div className="brand-cluster">
        <span className={`brand-dot tone-${statusTone}`} aria-hidden="true" />
        <div>
          <h1 className="brand-title">
            التوأم الرقمي لخزان مصفاة الزاوية — API 650 &amp; ASME Section IX
          </h1>
          <p className="brand-subtitle">
            تصميم وتصنيع ولحام خزانات المنتجات النفطية · تحكم ISA-101 حيّ بدون إنترنت
          </p>
        </div>
      </div>

      <div className="header-controls">
        <div
          className={`compliance-pill tone-${statusTone}`}
          role="status"
          aria-live="polite"
        >
          <span className={`status-dot ${statusTone}`} />
          <span>{statusLabel}</span>
        </div>

        <div className="segmented-pill" role="group" aria-label="اختيار المنتج المخزن">
          <button
            type="button"
            className={`seg-btn ${state.inputs.productId === 'jet_a1' ? 'active' : ''}`}
            onClick={() => dispatch({ type: 'SET_PRODUCT', productId: 'jet_a1' })}
          >
            وقود طائرات Jet A-1
          </button>
          <button
            type="button"
            className={`seg-btn ${state.inputs.productId === 'kerosene' ? 'active' : ''}`}
            onClick={() => dispatch({ type: 'SET_PRODUCT', productId: 'kerosene' })}
          >
            كيروسين Kerosene
          </button>
        </div>

        <button
          type="button"
          className="hdr-action-btn"
          onClick={() => window.print()}
          title="طباعة أو حفظ تقرير الفحص الهندسي بصيغة A4 PDF"
        >
          <Printer size={14} />
          <span>تقرير A4</span>
        </button>

        <button
          type="button"
          className="hdr-action-btn"
          onClick={() => dispatch({ type: 'SET_CURRENT_AS_BASELINE' })}
          title="تثبيت التكلفة الحالية كمرجع للمقارنة (Delta = 0)"
        >
          <BookmarkCheck size={14} />
          <span>تثبيت كمرجع</span>
        </button>

        <button
          type="button"
          className="hdr-action-btn"
          onClick={() => dispatch(resetToBaselineAction())}
          title="إعادة ضبط كافة المدخلات للحالة المرجعية"
        >
          <RotateCcw size={14} />
          <span>إعادة ضبط</span>
        </button>
      </div>
    </header>
  );
}
