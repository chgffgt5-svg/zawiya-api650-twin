import React, { useState } from 'react';
import {
  FileCheck2,
  GitCompare,
  Menu,
  Moon,
  Printer,
  RotateCcw,
  ShieldCheck,
  Sun,
  X,
} from 'lucide-react';
import { SPACES, THEME_LABELS } from '../data/catalog';
import type { CorePhysicsResult, SpaceId, ThemeId } from '../data/types';

export interface AppHeaderProps {
  activeSpace: SpaceId;
  onSelectSpace: (id: SpaceId) => void;
  theme: ThemeId;
  onCycleTheme: () => void;
  fontScale: number;
  onFontScale: (v: number) => void;
  onResetAll: () => void;
  onOpenMtr: () => void;
  onOpenCompare: () => void;
  onExportPdf: () => void;
  secretEnabled: boolean;
  onSetSecretEnabled: (v: boolean) => void;
  onOpenSecretDrawer: () => void;
  calc: CorePhysicsResult;
}

export const AppHeader: React.FC<AppHeaderProps> = ({
  activeSpace,
  onSelectSpace,
  theme,
  onCycleTheme,
  fontScale,
  onFontScale,
  onResetAll,
  onOpenMtr,
  onOpenCompare,
  onExportPdf,
  secretEnabled,
  onSetSecretEnabled,
  onOpenSecretDrawer,
  calc,
}) => {
  const [navOpen, setNavOpen] = useState(false);
  const [secretMenuOpen, setSecretMenuOpen] = useState(false);

  return (
    <>
      <header className="app-header">
        <div className="header-inner">
          <div className="brand-wrap">
            <button
              type="button"
              className="btn-icon no-print"
              onClick={() => setNavOpen(true)}
              aria-label="Open navigation menu"
              style={{ display: 'none' }}
            >
              <Menu size={16} />
            </button>
            <div
              className="brand-emblem"
              onDoubleClick={() => {
                onSetSecretEnabled(true);
                onOpenSecretDrawer();
              }}
              title="Zawiya Oil Refinery — API 650 Storage Tank Digital Twin"
            >
              Z650
            </div>
            <div className="brand-title">
              <h1>Zawiya Oil Refinery · API 650 &amp; ASME IX Digital Twin</h1>
              <p>
                {calc.product.name} · Ø{calc.inputs.D.toFixed(1)} m × {calc.inputs.H.toFixed(1)} m ·{' '}
                {calc.grade.name} · {calc.proc.shortName}
              </p>
            </div>
          </div>

          <div className="header-tools no-print">
            <span
              className={`status-pill ${calc.hydrotestReady ? 'ok' : 'bad'}`}
              title="API 650 Sec. 7.3.5 Hydrotest Gate Status"
            >
              <span className="dot" />
              {calc.hydrotestReady ? 'GATE READY' : 'HYDROTEST HOLD'}
            </span>

            <button type="button" className="btn-sm btn-subtle" onClick={onOpenMtr}>
              <FileCheck2 size={14} /> MTR / PQR
            </button>
            <button type="button" className="btn-sm btn-subtle" onClick={onOpenCompare}>
              <GitCompare size={14} /> 1974 vs Modern
            </button>
            <button type="button" className="btn-sm btn-primary" onClick={onExportPdf}>
              <Printer size={14} /> A4 PDF
            </button>

            <div className="text-scale-group" title="Adjust text scale">
              <button type="button" onClick={() => onFontScale(fontScale - 5)} aria-label="Decrease text size">
                A-
              </button>
              <span className="text-scale-val mono">{fontScale}%</span>
              <button type="button" onClick={() => onFontScale(fontScale + 5)} aria-label="Increase text size">
                A+
              </button>
            </div>

            <button
              type="button"
              className="btn-sm"
              onClick={onCycleTheme}
              title={`Theme: ${THEME_LABELS[theme]} (click to cycle)`}
            >
              {theme === 'light' ? <Sun size={14} /> : <Moon size={14} />}
              <span>{theme === 'dark' ? 'Dark' : theme === 'light' ? 'Light' : 'Blue'}</span>
            </button>

            <button type="button" className="btn-icon" onClick={onResetAll} title="Reset baseline inputs">
              <RotateCcw size={14} />
            </button>

            <div className="secret-dot-wrap">
              <button
                type="button"
                className={`secret-dot-btn ${secretEnabled ? 'armed' : ''}`}
                onClick={() => setSecretMenuOpen((v) => !v)}
                aria-label="Defense presenter tools"
                title="Defense Tools (Shift + D)"
              >
                ·
              </button>
              {secretMenuOpen && (
                <div className="secret-dot-menu">
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                    <strong style={{ fontSize: '0.82rem', color: 'var(--copper-bright)' }}>
                      وضع المناقشة (Shift + D)
                    </strong>
                    <button
                      type="button"
                      className="btn-icon"
                      style={{ width: 24, height: 24, minHeight: 24 }}
                      onClick={() => setSecretMenuOpen(false)}
                    >
                      <X size={12} />
                    </button>
                  </div>
                  <button
                    type="button"
                    className="btn-sm btn-primary"
                    onClick={() => {
                      onSetSecretEnabled(true);
                      onOpenSecretDrawer();
                      setSecretMenuOpen(false);
                    }}
                  >
                    <ShieldCheck size={14} /> فتح درج سيناريوهات المناقشة
                  </button>
                  {secretEnabled && (
                    <button
                      type="button"
                      className="btn-sm btn-subtle"
                      onClick={() => {
                        onSetSecretEnabled(false);
                        setSecretMenuOpen(false);
                      }}
                    >
                      إخفاء وضع المناقشة
                    </button>
                  )}
                </div>
              )}
            </div>
          </div>
        </div>
      </header>

      <nav className="nav-strip no-print" aria-label="Workspace Tabs">
        <div className="nav-inner">
          <div className="tab-list" role="tablist">
            {SPACES.map((sp) => (
              <button
                key={sp.id}
                type="button"
                role="tab"
                aria-selected={activeSpace === sp.id}
                className="tab-btn"
                onClick={() => onSelectSpace(sp.id)}
              >
                <span className="tab-num">{sp.num}</span>
                <span>{sp.label}</span>
              </button>
            ))}
          </div>
          <span className="nav-hint mono">
            API 650 13th Ed · ASME IX · 100% Offline
          </span>
        </div>
      </nav>

      {navOpen && (
        <div className="nav-drawer-backdrop" onClick={() => setNavOpen(false)}>
          <div className="nav-drawer" onClick={(e) => e.stopPropagation()}>
            <div className="nav-drawer-head">
              <strong>Zawiya API 650 Twin</strong>
              <button type="button" className="btn-icon" onClick={() => setNavOpen(false)}>
                <X size={15} />
              </button>
            </div>
            {SPACES.map((sp) => (
              <button
                key={sp.id}
                type="button"
                aria-selected={activeSpace === sp.id}
                className="nav-drawer-item"
                onClick={() => {
                  onSelectSpace(sp.id);
                  setNavOpen(false);
                }}
              >
                <span className="tab-num">{sp.num}</span>
                <span>{sp.label}</span>
              </button>
            ))}
          </div>
        </div>
      )}
    </>
  );
};
