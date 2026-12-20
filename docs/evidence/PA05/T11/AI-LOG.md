# PA05 T11 — Đối chiếu phiên bản triển khai ngày 15/12/2026

- **Tool** — OpenAI Codex.
- **Asked for** — Rà các điểm còn hiệu lực trong [review #165](https://github.com/2609-AWAD-23-3/leetkob/pull/165#pullrequestreview-6336116429) theo [quyết định hoãn release](https://github.com/2609-AWAD-23-3/leetkob/pull/165#issuecomment-7709960267) và [T11](https://github.com/2609-AWAD-23-3/leetkob/issues/75).
- **Changed** — Trên nền `ca62796` của #168, ghi kết quả `GET https://app.flytest.io.vn/version` vào [PA5.md](../../../../PA5.md). Lúc 16:45:43 (UTC+7), HTTP 200, commit `f36864c`, `tag: null`. Tách riêng các bước kiểm tra tag, chân trang và migration sau deploy.
- **Rejected** — Bỏ khẳng định `pa5` đang chạy vì trái với phản hồi của máy chủ. Giữ nguyên mã nguồn đã được sửa trong #171.
- **Checks** — Trên bản trích từ `develop` tại `b91bb2e`, lần chạy đầu thiếu `ops/grafana`, khiến test dashboard báo `ENOENT` (17/18, exit 1). Bổ sung thư mục từ cùng commit và chạy lại với Node 24.22.1. `npm ci --ignore-scripts --no-fund --no-audit --prefer-offline`, `npm run build` và `node --import tsx --test tests/observability.test.ts tests/unit/worker-integration.test.mjs` đều exit 0 (18/18). Các test kiểm tra log stdout, OTLP và sự kiện `hard_rules.evaluated` qua evaluator của CLI.
- **By hand** — Phúc đã ghi nhận kết quả kiểm tra Viewer và tài khoản ứng dụng trên preview ở [#70](https://github.com/2609-AWAD-23-3/leetkob/issues/70) và [#71](https://github.com/2609-AWAD-23-3/leetkob/issues/71). Lượt này chỉ đối chiếu bằng chứng, chưa xác minh quyền đọc Prometheus của người chấm hoặc trạng thái migration trên máy chủ.
- **Kiểm tra tài liệu** — Trên nhánh #168 tại `ca62796` cùng thay đổi cục bộ, `git diff --check` và `npm run format-check` đều exit 0. Kiểm tra riêng tệp nhật ký mới và các liên kết tương đối trong ba tệp Markdown.

## 17/12/2026 — Kiểm tra lại #168 trước khi mở PR lên main

- **Tool** — OpenAI Codex, GitHub CLI, Vitest.
- **Asked for** — Chốt hồ sơ T11 và chuẩn bị PR release để Vượng, Phúc review.
- **Lỗi phát hiện** — [CI trên `0cb16ee`](https://github.com/2609-AWAD-23-3/leetkob/actions/runs/49965863650/job/154012013674) báo 2 lỗi trong 155 test web. Khi sửa UI hạn nộp, assistant đã bỏ sót hai fixture phụ thuộc ngày chạy. Trên bản ghép thử `4e342a0`, đổi đồng hồ từ một ngày trước sang một ngày sau hạn 15/12 làm lab đóng, nhãn Trực tiếp biến mất và trang đọc lại lab sau đăng nhập. Mock 401 trả lại cùng một `Response` đã đọc hết body.
- **Changed** — Cố định giờ trong test SSE khi lab còn mở. Test 401 đặt giờ sau hạn một giây, tạo phản hồi mới cho từng lượt đọc và kiểm tra đủ ba request gồm 401, tải lại sau đăng nhập và xác minh hạn. Mỗi test khôi phục đồng hồ khi kết thúc.
- **Rejected** — Giữ nguyên hành vi đóng lab, các assertion cũ và thời hạn của fixture. Không dời ngày hết hạn sang năm sau hoặc tăng timeout để che lỗi.
- **Checks** — Trên `4e342a0` cùng thay đổi test, Node 24.22.1, `TZ=Asia/Ho_Chi_Minh npm --prefix web test -- tests/app.test.tsx -t 'bảng Giao diện đổi|nền động không render|sidebar xếp lab|lab giữ khung|gom SSE dồn dập|401 trở về đăng nhập|sinh viên qua hạn'` trả 0, cả 7 test qua. Đây là kiểm tra với API giả.

## 20/12/2026 — Đối chiếu preview và hồ sơ hạn mức trên #172

- **Tool và yêu cầu** — Codex qua Orca, GitHub CLI và Node.js. Vượng đề nghị phân biệt hai lượt T15 với nghiệm thu sau khi triển khai tag và tích hợp #179 từ `develop`.
- **Changed** — Tại `5f79e24`, báo cáo ghi `GET /version` trả commit của `pa5`. Ngày 20/12, `Invoke-RestMethod https://app.flytest.io.vn/version` trả `shortCommit` là `f36864c`, `tag` là `null`. Codex sửa mở đầu và tiêu chí 1, ghi rõ còn phải đối chiếu phiên bản và đi đủ 6 bước theo #114 sau deploy.
- **Rejected** — Khi tích hợp `9e20393` vào `b5c317b`, bỏ liên kết ảnh PA04 cũ. Giữ ảnh đã che thông tin của #179 và liên kết ADR 0001. Chưa dùng hai lượt preview để xác nhận bản gắn tag.
- **Checks** — Trên `b5c317b` cùng bản sửa báo cáo, Node 24.22.1, npm 11.19.1, `MODEL_OFF=1`. Kiểm bằng Node và Git xác nhận 12 liên kết nội bộ tồn tại, README và ảnh khớp `9e20393`, biên bản chỉ khác phần bỏ liên kết ảnh cũ (exit 0). `npm run type-check` lần đầu exit 1 vì thiếu `exceljs`. Sau `npm ci --ignore-scripts --no-audit --no-fund --prefer-offline`, lint, type-check, `npm test` (773 đạt, 4 bỏ qua) và `git diff --check` đều exit 0.

## 20/12/2026 — Kiểm tra bản triển khai của tag pa5

- **Yêu cầu và công cụ** — Vỹ đề nghị đồng bộ hồ sơ sau deploy và bỏ chức danh trong bảng thành viên README. Codex dùng Git, GitHub CLI, PowerShell và Chrome ẩn danh.
- **Thay đổi** — Đồng bộ T07, T11 và T15 từ #71, #75, #176 và #114. Giữ riêng hai lượt preview và lần thử ZIP chưa có `ACCESS.md`. Bỏ chức danh ở commit `972dd4b`, giữ nguyên tên và liên kết của cả ba thành viên.
- **Kiểm tra** — Lúc 15:21–15:23 GMT+7, `git rev-list -n 1 pa5` và [GET /version](https://app.flytest.io.vn/version) trả cùng SHA `d93281d1400bfeb40a0b22dfabe88bc320c56c60`. Trang đăng nhập trả HTTP 200, chân trang hiện `d93281d` và `pa5`, [health](https://app.flytest.io.vn/health) trả `ok`. [Biên bản trên #71](https://github.com/2609-AWAD-23-3/leetkob/issues/71#issuecomment-7883320699).
- **Giới hạn** — Ở lần kiểm tra lúc 15:21–15:23, thư mục Drive mở được trong phiên ẩn danh nhưng chưa có video. Không đánh dấu hoàn tất recording, ZIP cuối hoặc thời gian duy trì dịch vụ. Giữ nguyên tag và bản triển khai.

## 20/12/2026 — Đối chiếu T11 với lượt QA cuối của T15

- **Yêu cầu và công cụ** — Theo [góp ý của Vượng](https://github.com/2609-AWAD-23-3/leetkob/pull/180#issuecomment-7887259992), Codex dùng Git và GitHub CLI đối chiếu [#181](https://github.com/2609-AWAD-23-3/leetkob/pull/181) với #180. Playwright điều khiển ba phiên Chrome để quay T11 bằng OBS. FFmpeg kiểm tra file MP4.
- **Thay đổi** — Giữ nguyên T15 từ `08c6b31` khi tích hợp vào `56d0e43`. Cập nhật T11 và báo cáo tự chấm trên nhánh sau tag. [Lượt QA](../T15/final-d93281d/README.md) hoàn thành bước 6 sau khi phiên bị gián đoạn. Vỹ quay riêng một lượt liên tục 6 phút 46 giây trên cùng phiên bản và tải lên Drive. Codex đã mở link ở mục 6.3 bằng Chrome chưa đăng nhập và kiểm tra đầu, giữa, cuối video.
- **Lỗi và cách phát hiện** — Khi kiểm tra khung hình OBS, Codex thấy chữ phản hồi API ở lần thử A1 đầu tiên quá nhỏ. Trong cùng lượt quay, Codex hiển thị lại yêu cầu với chữ lớn hơn và xác nhận máy chủ vẫn trả `409 appeal-before-publish` trước khi TA công bố điểm.
- **Giới hạn** — Bằng chứng hai lần Publish bị chặn thuộc T15. T11 chỉ bấm Publish sau khi đã duyệt 3/3. [Đối chiếu B3/B4](../T15/b3-d93281d/README.md) còn thiếu Q1, M1–M9 trên deployment và kiểm tra dữ liệu sau khi tải lại ngay sau từng yêu cầu bị từ chối. Giữ #114 mở. Chưa xác nhận ZIP cuối hoặc việc nộp bài.

## 20/12/2026 — Chốt video, ZIP và xác nhận nộp bài

- **Công cụ** — Codex, Playwright và OBS cho lượt quay mới, FFmpeg kiểm tra MP4, Python và Git kiểm ZIP, GitHub CLI đối chiếu review.
- **Lỗi và cách phát hiện** — Khi so bản quay 6:46 với [biên bản T15](../T15/final-d93281d/README.md), Vỹ nhận ra kịch bản cũ chỉ thử Publish sau khi duyệt đủ. Codex kiểm lại kịch bản rồi bổ sung hai lần thử bị từ chối và kiểm tra hàng đợi sau khi tải lại.
- **Thay đổi** — Vỹ thay bản cũ bằng lượt quay liên tục 7:22. [Phúc kiểm độc lập](https://github.com/2609-AWAD-23-3/leetkob/issues/176#issuecomment-7890217424) và thấy Publish bị chặn ở 02:27 và 03:29. Phúc cũng đối chiếu gói nộp với tag và [xác minh chi phí hai lab bằng Prometheus](https://github.com/2609-AWAD-23-3/leetkob/issues/75#issuecomment-7890222084). Cập nhật hồ sơ sau tag theo review và xác nhận đã nộp trên Classroom.
- **Giới hạn** — Ảnh Classroom chỉ hiển thị một phần tên tệp. Kết quả kiểm byte áp dụng cho ZIP được review riêng. Không đưa ảnh tài khoản, ZIP hoặc thông tin đăng nhập lên GitHub. Giữ nguyên tag và bản đã nộp.
