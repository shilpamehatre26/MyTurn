export interface EmailContent {
  subject: string;
  text: string;
  html: string;
}

const BRAND = "Meridian College of Technology, Mumbai";

const EMAIL_SUBJECTS: Record<string, string> = {
  "auth.registered": "Welcome to Meridian College â€“ Your MyTurn Account Is Ready",
  "token.booked": "MyTurn Booking Confirmed â€“ Meridian College",
  "token.near": "Your MyTurn Turn Is Approaching â€“ Meridian College",
  "token.called": "It's Your Turn! - Meridian College MyTurn",
  "token.recalled": "Reminder: Your MyTurn Token Was Recalled - Meridian College",
  "token.cancelled": "Your MyTurn Token Was Cancelled - Meridian College",
  "token.skipped": "Your MyTurn Token Was Skipped â€“ Meridian College",
  "token.completed": "Service Completed â€“ Meridian College MyTurn",
};

function escapeHtml(value: string): string {
  return value
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

export function buildEmail(
  type: string,
  title: string,
  message: string
): EmailContent {
  const subject = EMAIL_SUBJECTS[type] || title;
  const safeTitle = escapeHtml(title);
  const safeMessage = escapeHtml(message);
  const text = `${BRAND}\nMyTurn Queue Management\n\n${title}\n\n${message}\n\nPlease log in to MyTurn for more details.\n\nRegards,\n${BRAND}`;

  const html = `
<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <title>${escapeHtml(subject)}</title>
</head>
<body style="margin:0;padding:24px;background:#f3f5f9;font-family:Arial,Helvetica,sans-serif;color:#172033;">
  <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="max-width:600px;margin:0 auto;background:#ffffff;border-radius:12px;overflow:hidden;">
    <tr>
      <td style="padding:26px 32px;background:#173b70;color:#ffffff;">
        <div style="font-size:21px;font-weight:700;">Meridian College</div>
        <div style="font-size:12px;margin-top:5px;color:#dce8f8;">of Technology, Mumbai</div>
      </td>
    </tr>
    <tr>
      <td style="padding:32px;">
        <div style="font-size:12px;font-weight:700;letter-spacing:1px;text-transform:uppercase;color:#64748b;">MYTURN QUEUE UPDATE</div>
        <h1 style="font-size:23px;line-height:1.35;margin:12px 0 18px;color:#172033;">${safeTitle}</h1>
        <p style="font-size:15px;line-height:1.7;color:#475569;margin:0 0 24px;white-space:pre-line;">${safeMessage}</p>
        <p style="font-size:14px;line-height:1.6;color:#475569;margin:0;">Please log in to MyTurn for the latest queue information.</p>
      </td>
    </tr>
    <tr>
      <td style="padding:20px 32px;background:#f8fafc;border-top:1px solid #e8edf4;">
        <div style="font-size:13px;font-weight:700;color:#334155;">${BRAND}</div>
        <div style="font-size:12px;color:#64748b;margin-top:5px;">Automated message from MyTurn Queue Management. Please do not reply to this email.</div>
      </td>
    </tr>
  </table>
</body>
</html>`;

  return { subject, text, html };
}
