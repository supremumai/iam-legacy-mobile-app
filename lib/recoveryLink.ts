export const PASSWORD_RESET_URL = 'iam-legacy-mobile-app://reset-password';

/**
 * Reads the session (or error) that Supabase Auth appends to the password reset
 * redirect as a URL fragment. Returns null when the URL is not a recovery link.
 */
export function parseRecoveryLink(
  url: string,
): { access_token: string; refresh_token: string } | { error: string } | null {
  if (!url.includes('reset-password')) return null;
  const params = new Map<string, string>();
  for (const part of url.split(/[?#&]/).slice(1)) {
    const eq = part.indexOf('=');
    if (eq <= 0) continue;
    try {
      params.set(part.slice(0, eq), decodeURIComponent(part.slice(eq + 1).replace(/\+/g, ' ')));
    } catch {
      // Ignore malformed pairs.
    }
  }
  const error = params.get('error_description') ?? params.get('error');
  if (error) return { error };
  const access_token = params.get('access_token');
  const refresh_token = params.get('refresh_token');
  return access_token && refresh_token ? { access_token, refresh_token } : null;
}
