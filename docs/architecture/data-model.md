# LeeTKOB — Mô hình dữ liệu

Mục 0 là schema Postgres hiện hành, chốt ở PA05-T14 ([Issue #113](https://github.com/2609-AWAD-23-3/leetkob/issues/113)). Từ mục 1 trở đi là thiết kế store publish của PA02-T02, giữ lại làm lịch sử.

## 0. Schema Postgres hiện hành (PA05-T14)

**Thực hiện:** Vượng (vinny2707). **Reviewer:** Phúc (BHVPhuc). Contract nguồn: [classes.md](../contract/classes.md), [marks-appeals.md](../contract/marks-appeals.md), [review-queue.md](../contract/review-queue.md). Quy tắc database: [plan PA05 mục 2a](../plans/PA05.md).

Migration nằm ở [src/db/migrations/](../../src/db/migrations/). Chỉ thêm migration mới. PA05 thêm `0009_jobs_trace_context` (T06), `0010_pa05_classes_appeals_marks` (T14), `0011_lab_deadline_changes` và `0012_lab_content_changes` (T05), cùng `0013_user_contact_details` (#167).

### 0.1 Bảng và quan hệ

~~~mermaid
erDiagram
  users ||--o{ class_memberships : "thuộc"
  classes ||--o{ class_memberships : "có"
  classes ||--o{ labs : "có"
  labs ||--o{ lab_tests : "có"
  labs ||--o{ lab_constraints : "có"
  labs ||--o{ lab_deadline_changes : "lịch sử gia hạn"
  users ||--o{ lab_deadline_changes : "TA gia hạn"
  labs ||--o{ lab_content_changes : "lịch sử chỉnh sửa nội dung"
  users ||--o{ lab_content_changes : "TA chỉnh sửa"
  labs ||--o{ submissions : "nhận"
  users ||--o{ submissions : "nộp"
  submissions ||--o{ jobs : "chấm bởi"
  submissions ||--o{ verdicts : "một mỗi constraint"
  verdicts ||--o{ review_decisions : "lịch sử review"
  labs ||--o| publications : "công bố một lần"
  publications ||--o{ appeals : "chỉ sau Publish"
  verdicts ||--o| appeals : "một mỗi khoản trừ"
  publications ||--o{ mark_events : "chỉ sau Publish"
  submissions ||--o{ mark_events : "lịch sử điểm"
  appeals ||--o| mark_events : "accept ghi một event"
~~~

| Bảng | Một dòng là | Khoá và ràng buộc chính | Từ |
| --- | --- | --- | --- |
| `users` | Tài khoản `admin`, `TA` hoặc `student` | `username` unique sau khi chuẩn hoá. `email` là thông tin liên hệ tùy chọn. `student_number` là MSSV tùy chọn, chỉ dành cho sinh viên và unique khi được đặt. | 0001, 0003, 0013 |
| `classes` | Lớp | `invite_code` 8 ký tự trong `ABCDEFGHJKMNPQRSTUVWXYZ23456789`, unique, not null; `name` 1–100 ký tự sau trim; `created_at` | 0001, **0010** |
| `class_memberships` | Một người trong một lớp với vai trò `TA` hoặc `student` | PK `(user_id, class_id)`; index `(class_id, role)` | 0001, **0010** |
| `sessions` | Phiên đăng nhập (chỉ lưu SHA-256 của token) | | 0001 |
| `labs`, `lab_tests`, `lab_constraints` | Lab, test và ràng buộc kèm mức trừ | `deduction` trong (0, 10]; `model_cost_cap_usd` | 0001, 0007 |
| `lab_deadline_changes` | Một lần TA gia hạn | PK `(lab_id, deadline)`, FK tới lab và TA, `deadline > previous_deadline` và `deadline > changed_at` | 0011 |
| `lab_content_changes` | Một lần TA sửa đề, test hoặc ràng buộc | PK `(lab_id, revision)`, FK tới lab và người sửa, tên các trường đã thay đổi. Store ghi cùng transaction và dưới cùng khóa dòng của lab. | 0012 |
| `submissions` | Một lần nộp | unique `(id, lab_id)` làm đích cho khoá ngoại ghép | 0001, 0005, **0010** |
| `jobs` | Việc chấm trong queue | `trace_context` (W3C `traceparent`), `requeued_by`, `requeued_at`, `enqueued_at` | 0001, 0009, 0015, 0016 |
| `verdicts` | Kết quả soát một constraint của một bài, kèm quyết định TA | unique `(submission_id, constraint_id)`; **khoá sau Publish** | 0001, 0006, 0008, **0010** |
| `review_decisions` | Một lần TA đổi quyết định (FAQ-10) | chỉ thêm dòng; không thêm sau Publish | 0001, 0008, **0010** |
| `review_samples` | Mẫu 10% `pass` đã chọn của lab | | 0008 |
| `model_calls`, `lab_cost_reservations` | Call log của model, giữ chỗ cost cap (G4) | | 0001, 0002, 0007 |
| `publications` | Lab đã công bố | PK `lab_id`: tối đa một lần; không sửa, không xoá | 0001, **0010** |
| `appeals` | Khiếu nại một khoản trừ | xem 0.2 | **0010** |
| `mark_events` | Một lần điểm đã công bố thay đổi | xem 0.2 | **0010** |

### 0.2 Quy tắc nghiệp vụ và ràng buộc ở database

Lỗi do trigger dùng SQLSTATE `23001` (`restrict_violation`); khoá ngoại, unique và `CHECK` giữ mã thường (`23503`, `23505`, `23514`). Store của T02, T03 phải đổi các lỗi này thành error có tên của contract; database là lớp chặn cuối, không thay cho kiểm tra ở API. Test: [pa05-schema-postgres.test.mjs](../../tests/integration/pa05-schema-postgres.test.mjs).

| Quy tắc (nguồn) | Ràng buộc |
| --- | --- |
| Mã mời đúng bảng chữ, không trùng (classes.md) | `CHECK` regex, `UNIQUE`, `NOT NULL`; default `leetkob_new_invite_code()` cho dòng không tự đưa mã. Migration sinh mã cho lớp đã có |
| Appeal chỉ sau Publish (A1) | `appeals.lab_id` → `publications(lab_id)` |
| Appeal đúng bài, đúng lab | `(submission_id, lab_id)` → `submissions(id, lab_id)`; `(lab_id, constraint_id)` → `lab_constraints` |
| Chỉ appeal khoản trừ (FAQ-13) | `(submission_id, constraint_id)` → `verdicts`; trigger `appeals_insert` từ chối khi `ta_decision` không phải `violation` |
| Một appeal mỗi khoản trừ, kể cả đã reject (FAQ-13, FAQ-14) | `UNIQUE (submission_id, constraint_id)` |
| Lời giải thích và lý do 1–2000 ký tự, có ký tự khác khoảng trắng | `CHECK` |
| Quyết định lưu ai, khi nào, vì sao (A3) | `CHECK`: `pending` thì `decided_by`, `decided_at`, `decision_reason` cùng `NULL`; đã quyết thì cả ba cùng có; `decided_at >= created_at` |
| Không reopen, không sửa appeal (FAQ-14) | trigger `appeals_change`: chỉ một lần `pending` → `accepted`/`rejected`, chỉ ghi các cột quyết định; không `DELETE` |
| Lịch sử điểm chỉ thêm dòng (FAQ-12) | trigger `mark_events_append_only` chặn `UPDATE` và `DELETE`. `TRUNCATE` vẫn được cho reset của Store trong test và setup |
| Điểm 0–10, tối đa hai chữ số thập phân | `numeric` với `CHECK` `BETWEEN 0 AND 10` và `scale() <= 2` (không dùng `numeric(4,2)` vì kiểu đó làm tròn âm thầm thay vì từ chối) |
| Event `appeal-accepted` gắn đúng một appeal của cùng bài | `CHECK ((kind = 'appeal-accepted') = (appeal_id IS NOT NULL))`; `UNIQUE (appeal_id)`; `(appeal_id, submission_id)` → `appeals(id, submission_id)` |
| Chỉnh điểm chỉ sau Publish (FAQ-12) | `mark_events.lab_id` → `publications(lab_id)` |
| Event `appeal-accepted` chỉ cho appeal đã `accepted` | trigger `mark_events_insert` |
| Publish là cuối cùng, không unpublish (FAQ-12) | trigger `publications_final` chặn `UPDATE` và `DELETE` |
| Lịch sử review chỉ thêm dòng, dừng ở Publish (mục 2a, FAQ-10) | trigger `review_decisions_history`: chặn `UPDATE`, `DELETE`, và `INSERT` khi lab đã Publish |
| Review đóng băng ở Publish (review-queue.md, marks-appeals.md mục 6) | trigger `verdicts_freeze`: khi lab đã có `publications`, chặn `DELETE` và mọi `UPDATE` đổi bất kỳ cột nào **trừ** `review_input_fingerprint`. Trigger so sánh cả dòng (`to_jsonb`) thay vì liệt kê cột, nên cột thêm vào `verdicts` về sau mặc định cũng bị khoá; muốn cho ghi thì phải thêm vào danh sách ngoại lệ trong một migration mới. Vẫn cho `INSERT` (job cũ của bài đã bị thay chạy xong) |

**Store phải tự kiểm** (database không biểu diễn được gọn):
- appeal và chỉnh điểm chỉ trên bài được tính (`submission-not-counted`);
- hạn appeal 7 ngày (`appeal-window-closed`). **Quyết định:** không kiểm ở database. Contract tính hạn theo giờ server lúc request tới, còn `appeals.created_at` do Store ghi từ đồng hồ có thể tiêm (test dùng giờ cố định); một `CHECK` hay trigger so với `now()` của Postgres sẽ dùng đồng hồ khác và làm test không xác định. Store kiểm hạn trong cùng transaction tạo appeal, test ở T03;
- appeal được accept mới có event `appeal-accepted`.

Các thao tác này chạy trong một transaction có khoá dòng submission (marks-appeals.md mục 4).

### 0.3 Dữ liệu tính ra, không lưu

Không có bảng `marks` hay `deductions`, để điểm không bị lưu ở hai nơi rồi lệch nhau.

| Dữ liệu | Lấy từ |
| --- | --- |
| Bài được tính (FAQ-02) | `COUNTED_SUBMISSIONS_SQL` trong [src/db/postgres/submissions.ts](../../src/db/postgres/submissions.ts): bài cuối trong `[opens_at, deadline)` |
| Khoản trừ | `verdicts` của bài được tính có `ta_decision = 'violation'`, mức trừ từ `lab_constraints.deduction` |
| Khoản trừ đã gỡ | Có appeal `accepted` cho cặp `(submission_id, constraint_id)` |
| Hạn appeal | `publications.published_at + 7 × 24 giờ` |
| Điểm đang công bố | `score_after` của `mark_events` mới nhất theo `seq`; chưa có event thì `max(0, base − tổng khoản trừ còn hiệu lực)`, base 10 nếu `AC`, 0 nếu không |

### 0.4 Seed

| Seed | Lệnh | Nội dung |
| --- | --- | --- |
| Demo (dev) | `npm run db:seed` | Tài khoản giả, mật khẩu công khai; bị chặn ở production |
| Deploy | `npm run db:seed:deploy` | Admin, 2 TA ở 2 lớp, 2 sinh viên cùng lớp với TA thứ nhất; mật khẩu từ `DEPLOY_*_PASSWORD` |
| Load test (T08) | `npm run db:seed:load` | Lớp `pa5-load-class`, TA `pa5.load.ta`, sinh viên `pa5.load01`–`pa5.load80`; mật khẩu chung từ `DEPLOY_LOAD_PASSWORD` |

Mật khẩu chỉ nằm trong môi trường server và `ACCESS.md`, không vào Git. Chạy lại seed không tạo trùng. Mã mời của lớp seed do database sinh và giữ nguyên khi chạy lại; admin hoặc TA đọc mã qua API, nên mã không nằm trong repo.

---

# Lịch sử: store publish của PA02-T02

**Thực hiện:** Vượng (vinny2707). **Reviewer độc lập:** Vỹ (tranquocvy).
**Tiêu chí nghiệm thu:** [PA02/T02](../plans/PA02.md#t02--data-foundation), [Issue #2](https://github.com/2609-AWAD-23-3/leetkob/issues/2).

**Trạng thái:** bản triển khai chờ review trên nhánh feat/t02-publish-state, phát triển từ 9ac6bf5. Kế hoạch T02 chưa commit ban đầu đã được phát triển thành thiết kế và implementation bên dưới. Xem [evidence T02](../evidence/PA02/T02/README.md) để biết kết quả kiểm tra thực tế và những bước còn thiếu. Vẫn cần review độc lập và tích hợp; tài liệu này chưa xác nhận T03/T08 hoàn thành hoặc chốt HTTP contract.

## 1. Yêu cầu và phạm vi

Nguồn là brief môn học, mục 3–4, và FAQ của product owners trên Classroom. Bản FAQ đã đối chiếu nằm tại D:/semester1-year4/advanced_web_development/project/docs/FAQ.md, ngoài repo; ứng dụng không phụ thuộc đường dẫn này. Bảng dưới diễn giải các yêu cầu, giữ mã FAQ để reviewer tra lại nguồn môn học.

| Nguồn | Yêu cầu áp dụng |
| --- | --- |
| FAQ-01 | Mỗi lab thuộc một lớp. Một lớp có nhiều TA; một TA có thể phụ trách nhiều lớp. TA chỉ truy cập dữ liệu lớp mình phụ trách. |
| FAQ-02 | Bài được tính là bài cuối trước deadline, bất kể kết quả chấm. Queue hiện hành chỉ xét bài được tính. |
| FAQ-09 | Verdict unsure phải được TA quyết định pass hoặc violation; không tự động trở thành khoản trừ. |
| FAQ-10 | Một mục queue ứng với một cặp bài được tính–constraint. Queue gồm mọi violation/unsure và một mẫu pass. Vì vậy pending không đồng nghĩa với unsure. |
| FAQ-12 | Công bố điểm cả lab khi hết hạn nộp và mọi mục queue đã có quyết định TA. Gọi lại không thay đổi publication; không unpublish. Chỉnh điểm từng bài sau đó thuộc phần việc khác. |

T02 do Vượng đề xuất để Phúc dùng cho T03/T08; draft của Phúc không ràng buộc thiết kế này. T01 đã cung cấp skeleton. T02 chỉ làm dữ liệu/store/fixtures; chưa làm xác thực, HTTP routes/errors, chọn bài được tính, chọn mẫu queue, gọi model, tính điểm, database/ORM, quản lý tài khoản hoặc khiếu nại.

## 2. Mô hình dữ liệu

Các thành phần được export qua [src/db/index.ts](../../src/db/index.ts). Types và store độc lập với Fastify, không thêm package.

| Type | Trường và ý nghĩa |
| --- | --- |
| Lab | id: ID lab; classId: lớp của lab; deadline: hạn nộp |
| TaClassMembership | taId, classId: một cặp TA–lớp duy nhất; hỗ trợ quan hệ nhiều–nhiều |
| ReviewQueueItem | id, labId, submissionId, constraintId, verdict, taDecision |
| PublicationSummary | queueItemCount: tổng mục queue; passDecisionCount: số TA chọn pass; violationDecisionCount: số TA chọn violation |
| ReviewState | Các số đếm của summary và pendingCount: số mục chưa có quyết định TA |
| Publication | labId, publishedAt: thời điểm công bố; publishedBy: TA công bố; summary. Tối đa một bản ghi cho mỗi lab |
| SeedState | Bốn mảng labs, memberships, queueItems, publications để khởi tạo/reset |

ID là chuỗi không rỗng, phân biệt hoa/thường, không có khoảng trắng đầu/cuối; không bắt buộc UUID. Thời gian lưu theo UTC ISO chuẩn, ví dụ 2026-11-09T15:00:00.000Z, tương ứng 22:00 giờ Việt Nam. submissionId/constraintId chỉ là tham chiếu do fixture cung cấp; T02 chưa xây entity tương ứng. Membership có thể chứa lớp chưa có lab trong seed; chưa có bảng lớp hoặc danh sách tài khoản đầy đủ.

### Verdict và quyết định TA

- verdict nhận pass | violation | unsure.
- taDecision nhận null | pass | violation. null nghĩa là pending; bỏ hẳn trường taDecision là seed sai.
- Ví dụ verdict là violation nhưng TA chọn pass: mục đó đã resolved và được đếm vào passDecisionCount.
- Một verdict pass được chọn vào queue nhưng chưa có quyết định TA vẫn pending.

ID của các mục queue phải duy nhất; bộ (labId, submissionId, constraintId) cũng phải duy nhất. Seed chỉ chứa queue hiện hành, không chứa lịch sử submissions hoặc toàn bộ verdict. Bên tạo seed chịu trách nhiệm chọn đúng bài được tính và đúng queue; T02 chưa có pipeline để kiểm chứng việc chọn đó.

Store giữ các số đếm review tối thiểu phục vụ publish; chưa cung cấp API đọc/sửa từng mục hoặc quy trình TA duyệt bài.

### Summary khi công bố

Người yêu cầu chọn thống kê review, không chứa điểm sinh viên. Summary đếm quyết định TA tại lúc publish; khi thành công:

~~~text
passDecisionCount + violationDecisionCount === queueItemCount
~~~

Queue rỗng có cả ba số đếm bằng 0. Summary không phải bảng điểm, số sinh viên hoặc phép tính khoản trừ. Gọi publish lại giữ nguyên summary, người công bố và thời điểm ban đầu. Chỉnh điểm về sau không sửa snapshot này và nằm ngoài T02.

## 3. Interface và luồng publish

~~~ts
interface PublishStore {
  getLab(labId: string): Lab | undefined;
  isTaAssignedToClass(taId: string, classId: string): boolean;
  getReviewState(labId: string): ReviewState | undefined;
  getPublication(labId: string): Publication | undefined;
  publishLab(input: { labId: string; publishedBy: string }): PublishResult;
}
~~~

Các hàm chạy đồng bộ và trả bản sao dữ liệu. Lab/review state không tồn tại thì trả undefined. getPublication trả undefined cho cả lab không tồn tại và lab chưa công bố; dùng getLab để phân biệt. Không có cặp membership thì trả false.

PublishResult có trường kind để bên gọi phân biệt kết quả. Thứ tự kiểm tra:

| Điều kiện | Kết quả | Thay đổi state |
| --- | --- | --- |
| Không có lab | kind: lab_not_found | Không |
| Đã có publication | kind: already_published; kèm publication cũ | Không; không đọc clock |
| now < deadline | kind: before_deadline; kèm deadline | Không |
| Còn pending | kind: pending_reviews; kèm pendingCount | Không |
| Đủ điều kiện | kind: published; kèm publication vừa lưu | Lưu một bản ghi và trả bản sao |

Quy ước được chọn là now >= deadline: đúng deadline đã đủ điều kiện về thời gian. Mỗi lần publish mới chỉ đọc clock một lần, dùng cùng thời điểm cho kiểm tra và publishedAt. Queue rỗng được công bố khi hết hạn; pending của lab khác không ảnh hưởng.

Với chuyển trạng thái mới, publishedBy phải là ID hợp lệ; sai thì ném TypeError và không ghi state. Clock mặc định là () => new Date(). Clock trả Date không hợp lệ hoặc ném lỗi thì không tạo publication. Clock được inject phải đáng tin cậy, chạy đồng bộ và không gọi ngược vào store/reset. Khi đã có publication, lời gọi lặp trả bản gốc trước khi kiểm tra đầu vào mới hoặc đọc clock.

### Trách nhiệm của T03/T08

Store chưa xác thực caller hoặc thực thi role/membership. T03/T08 phải xác định principal tin cậy, kiểm tra role TA, tra lab rồi kiểm tra isTaAssignedToClass(principal.id, lab.classId) trước khi cho đọc dữ liệu hoặc publish. publishedBy lấy từ principal đã xác thực, không lấy thẳng từ dữ liệu client tự khai. Gọi publish lặp vẫn phải qua authorization.

Phúc quyết định HTTP status/error serialization và cách tránh lộ thông tin khi lab không tồn tại hoặc caller không có quyền. getReviewState chỉ hỗ trợ đọc trạng thái; endpoint không được dùng nó làm bước kiểm tra duy nhất rồi tự ghi publication. publishLab đã gộp kiểm tra deadline/pending và ghi chuyển trạng thái.

## 4. Khởi tạo, reset, validation và guarantees

~~~ts
createInMemoryPublishStore({ initialState?, clock? }): {
  store: PublishStore;
  reset(nextState?: SeedState): void;
}
~~~

Không truyền initialState thì store rỗng. reset() xóa state; reset(seed) thay toàn bộ state. Reset chỉ dùng setup/test, nằm ngoài PublishStore, không được mở qua HTTP hoặc coi là chức năng unpublish. Chưa có hàm unpublish hoặc chỉnh review lúc chạy nghiệp vụ.

Seed được validate trước khi thay state. Các trường hợp bị từ chối: ID/thời gian/mảng sai; ID, membership hoặc cặp review trùng; tham chiếu lab không tồn tại; verdict/decision không hỗ trợ; publication trùng lab, trước deadline, còn pending hoặc summary không khớp queue đã resolved. Publication seed không phụ thuộc clock hiện tại. Seed sai ném TypeError; reset thất bại giữ nguyên toàn bộ state cũ. Helper này nhận object theo SeedState, không phải API tiếp nhận JSON không tin cậy.

Seed đầu vào và object trả về không chia sẻ state mutable bên trong. Sửa seed, lab/review/publication lấy ra hoặc summary lồng bên trong không sửa ngầm store. Mỗi lần gọi fixture builder trả object mới; fixed clock trả Date mới.

Mỗi factory sở hữu Map/Set riêng. Sau khi đọc clock tin cậy, kiểm tra điều kiện và ghi publish chạy đồng bộ, không await hoặc gọi callback bên ngoài. Các lời gọi được lên lịch cùng lúc trong một luồng JavaScript sẽ lần lượt thực thi: một lời gọi tạo publication, các lời gọi sau nhận bản cũ.

Guarantee này chỉ áp dụng cùng instance/một luồng JavaScript; không bảo đảm atomicity giữa worker/process hoặc hệ thống phân tán. Dữ liệu mất khi restart, không chia sẻ giữa các app instance. Store không gửi thông báo hoặc tạo side effect bên ngoài.

## 5. Fixtures và ví dụ kiểm tra

~~~ts
import {
  createFixedClock,
  createInMemoryPublishStore,
  createPublishSeed,
} from './data/index.js';

const fixture = createInMemoryPublishStore({
  initialState: createPublishSeed('pending'),
  clock: createFixedClock(),
});
fixture.store.getLab('lab-1'); // thuộc class-1
fixture.store.isTaAssignedToClass('ta-multi', 'class-1'); // true
fixture.store.isTaAssignedToClass('ta-multi', 'class-2'); // true
fixture.store.publishLab({ labId: 'lab-1', publishedBy: 'ta-one' });
// { kind: 'pending_reviews', pendingCount: 1 }

fixture.reset(createPublishSeed('resolved')); // chỉ dùng setup/test
const first = fixture.store.publishLab({ labId: 'lab-1', publishedBy: 'ta-one' });
// published: tổng 3 mục, TA quyết định 2 pass và 1 violation
const repeat = fixture.store.publishLab({ labId: 'lab-1', publishedBy: 'ta-multi' });
// already_published: giữ nguyên thời điểm, ta-one và summary ban đầu
~~~

| Scenario của createPublishSeed | Trạng thái lab-1 |
| --- | --- |
| resolved (mặc định) | 3 mục đã có quyết định TA: 2 pass, 1 violation |
| pending | 3 mục, trong đó 1 mục chưa có quyết định TA |
| empty | Queue rỗng |
| published | Đã có publication tương ứng queue resolved |

Seed dùng ID giả, có hai lớp/lab, TA một lớp và TA phụ trách cả hai lớp. createFixedClock mặc định ở thời điểm sau FIXTURE_DEADLINE 1 ms; test truyền clock trước hoặc đúng deadline khi cần.

Vỹ phụ trách app composition, manifest/lockfile và runner chung. Mỗi app/test tạo store riêng; chỉ truyền fixture.store cho module của Phúc, giữ reset ở phần setup test. T02 chưa sửa createApp hoặc tạo singleton; Phúc phụ trách authorization và endpoint.

## 6. Cách chạy kiểm thử

Tại thư mục gốc repo, dùng Node 24.22.1 và npm 11.19.1:

~~~powershell
npm.cmd run build
node --test tests/unit/publish-store.test.mjs
node --test tests/integration/app.test.mjs
git diff --check
~~~

Nếu chưa cài dependencies, chạy npm.cmd ci --ignore-scripts trước. Tests import file đã biên dịch trong dist nên phải build trước. Tổng mong đợi là 40 data tests và 7 smoke tests đạt. Chưa có npm test chung trong baseline T01.

Để thử từng hàm, build xong rồi chạy node để vào REPL và dùng dynamic import:

~~~js
const { createInMemoryPublishStore, createPublishSeed, createFixedClock } =
  await import('./dist/db/index.js');
const f = createInMemoryPublishStore({
  initialState: createPublishSeed('pending'),
  clock: createFixedClock()
});
f.store.getReviewState('lab-1');
f.store.publishLab({ labId: 'lab-1', publishedBy: 'ta-one' });
// pending_reviews; chưa có publication
f.reset(createPublishSeed('resolved'));
f.store.publishLab({ labId: 'lab-1', publishedBy: 'ta-one' });
// published
f.store.publishLab({ labId: 'lab-1', publishedBy: 'ta-multi' });
// already_published; vẫn giữ publishedBy là ta-one
~~~

Xem [data tests](../../tests/unit/publish-store.test.mjs) và [evidence](../evidence/PA02/T02/README.md). Kết quả data tests không chứng minh HTTP authorization, toàn bộ harness T04, CI hoặc persistence production.

### PA06-T04 · Submission recovery

Migration `0015_submission_requeues` adds the nullable pair `jobs.requeued_by` (FK to users) and `jobs.requeued_at`. Both are set together on a new manual recovery job. Existing, automatic and constraint-edit jobs have neither field. The partial index orders manual events per submission by job sequence. The audit is not part of the submission DTO; TAs of the class read it through `GET /labs/:labId/submissions/requeues`.

Migration `0016_job_enqueued_at` adds nullable `jobs.enqueued_at`, set when finished work enters the queue again. NULL means the job has waited since `submissions.submitted_at`. An unfinished job replaced by a constraint edit passes its value on.
