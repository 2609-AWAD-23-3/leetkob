# Classes and membership — contract, version 1 (PA05-T01, implemented in PA05-T02)

Written in PA05-T01 ([Issue #65](https://github.com/2609-AWAD-23-3/leetkob/issues/65)) before the implementation in PA05-T02 ([Issue #66](https://github.com/2609-AWAD-23-3/leetkob/issues/66)). It extends the existing tables `users`, `classes` and `class_memberships` (migration `0001`). Status: **agreed contract, implemented in PA05-T02**.

## 1. Product rules (FAQ-01)

| Rule | Contract |
| --- | --- |
| Admin creates classes and assigns TAs; a class has many TAs, a TA belongs to many classes | `POST /admin/classes`, `POST /admin/classes/{classId}/tas` |
| Students join by invite code or are added by a TA; at least one way | **Invite code only.** `POST /classes/join`. TA-add is out of scope (see section 6) |
| A student may belong to many classes | Joining a second class adds a membership; it never moves the student |
| TA sees only labs, submissions and the queue of their own classes; a student sees only labs of their classes and only their own submissions | Unchanged from PA03/PA04: a class the caller is not a member of answers `404`, identical to a missing class |

## 2. Conventions

- Session Bearer auth from `POST /auth/login` ([auth.md](auth.md)). Missing, invalid or expired sessions: `401 unauthenticated` with `WWW-Authenticate: Bearer`.
- Errors are RFC 9457 `application/problem+json` under `https://leetkob.example/problems/<slug>`. Clients branch on `type`.
- Every response has `Cache-Control: no-store`.
- IDs match `^[a-zA-Z0-9_-]{1,64}$`; new IDs are random UUIDs.
- Wrong role for an endpoint (for example a student or TA calling `/admin/...`): `403 forbidden`. Role checks run before any lookup, so a `403` never reveals whether a class exists.

## 3. Resources

### Class

| Field | Type | Notes |
| --- | --- | --- |
| `id` | string | |
| `name` | string | 1–100 characters after trimming |
| `inviteCode` | string \| absent | 8 characters from `ABCDEFGHJKMNPQRSTUVWXYZ23456789`. Returned **only** to admin and to TAs of the class; never to students |
| `taCount`, `studentCount` | integer | Admin and TA views only |
| `createdAt` | string | UTC ISO timestamp |
| `tas` | `{ id, displayName }[]` | Assigned TAs, ordered by ID. Available to class members and admins on class responses. |

### User (admin view)

`{ id, username, displayName, role }` as in [auth.md](auth.md). The admin list may also include `studentNumber` for students who have one. The detailed admin profile includes nullable `studentNumber` and `email`. Password hashes and sessions remain private.

## 4. Endpoints

| Method and path | Caller | Request | Success |
| --- | --- | --- | --- |
| `POST /admin/users` | admin | `{ username, password, displayName, role: "TA" \| "student" }` | `201 { user }` |
| `GET /admin/users?role=TA` | admin | `role` optional, `TA` or `student` | `200 { users }`, ordered by username, no pagination. Each student may include `studentNumber`. |
| `GET /admin/users/{userId}` | admin | — | `200 { user, classes }`. `user` includes `email` and `studentNumber` (nullable). `classes` contains `{ id, name }` for each membership. |
| `PATCH /admin/users/{userId}` | admin | `{ email?: string \| null, studentNumber?: string \| null }`, at least one field | `200 { user }`. Omitted fields keep their current values. |
| `POST /admin/users/{userId}/password` | admin | `{ password }` | `204`; every session of that user ends. `403 forbidden` for an admin account |
| `POST /admin/classes` | admin | `{ name }` | `201 { class }`, `Location: /classes/{id}`; invite code generated |
| `GET /admin/classes` | admin | — | `200 { classes }` |
| `PATCH /admin/classes/{classId}` | admin | `{ name }` | `200 { class }`; the invite code, members and labs do not change |
| `POST /admin/classes/{classId}/tas` | admin | `{ userId }` | `201 { classId, userId, role: "TA" }`; repeat returns `200` with the same body |
| `GET /admin/classes/{classId}/tas` | admin | — | `200 { users }`: TAs assigned to the class, ordered by username |
| `DELETE /admin/classes/{classId}/tas/{userId}` | admin | — | `204`; removing a TA who is not assigned is also `204` |
| `POST /admin/classes/{classId}/invite-code` | admin or TA of the class | — | `200 { class }` with a new code; the old code stops working |
| `GET /classes` | any signed-in user | — | `200 { classes }`: admin all, TA and student only their memberships |
| `GET /classes/{classId}` | admin, or a member | — | `200 { class }` |
| `GET /classes/{classId}/students` | admin or TA of the class | — | `200 { users }`: students of the class, ordered by username |
| `DELETE /classes/{classId}/students/{userId}` | admin or TA of the class | — | `204`; removing a student who is not a member is also `204`. `409 student-has-submissions` if the student has submitted to a lab of this class |
| `POST /classes/join` | student | `{ inviteCode }` (case-insensitive, spaces trimmed) | `201 { class }`; joining a class already joined returns `200` with the same body |

- `POST /admin/users` follows the username and password rules of `POST /auth/register`. Creating an `admin` through the API is not allowed (`400 validation`): admins come from the seed only.
- Email is optional contact information, limited to 254 characters and trimmed. Domain labels must be nonempty. It has no authentication, verification or recovery semantics. MSSV (`studentNumber`) is an optional unique student identifier. The trimmed input starts with an ASCII letter or digit and contains up to 32 ASCII letters, digits or hyphens. Valid ASCII letters are uppercased and leading zeroes are retained. Use `null` or blank text to clear either field. Setting a nonempty MSSV on a non-student returns `400 validation`; a duplicate returns `409 conflict`.
- The admin user list includes `studentNumber` when present, for search. Admin profile operations can return contact email, and a user can read their own email through `/auth/me`. Student number is absent from `/auth/me`. Both fields are absent from login and class rosters.
- `POST /classes/join` is limited to 10 attempts per student per minute, using the same fixed-window limiter as submissions; over the limit: `429 rate-limited` with `Retry-After`. This stops guessing invite codes. An attempt is counted after the body is validated and before the code is looked up: every well-formed attempt counts, whether the code exists or not, while a malformed body gets `400 validation` without being counted, since it cannot test a code.
- `POST /admin/users/{userId}/password`, `GET /admin/classes/{classId}/tas`, `PATCH /admin/classes/{classId}`, `GET /classes/{classId}/students` and `DELETE /classes/{classId}/students/{userId}` were added in PA05-T02 (backward-compatible, version 1) so the screens of T05 can show and remove the TAs and students of a class, fix a mistyped class name without creating a second class, and let a TA or student who forgot their password sign in again without editing the database.
- After a student is removed, their next request to that class or its labs gets the same answer as a student of another class. They can join again with the current invite code.
- After a TA is removed from a class, their next request to that class's labs, queue or Publish gets the same answer as a TA of another class.

## 5. Errors

| Slug | Status | When |
| --- | ---: | --- |
| `validation` | 400 | Bad body, unknown fields, bad `role`, name out of range; member `errors` lists each problem |
| `unauthenticated` | 401 | No or bad session |
| `forbidden` | 403 | Wrong role for the endpoint |
| `not-found` | 404 | Unknown class, class the caller is not a member of, unknown `userId` |
| `invite-code-invalid` | 404 | No class has this invite code (or it was rotated) |
| `not-a-ta` | 409 | `POST /admin/classes/{classId}/tas` with a user whose account role is not `TA` |
| `conflict` | 409 | `POST /admin/users` with an existing username (same answer as `POST /auth/register`) |
| `student-has-submissions` | 409 | `DELETE /classes/{classId}/students/{userId}` for a student who has a submission in a lab of the class |
| `rate-limited` | 429 | Join limiter exceeded |

## 6. Decisions

- **Invite code only, not TA-add.** FAQ-01 requires at least one way. An invite code needs no student lookup by username, so a TA never sees a list of all students, and the load test can enrol 80 seeded accounts with one code. Considered: TA adds by username (needs a user search API that exposes other students), both ways (more work, no rubric gain).
- **Admin creates TA accounts through the API.** `ACCESS.md` needs a TA and a TA of another class without editing the database by hand (T02 review checklist). Self-registration stays student-only.
- **Rotating the invite code does not remove members.**
- **A student can be removed only before their first submission in the class.** Removal is for a wrong join. Once a student has submitted, the submission is part of the review queue, marks and appeals of a lab; removing the student would leave a graded submission from someone outside the class. Considered: removing anyway and keeping the submissions (marks and queue would disagree on who is in the class), deleting their submissions (destroys evidence and logs).
- **Admin password reset.** The new password follows the rules of `POST /auth/register` and is stored only as a hash. Every session of the user ends in the same transaction. Admin passwords come from the deployment environment during seeding. Email serves as contact information. TA and student accounts can change their own password with their existing password through [the auth API](auth.md).
- **Renaming keeps everything else.** A class has no delete endpoint: a class with labs and submissions must not disappear, and a wrong name is fixed with `PATCH`.

## 7. Versions

Version 1. Only backward-compatible additions. Renaming fields, changing statuses or slugs needs a new version with its rationale.
