// Email alerts for the owners, sent through Resend (https://resend.com): one
// for each new website order, and a louder one for orders that need
// attention. Alerts never include customer names or addresses; the details
// stay in WOOD.
//
// Environment (Pages > Settings > Variables and Secrets):
//   RESEND_API_KEY   Resend API key with sending access (store as a secret).
//                    Leave unset to send no alerts.
//   ALERT_EMAIL_TO   Who gets the alerts: one address, or several separated by
//                    commas.
//   ALERT_EMAIL_FROM Optional sender, default
//                    "Stellar Woodworking <alerts@stellarwoodworking.com>"
//                    (its domain must be verified in Resend).
//   ALERT_LINK       Optional link added to each alert, e.g. WOOD's address.

const money = (value, currency) => (currency === "USD" ? `$${value}` : `${value} ${currency}`);

// Builds the alert for a captured payment from what WOOD returned when
// recording it. Returns null when there's nothing to say (a retry of an
// order that was already recorded and announced).
export function orderAlert({ record, amount, currency, delivery, items, captureId }) {
  const total = money(amount, currency);
  const key = `order-${captureId}`;
  if (!record) {
    return {
      subject: "Paid order NOT recorded in WOOD",
      text: `${total} was captured (PayPal ${captureId}) but WOOD couldn't be reached. It's saved for an Admin to replay.`,
      key,
    };
  }
  if (record.already_recorded) return null;
  const number = record.order_number || record.details?.order_number || "";
  if (!record.ok && !number) {
    // Paid, but WOOD refused to record it (e.g. the checkout session had ended).
    return {
      subject: "Paid order NOT recorded in WOOD",
      text: `${total} was captured (PayPal ${captureId}) but WOOD said: ${record.message || record.code || "unknown error"}`,
      key,
    };
  }
  if (!record.ok) {
    // Recorded, but flagged for an Admin (e.g. the amount didn't match).
    return {
      subject: `Order ${number} needs review`,
      text: `${total} paid. WOOD says: ${record.message || "see Exceptions in WOOD"}`,
      key,
    };
  }
  return {
    subject: `New order ${number}: ${total}`,
    text: `New website order ${number}\n${total} · ${delivery === "ship" ? "Ship" : "Pickup"} · ${items} item${items === 1 ? "" : "s"}\n\nThe customer's details are on the order in WOOD.`,
    key,
  };
}

// Sends an alert. Never throws: an alert that can't be sent is logged, and
// the order itself is unaffected.
export async function notify(env, alert) {
  if (!alert || !env.RESEND_API_KEY) return;
  const to = String(env.ALERT_EMAIL_TO || "").split(",").map((s) => s.trim()).filter(Boolean);
  if (!to.length) {
    console.error("email alert skipped: ALERT_EMAIL_TO is not set");
    return;
  }
  const text = env.ALERT_LINK ? `${alert.text}\n\nOpen WOOD: ${env.ALERT_LINK}` : alert.text;
  try {
    const res = await fetch("https://api.resend.com/emails", {
      method: "POST",
      headers: {
        Authorization: `Bearer ${env.RESEND_API_KEY}`,
        "Content-Type": "application/json",
        // Resend sends one email per key (for 24 hours), so a retried capture
        // can't alert twice.
        ...(alert.key ? { "Idempotency-Key": alert.key } : {}),
      },
      body: JSON.stringify({
        from: env.ALERT_EMAIL_FROM || "Stellar Woodworking <alerts@stellarwoodworking.com>",
        to,
        // Sandbox (preview) alerts say so, so they're never mistaken for real orders.
        subject: env.PAYPAL_ENV === "live" ? alert.subject : `[TEST] ${alert.subject}`,
        text,
      }),
      signal: AbortSignal.timeout(10000),
    });
    if (!res.ok) console.error("email alert failed", res.status, (await res.text()).slice(0, 200));
  } catch (err) {
    console.error("email alert failed", err);
  }
}
