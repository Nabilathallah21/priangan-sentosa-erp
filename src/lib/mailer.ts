import "server-only";

export async function sendBossResetLinkEmail(params: {
  bossEmails: string[];
  targetName: string;
  targetUsername: string;
  targetRole: string;
  resetUrl: string;
  reason?: string;
}): Promise<{ delivered: boolean; mode: "resend" | "noop" }> {
  const apiKey = process.env.RESEND_API_KEY?.trim();
  const from = process.env.MAIL_FROM?.trim() || "onboarding@resend.dev";

  if (!apiKey || params.bossEmails.length === 0) {
    console.warn("[mailer] RESEND_API_KEY atau email BOSS belum dikonfigurasi; email tidak terkirim.");
    return { delivered: false, mode: "noop" };
  }

  const res = await fetch("https://api.resend.com/emails", {
    method: "POST",
    headers: {
      Authorization: `Bearer ${apiKey}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify({
      from,
      to: params.bossEmails,
      subject: `[ERP] Permintaan Reset Password: ${params.targetUsername} (${params.targetRole})`,
      html: `
        <p>Ada permintaan reset password akun ERP:</p>
        <ul>
          <li><b>Nama:</b> ${params.targetName}</li>
          <li><b>Username:</b> ${params.targetUsername}</li>
          <li><b>Role:</b> ${params.targetRole}</li>
          <li><b>Alasan:</b> ${params.reason || "-"}</li>
        </ul>
        <p>Link reset sekali pakai (berlaku 30 menit):</p>
        <p><a href="${params.resetUrl}">${params.resetUrl}</a></p>
      `,
    }),
  });

  if (!res.ok) {
    const errText = await res.text();
    console.error("[mailer] Gagal kirim email ke BOSS:", res.status, errText);
    return { delivered: false, mode: "noop" };
  }

  return { delivered: true, mode: "resend" };
}