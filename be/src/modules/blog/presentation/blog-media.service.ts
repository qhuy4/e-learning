import { BadRequestException, Inject, Injectable } from '@nestjs/common';
import { randomUUID } from 'node:crypto';
import {
  FILE_STORAGE,
  FileStorage,
} from '@/common/storage/domain/interface/file-storage.interface';

const PNG = Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]);
export const BLOG_IMAGE_LIMIT = 6 * 1024 * 1024;

export function blogImageFormat(file?: Express.Multer.File) {
  const data = file?.buffer;
  if (!data || data.length < 16 || data.length > BLOG_IMAGE_LIMIT) return null;
  if (file.mimetype === 'image/png' && data.subarray(0, 8).equals(PNG))
    return 'png';
  if (
    file.mimetype === 'image/jpeg' &&
    data[0] === 255 &&
    data[1] === 216 &&
    data[2] === 255
  )
    return 'jpg';
  if (
    file.mimetype === 'image/webp' &&
    data.toString('ascii', 0, 4) === 'RIFF' &&
    data.toString('ascii', 8, 12) === 'WEBP' &&
    ['VP8 ', 'VP8L', 'VP8X'].includes(data.toString('ascii', 12, 16))
  )
    return 'webp';
  return null;
}

@Injectable()
export class BlogMediaService {
  constructor(@Inject(FILE_STORAGE) private readonly storage: FileStorage) {}
  async upload(file: Express.Multer.File) {
    const extension = blogImageFormat(file);
    if (!extension)
      throw new BadRequestException(
        'Chỉ hỗ trợ ảnh PNG, JPEG, WebP tối đa 6 MB.',
      );
    const key = 'blog/' + randomUUID() + '.' + extension;
    const url = this.storage.getPublicUrl(key);
    if (!url) throw new Error('Chưa cấu hình URL lưu trữ ảnh Blog.');
    await this.storage.upload({
      key,
      body: file.buffer,
      contentType: file.mimetype,
      contentLength: file.buffer.length,
    });
    return { url };
  }
}
