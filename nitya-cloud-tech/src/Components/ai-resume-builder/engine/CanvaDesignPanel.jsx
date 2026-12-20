"use client";

import React, { useMemo, useState } from 'react';
import {
  Palette,
  Type,
  Layout,
  Sparkles,
  Check,
  Sliders,
  AlignLeft,
  Columns,
  Square,
  RotateCcw,
  Eye,
  EyeOff,
  ArrowUp,
  ArrowDown,
  FileText,
  Layers,
  Tag,
  AlertTriangle,
} from 'lucide-react';

export const FONT_OPTIONS = [
  { id: 'inter', name: 'Inter', family: 'Inter, system-ui, sans-serif', category: 'Clean Sans', preview: 'Aa' },
  { id: 'jakarta', name: 'Plus Jakarta Sans', family: '"Plus Jakarta Sans", sans-serif', category: 'Geometric Sans', preview: 'Aa' },
  { id: 'dm-sans', name: 'DM Sans', family: '"DM Sans", sans-serif', category: 'Swiss Sans', preview: 'Aa' },
  { id: 'poppins', name: 'Poppins', family: 'Poppins, sans-serif', category: 'Modern Tech', preview: 'Aa' },
  { id: 'montserrat', name: 'Montserrat', family: 'Montserrat, sans-serif', category: 'Corporate', preview: 'Aa' },
  { id: 'raleway', name: 'Raleway', family: 'Raleway, sans-serif', category: 'Editorial Sans', preview: 'Aa' },
  { id: 'work-sans', name: 'Work Sans', family: '"Work Sans", sans-serif', category: 'Product', preview: 'Aa' },
  { id: 'lato', name: 'Lato', family: 'Lato, sans-serif', category: 'Classic Warm', preview: 'Aa' },
  { id: 'open-sans', name: 'Open Sans', family: '"Open Sans", sans-serif', category: 'Humanist', preview: 'Aa' },
  { id: 'roboto', name: 'Roboto', family: 'Roboto, sans-serif', category: 'Crisp UI', preview: 'Aa' },
  { id: 'nunito', name: 'Nunito', family: 'Nunito, sans-serif', category: 'Friendly', preview: 'Aa' },
  { id: 'space-grotesk', name: 'Space Grotesk', family: '"Space Grotesk", sans-serif', category: 'Display Tech', preview: 'Aa' },
  { id: 'playfair', name: 'Playfair Display', family: '"Playfair Display", Georgia, serif', category: 'Editorial Serif', preview: 'Aa' },
  { id: 'dm-serif', name: 'DM Serif Display', family: '"DM Serif Display", Georgia, serif', category: 'Executive Serif', preview: 'Aa' },
  { id: 'merriweather', name: 'Merriweather', family: 'Merriweather, Georgia, serif', category: 'Academic Serif', preview: 'Aa' },
  { id: 'source-serif', name: 'Source Serif 4', family: '"Source Serif 4", Georgia, serif', category: 'Book Serif', preview: 'Aa' },
  { id: 'jetbrains', name: 'JetBrains Mono', family: '"JetBrains Mono", monospace', category: 'Developer Mono', preview: '<>' },
  { id: 'fira-code', name: 'Fira Code', family: '"Fira Code", monospace', category: 'Code Mono', preview: '</>' },
];

export const FONT_PAIRINGS = [
  {
    id: 'modern-tech',
    name: 'Modern Tech',
    subtitle: 'Plus Jakarta Sans + Inter',
    headingFont: '"Plus Jakarta Sans", sans-serif',
    fontFamily: 'Inter, system-ui, sans-serif',
  },
  {
    id: 'executive-editorial',
    name: 'Executive Editorial',
    subtitle: 'Playfair Display + Lato',
    headingFont: '"Playfair Display", Georgia, serif',
    fontFamily: 'Lato, sans-serif',
  },
  {
    id: 'classic-corporate',
    name: 'Classic Corporate',
    subtitle: 'Montserrat + Open Sans',
    headingFont: 'Montserrat, sans-serif',
    fontFamily: '"Open Sans", sans-serif',
  },
  {
    id: 'academic-serif',
    name: 'Academic Serif',
    subtitle: 'Merriweather + Roboto',
    headingFont: 'Merriweather, Georgia, serif',
    fontFamily: 'Roboto, sans-serif',
  },
  {
    id: 'swiss-minimal',
    name: 'Swiss Minimal',
    subtitle: 'DM Sans + DM Sans',
    headingFont: '"DM Sans", sans-serif',
    fontFamily: '"DM Sans", sans-serif',
  },
  {
    id: 'engineer-mono',
    name: 'Engineer Mono',
    subtitle: 'Space Grotesk + Work Sans',
    headingFont: '"Space Grotesk", sans-serif',
    fontFamily: '"Work Sans", sans-serif',
  },
];

export const COLOR_PALETTES = [
  { id: 'classic-navy', name: 'Executive Navy', primary: '#0f172a', accent: '#2563eb' },
  { id: 'indigo-slate', name: 'Royal Indigo', primary: '#312e81', accent: '#4f46e5' },
  { id: 'emerald-pro', name: 'Forest Emerald', primary: '#064e3b', accent: '#10b981' },
  { id: 'cobalt-tech', name: 'Cobalt Tech', primary: '#1e3a8a', accent: '#0ea5e9' },
  { id: 'ocean-teal', name: 'Ocean Teal', primary: '#134e4a', accent: '#14b8a6' },
  { id: 'burgundy', name: 'Oxford Burgundy', primary: '#7f1d1d', accent: '#dc2626' },
  { id: 'terracotta', name: 'Warm Terracotta', primary: '#7c2d12', accent: '#ea580c' },
  { id: 'violet-creative', name: 'Canva Violet', primary: '#4c1d95', accent: '#8b5cf6' },
  { id: 'rose-studio', name: 'Rose Studio', primary: '#831843', accent: '#ec4899' },
  { id: 'amber-gold', name: 'Charcoal & Amber', primary: '#1c1917', accent: '#d97706' },
  { id: 'forest-sage', name: 'Sage Botanical', primary: '#14532d', accent: '#65a30d' },
  { id: 'monochrome', name: 'Pure Monochrome', primary: '#18181b', accent: '#52525b' },
];

export const PAPER_TINTS = [
  { id: 'pure-white', name: 'Crisp White', hex: '#ffffff' },
  { id: 'warm-ivory', name: 'Warm Ivory', hex: '#fdfbf7' },
  { id: 'cool-mist', name: 'Cool Mist', hex: '#f8fafc' },
  { id: 'soft-lavender', name: 'Studio Tint', hex: '#faf7ff' },
];

export const HEADER_STYLES = [
  { id: 'auto', name: 'Auto', desc: 'Template default' },
  { id: 'split', name: 'Split Clean', desc: 'Left name + contact bar' },
  { id: 'centered', name: 'Centered', desc: 'Classic center stack' },
  { id: 'centered-boxed', name: 'Framed Box', desc: 'Centered bordered box' },
  { id: 'banner', name: 'Solid Banner', desc: 'Full color header block' },
  { id: 'accent-bar', name: 'Left Stripe', desc: 'Bold vertical accent' },
  { id: 'minimal', name: 'Minimal', desc: 'Clean hairline header' },
];

export const LAYOUT_OPTIONS = [
  { id: 'single-column', name: 'Single Column', desc: 'Strict ATS Gold', icon: AlignLeft },
  { id: 'two-column', name: 'Two Columns', desc: 'Executive Split', icon: Columns },
  { id: 'sidebar-left', name: 'Left Sidebar', desc: 'Creative & Tech', icon: Layout },
  { id: 'sidebar-right', name: 'Right Sidebar', desc: 'Modern Portfolio', icon: Layout },
  { id: 'header-card', name: 'Header Banner', desc: 'Bold Top Card', icon: Square },
];

export const DIVIDER_STYLES = [
  { id: 'line', name: 'Solid Line' },
  { id: 'bar', name: 'Accent Bar' },
  { id: 'dashed', name: 'Dashed' },
  { id: 'double', name: 'Double' },
  { id: 'minimal', name: 'Minimal' },
];

export const BULLET_STYLES = [
  { id: 'disc', name: 'Disc', symbol: '•' },
  { id: 'arrow', name: 'Arrow', symbol: '▸' },
  { id: 'dash', name: 'Dash', symbol: '—' },
  { id: 'square', name: 'Square', symbol: '▪' },
  { id: 'check', name: 'Check', symbol: '✓' },
  { id: 'circle', name: 'Circle', symbol: '○' },
];

export const SKILL_STYLES = [
  { id: 'auto', name: 'Template Default' },
  { id: 'pills', name: 'Filled Pills' },
  { id: 'outlined', name: 'Outlined Tags' },
  { id: 'compact', name: 'Clean Inline' },
  { id: 'bars', name: 'Level Accent Bars' },
];

export const SECTIONS_META = [
  { key: 'summary', label: 'Summary / Profile' },
  { key: 'skills', label: 'Skills & Tech' },
  { key: 'experience', label: 'Work Experience' },
  { key: 'projects', label: 'Projects' },
  { key: 'education', label: 'Education' },
  { key: 'certifications', label: 'Certifications' },
  { key: 'publications', label: 'Publications' },
  { key: 'awards', label: 'Awards & Honors' },
  { key: 'languages', label: 'Languages' },
];

function isColorLight(hex) {
  if (!hex || typeof hex !== 'string' || !hex.startsWith('#')) return false;
  const clean = hex.replace('#', '');
  const full = clean.length === 3 ? clean.split('').map((c) => c + c).join('') : clean;
  if (full.length !== 6) return false;
  const r = parseInt(full.slice(0, 2), 16);
  const g = parseInt(full.slice(2, 4), 16);
  const b = parseInt(full.slice(4, 6), 16);
  const luminance = (0.299 * r + 0.587 * g + 0.114 * b) / 255;
  return luminance > 0.78;
}

/**
 * @param {{
 *   preferences?: Record<string, unknown>;
 *   onUpdatePreferences?: (prefs: Record<string, unknown>) => void;
 *   atsScore?: number | null;
 *   onResetDefaults?: () => void;
 * }} props
 */
export function CanvaDesignPanel({
  preferences = {},
  onUpdatePreferences,
  atsScore = null,
  onResetDefaults,
}) {
  const [studioTab, setStudioTab] = useState('all');

  const updatePref = (key, value) => {
    onUpdatePreferences?.({ ...preferences, [key]: value });
  };

  const applyPairing = (pairing) => {
    onUpdatePreferences?.({
      ...preferences,
      fontPairingId: pairing.id,
      headingFont: pairing.headingFont,
      fontFamily: pairing.fontFamily,
    });
  };

  const applyPalette = (palette) => {
    onUpdatePreferences?.({
      ...preferences,
      primaryColor: palette.primary,
      themeColor: palette.primary,
      accentColor: palette.accent,
    });
  };

  const currentPrimary = preferences.primaryColor || preferences.themeColor || '#0f172a';
  const currentAccent = preferences.accentColor || '#2563eb';
  const currentTextColor = preferences.textColor || '#1e293b';
  const currentBgColor = preferences.backgroundColor || '#ffffff';
  const currentFont = preferences.fontFamily || 'Inter, system-ui, sans-serif';
  const currentHeadingFont = preferences.headingFont || currentFont;
  const currentFontScale = Number(preferences.fontScale || 1);
  const currentNameScale = Number(preferences.nameScale || 1);
  const currentLineHeight = Number(preferences.lineHeight || 1.35);
  const currentMargin = preferences.marginSize || 'normal';
  const currentSectionGap = preferences.sectionGap || 'normal';
  const currentHeadingCase = preferences.headingCase || 'uppercase';
  const currentLetterSpacing = preferences.letterSpacing || 'normal';
  const currentHeaderStyle = preferences.headerStyle || 'auto';
  const currentSkillStyle = preferences.skillStyle || 'auto';
  const currentLayout = preferences.layout || 'single-column';
  const currentDivider = preferences.dividerStyle || 'line';
  const currentBullet = preferences.bulletStyle || 'disc';
  const currentPaperFormat = preferences.paperFormat || 'a4';

  const lowContrastWarning = useMemo(() => {
    if (isColorLight(currentPrimary)) {
      return 'Primary color is very bright and may fade on white paper or printouts.';
    }
    if (!isColorLight(currentBgColor)) {
      return 'Dark paper tint reduces ATS contrast — white or soft ivory works best for recruiters.';
    }
    return null;
  }, [currentPrimary, currentBgColor]);

  const defaultOrder = SECTIONS_META.map((s) => s.key);
  const sectionOrder =
    preferences.sectionOrder && preferences.sectionOrder.length > 0
      ? preferences.sectionOrder
      : defaultOrder;
  const sectionVisibility = preferences.sectionVisibility || {};

  const moveSection = (idx, direction) => {
    const newOrder = [...sectionOrder];
    const targetIdx = idx + direction;
    if (targetIdx < 0 || targetIdx >= newOrder.length) return;
    [newOrder[idx], newOrder[targetIdx]] = [newOrder[targetIdx], newOrder[idx]];
    updatePref('sectionOrder', newOrder);
  };

  const toggleSectionVisibility = (secKey) => {
    const isCurrentlyVisible = sectionVisibility[secKey] !== false;
    updatePref('sectionVisibility', { ...sectionVisibility, [secKey]: !isCurrentlyVisible });
  };

  const showSection = (tabKey) => studioTab === 'all' || studioTab === tabKey;

  const chipBtnClass = (active) =>
    `rounded-lg border px-2.5 py-1.5 text-[11px] font-semibold transition-colors ${
      active
        ? 'border-[var(--ui-brand)] bg-[var(--ui-brand)] text-white shadow-sm'
        : 'border-[var(--ui-border)] bg-[var(--ui-bg)] text-[var(--ui-text)] hover:border-[var(--ui-brand)]/60'
    }`;

  const squeezeChipClass = (active) =>
    `min-w-0 flex-1 truncate rounded-lg border px-2 py-1.5 text-center text-[11px] font-semibold transition-all duration-150 hover:flex-none hover:px-3 hover:z-10 ${
      active
        ? 'border-[var(--ui-brand)] bg-[var(--ui-brand)] text-white shadow-sm'
        : 'border-[var(--ui-border)] bg-[var(--ui-bg)] text-[var(--ui-text)] hover:border-[var(--ui-brand)]/60'
    }`;

  return (
    <div className="canva-design-panel flex flex-col gap-4 select-none">
      {/* Sticky Studio Header */}
      <div className="rounded-xl border border-[var(--ui-border)] bg-[var(--ui-bg)] p-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <div className="flex h-7 w-7 items-center justify-center rounded-lg bg-[var(--ui-brand)]/15 text-[var(--ui-brand)]">
              <Sparkles className="h-3.5 w-3.5" />
            </div>
            <div>
              <h3 className="text-xs font-bold uppercase tracking-wider text-[var(--ui-text)]">
                Canva Design Studio
              </h3>
              <p className="text-[10px] text-[var(--ui-muted)]">
                Typography, pairings, headers & spacing sync to PDF/Word
              </p>
            </div>
          </div>

          <div className="flex items-center gap-1.5">
            {atsScore !== null && atsScore !== undefined && (
              <span
                className="rounded-full border px-2 py-0.5 text-[10px] font-bold"
                style={{
                  borderColor: atsScore >= 80 ? 'rgba(16,185,129,0.4)' : 'rgba(245,158,11,0.4)',
                  backgroundColor: atsScore >= 80 ? 'rgba(16,185,129,0.12)' : 'rgba(245,158,11,0.12)',
                  color: atsScore >= 80 ? '#10b981' : '#d97706',
                }}
              >
                ATS {Math.round(atsScore)}%
              </span>
            )}
            {onResetDefaults && (
              <button
                type="button"
                onClick={onResetDefaults}
                className="inline-flex items-center gap-1 rounded-lg border border-[var(--ui-border)] bg-[var(--ui-surface)] px-2 py-1 text-[10px] font-semibold text-[var(--ui-muted)] transition-colors hover:border-[var(--ui-brand)] hover:text-[var(--ui-text)]"
                title="Reset all visual design overrides"
              >
                <RotateCcw className="h-3 w-3" />
                Reset
              </button>
            )}
          </div>
        </div>

        {/* Category Filter Tabs */}
        <div className="mt-2.5 grid grid-cols-5 gap-1 rounded-lg border border-[var(--ui-border)] bg-[var(--ui-surface)] p-1">
          {[
            { id: 'all', label: 'All' },
            { id: 'type', label: 'Fonts' },
            { id: 'layout', label: 'Header' },
            { id: 'colors', label: 'Colors' },
            { id: 'elements', label: 'Sections' },
          ].map((tab) => (
            <button
              key={tab.id}
              type="button"
              onClick={() => setStudioTab(tab.id)}
              className={`rounded-md py-1 text-[10px] font-bold transition-colors ${
                studioTab === tab.id
                  ? 'bg-[var(--ui-brand)] text-white'
                  : 'text-[var(--ui-muted)] hover:text-[var(--ui-text)]'
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>
      </div>

      {/* 1. TYPOGRAPHY & CANVA FONT PAIRINGS */}
      {showSection('type') && (
        <div className="space-y-3 rounded-xl border border-[var(--ui-border)] bg-[var(--ui-surface)] p-3.5">
          <div className="flex items-center justify-between">
            <label className="flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wider text-[var(--ui-text)]">
              <Type className="h-3.5 w-3.5 text-[var(--ui-brand)]" />
              Typography & Font Pairings
            </label>
            <span className="text-[10px] font-medium text-[var(--ui-muted)]">
              {(13 * currentFontScale).toFixed(1)}px base
            </span>
          </div>

          {/* 1-Click Canva Font Pairings */}
          <div>
            <div className="mb-1.5 text-[10px] font-semibold uppercase tracking-wide text-[var(--ui-muted)]">
              Curated Font Pairings
            </div>
            <div className="grid grid-cols-2 gap-1.5">
              {FONT_PAIRINGS.map((pair) => {
                const isSelected =
                  preferences.fontPairingId === pair.id ||
                  (currentHeadingFont === pair.headingFont && currentFont === pair.fontFamily);
                return (
                  <button
                    key={pair.id}
                    type="button"
                    onClick={() => applyPairing(pair)}
                    className={`rounded-lg border p-2 text-left transition-all ${
                      isSelected
                        ? 'border-[var(--ui-brand)] bg-[var(--ui-brand)]/10 ring-1 ring-[var(--ui-brand)]/40'
                        : 'border-[var(--ui-border)] bg-[var(--ui-bg)] hover:border-[var(--ui-brand)]/50'
                    }`}
                  >
                    <div
                      className="truncate text-xs font-bold text-[var(--ui-text)]"
                      style={{ fontFamily: pair.headingFont }}
                    >
                      {pair.name}
                    </div>
                    <div
                      className="truncate text-[10px] text-[var(--ui-muted)]"
                      style={{ fontFamily: pair.fontFamily }}
                    >
                      {pair.subtitle}
                    </div>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Independent Heading Font & Body Font */}
          <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
            <div>
              <label
                htmlFor="canva-heading-font"
                className="mb-1 block text-[10px] font-semibold uppercase tracking-wide text-[var(--ui-muted)]"
              >
                Heading Font
              </label>
              <select
                id="canva-heading-font"
                value={currentHeadingFont}
                onChange={(e) => {
                  onUpdatePreferences?.({
                    ...preferences,
                    headingFont: e.target.value,
                    fontPairingId: 'custom',
                  });
                }}
                className="w-full rounded-lg border border-[var(--ui-border)] bg-[var(--ui-bg)] px-2.5 py-2 text-xs font-semibold text-[var(--ui-text)] outline-none focus:border-[var(--ui-brand)]"
                style={{ fontFamily: currentHeadingFont }}
              >
                {FONT_OPTIONS.map((f) => (
                  <option key={f.id} value={f.family} style={{ fontFamily: f.family }}>
                    {f.name} ({f.category})
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label
                htmlFor="canva-body-font"
                className="mb-1 block text-[10px] font-semibold uppercase tracking-wide text-[var(--ui-muted)]"
              >
                Body Font
              </label>
              <select
                id="canva-body-font"
                value={currentFont}
                onChange={(e) => {
                  onUpdatePreferences?.({
                    ...preferences,
                    fontFamily: e.target.value,
                    fontPairingId: 'custom',
                  });
                }}
                className="w-full rounded-lg border border-[var(--ui-border)] bg-[var(--ui-bg)] px-2.5 py-2 text-xs font-semibold text-[var(--ui-text)] outline-none focus:border-[var(--ui-brand)]"
                style={{ fontFamily: currentFont }}
              >
                {FONT_OPTIONS.map((f) => (
                  <option key={f.id} value={f.family} style={{ fontFamily: f.family }}>
                    {f.name} ({f.category})
                  </option>
                ))}
              </select>
            </div>
          </div>

          {/* Font Size & Name Scale Sliders */}
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <div className="rounded-lg border border-[var(--ui-border)] bg-[var(--ui-bg)] p-2.5">
              <div className="mb-1 flex items-center justify-between text-[10px] font-semibold text-[var(--ui-text)]">
                <span>Body Text Scale</span>
                <span>{Math.round(currentFontScale * 100)}%</span>
              </div>
              <input
                type="range"
                aria-label="Body Text Scale"
                min={0.85}
                max={1.15}
                step={0.05}
                value={currentFontScale}
                onChange={(e) => updatePref('fontScale', parseFloat(e.target.value))}
                className="w-full accent-[var(--ui-brand)]"
              />
              <div className="mt-1 flex justify-between text-[9px] text-[var(--ui-muted)]">
                <button type="button" onClick={() => updatePref('fontScale', 0.9)} className="hover:text-[var(--ui-text)]">
                  90% Compact
                </button>
                <button type="button" onClick={() => updatePref('fontScale', 1)} className="hover:text-[var(--ui-text)]">
                  100%
                </button>
                <button type="button" onClick={() => updatePref('fontScale', 1.1)} className="hover:text-[var(--ui-text)]">
                  110% Large
                </button>
              </div>
            </div>

            <div className="rounded-lg border border-[var(--ui-border)] bg-[var(--ui-bg)] p-2.5">
              <div className="mb-1 flex items-center justify-between text-[10px] font-semibold text-[var(--ui-text)]">
                <span>Name Heading Scale</span>
                <span>{Math.round(currentNameScale * 100)}%</span>
              </div>
              <input
                type="range"
                aria-label="Name Heading Scale"
                min={0.85}
                max={1.3}
                step={0.05}
                value={currentNameScale}
                onChange={(e) => updatePref('nameScale', parseFloat(e.target.value))}
                className="w-full accent-[var(--ui-brand)]"
              />
              <div className="mt-1 flex justify-between text-[9px] text-[var(--ui-muted)]">
                <button type="button" onClick={() => updatePref('nameScale', 0.9)} className="hover:text-[var(--ui-text)]">
                  Subtle
                </button>
                <button type="button" onClick={() => updatePref('nameScale', 1)} className="hover:text-[var(--ui-text)]">
                  Balanced
                </button>
                <button type="button" onClick={() => updatePref('nameScale', 1.25)} className="hover:text-[var(--ui-text)]">
                  Hero
                </button>
              </div>
            </div>
          </div>

          {/* Heading Case + Letter Spacing + Line Height */}
          <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
            <div>
              <div className="mb-1 text-[10px] font-semibold uppercase tracking-wide text-[var(--ui-muted)]">
                Heading Case
              </div>
              <div className="grid grid-cols-3 gap-1">
                {[
                  { id: 'uppercase', label: 'CAPS' },
                  { id: 'capitalize', label: 'Title' },
                  { id: 'none', label: 'Natural' },
                ].map((opt) => (
                  <button
                    key={opt.id}
                    type="button"
                    onClick={() => updatePref('headingCase', opt.id)}
                    className={chipBtnClass(currentHeadingCase === opt.id)}
                  >
                    {opt.label}
                  </button>
                ))}
              </div>
            </div>

            <div>
              <div className="mb-1 text-[10px] font-semibold uppercase tracking-wide text-[var(--ui-muted)]">
                Letter Tracking
              </div>
              <div className="grid grid-cols-3 gap-1">
                {[
                  { id: 'tight', label: 'Tight' },
                  { id: 'normal', label: 'Normal' },
                  { id: 'wide', label: 'Wide' },
                ].map((opt) => (
                  <button
                    key={opt.id}
                    type="button"
                    onClick={() => updatePref('letterSpacing', opt.id)}
                    className={chipBtnClass(currentLetterSpacing === opt.id)}
                  >
                    {opt.label}
                  </button>
                ))}
              </div>
            </div>
          </div>

          {/* Line Spacing Slider */}
          <div className="rounded-lg border border-[var(--ui-border)] bg-[var(--ui-bg)] p-2.5">
            <div className="mb-1 flex items-center justify-between text-[10px] font-semibold text-[var(--ui-text)]">
              <span>Line Spacing</span>
              <span>{currentLineHeight.toFixed(2)}×</span>
            </div>
            <input
              type="range"
              aria-label="Line Spacing"
              min={1.15}
              max={1.7}
              step={0.05}
              value={currentLineHeight}
              onChange={(e) => updatePref('lineHeight', parseFloat(e.target.value))}
              className="w-full accent-[var(--ui-brand)]"
            />
          </div>
        </div>
      )}

      {/* 2. HEADER STYLE, COLUMNS & SPACING */}
      {showSection('layout') && (
        <div className="space-y-3 rounded-xl border border-[var(--ui-border)] bg-[var(--ui-surface)] p-3.5">
          <label className="flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wider text-[var(--ui-text)]">
            <Layout className="h-3.5 w-3.5 text-[var(--ui-brand)]" />
            Header Style & Page Layout
          </label>

          {/* Header Style Selector */}
          <div>
            <div className="mb-1.5 text-[10px] font-semibold uppercase tracking-wide text-[var(--ui-muted)]">
              Header Banner Style
            </div>
            <div className="grid grid-cols-2 gap-1.5 sm:grid-cols-3">
              {HEADER_STYLES.map((hs) => {
                const active = currentHeaderStyle === hs.id;
                return (
                  <button
                    key={hs.id}
                    type="button"
                    onClick={() => updatePref('headerStyle', hs.id)}
                    className={`rounded-lg border px-2 py-1.5 text-left transition-colors ${
                      active
                        ? 'border-[var(--ui-brand)] bg-[var(--ui-brand)]/10 text-[var(--ui-text)] ring-1 ring-[var(--ui-brand)]/40'
                        : 'border-[var(--ui-border)] bg-[var(--ui-bg)] text-[var(--ui-text)] hover:border-[var(--ui-brand)]/50'
                    }`}
                  >
                    <div className="text-[11px] font-bold">{hs.name}</div>
                    <div className="truncate text-[9px] text-[var(--ui-muted)]">{hs.desc}</div>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Column Structure */}
          <div>
            <div className="mb-1.5 text-[10px] font-semibold uppercase tracking-wide text-[var(--ui-muted)]">
              Column Structure
            </div>
            <div className="grid grid-cols-2 gap-1.5">
              {LAYOUT_OPTIONS.map((lay) => {
                const IconComp = lay.icon;
                const isSelected = currentLayout === lay.id;
                return (
                  <button
                    key={lay.id}
                    type="button"
                    onClick={() => updatePref('layout', lay.id)}
                    className={`flex items-center gap-2 rounded-lg border p-2 text-left transition-all ${
                      isSelected
                        ? 'border-[var(--ui-brand)] bg-[var(--ui-brand)]/10 ring-1 ring-[var(--ui-brand)]/40'
                        : 'border-[var(--ui-border)] bg-[var(--ui-bg)] hover:border-[var(--ui-brand)]/50'
                    }`}
                  >
                    <div
                      className={`flex h-6 w-6 shrink-0 items-center justify-center rounded-md ${
                        isSelected
                          ? 'bg-[var(--ui-brand)] text-white'
                          : 'bg-[var(--ui-surface)] text-[var(--ui-muted)]'
                      }`}
                    >
                      <IconComp className="h-3.5 w-3.5" />
                    </div>
                    <div className="min-w-0">
                      <div className="truncate text-[11px] font-bold text-[var(--ui-text)]">{lay.name}</div>
                      <div className="truncate text-[9px] text-[var(--ui-muted)]">{lay.desc}</div>
                    </div>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Paper Size, Margins, Section Gap */}
          <div className="grid grid-cols-1 gap-2 sm:grid-cols-3">
            <div className="min-w-0">
              <div className="mb-1 flex items-center gap-1 text-[10px] font-semibold uppercase tracking-wide text-[var(--ui-muted)]">
                <FileText className="h-3 w-3" /> Paper
              </div>
              <div className="flex items-center gap-1">
                {[
                  { id: 'a4', label: 'A4' },
                  { id: 'letter', label: 'Letter' },
                ].map((pf) => (
                  <button
                    key={pf.id}
                    type="button"
                    title={pf.label}
                    onClick={() => updatePref('paperFormat', pf.id)}
                    className={squeezeChipClass(currentPaperFormat === pf.id)}
                  >
                    {pf.label}
                  </button>
                ))}
              </div>
            </div>

            <div className="min-w-0">
              <div className="mb-1 flex items-center gap-1 text-[10px] font-semibold uppercase tracking-wide text-[var(--ui-muted)]">
                <Sliders className="h-3 w-3" /> Margins
              </div>
              <div className="flex items-center gap-1">
                {[
                  { id: 'compact', label: 'Tight' },
                  { id: 'normal', label: 'Std' },
                  { id: 'spacious', label: 'Wide' },
                ].map((m) => (
                  <button
                    key={m.id}
                    type="button"
                    title={m.label}
                    onClick={() => updatePref('marginSize', m.id)}
                    className={squeezeChipClass(currentMargin === m.id)}
                  >
                    {m.label}
                  </button>
                ))}
              </div>
            </div>

            <div className="min-w-0">
              <div className="mb-1 flex items-center gap-1 text-[10px] font-semibold uppercase tracking-wide text-[var(--ui-muted)]">
                <Layers className="h-3 w-3" /> Sec Gap
              </div>
              <div className="flex items-center gap-1">
                {[
                  { id: 'compact', label: 'Tight' },
                  { id: 'normal', label: 'Balanced' },
                  { id: 'relaxed', label: 'Airy' },
                ].map((sg) => (
                  <button
                    key={sg.id}
                    type="button"
                    title={sg.label}
                    onClick={() => updatePref('sectionGap', sg.id)}
                    className={squeezeChipClass(currentSectionGap === sg.id)}
                  >
                    {sg.label}
                  </button>
                ))}
              </div>
            </div>
          </div>
        </div>
      )}

      {/* 3. COLOR STUDIO */}
      {showSection('colors') && (
        <div className="space-y-3 rounded-xl border border-[var(--ui-border)] bg-[var(--ui-surface)] p-3.5">
          <div className="flex items-center justify-between">
            <label className="flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wider text-[var(--ui-text)]">
              <Palette className="h-3.5 w-3.5 text-[var(--ui-brand)]" />
              Color Palette Studio
            </label>
            <div className="flex items-center gap-1.5 text-[10px] font-mono text-[var(--ui-muted)]">
              <span className="h-3 w-3 rounded-full border border-black/15" style={{ backgroundColor: currentPrimary }} />
              <span className="h-3 w-3 rounded-full border border-black/15" style={{ backgroundColor: currentAccent }} />
            </div>
          </div>

          <div className="grid grid-cols-4 gap-1.5 sm:grid-cols-6">
            {COLOR_PALETTES.map((pal) => {
              const isSelected = currentPrimary.toLowerCase() === pal.primary.toLowerCase();
              return (
                <button
                  key={pal.id}
                  type="button"
                  onClick={() => applyPalette(pal)}
                  title={pal.name}
                  className={`flex flex-col items-center gap-1 rounded-lg border p-1.5 transition-all ${
                    isSelected
                      ? 'border-[var(--ui-brand)] bg-[var(--ui-brand)]/10 ring-1 ring-[var(--ui-brand)]/40'
                      : 'border-[var(--ui-border)] bg-[var(--ui-bg)] hover:border-[var(--ui-brand)]/50'
                  }`}
                >
                  <div className="flex h-6 w-6 overflow-hidden rounded-full border border-black/15">
                    <div className="h-full w-1/2" style={{ backgroundColor: pal.primary }} />
                    <div className="h-full w-1/2" style={{ backgroundColor: pal.accent }} />
                  </div>
                  <span className="w-full truncate text-center text-[9px] font-semibold text-[var(--ui-muted)]">
                    {pal.name.split(' ')[1] || pal.name}
                  </span>
                </button>
              );
            })}
          </div>

          {/* Custom Brand / Ink / Paper Pickers */}
          <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
            {[
              { key: 'primaryColor', label: 'Primary', value: currentPrimary, extra: 'themeColor' },
              { key: 'accentColor', label: 'Accent', value: currentAccent },
              { key: 'textColor', label: 'Body Ink', value: currentTextColor },
              { key: 'backgroundColor', label: 'Paper Bg', value: currentBgColor },
            ].map((picker) => (
              <div
                key={picker.key}
                className="flex items-center justify-between rounded-lg border border-[var(--ui-border)] bg-[var(--ui-bg)] px-2 py-1.5"
              >
                <div className="min-w-0">
                  <div className="text-[9px] font-semibold uppercase text-[var(--ui-muted)]">{picker.label}</div>
                  <div className="truncate font-mono text-[10px] font-bold text-[var(--ui-text)]">{picker.value}</div>
                </div>
                <input
                  type="color"
                  aria-label={picker.label}
                  value={picker.value}
                  onChange={(e) => {
                    const next = { ...preferences, [picker.key]: e.target.value };
                    if (picker.extra) next[picker.extra] = e.target.value;
                    onUpdatePreferences?.(next);
                  }}
                  className="h-6 w-6 shrink-0 cursor-pointer rounded border-0 bg-transparent p-0"
                />
              </div>
            ))}
          </div>

          {/* Paper Background Presets */}
          <div>
            <div className="mb-1 text-[10px] font-semibold uppercase tracking-wide text-[var(--ui-muted)]">
              Paper Stock Tone
            </div>
            <div className="grid grid-cols-4 gap-1.5">
              {PAPER_TINTS.map((tint) => (
                <button
                  key={tint.id}
                  type="button"
                  onClick={() => updatePref('backgroundColor', tint.hex)}
                  className={`flex items-center gap-1.5 rounded-lg border px-2 py-1 text-[10px] font-semibold ${
                    currentBgColor.toLowerCase() === tint.hex.toLowerCase()
                      ? 'border-[var(--ui-brand)] bg-[var(--ui-brand)]/10 text-[var(--ui-text)]'
                      : 'border-[var(--ui-border)] bg-[var(--ui-bg)] text-[var(--ui-muted)] hover:text-[var(--ui-text)]'
                  }`}
                >
                  <span className="h-3 w-3 shrink-0 rounded-full border border-black/20" style={{ backgroundColor: tint.hex }} />
                  <span className="truncate">{tint.name.split(' ')[1] || tint.name}</span>
                </button>
              ))}
            </div>
          </div>

          {lowContrastWarning && (
            <div className="flex items-start gap-2 rounded-lg border border-amber-500/40 bg-amber-500/10 p-2 text-[10px] text-amber-600 dark:text-amber-300">
              <AlertTriangle className="mt-0.5 h-3.5 w-3.5 shrink-0" />
              <span>{lowContrastWarning}</span>
            </div>
          )}
        </div>
      )}

      {/* 4. ELEMENTS: SKILLS, DIVIDERS, BULLETS & SECTIONS */}
      {showSection('elements') && (
        <div className="space-y-3 rounded-xl border border-[var(--ui-border)] bg-[var(--ui-surface)] p-3.5">
          <label className="flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wider text-[var(--ui-text)]">
            <Tag className="h-3.5 w-3.5 text-[var(--ui-brand)]" />
            Elements & Section Hierarchy
          </label>

          {/* Skill Chip Display Style */}
          <div>
            <div className="mb-1 text-[10px] font-semibold uppercase tracking-wide text-[var(--ui-muted)]">
              Skill Display Style
            </div>
            <div className="grid grid-cols-2 gap-1.5 sm:grid-cols-3">
              {SKILL_STYLES.map((st) => (
                <button
                  key={st.id}
                  type="button"
                  onClick={() => updatePref('skillStyle', st.id)}
                  className={chipBtnClass(currentSkillStyle === st.id)}
                >
                  {st.name}
                </button>
              ))}
            </div>
          </div>

          {/* Section Dividers & Bullet Decorators */}
          <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
            <div>
              <div className="mb-1 text-[10px] font-semibold uppercase tracking-wide text-[var(--ui-muted)]">
                Section Dividers
              </div>
              <div className="flex flex-wrap gap-1">
                {DIVIDER_STYLES.map((d) => (
                  <button
                    key={d.id}
                    type="button"
                    onClick={() => updatePref('dividerStyle', d.id)}
                    className={chipBtnClass(currentDivider === d.id)}
                  >
                    {d.name}
                  </button>
                ))}
              </div>
            </div>

            <div>
              <div className="mb-1 text-[10px] font-semibold uppercase tracking-wide text-[var(--ui-muted)]">
                Bullet Style
              </div>
              <div className="flex flex-wrap gap-1">
                {BULLET_STYLES.map((b) => (
                  <button
                    key={b.id}
                    type="button"
                    onClick={() => updatePref('bulletStyle', b.id)}
                    className={`flex items-center gap-1 ${chipBtnClass(currentBullet === b.id)}`}
                  >
                    <span>{b.symbol}</span>
                    <span>{b.name}</span>
                  </button>
                ))}
              </div>
            </div>
          </div>

          {/* Interactive Section Ordering & Visibility */}
          <div className="border-t border-[var(--ui-border)] pt-2.5">
            <div className="mb-1.5 flex items-center justify-between text-[10px] font-semibold uppercase tracking-wide text-[var(--ui-muted)]">
              <span>Section Order & Visibility</span>
              <span className="flex items-center gap-1 font-normal">
                <Check className="h-3 w-3 text-emerald-500" /> Instant Canvas Sync
              </span>
            </div>
            <div className="space-y-1">
              {sectionOrder.map((secKey, idx) => {
                const meta = SECTIONS_META.find((m) => m.key === secKey) || { key: secKey, label: secKey };
                const isVis = sectionVisibility[secKey] !== false;
                return (
                  <div
                    key={secKey}
                    className={`flex items-center justify-between rounded-lg border px-2.5 py-1.5 transition-all ${
                      isVis
                        ? 'border-[var(--ui-border)] bg-[var(--ui-bg)] text-[var(--ui-text)]'
                        : 'border-dashed border-[var(--ui-border)] bg-[var(--ui-bg)]/50 text-[var(--ui-muted)] opacity-65'
                    }`}
                  >
                    <div className="flex items-center gap-2">
                      <span className="w-4 text-[10px] font-mono text-[var(--ui-muted)]">{idx + 1}.</span>
                      <span className="text-xs font-semibold">{meta.label}</span>
                    </div>

                    <div className="flex items-center gap-1">
                      <button
                        type="button"
                        onClick={() => moveSection(idx, -1)}
                        disabled={idx === 0}
                        className="rounded p-1 text-[var(--ui-muted)] hover:bg-[var(--ui-surface)] hover:text-[var(--ui-text)] disabled:opacity-30"
                        title="Move Up"
                      >
                        <ArrowUp className="h-3 w-3" />
                      </button>
                      <button
                        type="button"
                        onClick={() => moveSection(idx, 1)}
                        disabled={idx === sectionOrder.length - 1}
                        className="rounded p-1 text-[var(--ui-muted)] hover:bg-[var(--ui-surface)] hover:text-[var(--ui-text)] disabled:opacity-30"
                        title="Move Down"
                      >
                        <ArrowDown className="h-3 w-3" />
                      </button>
                      <button
                        type="button"
                        onClick={() => toggleSectionVisibility(secKey)}
                        className={`ml-1 rounded p-1 ${
                          isVis
                            ? 'bg-emerald-500/15 text-emerald-500 hover:bg-emerald-500/25'
                            : 'bg-[var(--ui-surface)] text-[var(--ui-muted)] hover:text-[var(--ui-text)]'
                        }`}
                        title={isVis ? 'Hide Section' : 'Show Section'}
                      >
                        {isVis ? <Eye className="h-3 w-3" /> : <EyeOff className="h-3 w-3" />}
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
