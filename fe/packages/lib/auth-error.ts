import { isAxiosError } from "axios";
import { passwordHint } from "./password-rule";

/**
 * BE trả lỗi theo shape: { error: { code, message, details } }
 * (xem be/src/common/exception/global.exception.ts).
 */
type ApiErrorPayload = {
  error?: {
    code?: string;
    message?: string;
    details?: { reason?: string } | string[];
  };
  message?: string;
};

const GENERIC_UNAVAILABLE =
  "Hệ thống đang tạm gián đoạn. Vui lòng thử lại sau ít phút.";

const LOGIN_ERROR_MESSAGES: Record<string, string> = {
  USER_NOT_FOUND: "Không tìm thấy tài khoản. Bạn kiểm tra lại email đăng nhập.",
  INVALID_CREDENTIALS: "Email hoặc mật khẩu không đúng. Vui lòng thử lại.",
  INVALID_PASSWORD:
    "Email hoặc mật khẩu không đúng, hoặc tài khoản không có quyền vào cổng này.",
  INVALID_PERMISSION: "Tài khoản không có quyền truy cập cổng này.",
  INVALID_GOOGLE_CREDENTIAL:
    "Phiên đăng nhập Google không hợp lệ hoặc đã hết hạn. Vui lòng chọn lại tài khoản Google.",
  EMAIL_VERIFICATION_REQUIRED:
    "Tài khoản chưa được kích hoạt. Vui lòng xác minh email trước khi đăng nhập.",
  ACCOUNT_BLOCKED:
    "Tài khoản đã bị khóa. Vui lòng liên hệ bộ phận hỗ trợ để được mở lại.",
  VALIDATION_ERROR: "Email hoặc mật khẩu chưa hợp lệ. Vui lòng kiểm tra lại.",
  BAD_REQUEST: "Email hoặc mật khẩu chưa hợp lệ. Vui lòng kiểm tra lại.",
};

const RECOVERY_ERROR_MESSAGES: Record<string, string> = {
  USER_NOT_FOUND: "Không tìm thấy tài khoản với email này.",
  INVALID_PASSWORD_RESET_TOKEN:
    "Liên kết đặt lại mật khẩu không hợp lệ hoặc đã hết hạn. Bạn hãy gửi lại yêu cầu.",
  VALIDATION_ERROR: "Dữ liệu bạn nhập chưa hợp lệ. Vui lòng kiểm tra lại.",
  BAD_REQUEST:
    "Liên kết không hợp lệ hoặc dữ liệu nhập chưa đúng. Vui lòng kiểm tra lại.",
};

const CHANGE_PASSWORD_ERROR_MESSAGES: Record<string, string> = {
  INVALID_PASSWORD: "Mật khẩu hiện tại không đúng.",
  USER_NOT_FOUND: "Không tìm thấy tài khoản của bạn.",
  PASSWORD_MISMATCH: "Mật khẩu nhập lại chưa khớp.",
  VALIDATION_ERROR: `Mật khẩu mới không đạt yêu cầu. ${passwordHint}`,
  BAD_REQUEST: `Mật khẩu mới không đạt yêu cầu. ${passwordHint}`,
};

function errorCodeOf(error: unknown): string | undefined {
  if (!isAxiosError(error)) return undefined;
  return (error.response?.data as ApiErrorPayload | undefined)?.error?.code;
}

function isUnavailable(error: unknown): boolean {
  if (!isAxiosError(error)) return false;
  const status = error.response?.status ?? 0;
  return !error.response || status >= 500;
}

/** Đổi lỗi đăng nhập (BE hoặc mạng) thành thông báo tiếng Việt thân thiện. */
export function loginErrorMessage(error: unknown): string {
  const code = errorCodeOf(error);
  const googleLogin = isAxiosError(error) && error.config?.url === "/auth/google";
  if (googleLogin && code === "INVALID_PERMISSION") {
    return "Email này chưa có quyền giảng viên. Hãy chọn tài khoản đã kích hoạt hoặc kiểm tra email duyệt hồ sơ.";
  }

  if (code === "ACCOUNT_BLOCKED" && isAxiosError(error)) {
    const details = error.response?.data?.error?.details;
    const reason = details && !Array.isArray(details) ? details.reason : "";
    return reason
      ? `Tài khoản đã bị khóa. Lý do: ${reason}`
      : LOGIN_ERROR_MESSAGES.ACCOUNT_BLOCKED;
  }

  if (googleLogin && code !== "INVALID_GOOGLE_CREDENTIAL" && code !== "EMAIL_VERIFICATION_REQUIRED") {
    return isUnavailable(error) ? GENERIC_UNAVAILABLE : "Không thể đăng nhập bằng Google. Vui lòng thử lại.";
  }
  if (code && LOGIN_ERROR_MESSAGES[code]) return LOGIN_ERROR_MESSAGES[code];
  if (isUnavailable(error)) return GENERIC_UNAVAILABLE;

  return "Không thể đăng nhập. Vui lòng kiểm tra lại email và mật khẩu.";
}

/** Thông báo lỗi cho luồng quên / đặt lại mật khẩu. */
export function recoveryErrorMessage(error: unknown): string {
  const code = errorCodeOf(error);

  if (code && RECOVERY_ERROR_MESSAGES[code])
    return RECOVERY_ERROR_MESSAGES[code];
  if (isUnavailable(error)) return GENERIC_UNAVAILABLE;

  return "Không thực hiện được yêu cầu. Vui lòng thử lại.";
}

/** Thông báo lỗi cho luồng đổi mật khẩu khi đang đăng nhập. */
export function changePasswordErrorMessage(error: unknown): string {
  const code = errorCodeOf(error);

  if (code && CHANGE_PASSWORD_ERROR_MESSAGES[code])
    return CHANGE_PASSWORD_ERROR_MESSAGES[code];
  if (isUnavailable(error)) return GENERIC_UNAVAILABLE;

  return "Không thể đổi mật khẩu. Vui lòng thử lại.";
}
