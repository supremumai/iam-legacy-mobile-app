// ─── Color Tokens ─────────────────────────────────────────────────────────────
// Semantic role names – change a value here to repaint the whole app.
// Batch 91: applied new brand palette (Legacy Black / Deep Charcoal / Legacy Gold /
//           Rich Gold / Warm Champagne / Soft Ivory). Only RGB base changed per token;
//           every rgba opacity channel is preserved exactly as-was.
// Batch 92: split into darkColors (= Batch 91 values) + lightColors (new light mode).
//           Colors (static export) still points to darkColors for backwards-compat:
//           screens not yet migrated to useColors() keep working unchanged.
//           Migrated screens call useColors() from ThemeContext to get the active set.
// Layout redesign: text tokens are solid colours that meet a 4.5:1 contrast on both
//           surfaces, borders are neutral, and gold is reserved for actions and active state.
// ─────────────────────────────────────────────────────────────────────────────

// ─── DARK set (Batch 91 values, unchanged) ────────────────────────────────────
export const darkColors = {

  // ── Surfaces ─────────────────────────────────────────────────────────────────
  background:     '#0D0D0C',  // main screen bg
  surface:        '#1B1A18',  // cards, sheets, inputs
  surfaceAlt:     '#262522',  // raised: icon buttons, chips, selected rows
  surfacePanel:   '#1B1A18',  // quiz options, simulator cards
  surfaceDeep:    '#262522',  // quiz explanation box
  errorSurface:   '#1C0000',  // Deep Charcoal + red tint – destructive action button bg (admin)

  // ── Brand gold ───────────────────────────────────────────────────────────────
  gold:           '#C8A96B',  // Legacy Gold – icons, CTAs, highlights                    (157×)
  goldStrong:     '#C8A96B',
  goldMid:        '#C8A96B',

  // ── Text ─────────────────────────────────────────────────────────────────────
  textPrimary:    '#F7F4EC',  // headings, main labels, post text
  textSecondary:  '#CFC9BC',  // body copy, icons (11:1 on background)
  textMuted:      '#B3AC9E',  // supporting text (8:1)
  textTertiary:   '#9C9588',  // meta text (6:1)
  textFaint:      '#8C867A',  // timestamps, disabled (5:1)
  textPlaceholder: '#8C867A',  // input placeholder

  // ── White fills (ultra-low opacity) ──────────────────────────────────────────
  whiteOverlay20: 'rgba(255,255,255,0.2)',   // grab handle bg – CommentsSheet
  whiteOverlay10: 'rgba(255,255,255,0.1)',   // very subtle tint – tab strips, tracks       (8×)
  whiteOverlay4:  'rgba(255,255,255,0.04)',  // ghost tint – input field bg                 (4×)
  playIconColor:  'rgba(255,255,255,0.9)',   // play button icon – YouTubePreview.tsx

  // ── Gold borders ─────────────────────────────────────────────────────────────
  borderSubtle:   'rgba(255,248,230,0.08)',  // hairlines between rows
  border:         'rgba(255,248,230,0.13)',  // cards, inputs
  borderStrong:   'rgba(200,169,107,0.55)',  // focus / selected

  // ── Scrim / overlay ──────────────────────────────────────────────────────────
  overlay:        'rgba(0,0,0,0.55)',        // dark scrim over images/content              (13×)
  bgDisabled:     'rgba(10,9,0,0.5)',        // disabled CTA text/icon – edit-post.tsx

  // ── State ────────────────────────────────────────────────────────────────────
  error:          '#F2685F',
  success:        '#10b981',
  warning:        '#f59e0b',
  successBg:      'rgba(16,185,129,0.15)',
  warningBg:      'rgba(245,158,11,0.15)',
  errorBg:        'rgba(239,68,68,0.15)',
  successBorder:  'rgba(200,169,107,0.4)',
  errorBorder:    'rgba(200,169,107,0.35)',

} as const;

// ─── LIGHT set (Batch 92 mapping) ─────────────────────────────────────────────
// Design decisions documented per token:
// • whiteOverlay* → darkOverlay*: on light bg, "subtle layer" = dark overlay at same
//   opacity. Same visual role, different direction. Named keys preserved for compat.
// • overlay scrim: kept dark (rgba(0,0,0,0.55)) — modal scrims are dark in both modes.
// • playIconColor: kept white — it renders over colorful video thumbnails, not app bg.
// • gold: darker than the dark-mode gold so it stays readable on ivory.
// • successBg/warningBg/errorBg: opacity 0.12 (vs 0.15 dark) — semaphore bg chips
//   need slightly lower saturation to avoid over-punching on bright surfaces.
// • successBorder/errorBorder: base changed to Rich Gold (182,139,58), same opacities.
// • bgDisabled: ivory-hue equivalent at 0.5, matching dark's bg-hue color.
export const lightColors = {

  // ── Surfaces ─────────────────────────────────────────────────────────────────
  background:     '#FAF7F0',  // main screen bg
  surface:        '#FFFFFF',  // cards, sheets, inputs
  surfaceAlt:     '#EFEADF',  // raised: icon buttons, chips, selected rows
  surfacePanel:   '#FFFFFF',  // quiz options, simulator cards
  surfaceDeep:    '#F6EFDF',  // quiz explanation box
  errorSurface:   '#FFF0F0',  // Very light pink – destructive action button bg

  // ── Brand gold ───────────────────────────────────────────────────────────────
  gold:           '#85601B',  // darker gold: readable as text and under ivory labels (5:1)
  goldStrong:     '#85601B',
  goldMid:        '#85601B',

  // ── Text ─────────────────────────────────────────────────────────────────────
  textPrimary:    '#1E1D1A',  // headings, main labels, post text
  textSecondary:  '#45423B',  // body copy, icons
  textMuted:      '#5C584E',  // supporting text
  textTertiary:   '#6B665B',  // meta text
  textFaint:      '#746F63',  // timestamps, disabled
  textPlaceholder: '#7A7568',  // input placeholder

  // ── Dark overlays (flipped from white overlays in dark mode) ─────────────────
  // On a light bg, a "subtle layer" is a dark (black) overlay at the same opacity.
  // The token names are preserved so existing usages get the equivalent visual role.
  whiteOverlay20: 'rgba(0,0,0,0.2)',    // dark overlay – grab handle bg (same role, flipped)
  whiteOverlay10: 'rgba(0,0,0,0.1)',    // dark overlay – tab strips, tracks
  whiteOverlay4:  'rgba(0,0,0,0.04)',   // dark overlay – input field bg ghost tint
  playIconColor:  'rgba(255,255,255,0.9)',   // kept white – over video thumbnails (not app bg)

  // ── Gold borders ─────────────────────────────────────────────────────────────
  borderSubtle:   'rgba(40,32,12,0.09)',  // hairlines between rows
  border:         'rgba(40,32,12,0.16)',  // cards, inputs
  borderStrong:   'rgba(133,96,27,0.55)',  // focus / selected

  // ── Scrim / overlay ──────────────────────────────────────────────────────────
  overlay:        'rgba(0,0,0,0.55)',       // dark scrim – works in both modes (kept same)
  bgDisabled:     'rgba(245,241,232,0.5)', // ivory-hue disabled – light-mode equivalent of dark's bg-hue

  // ── State ────────────────────────────────────────────────────────────────────
  error:          '#C4302B',
  success:        '#0B7A55',
  warning:        '#96600A',
  successBg:      'rgba(16,185,129,0.12)',  // 0.12 vs 0.15: lighter on bright surfaces
  warningBg:      'rgba(245,158,11,0.12)',  // 0.12 vs 0.15: lighter on bright surfaces
  errorBg:        'rgba(239,68,68,0.12)',   // 0.12 vs 0.15: lighter on bright surfaces
  successBorder:  'rgba(182,139,58,0.4)',   // Rich Gold on light (was Legacy Gold in dark)
  errorBorder:    'rgba(182,139,58,0.35)',  // Rich Gold on light (was Legacy Gold in dark)

} as const;

// ─── Backwards-compat static export ──────────────────────────────────────────
// Screens not yet migrated to useColors() import Colors directly.
// It always returns the dark set — those screens won't react to theme changes
// until they replace `Colors` with `const colors = useColors()`.
export const Colors = darkColors;

export type ColorToken = keyof typeof darkColors;
