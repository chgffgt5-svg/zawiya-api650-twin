import { useEffect } from 'react';
import { Play, RotateCcw, Shield, X } from 'lucide-react';
import { DEFENSE_SCENARIOS } from '../data/defenseScenarios.ts';
import { resetToBaselineAction, useTwinStore } from '../state/twinStore.ts';

/**
 * Hidden Instructor Defense Drawer — 100% invisible from normal UI.
 * Toggled strictly via Shift + D keyboard shortcut (ignoring active text/select inputs).
 */
export function DefenseDrawer() {
  const { state, dispatch } = useTwinStore();

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      const tag = target?.tagName?.toLowerCase();
      const isEditingField =
        tag === 'input' ||
        tag === 'textarea' ||
        tag === 'select' ||
        Boolean(target?.isContentEditable);

      if (e.key === 'Escape' && state.defenseDrawerOpen) {
        dispatch({ type: 'TOGGLE_DEFENSE_DRAWER', open: false });
        return;
      }

      if (
        !isEditingField &&
        e.shiftKey &&
        !e.ctrlKey &&
        !e.metaKey &&
        !e.altKey &&
        e.key.toLowerCase() === 'd'
      ) {
        e.preventDefault();
        dispatch({ type: 'TOGGLE_DEFENSE_DRAWER' });
      }
    };

    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [state.defenseDrawerOpen, dispatch]);

  if (!state.defenseDrawerOpen) return null;

  return (
    <div
      className="drawer-backdrop"
      role="presentation"
      onClick={() => dispatch({ type: 'TOGGLE_DEFENSE_DRAWER', open: false })}
    >
      <aside
        className="deep-dive-drawer"
        role="dialog"
        aria-modal="true"
        aria-labelledby="defense-drawer-title"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="drawer-header">
          <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
            <Shield size={17} style={{ color: 'var(--emerald-bright)' }} />
            <div>
              <span className="eyebrow-tag" style={{ marginBottom: 0 }}>
                وضع المناقشة السري (Shift + D)
              </span>
              <h3 id="defense-drawer-title" className="drawer-title">
                سيناريوهات العرض السريع أمام لجنة المناقشة
              </h3>
            </div>
          </div>

          <button
            type="button"
            className="icon-close-btn"
            onClick={() => dispatch({ type: 'TOGGLE_DEFENSE_DRAWER', open: false })}
            aria-label="إغلاق درج المناقشة"
          >
            <X size={15} />
          </button>
        </div>

        <div className="drawer-body">
          <div className="defense-scenario-list">
            {DEFENSE_SCENARIOS.map((scen) => (
              <button
                key={scen.id}
                type="button"
                className="defense-scenario-btn"
                onClick={() => dispatch({ type: 'APPLY_DEFENSE_SCENARIO', scenarioId: scen.id })}
              >
                <div className="process-card-top">
                  <strong>{scen.titleAr}</strong>
                  <Play size={14} style={{ color: 'var(--emerald-bright)', flexShrink: 0 }} />
                </div>
                <span className="meta-muted">{scen.subtitleAr}</span>
              </button>
            ))}
          </div>

          <button
            type="button"
            className="hdr-action-btn"
            style={{ justifyContent: 'center', marginTop: '0.5rem' }}
            onClick={() => {
              dispatch(resetToBaselineAction());
              dispatch({ type: 'TOGGLE_DEFENSE_DRAWER', open: false });
            }}
          >
            <RotateCcw size={14} />
            <span>إعادة الضبط إلى الحالة المرجعية (Reset Baseline)</span>
          </button>
        </div>
      </aside>
    </div>
  );
}
