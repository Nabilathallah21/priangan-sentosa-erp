import "server-only";

function escapeHtml(input: string): string {
  const amp = String.fromCharCode(38);
  const map: Record<string, string> = {
    [amp]: amp + "amp;",
    "<": amp + "lt;",
    ">": amp + "gt;",
    '"': amp + "quot;",
    "'": amp + "#39;",
  };
  return input.replace(/[&<>"']/g, (ch) => map[ch] ?? ch);
}

export async function sendBossResetLinkEmail(params: {
  bossEmails: string[];
  targetName: string;
  targetUsername: string;
  targetRole: string;
  resetUrl: string;
  reason?: string;
}): Promise<{ delivered: boolean; mode: "resend" | "noop"; error?: string }> {
  const apiKey = process.env.RESEND_API_KEY?.trim();
  const from = process.env.MAIL_FROM?.trim() || "onboarding@resend.dev";

  if (!apiKey) {
    console.warn("[mailer] RESEND_API_KEY belum dikonfigurasi; email tidak terkirim.");
    return { delivered: false, mode: "noop", error: "RESEND_API_KEY belum diatur" };
  }

  if (params.bossEmails.length === 0) {
    console.warn("[mailer] Alamat email BOSS kosong; email tidak terkirim.");
    return { delivered: false, mode: "noop", error: "email BOSS belum diatur" };
  }

  const safeName = escapeHtml(params.targetName);
  const safeUsername = escapeHtml(params.targetUsername);
  const safeRole = escapeHtml(params.targetRole);
  const safeReason = escapeHtml(params.reason || "-");
  const safeUrl = escapeHtml(params.resetUrl);

  try {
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
            <li><b>Nama:</b> ${safeName}</li>
            <li><b>Username:</b> ${safeUsername}</li>
            <li><b>Role:</b> ${safeRole}</li>
            <li><b>Alasan:</b> ${safeReason}</li>
          </ul>
          <p>Link reset sekali pakai (berlaku 30 menit):</p>
          <p><a href="${safeUrl}">${safeUrl}</a></p>
        `,
      }),
    });

    if (!res.ok) {
      const errText = await res.text();
      console.error("[mailer] Gagal kirim email ke BOSS:", res.status, errText);
      return { delivered: false, mode: "noop", error: `Resend HTTP ${res.status}` };
    }

    return { delivered: true, mode: "resend" };
  } catch (err) {
    console.error("[mailer] Error koneksi ke Resend:", err);
    return { delivered: false, mode: "noop", error: "koneksi ke Resend gagal" };
  }
}