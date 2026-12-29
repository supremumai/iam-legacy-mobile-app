/** Shared layout rules. Screens use these instead of their own numbers. */

/** Horizontal padding of every screen. */
export const GUTTER = 16;

/** Height of the bar at the top of every screen, below the status bar. */
export const HEADER_HEIGHT = 56;

/** From this window width (iPad landscape) the sidebar stays open. */
export const WIDE_BREAKPOINT = 1000;

/** Spread into a contentContainerStyle: full width on phones, a centred column on tablets. */
export const pageWidth = { width: '100%', maxWidth: 720, alignSelf: 'center' } as const;
