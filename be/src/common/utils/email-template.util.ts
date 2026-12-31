interface EmailContent {
  section: string;
  title: string;
  name?: string;
  message: string;
  detail?: {
    label: string;
    value: string;
    type: 'reason' | 'amount' | 'voucher';
  };
  action?: { label: string; url?: string };
  note?: string;
}

function escapeHtml(value: string): string {
  return value
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#039;');
}

function renderDetail(detail: EmailContent['detail']): string {
  if (!detail?.value) return '';
  const styles = {
    reason: 'background-color:#fff6e6;color:#79420c;',
    amount: 'background-color:#e8f8f4;color:#126454;',
    voucher:
      'background-color:#fff2f1;color:#9e3f42;border:1px dashed #e89898;text-align:center;',
  };
  const valueStyle =
    detail.type === 'reason'
      ? 'font-size:15px;line-height:24px;'
      : 'font-size:22px;line-height:30px;font-weight:bold;';
  return `
    <div style="margin-top:20px;padding:14px 18px;border-radius:12px;${styles[detail.type]}">
      <div style="font-size:13px;line-height:20px;font-weight:bold;">${escapeHtml(detail.label)}</div>
      <div style="margin-top:4px;${valueStyle}">${escapeHtml(detail.value).replace(/\r?\n/g, '<br>')}</div>
    </div>`;
}

function renderAction(action: EmailContent['action']): string {
  if (!action?.url) return '';
  return `
    <div style="margin-top:24px;text-align:center;">
      <a href="${escapeHtml(action.url)}" style="display:inline-block;padding:14px 28px;border-radius:12px;background-color:#b43b4b;color:#ffffff;text-decoration:none;font-size:16px;line-height:22px;font-weight:bold;">${escapeHtml(action.label)}</a>
    </div>`;
}

// Dùng bảng và CSS nội tuyến để giữ bố cục khi ứng dụng email lọc thẻ style.
export function renderEmail(content: EmailContent): string {
  const { section, title, name, message, detail, action, note } = content;
  return `<!doctype html>
<html lang="vi">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width,initial-scale=1">
  <title>${escapeHtml(title)}</title>
</head>
<body style="margin:0;padding:0;">
  <div style="padding:28px 10px;background-color:#f5f6fa;font-family:Arial,sans-serif;">
    <table role="presentation" align="center" width="100%" cellpadding="0" cellspacing="0" border="0"
      style="max-width:580px;margin:0 auto;table-layout:fixed;background-color:#ffffff;border:1px solid #e5e7ee;border-radius:7px 7px 18px 18px;border-spacing:0;">
      <tr aria-hidden="true">
        <td width="50%" style="height:6px;background-color:#f38181;border-radius:18px 0 0 0;"></td>
        <td width="25%" style="height:6px;background-color:#fce38a;"></td>
        <td width="25%" style="height:6px;background-color:#95e1d3;border-radius:0 18px 0 0;"></td>
      </tr>
      <tr>
        <td colspan="3" style="padding:20px 6%;border-bottom:1px solid #edf0f4;">
          <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0">
            <tr>
              <td style="font-size:23px;line-height:28px;font-weight:bold;letter-spacing:-1px;color:#202b43;"><span style="color:#b43b4b;">PiE</span>Mind</td>
              <td align="right" style="padding-left:12px;font-size:13px;line-height:18px;color:#59657b;">${escapeHtml(section)}</td>
            </tr>
          </table>
        </td>
      </tr>
      <tr>
        <td colspan="3" style="padding:28px 6% 30px;font-size:16px;line-height:26px;color:#404c63;word-wrap:break-word;word-break:break-word;overflow-wrap:anywhere;">
          <h1 style="margin:0 0 20px;font-size:24px;line-height:32px;letter-spacing:-0.4px;color:#192339;">${escapeHtml(title)}</h1>
          ${name ? `<p style="margin:0 0 10px;">Xin chào <strong>${escapeHtml(name)}</strong>,</p>` : ''}
          <p style="margin:0;">${escapeHtml(message)}</p>
          ${renderDetail(detail)}
          ${renderAction(action)}
          ${note ? `<p style="margin:22px 0 0;padding-top:16px;border-top:1px solid #edf0f4;font-size:14px;line-height:22px;color:#59657b;">${escapeHtml(note)}</p>` : ''}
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
