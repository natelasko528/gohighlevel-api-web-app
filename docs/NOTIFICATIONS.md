# Notifications: Email Digest & SMS Alerts

## SMS (Twilio)

Opt-in SMS alerts use the `lib/sms.ts` stub. When Twilio is configured, real sends go through the Twilio API.

### Environment variables (see `.env.example`)

| Variable | Description |
|----------|-------------|
| `TWILIO_ACCOUNT_SID` | Twilio account SID |
| `TWILIO_AUTH_TOKEN` | Twilio auth token |
| `TWILIO_PHONE_NUMBER` | Sender phone number (E.164) |

If these are not set, `sendSms()` is a no-op (returns success without sending). User preference for SMS is stored in `preferences.sms_alerts`; call `sendSms(userPhone, body)` only when the user has opted in.

## Email digest

Email digests can be implemented in either of these ways:

1. **Supabase Edge Function**  
   Deploy an Edge Function (e.g. `email-digest`) that:
   - Is invoked on a schedule (Supabase cron or external cron hitting the function URL).
   - Queries users with `preferences.email_digest = true`.
   - Builds a digest (e.g. from `api_cache` or GHL metrics) and sends email via Resend/SendGrid/Supabase SMTP.

2. **Database trigger + Edge Function**  
   A trigger on a table (e.g. when new high-value events are written) can call `net.http_post` to your Edge Function URL to queue or send digest content.

### Minimal Edge Function example

In your Supabase project you can add an Edge Function that accepts a POST with a shared secret and sends the digest (e.g. using Resend). Set `EMAIL_DIGEST_SECRET` and your email API keys in the function’s secrets.

No Edge Function is included in this repo by default; configure one in the Supabase dashboard and point your cron or trigger to it.
