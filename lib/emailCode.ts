import { supabase } from './supabase';

export const CODE_LENGTH = 6;
/** Supabase accepts one code request per address every 60 seconds. */
export const RESEND_SECONDS = 60;

const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export const normalizeEmail = (value: string) => value.trim().toLowerCase();
export const isEmail = (value: string) => EMAIL.test(value);

export type SendCodeResult = 'sent' | 'no_account' | 'too_soon' | 'failed';

/**
 * Emails a one-time code. Pass `newMember` only from the sign-up form: without it an
 * unknown address is refused instead of silently becoming an account.
 */
export async function sendCode(email: string, newMember?: Record<string, string>): Promise<SendCodeResult> {
  try {
    const { error } = await supabase.auth.signInWithOtp({
      email,
      options: newMember ? { shouldCreateUser: true, data: newMember } : { shouldCreateUser: false },
    });
    if (!error) return 'sent';
    if (error.code === 'otp_disabled' || /signups? not allowed/i.test(error.message)) return 'no_account';
    if (error.status === 429) return 'too_soon';
    console.warn('[Auth] code email failed:', error.message);
    return 'failed';
  } catch (e) {
    console.warn('[Auth] code email failed:', e);
    return 'failed';
  }
}

/** On success the auth listener in AuthContext picks up the session and the root layout opens the app. */
export async function verifyCode(email: string, token: string): Promise<'ok' | 'wrong' | 'failed'> {
  try {
    const { data, error } = await supabase.auth.verifyOtp({ email, token, type: 'email' });
    if (!error && data.session) return 'ok';
    // No status or a 5xx means the code was never judged, so don't blame the code.
    return error && (!error.status || error.status >= 500) ? 'failed' : 'wrong';
  } catch {
    return 'failed';
  }
}
