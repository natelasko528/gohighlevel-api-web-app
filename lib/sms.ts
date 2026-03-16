/**
 * SMS send stub for opt-in alerts (Twilio).
 * Set TWILIO_ACCOUNT_SID, TWILIO_AUTH_TOKEN, TWILIO_PHONE_NUMBER in .env to enable.
 * When not configured, no-op (no throw). Used for urgent event notifications
 * when user has opted in via Settings > Notifications > SMS alerts.
 */

export type SmsResult = { ok: true } | { ok: false; error: string };

export async function sendSms(to: string, body: string): Promise<SmsResult> {
  const accountSid = process.env.TWILIO_ACCOUNT_SID;
  const authToken = process.env.TWILIO_AUTH_TOKEN;
  const from = process.env.TWILIO_PHONE_NUMBER;

  if (!accountSid || !authToken || !from) {
    // Stub: skip send when Twilio not configured (documented in .env.example)
    if (process.env.NODE_ENV === "development") {
      console.info("[SMS stub] Twilio not configured; skipping send to", to);
    }
    return { ok: true };
  }

  try {
    const res = await fetch(
      `https://api.twilio.com/2010-04-01/Accounts/${accountSid}/Messages.json`,
      {
        method: "POST",
        headers: {
          "Content-Type": "application/x-www-form-urlencoded",
          Authorization: "Basic " + Buffer.from(`${accountSid}:${authToken}`).toString("base64"),
        },
        body: new URLSearchParams({
          To: to,
          From: from,
          Body: body,
        }).toString(),
      }
    );

    if (!res.ok) {
      const err = (await res.json()) as { message?: string };
      return { ok: false, error: err.message ?? `Twilio ${res.status}` };
    }
    return { ok: true };
  } catch (e) {
    return {
      ok: false,
      error: e instanceof Error ? e.message : "SMS send failed",
    };
  }
}
