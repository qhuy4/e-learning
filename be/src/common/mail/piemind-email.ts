import { join } from 'node:path';

const brandColor = '#F38181';
const brandInk = '#410007';
const brandLink = '#9E3F42';
const brandLogoCid = 'piemind-logo@piemind.tech';
const brandLogo = `cid:${brandLogoCid}`;

export function piemindEmailAttachments(html: string) {
  return html.includes(`src="${brandLogo}"`) ? [{
    filename: 'piemind-logo.png',
    path: join(__dirname, 'assets', 'piemind-logo.png'),
    contentType: 'image/png',
    contentDisposition: 'inline' as const,
    cid: brandLogoCid,
  }] : [];
}

export function escapeEmailHtml(value: string): string {
  return value.replace(/[&<>"']/g, (char) => ({
    '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;',
  })[char]!);
}

export function emailButton(label: string, url?: string, showFallback = false): string {
  if (!url || !/^https?:\/\/[^\s]+$/i.test(url)) return '';
  const href = escapeEmailHtml(url);
  return `<table role="presentation" cellspacing="0" cellpadding="0" style="margin:24px 0;"><tr><td bgcolor="${brandColor}" style="border-radius:8px;">
    <a href="${href}" style="display:inline-block;border:12px solid ${brandColor};color:${brandInk};font-weight:700;text-decoration:none;padding:0 10px;">${escapeEmailHtml(label)}</a>
  </td></tr></table>${showFallback ? `<p style="font-size:13px;color:#54505a;overflow-wrap:anywhere;word-break:break-all;">Nếu nút không mở được, hãy dùng <a href="${href}" style="color:${brandLink};">liên kết này</a>.</p>` : ''}`;
}

export function renderPiEMindEmail(title: string, bodyHtml: string, category = 'Thông báo hệ thống'): string {
  return `<!doctype html><html lang="vi"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><title>${escapeEmailHtml(title)}</title></head>
  <body style="margin:0;background:#f8f5f5;color:#242126;font-family:Arial,sans-serif;">
    <table role="presentation" width="100%" cellspacing="0" cellpadding="0" bgcolor="#f8f5f5"><tr><td align="center" style="padding:24px 12px;">
      <table role="presentation" width="100%" cellspacing="0" cellpadding="0" bgcolor="#ffffff" style="max-width:600px;border:1px solid #ebdede;">
        <tr><td bgcolor="${brandColor}" style="padding:18px 28px;">
          <table role="presentation" cellspacing="0" cellpadding="0"><tr>
            <td width="48"><img src="${brandLogo}" width="48" height="48" alt="" style="display:block;border:0;"></td>
            <td style="padding-left:12px;color:${brandInk};"><strong style="font-size:23px;">PiEMind</strong><br><span style="font-size:13px;">${escapeEmailHtml(category)}</span></td>
          </tr></table>
        </td></tr>
        <tr><td style="padding:24px 28px;font-size:15px;line-height:1.6;"><h1 style="font-size:24px;line-height:1.3;margin:0 0 16px;">${escapeEmailHtml(title)}</h1>${bodyHtml}</td></tr>
        <tr><td bgcolor="#fcf7f7" style="padding:16px 28px;color:#625963;font-size:12px;line-height:1.5;">Email tự động từ PiEMind. Vui lòng không trả lời email này.</td></tr>
      </table>
    </td></tr></table>
  </body></html>`;
}

