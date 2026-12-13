# Real-time judge status and version endpoint — contract, version 1 (PA05-T01)

Written in PA05-T01 ([Issue #65](https://github.com/2609-AWAD-23-3/leetkob/issues/65)). The SSE stream is implemented in PA05-T04 ([Issue #68](https://github.com/2609-AWAD-23-3/leetkob/issues/68)). The version endpoint is tracked in PA05-T07 ([Issue #71](https://github.com/2609-AWAD-23-3/leetkob/issues/71)). The mechanism is explained in [ADR 0002](../architecture/decisions/0002-realtime-sse-listen-notify.md).

## 1. Real-time stream

### `GET /labs/{labId}/submissions/mine/events`

Server-Sent Events of the caller's own submissions in one lab. PA05 criterion 2: judge status changes on the student page without reload, from queued to the final result.

**Request**

- `Authorization: Bearer <token>` (session from [auth.md](auth.md)). The web client opens the stream with `fetch` and reads the body as a stream, because the browser `EventSource` cannot send headers. Tokens are never put in the URL.
- `Accept: text/event-stream`.

**Errors before the stream starts** (normal `application/problem+json`): `401 unauthenticated`; `403 forbidden` if the caller is not a student; `404 not-found` for an unknown lab, a lab of a class the caller is not in, or a draft lab; `429 rate-limited` when the caller already has 5 open streams.

**Response:** `200`, `Content-Type: text/event-stream; charset=utf-8`, `Cache-Control: no-store`, `X-Accel-Buffering: no`.

**Events.** Each `data` line is one JSON object.

| `event` | When | `data` |
| --- | --- | --- |
| `snapshot` | First event of every connection | `{ labId, submissions: SubmissionSummary[], counted }`: the rows and counted selection on the first page of `GET /labs/{labId}/submissions/mine` ([submissions.md](submissions.md)) |
| `submission` | A submission of the caller in this lab is created or changes status (`queued` → `judging` → `judged` or `failed`) | The fields of one `SubmissionSummary` (`id`, `labId`, `studentId`, `submittedAt`, `status`, `verdict`) plus the current `counted` for the lab |
| `published` | The lab is published | `{ labId, publishedAt, counted }`; `counted` is the recipient's final selection, and the client calls `GET /labs/{labId}/marks/mine` to refresh the mark |
| `mark` | The caller's mark in this lab changes (appeal decided, mark adjusted) | `{ labId, submissionId }`; the client then refetches the mark |

A comment line `: ping` is sent every 15 seconds. The server ends the stream when the session expires or is revoked; the next connection gets `401`.

`counted` has the same `{ submissionId, final } | null` shape as the HTTP list. It describes the recipient's selection for the whole lab, even on a `submission` event about a different attempt. This lets a client clear a previous label immediately when a new attempt replaces it, regardless of which pages are loaded.

**Never in the stream** (FAQ-08, FAQ-01): constraint verdicts, `unsure`, sampling, model output, source code, test input/output, or anything about another student's submission. Submission and `mark` events go only to streams whose `(labId, studentId)` match the submission. The lab-wide `published` signal goes to every open stream of the lab. Its `counted` is resolved separately for each student, or is `null` for a student without a counted attempt.

**Reconnect.** No `id` field and no replay by `Last-Event-ID`. A dropped connection is reopened by the client with backoff (1 s, 2 s, 5 s, then every 10 s); the new `snapshot` covers anything missed. If the server's own database listener reconnects, it sends a fresh `snapshot` on every open stream.

**Proxy.** Caddy flushes `text/event-stream` responses immediately; the deployment must not add response buffering or compression on this route. Idle timeouts on the path must be longer than 15 seconds.

### `GET /labs/{labId}/events` (PA05-T10)

SSE invalidations for a TA currently assigned to the lab class. Use the same Bearer header, response headers, heartbeat, and reconnect rules as the student stream. Session and class membership are checked before subsequent events and heartbeats. If either is invalid, the stream ends.

**Errors before the stream starts** (`application/problem+json`): `400 validation` for an invalid lab ID, `401 unauthenticated`, `403 forbidden` for students and admins, `404 not-found` for a missing lab or a TA outside its class, and `429 rate-limited` when the account already has five open streams.

| `event` | When | `data` |
| --- | --- | --- |
| `snapshot` | On connection and after reconnecting the database listener | `{ labId }` |
| `submission` | A submission is created or changes status. On judge completion the TA can also refresh the review queue. | `{ labId, submissionId }` |
| `review` | A TA saves a review decision or confirms one or more passes | `{ labId }` |
| `appeal` | A new appeal is created | `{ labId }` |
| `published` | The lab is published | `{ labId }` |
| `mark` | An appeal is decided or a mark is adjusted | `{ labId, submissionId }` |

Use the IDs to refetch the relevant authorized HTTP resources. Events carry no student IDs, status or verdict details, grades, evidence, source code, appeal explanations, or other lab data. Review and appeal notices are emitted after the state change commits. The student stream explicitly allows only `snapshot`, `submission`, `published`, and `mark`, with submission and mark notices still scoped to the recipient's own work.

## 2. Version

### `GET /version`

No authentication. `200 application/json`, `Cache-Control: no-store`:

```json
{ "commit": "<40 hex characters>", "shortCommit": "<7 hex>", "tag": "pa5", "builtAt": "2026-12-16T10:00:00Z" }
```

- Values come from build arguments set when the image is built from a clean checkout (`git rev-parse HEAD`, `git describe --tags --exact-match`). They are not read from the running container's filesystem.
- `tag` is `null` when the commit has no exact tag. Missing build arguments give `commit: "unknown"`, which T07 treats as a failed deploy.
- The web footer shows `shortCommit` and `tag` from this endpoint on every page (PA05 criterion 1).
- No other build or environment data is returned.

## 3. Versions

Version 1. Only backward-compatible additions (for example a new event type that old clients ignore). Removing an event or field needs a new version with its rationale.
