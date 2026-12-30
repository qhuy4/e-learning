/**
 * Địa chỉ gốc của 3 frontend, dùng cho link nhúng trong email và CORS.
 *
 * Mặc định theo NODE_ENV: production phải trỏ domain thật
 * (piemind.tech), dev trỏ vite local. Trước đây mọi nơi đều hard-code
 * localhost:517x làm mặc định -> khi biến môi trường FRONTEND_*_URL bị
 * thiếu trên production, email kích hoạt/reset mật khẩu chứa link chết
 * (bug N3). Đọc qua helper để chỉ còn MỘT định nghĩa mặc định đúng.
 */
const isProd = (): boolean => process.env.NODE_ENV === 'production';

const pick = (envName: string, prodUrl: string, devUrl: string): string => {
  const value = process.env[envName]?.trim();
  return value && value.length > 0
    ? value.replace(/\/$/, '')
    : isProd()
      ? prodUrl
      : devUrl;
};

export const clientBaseUrl = (): string =>
  pick('FRONTEND_CLIENT_URL', 'https://piemind.tech', 'http://localhost:5173');

export const instructorBaseUrl = (): string =>
  pick(
    'FRONTEND_INSTRUCTOR_URL',
    'https://instructor.piemind.tech',
    'http://localhost:5175',
  );

export const adminBaseUrl = (): string =>
  pick(
    'FRONTEND_ADMIN_URL',
    'https://admin.piemind.tech',
    'http://localhost:5174',
  );
