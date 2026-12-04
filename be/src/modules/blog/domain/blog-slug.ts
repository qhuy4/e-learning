import { randomBytes } from 'node:crypto';

export function blogSlug(value: string) {
  return value
    .normalize('NFD')
    .replace(/\p{M}/gu, '')
    .toLowerCase()
    .replace(/đ/g, 'd')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '');
}

export function blogPostSlug(title: string) {
  return (
    (blogSlug(title).slice(0, 140).replace(/-$/, '') || 'bai-viet') +
    '-' +
    randomBytes(5).toString('hex')
  );
}
