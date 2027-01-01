# Marks, mark adjustments and appeals — contract, version 1 (PA05-T01, implemented in PA05-T03)

Written in PA05-T01 ([Issue #65](https://github.com/2609-AWAD-23-3/leetkob/issues/65)) before the implementation in PA05-T03 ([Issue #67](https://github.com/2609-AWAD-23-3/leetkob/issues/67)). Status: **agreed contract, implemented in PA05-T03**. Publish itself is unchanged ([publish.md](publish.md)); this contract covers what happens after it.

## 1. Product rules

| Rule | Source | Contract |
| --- | --- | --- |
| Counted submission = last submission received before the deadline, whatever its result | FAQ-02 | Marks and appeals use only the counted submission. Any other submission: `409 submission-not-counted` |
| Accepted: base 10. Not Accepted: 0 and no constraint review | FAQ-04 | `baseScore` 10 or 0. A non-Accepted counted submission has no deductions |
| Mark = 10 − sum of deductions, at least 0; a constraint is deducted once per submission | FAQ-11 | `computedScore = max(0, baseScore − Σ active deductions)` |
| A deduction is a constraint the TA confirmed as `violation` (queue decision or override) | FAQ-09, FAQ-10 | Deductions are read from the review decisions frozen at Publish |
| Before Publish a student sees only judge results | FAQ-08 | `GET /labs/{labId}/marks/mine` answers `published: false` with no deductions |
| After Publish a student sees each deduction: constraint, amount, evidence lines, reason; never rejected proposals, `unsure` or sampling | FAQ-08 | Only active and removed deductions are returned; no verdict, `unsure` or sample field |
| After Publish a TA edits one submission's mark, always with a reason; the student sees the new mark and reason; history keeps the old mark | FAQ-12 | `POST /submissions/{id}/mark-adjustments`; every change writes a `MarkEvent` |
| Appeal one deduction, after Publish, within 7 days, with at least one sentence | FAQ-13 | `POST /submissions/{id}/appeals` |
| Pending → accepted (deduction removed, mark updated) or rejected; reason required either way | FAQ-13 | `POST /appeals/{id}/decision`; stores who, when and why |
| No reopening; one appeal per deduction; the TA may still fix the mark | FAQ-14 | No reopen endpoint; second appeal `409 appeal-already-exists`; TA uses a mark adjustment |
| No appeals against judge results or manual marks | FAQ-13 | Only deductions can be appealed |

Walkthrough step 5 of PA05 criterion 2 says "reopen and accept, if the FAQ allows". FAQ-14 does not allow it, so the deployment has no reopen. `PA5.md` cites FAQ-14 and FAQ-12.

### Hướng mở rộng (chưa làm)

An instructor could choose which attempt counts, for example an earlier attempt instead of the last one. Such a change must revise FAQ-02 and use the same selection in the review queue, Publish and appeals. The student client already reads `counted` from the server and can display the selected attempt without a client-side rule change. After Publish, `counted.submissionId` matches `mark.submissionId` when a submission is counted.

## 2. Conventions

Same as [classes.md](classes.md) section 2: session Bearer auth, RFC 9457 errors under `https://leetkob.example/problems/<slug>`, `Cache-Control: no-store`, random UUID IDs. A lab, submission or appeal the caller may not see answers `404`, the same as one that does not exist (FAQ-01). Wrong role: `403 forbidden`, checked before any lookup.

## 3. Resources

### Mark

| Field | Type | Notes |
| --- | --- | --- |
| `submissionId` | string \| null | Counted submission; `null` if the student never submitted |
| `judgeVerdict` | `AC` \| `WA` \| `TLE` \| `MLE` \| `RE` \| `CE` \| null | Overall judge verdict |
| `baseScore` | number | 10 for `AC`, otherwise 0 |
| `computedScore` | number | `max(0, baseScore − Σ active deductions)` |
| `score` | number | The published mark: `scoreAfter` of the newest `MarkEvent`, or `computedScore` if there is none |
| `deductions` | `Deduction[]` | Ordered by constraint position in the lab |
| `history` | `MarkEvent[]` | Oldest first |

### Deduction

| Field | Type | Notes |
| --- | --- | --- |
| `constraintId`, `constraintText` | string | Text as the TA wrote it |
| `deduction` | number | From the constraint (0 < d ≤ 10); never from the model |
| `evidence` | `{ line, text }[]` | The TA's lines if the TA chose `violation`, otherwise the pipeline's lines, taken from the stored code |
| `reason` | string | Nonblank public reason. Keep a confirmed violation's explanation when the TA confirmed the same lines, otherwise cite the rule and TA evidence lines. Do not expose rejected pass explanations or diagnostics. Escape untrusted text |
| `status` | `active` \| `removed` | `removed` after an accepted appeal |
| `appeal` | `Appeal` \| null | The single appeal of this deduction, if any |

### Appeal

| Field | Type | Notes |
| --- | --- | --- |
| `id`, `submissionId`, `labId`, `constraintId` | string | |
| `explanation` | string | 1–2000 characters with at least one non-space character |
| `status` | `pending` \| `accepted` \| `rejected` | |
| `createdAt` | string | UTC ISO timestamp |
| `decidedBy` | `{ id, displayName }` \| null | TA who decided |
| `decidedAt` | string \| null | |
| `decisionReason` | string \| null | Shown to the student for both accept and reject |

### MarkEvent

`{ kind: "adjustment" | "appeal-accepted", scoreBefore, scoreAfter, reason, by: { id, displayName }, at, appealId | null }`. Rows are never updated or deleted.

### Numbers

Scores and deductions are JSON numbers with at most two decimal places. `score` in an adjustment must be between 0 and 10 inclusive.

## 4. Endpoints

The TA inbox uses `pending` when the status is omitted and also accepts `accepted` and `rejected`. Other values return `400 validation`. Each row extends `Appeal` with `classId`, `className`, `labTitle` and `student: { id, displayName }`. An empty inbox returns `{ appeals: [] }`.

| Method and path | Caller | Success |
| --- | --- | --- |
| `GET /labs/{labId}/marks/mine` | student member | `200 { labId, published: false }` before Publish; `200 { labId, published: true, publishedAt, appealDeadline, mark }` after |
| `GET /labs/{labId}/marks` | TA of the class | `200 { labId, published, publishedAt, appealDeadline, marks: [{ studentId, displayName, submissionId, score, deductionCount, deductionTotal, pendingAppealCount, acceptedAppealCount, rejectedAppealCount }] }`, one row per student member, ordered by display name (Vietnamese alphabet, numbers by value: `Student 2` before `Student 10`; equal names by user ID). Before Publish `score` is `null` |
| `GET /labs/{labId}/marks/export.csv` | TA of the class, after Publish | `200 text/csv; charset=utf-8`, attachment `bang-diem-{labId}.csv` |
| `GET /labs/{labId}/marks/export.xlsx` | TA of the class, after Publish | `200 application/vnd.openxmlformats-officedocument.spreadsheetml.sheet`, attachment `bang-diem-{labId}.xlsx` |
| `GET /submissions/{submissionId}/mark` | TA of the class; or the owner student after Publish | `200 { mark }` |
| `POST /submissions/{submissionId}/mark-adjustments` | TA of the class | Body `{ score, reason }`. `201 { mark }` with a new `adjustment` event |
| `POST /submissions/{submissionId}/appeals` | owner student | Body `{ constraintId, explanation }`. `201 { appeal }`, `Location: /appeals/{id}` |
| `GET /labs/{labId}/appeals?status=pending` | TA of the class | `200 { appeals }`, oldest first; `status` optional |
| `GET /ta/appeals?status=pending` | TA | `200 { appeals }` across currently assigned classes, oldest first with ID as tie-breaker |
| `GET /appeals/{appealId}` | TA of the class; or the owner student | `200 { appeal }` |
| `POST /appeals/{appealId}/decision` | TA of the class | Body `{ decision: "accepted" \| "rejected", reason }`. `200 { appeal, mark }` |

`deductionCount` counts active deductions. `deductionTotal` sums their points and rounds to two decimals. The total can exceed 10 points. An accepted appeal removes its deduction from that total and contributes to `acceptedAppealCount`. A rejected appeal keeps its deduction active. Manual adjustments contribute to `score` through the mark history.

`appealDeadline = publishedAt + 7 × 24 hours`. An appeal received at or after it is late. Time comes from the server clock when the request arrives, as for submissions.

### Marks export

The export uses the marks sheet's current roster, row order and score calculation, including accepted appeals and manual adjustments recorded by the time each mark is read. The header is `MSSV,Họ tên,Username,Điểm`. A missing MSSV or a student without a counted submission gets an empty cell. A counted submission graded zero exports `0`. Scores use a decimal point. Email and source code are excluded. A class with no students yields the header only.

The comma-separated file uses a UTF-8 BOM, CRLF and quoted text fields. A single quote is prepended to text that could otherwise be interpreted as a spreadsheet formula. Import MSSV as text when using a spreadsheet that automatically parses numeric cells and strips leading zeros.

The XLSX workbook has one sheet named `Bảng điểm` with the same columns and row order. MSSV, names and usernames are text cells. Score is a numeric cell displayed with two decimal places. Missing values are blank cells. The header row is styled, frozen and filterable. Column widths and row heights are set in the workbook, and long names wrap.

Both endpoints check session, role and current class assignment before checking publication. They return `401 unauthenticated` without a valid session, `403 forbidden` for an admin or student, `404 not-found` for a TA outside the lab's class or a missing lab, and `409 lab-not-published` for an assigned TA before Publish. Every response uses `Cache-Control: no-store`.

### Check order for `POST /submissions/{submissionId}/appeals`

The order is fixed so that walkthrough steps 2 and 6 always get the named error, even with a made-up body:

1. Session → `401 unauthenticated`.
2. Role is `student` → else `403 forbidden`.
3. The submission exists, belongs to the caller and the caller is still a member of its class → else `404 submission-not-found` (**A2**, step 6).
4. The lab is published → else `409 appeal-before-publish` (**A1**, step 2).
5. The submission is the counted one → else `409 submission-not-counted`.
6. Body shape → else `400 validation`.
7. Server time is before `appealDeadline` → else `409 appeal-window-closed`, with member `appealDeadline`.
8. `constraintId` is a deduction of this submission → else `404 deduction-not-found`.
9. No appeal exists yet for this deduction, whatever its status → else `409 appeal-already-exists`, with member `appealId` (second appeal, including trying to reopen a rejected one).

Steps 4–9 run in one transaction that locks the submission row, so two concurrent appeals on one deduction produce one `201` and one `409 appeal-already-exists`.

### `POST /appeals/{appealId}/decision`

1. Session, role `TA`, appeal of a class the TA belongs to → `401`, `403`, `404 not-found`.
2. Body: `decision` and `reason` (1–2000 characters, at least one non-space) → else `400 validation`.
3. Appeal still `pending` → else `409 appeal-already-decided`, with member `appealStatus`.
4. `accepted`: the deduction becomes `removed`, `computedScore` is recalculated and an `appeal-accepted` event is written with `scoreAfter = computedScore`. `rejected`: only the appeal changes.
5. The appeal update, the deduction status and the mark event commit in one transaction.

There is no deadline for the TA's decision.

### `POST /submissions/{submissionId}/mark-adjustments`

- Lab not published → `409 lab-not-published` (before Publish the TA changes verdicts in the review queue, FAQ-10).
- Not the counted submission → `409 submission-not-counted`.
- `score` outside 0–10, more than two decimals, or empty `reason` → `400 validation`.
- Pending appeals of the submission stay pending.

### Which mark wins

The published `score` is `scoreAfter` of the newest event. An accepted appeal after an adjustment therefore replaces the adjustment with the recalculated mark; the earlier adjustment stays in `history`, and the TA can adjust again. Considered: keep an adjustment on top of later appeals (the student would see a deduction removed with no change in mark, which breaks "accept changes the published mark"); store adjustments as deltas (wrong results when the 0 floor applies).

## 5. Errors

| Slug | Status | When | Extra member |
| --- | ---: | --- | --- |
| `appeal-before-publish` | 409 | **A1.** Appeal on a lab that is not published | — |
| `submission-not-found` | 404 | **A2.** Appeal or mark read on a submission that does not exist or is not the caller's | — |
| `appeal-already-exists` | 409 | Second appeal on the same deduction, whatever the first one's status | `appealId` |
| `appeal-window-closed` | 409 | Appeal at or after `appealDeadline` | `appealDeadline` |
| `deduction-not-found` | 404 | `constraintId` is not a deduction of this submission | — |
| `submission-not-counted` | 409 | Appeal or adjustment on a submission that is not the counted one | — |
| `appeal-already-decided` | 409 | Decision on an appeal that is not `pending` | `appealStatus` |
| `lab-not-published` | 409 | Mark adjustment before Publish; owner student reading `GET /submissions/{id}/mark` before Publish | — |
| `validation` | 400 | Bad body; member `errors` | `errors` |
| `unauthenticated` / `forbidden` / `not-found` | 401 / 403 / 404 | As in section 2 | — |

The web client shows the problem `title` and `type` slug when a request is refused, so the walkthrough recording shows the named error.

## 6. Decisions

- **A2 answers `404 submission-not-found`, not `403`.** FAQ-01 says a student sees only their own submissions; the submissions and review-queue contracts already answer `404` for other students' and other classes' resources. A `403` would confirm that the ID exists. The slug is specific, so the error is still named. Considered: `403 appeal-not-owner` (easier to read in a recording, but leaks existence and breaks the existing rule).
- **Publish state is checked before body validation.** In step 2 the grader may send any body; checking Publish first always returns A1 instead of `400`.
- **Appeals and adjustments live in new tables** (`appeals`, `mark_events`); `verdicts` and `review_decisions` are not changed after Publish, so the review history from PA04 stays as it was at Publish.
- **No reopen** (FAQ-14). A wrong rejection is fixed by a mark adjustment with a reason (FAQ-12).

## 7. Versions

Version 1. Only backward-compatible additions. Renaming fields, changing statuses or slugs needs a new version with its rationale.

- PA05-T03 renamed the extra member of `appeal-already-decided` from `status` to `appealStatus` before any client used it. In RFC 9457 `status` is the HTTP status code of the problem, so a member with that name would replace `409` with `"rejected"`.
