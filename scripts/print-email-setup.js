console.log(`
Uber-chef signup OTP — email delivery
=====================================

YOPmail only receives mail when the backend sends through a real provider.
Without SMTP or Resend, no message appears in the YOPmail inbox (use the
code on the verify page in local dev, or check backend logs).

Option A — SMTP (works with YOPmail), e.g. Brevo:
  SMTP_HOST=smtp-relay.brevo.com
  SMTP_PORT=587
  SMTP_USER=your-brevo-login-email
  SMTP_PASS=your-brevo-smtp-key
  SMTP_FROM="Uber-chef <noreply@yourdomain.com>"

Option B — Resend API:
  RESEND_API_KEY=re_...
  RESEND_FROM="Uber-chef <onboarding@resend.dev>"

Add these to chef-conn-backend/.env then restart: npm run dev
`);