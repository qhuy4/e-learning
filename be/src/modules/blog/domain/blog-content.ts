import { BadRequestException } from '@nestjs/common';

export interface BlogNode {
  type: string;
  text?: string;
  attrs?: Record<string, unknown>;
  content?: BlogNode[];
  marks?: { type: string; attrs?: Record<string, unknown> }[];
}

const MARKS = new Set([
  'bold',
  'italic',
  'strike',
  'underline',
  'code',
  'link',
  'textStyle',
  'highlight',
]);
const COLORS = /^#[0-9a-f]{6}$/i;
const BLOCKS = [
  'paragraph',
  'heading',
  'blockquote',
  'bulletList',
  'orderedList',
  'codeBlock',
  'horizontalRule',
  'image',
  'youtube',
  'table',
];
const INLINE = ['text', 'hardBreak'];
const CHILDREN: Record<string, string[]> = {
  doc: BLOCKS,
  paragraph: INLINE,
  heading: INLINE,
  blockquote: BLOCKS,
  bulletList: ['listItem'],
  orderedList: ['listItem'],
  listItem: BLOCKS,
  codeBlock: ['text'],
  table: ['tableRow'],
  tableRow: ['tableCell', 'tableHeader'],
  tableCell: BLOCKS,
  tableHeader: BLOCKS,
};
const NONEMPTY = new Set([
  'blockquote',
  'bulletList',
  'orderedList',
  'listItem',
  'table',
  'tableRow',
  'tableCell',
  'tableHeader',
]);

function invalid(): never {
  throw new BadRequestException(
    'Cấu trúc hoặc định dạng nội dung Blog không hợp lệ.',
  );
}

function object(value: unknown): Record<string, unknown> {
  if (!value || typeof value !== 'object' || Array.isArray(value)) invalid();
  return value as Record<string, unknown>;
}

/**
 * URL không được chứa ký tự điều khiển (0x00-0x1F, 0x7F) hoặc khoảng trắng.
 * Kiểm tra theo code point thay vì regex để regex không chứa control character.
 */
function hasControlChar(value: string): boolean {
  return [...value].some((char) => {
    const code = char.codePointAt(0) ?? 0;
    return code <= 0x20 || code === 0x7f;
  });
}

export function safeBlogUrl(value: unknown, video = false): string {
  if (typeof value !== 'string' || value.length > 2048 || hasControlChar(value))
    invalid();
  try {
    const url = new URL(value);
    if (
      !['https:', 'http:'].includes(url.protocol) ||
      url.username ||
      url.password
    )
      invalid();
    if (video) {
      const path = url.pathname.split('/').filter(Boolean);
      const videoId =
        url.hostname === 'youtu.be'
          ? path[0]
          : [
                'www.youtube.com',
                'youtube.com',
                'm.youtube.com',
                'www.youtube-nocookie.com',
              ].includes(url.hostname)
            ? (url.searchParams.get('v') ??
              (['embed', 'shorts'].includes(path[0]) ? path[1] : undefined))
            : undefined;
      if (!videoId || !/^[a-z0-9_-]{11}$/i.test(videoId)) invalid();
    }
    return url.href;
  } catch {
    return invalid();
  }
}

function int(value: unknown, min: number, max: number, fallback: number) {
  if (value == null) return fallback;
  if (
    typeof value !== 'number' ||
    !Number.isInteger(value) ||
    value < min ||
    value > max
  )
    invalid();
  return value;
}

export function validateBlogContent(value: unknown) {
  const chunks: string[] = [];
  let count = 0;
  let characters = 0;

  function visit(input: unknown, depth: number, parent?: string): BlogNode {
    if (++count > 6000 || depth > 24) invalid();
    const raw = object(input);
    const type = raw.type;
    if (
      typeof type !== 'string' ||
      (parent ? !CHILDREN[parent]?.includes(type) : type !== 'doc')
    )
      invalid();
    const node: BlogNode = { type };
    const attrs = raw.attrs == null ? {} : object(raw.attrs);
    if (type === 'text') {
      if (
        typeof raw.text !== 'string' ||
        !raw.text ||
        (characters += raw.text.length) > 180000
      )
        invalid();
      node.text = raw.text;
      chunks.push(raw.text);
    }
    if (type === 'heading') node.attrs = { level: int(attrs.level, 1, 6, 2) };
    if (type === 'orderedList')
      node.attrs = { start: int(attrs.start, 1, 100000, 1) };
    if (
      type === 'codeBlock' &&
      typeof attrs.language === 'string' &&
      /^[a-z0-9+#-]{1,32}$/i.test(attrs.language)
    )
      node.attrs = { language: attrs.language };
    if (type === 'tableCell' || type === 'tableHeader') {
      node.attrs = {
        colspan: int(attrs.colspan, 1, 30, 1),
        rowspan: int(attrs.rowspan, 1, 100, 1),
      };
      if (
        Array.isArray(attrs.colwidth) &&
        attrs.colwidth.length === node.attrs.colspan
      ) {
        node.attrs.colwidth = attrs.colwidth.map((width) =>
          int(width, 0, 1600, 0),
        );
      }
    }
    if (type === 'image' || type === 'youtube') {
      node.attrs = { src: safeBlogUrl(attrs.src, type === 'youtube') };
      if (type === 'image') {
        for (const key of ['alt', 'title'])
          if (typeof attrs[key] === 'string')
            node.attrs[key] = attrs[key].slice(0, 200);
      }
    }
    if (raw.marks != null) {
      if (
        type !== 'text' ||
        !Array.isArray(raw.marks) ||
        raw.marks.length > MARKS.size ||
        (parent === 'codeBlock' && raw.marks.length)
      )
        invalid();
      node.marks = raw.marks.map((input) => {
        const mark = object(input);
        if (typeof mark.type !== 'string' || !MARKS.has(mark.type)) invalid();
        const markAttrs = mark.attrs == null ? {} : object(mark.attrs);
        if (mark.type === 'link')
          return {
            type: mark.type,
            attrs: { href: safeBlogUrl(markAttrs.href) },
          };
        if (
          ['textStyle', 'highlight'].includes(mark.type) &&
          markAttrs.color != null
        ) {
          if (
            typeof markAttrs.color !== 'string' ||
            !COLORS.test(markAttrs.color)
          )
            invalid();
          return { type: mark.type, attrs: { color: markAttrs.color } };
        }
        return { type: mark.type };
      });
    }
    if (raw.content != null) {
      if (!CHILDREN[type] || !Array.isArray(raw.content)) invalid();
      node.content = raw.content.map((child) => visit(child, depth + 1, type));
    }
    if (NONEMPTY.has(type) && !node.content?.length) invalid();
    if (type === 'doc' && !node.content?.length)
      node.content = [{ type: 'paragraph' }];
    if (type === 'listItem' && node.content?.[0]?.type !== 'paragraph')
      invalid();
    return node;
  }

  return { content: visit(value, 0), text: chunks.join(' ').trim() };
}
