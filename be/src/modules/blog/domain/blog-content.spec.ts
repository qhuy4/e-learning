import { validateBlogContent } from './blog-content';
import { blogSlug } from './blog-slug';
import { blogImageFormat } from '../presentation/blog-media.service';

describe('Blog content validation', () => {
  const text = (marks: unknown[]) => ({
    type: 'doc',
    content: [
      {
        type: 'paragraph',
        content: [{ type: 'text', text: 'Learn English', marks }],
      },
    ],
  });

  it('normalizes Vietnamese slugs', () => {
    expect(blogSlug('Đọc hiểu tiếng Anh!')).toBe('doc-hieu-tieng-anh');
  });

  it('preserves supported marks and strips executable HTML attributes', () => {
    const result = validateBlogContent(
      text([
        {
          type: 'link',
          attrs: { href: 'https://example.com', onclick: 'alert(1)' },
        },
        { type: 'textStyle', attrs: { color: '#aabbcc' } },
      ]),
    );
    expect(result.text).toBe('Learn English');
    expect(JSON.stringify(result.content)).not.toContain('onclick');
  });

  it.each([
    'javascript:alert(1)',
    'data:text/html,hello',
    'https://example.com@evil.test',
    'https://examp\nle.com',
  ])('rejects unsafe URLs %s', (href) =>
    expect(() =>
      validateBlogContent(text([{ type: 'link', attrs: { href } }])),
    ).toThrow(),
  );

  it('rejects unsupported embeds, excessive nesting and invalid CSS', () => {
    expect(() =>
      validateBlogContent({
        type: 'doc',
        content: [
          { type: 'youtube', attrs: { src: 'https://example.com/video' } },
        ],
      }),
    ).toThrow();
    expect(() =>
      validateBlogContent(
        text([
          { type: 'textStyle', attrs: { color: 'url(https://example.com)' } },
        ]),
      ),
    ).toThrow();
    let child = { type: 'paragraph' } as Record<string, unknown>;
    for (let i = 0; i < 26; i++)
      child = { type: 'blockquote', content: [child] };
    expect(() =>
      validateBlogContent({ type: 'doc', content: [child] }),
    ).toThrow();
  });

  it('checks MIME and image signatures instead of trusting a file extension', () => {
    const file = (body: Buffer, type = 'image/png') =>
      ({ mimetype: type, buffer: body }) as Express.Multer.File;
    expect(
      blogImageFormat(file(Buffer.from('<svg onload="alert(1)"></svg>'))),
    ).toBeNull();
    const png = Buffer.from([
      137, 80, 78, 71, 13, 10, 26, 10, 0, 0, 0, 0, 0, 0, 0, 0,
    ]);
    expect(blogImageFormat(file(png))).toBe('png');
    expect(blogImageFormat(file(png, 'image/jpeg'))).toBeNull();
  });
});
