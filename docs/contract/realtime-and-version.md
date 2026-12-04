# Real-time judge status and version endpoint — contract, version 1 (PA05-T01)

Written in PA05-T01 ([Issue #65](https://github.com/2609-AWAD-23-3/leetkob/issues/65)). Real-time is implemented in PA05-T04 ([Issue #68](https://github.com/2609-AWAD-23-3/leetkob/issues/68)), the version endpoint in PA05-T07 ([Issue #71](https://github.com/2609-AWAD-23-3/leetkob/issues/71)). Status: **agreed contract, not implemented yet**. The mechanism is explained in [ADR 0002](../architecture/decisions/0002-realtime-sse-listen-notify.md).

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
| `snapshot` | First event of every connection | `{ labId, submissions: SubmissionSummary[] }`: the first page of `GET /labs/{labId}/submissions/mine` ([submissions.md](submissions.md)) |
| `submission` | A submission of the caller in this lab changes status (`queued` → `judging` → `judged` or `failed`) | One `SubmissionSummary`: `{ id, labId, studentId, submittedAt, status, verdict }` |
| `published` | The lab is published | `{ labId, publishedAt }`; the client then calls `GET /labs/{labId}/marks/mine` |
| `mark` | The caller's mark in this lab changes (appeal decided, mark adjusted) | `{ labId, submissionId }`; the client then refetches the mark |

A comment line `: ping` is sent every 15 seconds. The server ends the stream when the session expires or is revoked; the next connection gets `401`.

**Never in the stream** (FAQ-08, FAQ-01): constraint verdicts, `unsure`, sampling, model output, source code, test input/output, or anything about another student's submission. Submission and `mark` events go only to streams whose `(labId, studentId)` match the submission. The exception is `published`, a lab-wide event: it goes to every open stream of that lab and carries only `{ labId, publishedAt }`, never another student's data.

**Reconnect.** No `id` field and no replay by `Last-Event-ID`. A dropped connection is reopened by the client with backoff (1 s, 2 s, 5 s, then every 10 s); the new `snapshot` covers anything missed. If the server's own database listener reconnects, it sends a fresh `snapshot` on every open stream.

**Proxy.** Caddy flushes `text/event-stream` responses immediately; the deployment must not add response buffering or compression on this route. Idle timeouts on the path must be longer than 15 seconds.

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
