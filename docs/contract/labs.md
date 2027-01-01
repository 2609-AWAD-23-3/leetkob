# Labs — PA03-T04 phase 2

The lab API supports creation, reads, audited content edits and deadline extensions. The clock determines draft/open/closed. Publication and grading use their own contracts.

## Endpoints and authorization

All lab routes use server session Bearer auth and `Cache-Control: no-store`.

| Method/path | Result |
| --- | --- |
| POST /classes/:classId/labs | 201 `{ lab }`; Location: /labs/:id |
| GET /classes/:classId/labs | 200 `{ labs: [...] }`, no pagination |
| GET /labs/:labId | 200 `{ lab }`, role-specific detail |
| GET /labs/:labId/content | 200 `{ content, revision, blockedBy, constraintsLimited, history }`, assigned TA only |
| PATCH /labs/:labId/content | 200 `{ revision }`, assigned TA before Publish, with restrictions below |
| GET /labs/:labId/deadline | 200 `{ history }`, most recent extension first, assigned TA only |
| PATCH /labs/:labId/deadline | 200 `{ change }`, assigned TA only before Publish |

Validate authentication, path ID, role and class membership before reading upload bodies. IDs match `[a-zA-Z0-9_-]{1,64}`. Only class TAs create labs. Student/admin creation and all admin lab access return 403. Missing/invalid/expired session returns 401 with WWW-Authenticate: Bearer. Unknown or inaccessible resources and student requests for draft labs return 404. A valid class with no visible labs returns an empty array.

TA/student reads require both their principal role and matching membership role. Students can see labs of multiple classes if enrolled in them, but never other students' test/review data. Authorization is checked again on replay. Body identity fields, role and phase are rejected: classId comes from the path, createdBy from the session.

## Lab content edits (PA05-T05)

`GET /labs/:labId/content` returns the current `content: { statement, tests, constraints }`, a numeric `revision` (0 until the first change), `blockedBy` (`null`, `has-submissions`, or `published`), `constraintsLimited` (true at or after opening), and `history` in newest revision order. Each history entry contains `revision`, `fields` (the changed field names), `changedAt`, and `changedBy: { id, displayName }`. Assigned TAs can read the history after the lab is locked.

`PATCH /labs/:labId/content` requires JSON with exactly `statement`, `tests`, `constraints`, and the nonnegative integer `revision` returned by GET. The three content fields replace their previous values together. The creation rules below also apply to content fields, including the same byte limits, unique IDs, test/constraint order and preservation of whitespace. All other lab fields are immutable through this endpoint. The deadline extension endpoint still applies separately.

The server checks membership again when saving and serializes the check and write with submission intake and Publish under the lab row lock. A successful change updates the content and records one history entry in the same transaction. An identical payload based on the current revision returns the same revision and leaves history as it was. Students and admins receive `403`; unknown labs and TAs outside the class receive `404`. A valid edit returns `409` with one of these problem types:

- `lab-content-published` when the lab has been published, even if it has no submissions.
- `lab-content-has-submissions` when the statement or tests change after any submission, regardless of judge status. On GET, this value only locks those fields.
- `lab-content-stale` when another TA already saved a newer revision. Load the current revision again before editing.
- `lab-content-constraint-locked` when the request adds a constraint or raises an existing deduction at or after the opening time, even if no submissions exist. [FAQ-07](https://github.com/tkob-team/LeeTKOB-FAQ/blob/main/FAQ.md#faq-07) still allows a clarification that preserves meaning, a lower deduction, or removal. The server checks IDs and deductions. A new or changed deduction with more than two decimal places returns `400 validation`. A deduction stored before this rule can stay as it is while other fields change. TAs are responsible for preserving meaning when clarifying the text.

For a constraint edit, history includes optional `constraintChanges` entries with `before` and `after` snapshots (null on creation and deletion respectively). Under the lab lock, retire affected proposals and TA decisions, preserve the audit log and unaffected reviews, invalidate the sample and queue only the counted AC submissions for the changed rules. Superseded attempts lose the affected proposals but are not rechecked. Attempts still waiting or being judged are queued again, counted or not. A removal alone needs no new evaluation, but it queues a counted AC submission whose last recheck failed, so that it can finish. In-flight leases are invalidated so old results cannot be written back. Judge results and existing model costs are retained. Publish waits for the counted submissions to finish and all required reviews. The latest change date is exposed as `contentChangedAt`.

After the first successful content change, `GET /labs/:labId` includes the optional ISO timestamp `contentChangedAt` for both TAs and students. Student responses still omit tests and the TA-only edit history.

## Deadline extensions (PA05-T05)

`PATCH /labs/:labId/deadline` accepts JSON with exactly `deadline` (canonical UTC ISO with milliseconds) and `reason` (1–2,000 Unicode code points, nonblank, stored trimmed). The new deadline must be strictly later than both the current deadline and the server time under the lab lock. A second request for the same deadline returns 400 and retains the first history entry. A published lab returns 409 `conflict`. Students and admins receive 403 on both deadline endpoints, and TAs outside the class receive 404.

An extension can reopen a closed, unpublished lab. Students read the new deadline through the existing list/detail endpoints and can submit before it. The counted submission is the latest eligible attempt. Recorded TA decisions still apply to unchanged verdict inputs. The saved pass sample is invalidated and recomputed after the extended deadline when the counted population is ready. Postgres updates the deadline, clears the old sample, and records the event in a single transaction under the same lab row lock as Publish and submission intake.

Each `change` or history entry contains `previousDeadline`, `deadline`, `changedAt`, `changedBy: { id, displayName }`, and `reason`. History is empty for labs with no extensions and remains readable by assigned TAs after Publish.

## Creation and import

JSON requires exactly title, statement, tests, constraints, deadline; optional opensAt, limits and modelCostCapUsd. Title is trimmed; other text preserves whitespace and newlines. Constraints may be empty; tests must not be empty. With no opensAt the lab opens when it is created. Limits default to cpuTimeMs 1000 and memoryMb 256; if limits is present it must have both fields. CPU is an integer 1000–5000 ms, memory an integer 64–512 MiB. `modelCostCapUsd` is a finite number in `[0, 100]` (USD, default `1`) enforced by the worker per lab (G4). Constraint deduction is finite, between 0.01 and 10 inclusive with at most two decimal places on creation, file import and edit; the sum can exceed 10.

Timestamps must be canonical UTC ISO strings with milliseconds, e.g. `2026-11-25T15:00:00.000Z`. A fresh creation requires a future deadline and opensAt before deadline; a backdated opensAt is allowed. The Store checks fresh-creation time after acquiring the idempotency lock. Legacy Store.createLab retains historical-fixture support.

```json
{
  "title": "Sum two integers",
  "statement": "Read two integers and print their sum.\n",
  "deadline": "2027-01-01T00:00:00.000Z",
  "tests": [{ "id": "t1", "input": "2 3\n", "expectedOutput": "5\n" }],
  "constraints": []
}
```

Multipart uses exactly one JSON text field named `lab`, and up to two JSON file parts named testsFile and constraintsFile. Parts can arrive in any order. If a file provides a group, omit the corresponding inline property. Missing/both sources, duplicate or unknown parts/fields return 400. File names/extensions do not determine content; the part name and validated JSON structure do. UTF-8 file decoding is strict and accepts a leading BOM; files are never saved to disk or persisted as attachments.

testsFile must contain exactly `{"tests":[{"id":"t1","input":"2 3\n","expectedOutput":"5\n"}]}`. constraintsFile must contain exactly `{"constraints":[]}` or a populated array of `{ id, text, deduction }`. All nested fields are exact; IDs are unique within each group of a lab. Test input/output must be strings, including numeric values; empty strings are allowed. Test comparison is the runner's responsibility; API import does not trim or normalize test data.

Repository-owned examples are in [tests.json](../examples/labs/tests.json), [constraints.json](../examples/labs/constraints.json) and [lab-metadata.json](../examples/labs/lab-metadata.json). Use the metadata file's contents in lab when uploading both files. These examples are independent of eval data.

| Limit | Value |
| --- | --- |
| Total HTTP body, including multipart framing | 20 MiB |
| Title after trim | 1–200 Unicode code points |
| Statement | Nonblank, at most 256 KiB UTF-8 |
| Tests | 1–100 |
| Each input / expected output | At most 1 MiB UTF-8 |
| Total decoded test input/output | At most 16 MiB UTF-8 |
| Constraints | 0–50 |
| Each constraint text | Nonblank, at most 4 KiB UTF-8 |

All persisted text must be well-formed Unicode without NUL. The same size/text validation is shared with the Stores. Request byte counters cover chunked bodies and the aggregate of multipart parts; per-part parser limits also apply. Abort/truncation is handled without partial writes. Counts/shape errors return 400, byte-size overflow 413, unsupported Content-Type 415. Malformed UTF-8/JSON returns 400. A failed import does not reserve its key or create a partial lab.

## Idempotency

POST requires one Idempotency-Key header containing a UUID v4. Use a new random key for each intended new lab; keep it for retries/double-clicks. A key is scoped by authenticated TA and class. Same valid key and canonical payload within 24 hours returns the same lab ID with 201, Location and Idempotent-Replayed: true. Different canonical payload returns 409.

The fingerprint ignores JSON key order and import source, trims title, fills default limits, preserves arrays/text and represents omitted opensAt with a clock-independent marker. Replay is allowed after deadline while the key remains valid; response phase is computed at the current read/response time. It does not create a new lab or extend key lifetime. Keys expire at exactly createdAt + 24 hours; reuse then performs a fresh creation if current time rules permit it. Expired records are replaced lazily for the same scope; the original lab remains.

PostgreSQL serializes a scope with a transaction-level advisory lock. Lab, tests, constraints and key are inserted in one transaction. Rollback does not leave a pending key. Store reopens/server restarts preserve keys. The in-memory implementation updates lab/key state without yielding between check and commit. Migration 0004 adds this metadata and a class summary index; earlier migration IDs/SQL are unchanged.

## Read DTOs and errors

List items contain `id`, `classId`, `title`, `opensAt`, `deadline`, `createdAt`, `phase` and `publishedAt` (UTC timestamp or `null`). Items are ordered by creation time descending and ID ascending (C/ASCII order). TA details contain the full Lab (including `modelCostCapUsd`) plus phase. Student details contain `id`, `classId`, `title`, `statement`, `opensAt`, `deadline`, `limits`, `constraints`, `phase` and optional `contentChangedAt`. Students retain access to closed labs of their classes. Timestamps determine phase at the boundaries. The lab opens at `opensAt` and closes at `deadline`.

For a student caller, each visible list item includes `mine` for the authenticated student. Draft labs are omitted from the list and return 404 on direct reads. TA list items omit `mine`.

| Field | Meaning |
| --- | --- |
| `submitted`, `lastStatus`, `lastVerdict` | Whether the student has submitted. The latest attempt is ordered by server receipt time, then insertion order. Status and verdict are nullable. During a constraint recheck of an AC attempt the status stays `judged`, see [submissions](submissions.md). |
| `counted` | `{ submissionId, final }` for the latest eligible attempt under FAQ-02, or `null`. `final` is true after Publish. |
| `published`, `score` | Whether the lab is published and the same score returned by `marks/mine`. Before Publish the score is `null`. A published lab with no eligible submission has score 0. |
| `pendingAppeals` | The number of pending appeals for the counted attempt. Before Publish the count is 0. |

Errors use the existing RFC 9457 namespace and application/problem+json: 400 validation/parsing/time; 401 unauthenticated; 403 wrong role; 404 inaccessible/unknown; 409 key or edit conflict; 413 byte limit; 415 media type; 503 temporary database outage; 500 sanitized internal failures. Never map every Store TypeError to client validation: only the parsing/validation boundary does that. Responses/logs do not include raw database errors or uploaded payloads.
