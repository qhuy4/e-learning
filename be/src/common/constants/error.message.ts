import { ErrorCode } from '@/common/enum/error-code.enum';

export const ERROR_MESSAGES: Record<ErrorCode, string> = {
  [ErrorCode.INTERNAL_SERVER_ERROR]: 'Đã xảy ra lỗi hệ thống. Vui lòng thử lại sau.',
  [ErrorCode.VALIDATION_ERROR]: 'Dữ liệu không hợp lệ',

  [ErrorCode.USER_NOT_FOUND]: 'Không tìm thấy người dùng',
  [ErrorCode.USER_ALREADY_EXISTS]: 'Người dùng đã tồn tại',
  [ErrorCode.INVALID_PASSWORD]: 'Mật khẩu không hợp lệ',
  [ErrorCode.INVALID_PERMISSION]: 'Không có quyền truy cập',
  [ErrorCode.PASSWORD_MISMATCH]: 'Mật khẩu không khớp',
  [ErrorCode.EMAIL_ALREADY_EXISTS]: 'Email đã tồn tại',
  [ErrorCode.INSTRUCTOR_APPLICATION_EMAIL_CONFLICT]:
    'Email của hồ sơ đã được sử dụng. Vui lòng kiểm tra tài khoản liên quan trước khi duyệt lại.',
  [ErrorCode.NAME_ALREADY_EXISTS]:
    'Tên hiển thị đã có người dùng khác sử dụng, vui lòng chọn tên khác',
  [ErrorCode.INVALID_CREDENTIALS]: 'Thông tin đăng nhập không hợp lệ',
  [ErrorCode.EMAIL_ALREADY_VERIFIED]: 'Email đã được xác minh',
  [ErrorCode.INVALID_EMAIL_VERIFICATION_TOKEN]:
    'Liên kết xác minh email không hợp lệ hoặc đã hết hạn',
  [ErrorCode.INVALID_PASSWORD_RESET_TOKEN]:
    'Liên kết đặt lại mật khẩu không hợp lệ hoặc đã hết hạn',
  [ErrorCode.EMAIL_VERIFICATION_REQUIRED]:
    'Vui lòng xác minh email trước khi đăng nhập',
  [ErrorCode.ACCOUNT_BLOCKED]: 'Tài khoản đã bị khóa',
  [ErrorCode.INVALID_GOOGLE_CREDENTIAL]: 'Phiên đăng nhập Google không hợp lệ',

  [ErrorCode.AVAILABILITY_CONFLICT]: 'Lịch đã tồn tại khung giờ này',

  [ErrorCode.COURSE_NOT_FOUND]: 'Khóa học không tồn tại',
  [ErrorCode.COURSE_NO_SECTIONS]:
    'Khóa học phải có ít nhất một chương trước khi gửi duyệt',
  [ErrorCode.COURSE_NO_LESSONS]:
    'Mỗi chương phải có ít nhất một bài học trước khi gửi duyệt',
  [ErrorCode.COURSE_THUMBNAIL_NOT_FOUND]: 'File thumbnail không tồn tại',
  [ErrorCode.COURSE_NOT_EDITABLE]:
    'Không thể chỉnh sửa khóa học ở trạng thái hiện tại',
  [ErrorCode.COURSE_PREVIEW_NOT_FOUND]: 'Không tìm thấy bản xem trước khóa học',

  [ErrorCode.SECTION_NOT_FOUND]: 'Chương không tồn tại',
  [ErrorCode.LESSON_NOT_FOUND]: 'Bài học không tồn tại',
  [ErrorCode.LESSON_LOCKED]:
    'Vui lòng hoàn thành bài học trước để mở khóa bài này',
  [ErrorCode.LESSON_NOTE_NOT_FOUND]: 'Ghi chú không tồn tại',
  [ErrorCode.LESSON_COMMENT_NOT_FOUND]: 'Bình luận không tồn tại',

  [ErrorCode.ORDER_NOT_FOUND]: 'Đơn hàng không tồn tại',
  [ErrorCode.ORDER_INVALID_STATUS_TRANSITION]:
    'Không thể chuyển trạng thái đơn hàng',
  [ErrorCode.ORDER_COURSE_DUPLICATE]: 'Khóa học bị trùng trong đơn hàng',
  [ErrorCode.ORDER_EMPTY]: 'Đơn hàng phải có ít nhất một khóa học',

  [ErrorCode.ENROLLMENT_NOT_FOUND]: 'Ghi danh không tồn tại',
  [ErrorCode.ENROLLMENT_ALREADY_EXISTS]: 'Đã ghi danh khóa học này',

  [ErrorCode.PAYMENT_NOT_FOUND]: 'Không tìm thấy giao dịch',
  [ErrorCode.PAYMENT_ALREADY_COMPLETED]: 'Giao dịch đã hoàn thành',
  [ErrorCode.PAYMENT_GATEWAY_ERROR]: 'Lỗi cổng thanh toán',
  [ErrorCode.PAYMENT_INVALID_STATUS_TRANSITION]:
    'Không thể chuyển trạng thái giao dịch',
  [ErrorCode.PAYMENT_CANNOT_CANCEL]: 'Không thể hủy giao dịch đã hoàn thành',
  [ErrorCode.PAYMENT_NO_TRANSACTION]: 'Giao dịch không có mã giao dịch',
  [ErrorCode.PAYMENT_REFUND_FAILED]: 'Hoàn tiền thất bại',

  [ErrorCode.COUPON_NOT_FOUND]: 'Mã giảm giá không tồn tại',
  [ErrorCode.COUPON_CODE_EXISTS]: 'Mã giảm giá đã tồn tại',

  [ErrorCode.CATEGORY_NOT_FOUND]: 'Danh mục không tồn tại',
  [ErrorCode.CATEGORY_SLUG_EXISTS]: 'Đường dẫn danh mục đã tồn tại',
  [ErrorCode.CATEGORY_CANNOT_PARENT_SELF]:
    'Danh mục không thể là cha của chính nó',

  [ErrorCode.INSTRUCTOR_NOT_FOUND]: 'Không tìm thấy giảng viên',
  [ErrorCode.INSTRUCTOR_PROFILE_NOT_FOUND]: 'Không tìm thấy hồ sơ giảng viên',
  [ErrorCode.TEACHER_REGISTRATION_NOT_FOUND]:
    'Không tìm thấy đăng ký giảng viên',
  [ErrorCode.INSTRUCTOR_APPLICATION_TOKEN_INVALID]:
    'Liên kết không hợp lệ, đã hết hạn hoặc đã được sử dụng',
  [ErrorCode.INSTRUCTOR_APPLICATION_NOT_FOUND]:
    'Không tìm thấy đơn đăng ký giảng viên',
  [ErrorCode.INSTRUCTOR_APPLICATION_ALREADY_EXISTS]:
    'Email này đã có đơn đăng ký giảng viên',
  [ErrorCode.INSTRUCTOR_APPLICATION_REAPPLY_TOO_SOON]:
    'Hồ sơ giảng viên đã bị từ chối. Vui lòng đăng ký lại sau 24 giờ',
  [ErrorCode.INSTRUCTOR_APPLICATION_NOT_EDITABLE]:
    'Đơn đăng ký không thể chỉnh sửa ở trạng thái hiện tại',
  [ErrorCode.INSTRUCTOR_CERTIFICATE_REQUIRED]:
    'Vui lòng tải lên ít nhất một chứng chỉ',
  [ErrorCode.INSTRUCTOR_CERTIFICATE_FILE_INVALID]: 'Tệp chứng chỉ không hợp lệ',

  [ErrorCode.PAYOUT_NOT_FOUND]: 'Không tìm thấy yêu cầu rút tiền',
  [ErrorCode.PAYOUT_ALREADY_PROCESSED]: 'Yêu cầu rút tiền đã được xử lý',
  [ErrorCode.PAYOUT_ACCOUNT_NOT_FOUND]: 'Tài khoản thanh toán không tồn tại',
  [ErrorCode.PAYOUT_ACCOUNT_REQUIRED]:
    'Bạn cần thêm tài khoản nhận tiền trước khi gửi yêu cầu rút',

  [ErrorCode.REVIEW_NOT_FOUND]: 'Không tìm thấy đánh giá',
  [ErrorCode.COURSE_QUESTION_NOT_FOUND]: 'Câu hỏi không tồn tại',
  [ErrorCode.COURSE_QUESTION_ANSWER_NOT_FOUND]: 'Câu trả lời không tồn tại',
  [ErrorCode.REVENUE_SPLIT_NOT_FOUND]: 'Chia sẻ doanh thu không tồn tại',
  [ErrorCode.NO_REVENUE_SPLITS_FOR_PERIOD]:
    'Không có doanh thu nào trong khoảng thời gian này',

  [ErrorCode.REVIEW_REPORT_NOT_FOUND]: 'Không tìm thấy báo cáo đánh giá',
  [ErrorCode.REVIEW_REPORT_ALREADY_EXISTS]:
    'Bạn đã báo cáo đánh giá này rồi',
  [ErrorCode.REVIEW_REPORT_INVALID_REASON]: 'Lý do báo cáo không hợp lệ',
  [ErrorCode.REVIEW_REPORT_RESOLVE_FAILED]: 'Không thể xử lý báo cáo',
  [ErrorCode.REVIEW_REPORT_DISMISS_FAILED]: 'Không thể từ chối báo cáo',
  [ErrorCode.REVIEW_REPORT_DELETE_FAILED]: 'Không thể xóa báo cáo',

  [ErrorCode.CERTIFICATE_NOT_FOUND]: 'Không tìm thấy chứng chỉ',
  [ErrorCode.INSTRUCTOR_CERTIFICATE_NOT_FOUND]:
    'Không tìm thấy chứng chỉ giảng viên',
  [ErrorCode.INSTRUCTOR_CERTIFICATE_REVIEW_FAILED]: 'Không thể duyệt chứng chỉ',

  [ErrorCode.NOTIFICATION_NOT_FOUND]: 'Không tìm thấy thông báo',
  [ErrorCode.NOTIFICATION_DELETE_FAILED]: 'Không thể xóa thông báo',

  [ErrorCode.ACHIEVEMENT_NOT_FOUND]: 'Không tìm thấy huy hiệu',
  [ErrorCode.ACHIEVEMENT_NAME_EXISTS]: 'Tên huy hiệu đã tồn tại',
  [ErrorCode.USER_ACHIEVEMENT_ALREADY_EXISTS]:
    'Người dùng đã nhận huy hiệu này',

  [ErrorCode.BOOKING_NOT_FOUND]: 'Không tìm thấy buổi đặt lịch',
  [ErrorCode.BOOKING_TIME_CONFLICT]: 'Khung giờ đặt lịch bị trùng',
  [ErrorCode.BOOKING_INVALID_STATUS_TRANSITION]:
    'Không thể chuyển trạng thái buổi đặt lịch',

  [ErrorCode.SKILL_NOT_FOUND]: 'Không tìm thấy kỹ năng',
  [ErrorCode.SKILL_EVIDENCE_SOURCE_NOT_FOUND]:
    'Không tìm thấy nguồn dữ liệu chứng minh kỹ năng',
  [ErrorCode.SKILL_EVIDENCE_NOT_FOUND]: 'Không tìm thấy bằng chứng kỹ năng',

  [ErrorCode.ASSESSMENT_NOT_FOUND]: 'Không tìm thấy bài đánh giá',
  [ErrorCode.MODEL_SERVICE_UNAVAILABLE]:
    'Dịch vụ đánh giá đang tạm thời không khả dụng',
  [ErrorCode.MODEL_SERVICE_ERROR]: 'Không thể phân tích bài viết',

  [ErrorCode.UNAUTHORIZED]: 'KHÔNG ĐƯỢC PHÉP',
};
