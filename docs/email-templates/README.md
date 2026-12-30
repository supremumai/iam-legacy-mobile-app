# Sign-in code emails

The app signs members in with a 6-digit emailed code (`lib/emailCode.ts`). Supabase sends the email, so these settings must be in place in the Supabase Dashboard before a build with code sign-in is used. Nothing in this repository applies them.

1. **Authentication → Emails → SMTP Settings:** custom SMTP must be on. The built-in email service only delivers to members of the Supabase team, at 2 emails an hour.
2. **Authentication → Sign In / Providers → Email:** Email provider on, new sign-ups allowed, OTP length **6**, expiration 3600 seconds.
3. **Authentication → Emails → Templates:** paste the two files below. They must show `{{ .Token }}` and must not contain `{{ .ConfirmationURL }}`.

| Template | Sent when | File | Subject |
|---|---|---|---|
| Confirm sign up | A new address creates an account | `confirm-signup.html` | `{{ .Token }} is your I Am Legacy code` |
| Magic link or OTP | An existing member signs in | `magic-link.html` | `{{ .Token }} is your I Am Legacy code` |

The sign-up form saves the app language as `locale`, which picks English or Spanish. Members without it get English.

"Use a password instead" on the sign-in screen stays for App Review, whose testers cannot read our emails, and for members who already have a password.
