const messages: Readonly<Partial<Record<string, string>>> = {
  unauthenticated: 'Phiên đăng nhập đã hết',
  'invalid-credentials': 'Sai tên đăng nhập hoặc mật khẩu',
  'username-taken': 'Tên đăng nhập đã có người dùng',
  forbidden: 'Không có quyền xem trang này',
  'not-found': 'Không tìm thấy',
  validation: 'Dữ liệu chưa hợp lệ',
  'invalid-json': 'Yêu cầu bị lỗi định dạng',
  'rate-limited': 'Thử quá nhiều lần, đợi một lát',
  'payload-too-large': 'Tệp quá lớn, tối đa 64 KB',
  'unsupported-media-type': 'Định dạng yêu cầu không được hỗ trợ',
  internal: 'Máy chủ đang gặp lỗi',
  'invite-code-invalid': 'Mã mời không đúng hoặc đã được đổi',
  'not-a-ta': 'Tài khoản này không phải TA',
  'appeal-before-publish': 'Chưa công bố điểm, chưa thể khiếu nại',
  'submission-not-requeueable':
    'Bài không còn ở trạng thái chấm lỗi hoặc lab đã công bố điểm. Hãy tải lại hàng chờ.',
  'submission-not-found': 'Không tìm thấy bài nộp này',
  'appeal-already-exists': 'Khoản trừ này đã được khiếu nại',
  'appeal-window-closed': 'Đã hết hạn khiếu nại',
  'deduction-not-found': 'Bài này không có khoản trừ đó',
  'submission-not-counted': 'Bài này không phải bài được tính',
  'appeal-already-decided': 'Khiếu nại này đã được quyết định trước đó',
  'lab-not-published': 'Lab chưa công bố, chưa thể chỉnh điểm',
  'lab-content-published': 'Lab đã công bố điểm. Nội dung đã khoá.',
  'lab-content-has-submissions':
    'Lab đã có bài nộp. Đề bài và test đã khóa. Bạn vẫn có thể sửa ràng buộc theo giới hạn.',
  'lab-content-stale':
    'Nội dung lab đã thay đổi. Đóng và mở lại form để lấy bản mới.',
  'lab-content-constraint-locked':
    'Lab đã mở. Chỉ được làm rõ câu chữ, giảm mức trừ hoặc xoá ràng buộc.',
  'before-deadline': 'Chưa tới hạn nộp, chưa thể Publish',
  'pending-reviews': 'Còn mục chưa chấm hoặc chưa review, chưa thể Publish',
  'student-has-submissions': 'Sinh viên đã nộp bài, không gỡ khỏi lớp được',
  network: 'Không kết nối được máy chủ',
};

const conflict = {
  submission: 'Lab đã đóng nhận bài',
  lab: 'Yêu cầu tạo lab trùng với lần gửi trước nhưng khác nội dung',
  username: 'Tên đăng nhập đã có người dùng',
  review: 'Lab đã công bố, quyết định review đã khoá',
};

export type ProblemContext = 'login' | keyof typeof conflict;

export function problemMessage(
  slug: string | undefined,
  context?: ProblemContext,
) {
  if (context === 'login' && slug === 'unauthenticated')
    return messages['invalid-credentials'];
  if (slug === 'conflict' && context && context !== 'login')
    return conflict[context];
  return slug && Object.hasOwn(messages, slug) ? messages[slug] : undefined;
}
