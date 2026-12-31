import {
  emailButton,
  escapeEmailHtml,
  renderPiEMindEmail,
} from '@/common/mail/piemind-email';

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
      <div style="font-size:13px;line-height:20px;font-weight:bold;">${escapeEmailHtml(detail.label)}</div>
      <div style="margin-top:4px;${valueStyle}">${escapeEmailHtml(detail.value).replace(/\r?\n/g, '<br>')}</div>
    </div>`;
}

export function renderEmail(content: EmailContent): string {
  const { section, title, name, message, detail, action, note } = content;
  const body = `
    ${name ? `<p style="margin:0 0 10px;">Xin chào <strong>${escapeEmailHtml(name)}</strong>,</p>` : ''}
    <p style="margin:0;">${escapeEmailHtml(message)}</p>
    ${renderDetail(detail)}
    ${action ? emailButton(action.label, action.url) : ''}
    ${note ? `<p style="margin:22px 0 0;padding-top:16px;border-top:1px solid #edf0f4;font-size:14px;line-height:22px;color:#59657b;">${escapeEmailHtml(note)}</p>` : ''}`;
  return renderPiEMindEmail(title, body, section);
}
