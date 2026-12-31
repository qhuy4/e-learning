import { join } from 'node:path';

const brandColor = '#F38181';
const buttonColor = '#b43b4b';
const brandLink = '#9E3F42';
const brandLogoCid = 'piemind-logo@piemind.tech';
const brandLogo = `cid:${brandLogoCid}`;

export function piemindEmailAttachments(html: string) {
  return html.includes(`src="${brandLogo}"`)
    ? [
        {
          filename: 'piemind-logo.png',
          path: join(__dirname, 'assets', 'piemind-logo.png'),
          contentType: 'image/png',
          contentDisposition: 'inline' as const,
          cid: brandLogoCid,
        },
      ]
    : [];
}

export function escapeEmailHtml(value: string): string {
  return value.replace(
    /[&<>"']/g,
    (char) =>
      ({
        '&': '&amp;',
        '<': '&lt;',
        '>': '&gt;',
        '"': '&quot;',
        "'": '&#39;',
      })[char]!,
  );
}

export function emailButton(
  label: string,
  url?: string,
  showFallback = false,
): string {
  if (!url || !/^https?:\/\/[^\s]+$/i.test(url)) return '';
  const href = escapeEmailHtml(url);
  return `<table role="presentation" align="center" cellspacing="0" cellpadding="0" style="margin:24px auto 0;"><tr><td bgcolor="${buttonColor}" style="border-radius:12px;text-align:center;">
    <a href="${href}" style="display:inline-block;padding:14px 28px;color:#ffffff;text-decoration:none;font-size:16px;line-height:22px;font-weight:bold;">${escapeEmailHtml(label)}</a>
  </td></tr></table>${showFallback ? `<p style="font-size:13px;color:#54505a;">Nếu nút không mở được, hãy dùng <a href="${href}" style="color:${brandLink};">liên kết này</a>.</p>` : ''}`;
}

// Dùng bảng và CSS nội tuyến để giữ bố cục khi ứng dụng email lọc thẻ style.
export function renderPiEMindEmail(
  title: string,
  bodyHtml: string,
  category = 'Thông báo hệ thống',
): string {
  return `<!doctype html>
<html lang="vi">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width,initial-scale=1">
  <title>${escapeEmailHtml(title)}</title>
</head>
<body style="margin:0;padding:0;">
  <div style="padding:28px 10px;background-color:#f5f6fa;font-family:Arial,sans-serif;">
    <table role="presentation" align="center" width="100%" cellpadding="0" cellspacing="0" border="0"
      style="max-width:580px;margin:0 auto;table-layout:fixed;background-color:#ffffff;border:1px solid #e5e7ee;border-radius:7px 7px 18px 18px;border-spacing:0;">
      <tr aria-hidden="true">
        <td width="50%" style="height:6px;background-color:${brandColor};border-radius:18px 0 0 0;"></td>
        <td width="25%" style="height:6px;background-color:#fce38a;"></td>
        <td width="25%" style="height:6px;background-color:#95e1d3;border-radius:0 18px 0 0;"></td>
      </tr>
      <tr>
        <td colspan="3" style="padding:20px 6%;border-bottom:1px solid #edf0f4;">
          <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0">
            <tr>
              <td width="44"><img src="${brandLogo}" width="36" height="36" alt="" style="display:block;border:0;"></td>
              <td style="font-size:23px;line-height:28px;font-weight:bold;letter-spacing:-1px;color:#202b43;"><span style="color:#b43b4b;">PiE</span>Mind</td>
              <td align="right" style="padding-left:12px;font-size:13px;line-height:18px;color:#59657b;">${escapeEmailHtml(category)}</td>
            </tr>
          </table>
        </td>
      </tr>
      <tr>
        <td colspan="3" style="padding:28px 6% 30px;font-size:16px;line-height:26px;color:#404c63;word-wrap:break-word;word-break:break-word;overflow-wrap:anywhere;">
          <h1 style="margin:0 0 20px;font-size:24px;line-height:32px;letter-spacing:-0.4px;color:#192339;">${escapeEmailHtml(title)}</h1>
          ${bodyHtml}
        </td>
      </tr>
    </table>
    <p style="margin:16px auto 0;text-align:center;font-size:12px;line-height:19px;color:#637087;">
      Email tự động từ PiEMind. Vui lòng không trả lời email này.
    </p>
  </div>
</body>
</html>`;
}
