/**
 * Quy tắc đặt mật khẩu, khớp với validation phía BE
 * (MinLength(8) + chữ hoa + chữ thường + ký tự đặc biệt).
 */
export const passwordHint =
  "Tối thiểu 8 ký tự, gồm chữ hoa, chữ thường và ký tự đặc biệt.";

export const isStrongPassword = (value: string) =>
  value.length >= 8 &&
  /[A-Z]/.test(value) &&
  /[a-z]/.test(value) &&
  /[^A-Za-z0-9]/.test(value);
