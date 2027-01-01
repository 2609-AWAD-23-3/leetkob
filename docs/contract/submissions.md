# Submissions — intake, status and recovery

The original intake and read APIs are extended with TA recovery for system failures (PA06-T04). Each attempt stores one C++ source string; ZIP/multiple files and edit/delete are outside PA3. Existing Store.submit remains the fixture/worker compatibility path.

## HTTP and authorization

All endpoints use server-session Bearer credentials and `Cache-Control: no-store`.

| Endpoint | Access | Success |
| --- | --- | --- |
| POST /labs/:labId/submissions | Student member of the lab's class | 201 `{ submission, notice }`; Location: /submissions/:id |
| GET /labs/:labId/submissions/mine | Student member | 200 `{ submissions, nextCursor, counted }` |
| GET /labs/:labId/submissions | TA member | 200 `{ submissions, nextCursor }` |
| POST /submissions/:submissionId/requeue | Assigned TA before Publish | 202 `{ submissionId, status: "queued" }` |
| POST /labs/:labId/submissions/requeue-failed | Assigned TA before Publish | 202 `{ submissionIds, status: "queued" }` |
| GET /labs/:labId/submissions/requeues | Assigned TA | 200 `{ requeues }` |
| GET /submissions/:submissionId | Student owner with current membership or class TA | 200 `{ submission }` |

IDs use `[a-zA-Z0-9_-]{1,64}`. Missing/invalid/expired credentials: 401 and WWW-Authenticate: Bearer. Wrong endpoint role, including admin: 403. Unknown/inaccessible lab/submission, another student's submission, missing membership or student access to a draft lab: 404. TA has no cross-class access. Reads remain available after deadline; revoked membership removes access. Role and membership checks precede upload parsing. Identity/time/status are never taken from client input.

### Manual recovery (PA06-T04)

`POST /submissions/:submissionId/requeue` takes no body, query parameters or intake key. It accepts only a `failed` submission before Publish, even after the deadline. A student or admin receives 403, a TA outside the class or an unknown ID receives 404. Invalid payloads or query parameters return 400. An already published lab or a submission in any other state returns 409 `submission-not-requeueable`. A judged WA, CE or other judge result is not a system failure. No replacement source or change of submission time is allowed.

The store checks TA membership under the lab lock that serializes Publish. A single transaction changes failed to queued, creates one fresh job and records the session TA and server timestamp on that job. Concurrent requests cannot create two jobs for the same failed state. Worker retries on that job keep the audit record. A subsequent terminal failure may be requeued again. Original source, submitter, ordering, counted selection and existing lab spend stay unchanged. A constraint-only recheck reuses its saved AC. Publish still requires completion and all necessary reviews.

`POST /labs/:labId/submissions/requeue-failed` recovers every counted `failed` submission of the lab in one transaction, under the same lock, checks and audit. Superseded attempts are left alone. It takes no body or query parameters and returns the queued IDs in submission order. When there is nothing to recover or the lab is published, it returns 409 `submission-not-requeueable`.

`GET /labs/:labId/submissions/requeues` lists manual recoveries, newest first, before and after Publish: `{ submissionId, studentId, requestedBy, requestedByDisplayName, requestedAt }`. It has no query parameters or paging. Automatic retries and constraint rechecks are not listed. Students and admins receive 403.

Work that re-enters the queue, by recovery or by a constraint recheck, starts a new wait: queue age and the `queue.wait` span count from that moment. It adds no sample to the submission result SLO, which counts each submission once. An unfinished job replaced by a constraint edit keeps its original wait and trace context.

The 202 response acknowledges enqueueing only. The existing TA and owner streams send submission events. Neither response nor SSE includes worker diagnostics, audit metadata or a job ID. On a stale screen, reload the review queue to see the current status.

### DTOs

Submission detail and intake POST: exactly `id`, `labId`, `studentId`, `code`, `submittedAt`, `status`, `judgeResult`. A new submission has status queued and judgeResult null. Stored results, when present, contain only overall verdict and `{ testId, verdict }[]`, using T03's JudgeResult. No input/output, review verdicts, job IDs, leases or internal failure diagnostics.

Summary: exactly `id`, `labId`, `studentId`, `submittedAt`, `status`, `verdict`. Verdict is the overall judge verdict or null. The SQL summary projection does not read source code or the per-test result array. No total count is returned.

Student view of `status` (PA06-T04): a constraint recheck does not replace a result the student already has. While an AC submission is queued, judging or failed in a recheck, students still read `judged` in the detail, their own list, both SSE events and `mine.lastStatus` of the class list. Staff always read the stored status, and Publish stays blocked until the recheck ends. A submission without a result shows every status, including `failed`.

Notice: “Mã nguồn được soát bằng luật cứng và mô hình AI. Mô hình chỉ nhận đề bài, các ràng buộc cần soát và mã nguồn đã loại bỏ comment và thông tin định danh sinh viên. Mô hình không quyết điểm. TA duyệt trước khi công bố.” The submission endpoint stores the original source. The worker prepares the sanitized input for semantic checks.

### Pagination

Both lists accept limit (integer 1–100, default 20) and cursor. TA additionally accepts studentId and status (`queued`, `judging`, `judged`, `failed`). Mine rejects filters, including studentId. Duplicate, unknown or malformed query values return 400. Student identity is always the current session user.

Order: submittedAt descending, then insertion sequence descending. Cursor is canonical base64url encoding of JSON `{ v: 1, labId, studentId, status, submittedAt, seq }`; absent filter values are null, seq is a decimal string. It must match the current lab and filters. Cursor input is bounded to 2048 characters, structurally validated and never grants access. No signature/secret is required: authorization is checked independently and SQL remains parameterized. Next page uses the strict tuple boundary. No further page: nextCursor null. Empty list: submissions [] and nextCursor null. Results are not a frozen snapshot across inserts/status changes.

## Submission input

Intake POST requires Idempotency-Key UUID v4. Supports:

```json
{ "code": "#include <iostream>\nint main() { long long a,b; std::cin >> a >> b; std::cout << a+b << \"\\n\"; }\n" }
```

- application/json: exactly the code field, string type.
- multipart/form-data: exactly one file part codeFile; no text fields, additional files or other part names. Filename ends in .cpp (case-insensitive), with no slash/backslash/NUL. Filename is checked but not saved. MIME/filename do not replace content validation.
- UTF-8 file decoding is strict and accepts a leading BOM. JSON code must be well-formed Unicode. Code must contain non-whitespace content, contain no NUL, and be at most 65,536 UTF-8 bytes. Keep whitespace/newlines; no trim, Unicode normalization or syntax checking. Invalid C++ syntax still creates a queued submission.
- Whole HTTP body at most 1 MiB, including multipart framing and JSON escaping; applies to chunked requests as well. Multipart uses streaming parts, fields=0/files=1/parts=1. File parser allows 65,539 bytes to accommodate a UTF-8 BOM, then validates decoded code against 65,536 bytes. No original/temporary files are written.
- Rejected imports do not create a submission/job or reserve an idempotency key. Abort/truncation must settle without partial writes.

## Time, history and idempotency

After complete input validation, submitIdempotently captures the server clock immediately on method entry, before readiness/connection/advisory-lock waits. That exact submittedAt checks opensAt <= submittedAt < deadline and is persisted. A completed upload at deadline is too late; one received in time remains valid if database writes wait beyond deadline. No client timestamp is accepted. A closed lab rejects a fresh intake with 409; draft labs remain hidden from students with 404.

All attempts are retained. Existing T03 rules select the last attempt in the open interval, regardless of AC/WA/CE or other result; insertion sequence breaks equal-time ties. Replaying an attempt does not change its submittedAt or make it the latest attempt.

`counted` is additive PA05-T04 metadata on every page of the student's own list. It is `{ submissionId: string, final: boolean }` or `null` if no attempt is counted. Before Publish it points to the last attempt received in `[opensAt, deadline)` with `final: false`. After Publish it points to the attempt used by the published mark ([marks-appeals.md](marks-appeals.md)), with `final: true`. It never includes another student's ID. The selection belongs to the lab response because a new submission can replace the previous selection without an event for the old attempt, and the selected attempt may be on a different page. Individual `SubmissionSummary` records and the TA list retain their fields.

Key scope is student + lab + UUID (case normalized); fingerprint is SHA-256 of exact decoded source. Equivalent JSON/file source shares a fingerprint; differing whitespace remains significant. A successful key lives 24 hours, expires at the exact boundary, and replay does not renew it. Replay returns the existing submission's current state with 201, Location and Idempotent-Replayed: true, with no additional job. Different code under a live key: 409. Replay is allowed after deadline, subject to current authentication/membership. Reuse after expiry is a fresh attempt only if still in time; old submissions remain.

PostgreSQL uses a scope advisory lock and transaction: recheck user/student membership/lab, check replay, then validate fresh-intake time and insert submission, job and key. TTL starts at key creation, independently from submittedAt. Rollback leaves none of the three. No unique constraint on jobs.submission_id is added: T06's requeue semantics remain valid. Fake performs the same operation without yielding between check and mutation. Migration 0005 adds key storage and listing indexes; migrations 0001–0004 remain unchanged by phase 3.

## Limits and errors

Per-app-instance fixed-window student intake POST limiter: 10 requests/student/minute, reserved after auth/access/valid key and before body parsing. Invalid bodies/replays count; exceeding it returns 429 and Retry-After seconds until the next boundary. Expired buckets are removed; capacity is 10,000 buckets, full returns 503 with Retry-After: 1. Clock/limiter are injectable. No extra GET limiter, distributed state or trusted proxy headers in this phase.

RFC 9457 application/problem+json: 400 invalid JSON/UTF-8/shape/filename/query/cursor; 401 credentials; 403 role; 404 unavailable resource; 409 key conflict/closed window; 413 code/body too large; 415 unsupported media type; 429 rate limit; 503 temporary database/capacity; 500 sanitized unexpected failure. Parser/validation errors are distinguished from Store/internal failures. Never log source, upload bodies, raw bearer tokens or connection strings.
