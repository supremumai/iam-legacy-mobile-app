// Maps the app locale ('en' | 'es') to the BCP 47 locale tag used for Intl APIs.
// 'es-US' gives Spanish month/day names while preserving the 12-hour AM/PM format
// expected by US Hispanic users — 'es-ES' and 'es-MX' switch to 24h, so avoid them.
function toIntlLocale(appLocale: string): string {
  return appLocale === 'es' ? 'es-US' : 'en-US';
}

/** Month and day for the date block on event cards, in the reader's time zone. */
export function formatDateBlock(iso: string | null, locale: string): { month: string; day: string } {
  const date = iso ? new Date(iso) : null;
  if (!date || Number.isNaN(date.getTime())) return { month: '—', day: '—' };
  return {
    month: date.toLocaleString(toIntlLocale(locale), { month: 'short' }).replace('.', '').toUpperCase(),
    day: String(date.getDate()),
  };
}

/** e.g. "Thu, Dec 10 · 7:00 PM" (en) or "jue, 10 de dic · 7:00 p. m." (es) */
export function formatEventWhen(iso: string, locale: string): string {
  const date = new Date(iso);
  const day = date.toLocaleDateString(toIntlLocale(locale), { weekday: 'short', month: 'short', day: 'numeric' });
  return `${day} · ${formatTime(date, locale)}`;
}

/**
 * "MMM D" label from a Date object, in the reader's time zone.
 * e.g. "DEC 10" (en) or "DIC 10" (es)
 */
export function formatMonthDayLabel(date: Date, locale: string): string {
  return (
    date.toLocaleString(toIntlLocale(locale), { month: 'short' }).toUpperCase() +
    ' ' +
    date.getDate()
  );
}

/**
 * "MMM D, YYYY" from a Date object.
 * e.g. "Dec 10, 2024" (en) or "dic. 10, 2024" (es)
 */
export function formatDateFull(date: Date, locale: string): string {
  return date.toLocaleDateString(toIntlLocale(locale), {
    month: 'short',
    day: 'numeric',
    year: 'numeric',
  });
}

/**
 * "MMM D" from a Date object (no year).
 * e.g. "Dec 10" (en) or "dic. 10" (es)
 */
export function formatDateShort(date: Date, locale: string): string {
  return date.toLocaleDateString(toIntlLocale(locale), {
    month: 'short',
    day: 'numeric',
  });
}

/**
 * 12-hour time string (no seconds).
 * e.g. "7:00 PM" (en) or "7:00 p. m." (es-US)
 */
export function formatTime(date: Date, locale: string): string {
  return date.toLocaleTimeString(toIntlLocale(locale), {
    hour: 'numeric',
    minute: '2-digit',
  });
}
