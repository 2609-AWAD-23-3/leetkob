import type { StaticDocumentSpec } from '@fastify/swagger';
type Document = Extract<StaticDocumentSpec['document'], { openapi: string }>;
type Schema = NonNullable<
  NonNullable<Document['components']>['schemas']
>[string];

// PA05-T03, docs/contract/marks-appeals.md. Request examples run against the
// API in tests/contract/marks.test.mjs.
export const markExamples = {
  appeal: {
    constraintId: 'c2',
    explanation: 'Em tự cài merge sort ở hàm mergeSort, không gọi thư viện.',
  },
  decision: {
    decision: 'rejected',
    reason: 'Dòng 14 vẫn gọi std::sort.',
  },
  adjustment: { score: 8.5, reason: 'Trả lại 1.5 điểm cho phần merge.' },
} as const;

const actor = { id: 'ta-1', displayName: 'TA One' };
const appealExample = {
  id: '7c1d2e3f-4a5b-4c6d-8e7f-9a0b1c2d3e4f',
  submissionId: 'sub-2',
  labId: 'lab-sort',
  constraintId: 'c2',
  explanation: markExamples.appeal.explanation,
  status: 'rejected',
  createdAt: '2026-11-10T09:00:00.000Z',
  decidedBy: actor,
  decidedAt: '2026-11-10T10:00:00.000Z',
  decisionReason: markExamples.decision.reason,
};
const markExample = {
  submissionId: 'sub-2',
  judgeVerdict: 'AC',
  baseScore: 10,
  computedScore: 3,
  score: 3,
  deductions: [
    {
      constraintId: 'c1',
      constraintText: 'Do not use `std::sort`.',
      deduction: 3,
      evidence: [{ line: 14, text: 'std::sort(a, a + n);' }],
      reason: 'Calls std::sort.',
      status: 'active',
      appeal: null,
    },
    {
      constraintId: 'c2',
      constraintText: 'Implement merge sort yourself.',
      deduction: 4,
      evidence: [{ line: 14, text: 'std::sort(a, a + n);' }],
      reason:
        'TA xác nhận vi phạm ràng buộc “Implement merge sort yourself.” ở dòng 14.',
      status: 'active',
      appeal: appealExample,
    },
  ],
  history: [],
};

export function addMarksOpenApi(document: Document): void {
  const ref = (name: string): Schema => ({
    $ref: `#/components/schemas/${name}`,
  });
  const noStore = {
    'Cache-Control': {
      schema: { type: 'string' as const },
      example: 'no-store',
    },
  };
  const json = (description: string, schema: Schema, example: unknown) => ({
    description,
    headers: noStore,
    content: { 'application/json': { schema, example } },
  });
  const error = (
    status: number,
    slug: string,
    description: string,
    extra: Record<string, unknown> = {},
  ) => ({
    description,
    headers: {
      ...noStore,
      ...(status === 401
        ? {
            'WWW-Authenticate': {
              schema: { type: 'string' as const },
              example: 'Bearer',
            },
          }
        : {}),
    },
    content: {
      'application/problem+json': {
        schema: ref('Problem'),
        example: {
          type: `https://leetkob.example/problems/${slug}`,
          title: description,
          status,
          detail: description,
          ...extra,
        },
      },
    },
  });
  const common = {
    401: error(
      401,
      'unauthenticated',
      'Authentication credentials are invalid or missing.',
    ),
    403: error(403, 'forbidden', 'This role cannot use this operation.'),
    500: error(500, 'internal', 'An internal error occurred.'),
    503: error(503, 'internal', 'Service temporarily unavailable.'),
  };
  const validation = error(400, 'validation', '1 request input is invalid.');
  const labNotFound = error(404, 'not-found', 'Lab not found.');
  const submissionNotFound = error(
    404,
    'submission-not-found',
    'Submission not found.',
  );
  const path = (name: string, example: string) => ({
    name,
    in: 'path' as const,
    required: true,
    schema: { type: 'string' as const, pattern: '^[a-zA-Z0-9_-]{1,64}$' },
    example,
  });
  const body = (schema: Schema, example: unknown) => ({
    required: true,
    content: { 'application/json': { schema, example } },
  });
  const security = [{ bearerAuth: [] }];
  const text = {
    type: 'string' as const,
    minLength: 1,
    maxLength: 2000,
    pattern: '\\S',
  };
  const score = {
    type: 'number' as const,
    minimum: 0,
    maximum: 10,
    multipleOf: 0.01,
  };
  const time = { type: 'string' as const, format: 'date-time' };
  // OpenAPI 3.0: a $ref cannot carry nullable, so wrap it in allOf.
  const nullable = (schema: Schema): Schema =>
    '$ref' in schema
      ? { allOf: [schema], nullable: true }
      : { ...schema, nullable: true };
  const nullableString: Schema = { type: 'string', nullable: true };
  const appealProperties = {
    id: { type: 'string' as const },
    submissionId: { type: 'string' as const },
    labId: { type: 'string' as const },
    constraintId: { type: 'string' as const },
    explanation: text,
    status: {
      type: 'string' as const,
      enum: ['pending', 'accepted', 'rejected'],
    },
    createdAt: time,
    decidedBy: nullable(ref('MarkActor')),
    decidedAt: nullable(time),
    decisionReason: nullable(text),
  };
  const taAppealContext = {
    classId: { type: 'string' as const },
    className: { type: 'string' as const },
    labTitle: { type: 'string' as const },
    student: ref('MarkActor'),
  };

  document.tags!.push({
    name: 'Marks',
    description:
      'Điểm sau Publish, chỉnh điểm và appeals (FAQ-08, FAQ-11 đến FAQ-14). Không có reopen.',
  });
  Object.assign(document.components!.schemas!, {
    MarkActor: {
      type: 'object',
      additionalProperties: false,
      required: ['id', 'displayName'],
      properties: { id: { type: 'string' }, displayName: { type: 'string' } },
    },
    Appeal: {
      type: 'object',
      additionalProperties: false,
      required: Object.keys(appealExample),
      properties: appealProperties,
      example: appealExample,
    },
    TaAppeal: {
      type: 'object',
      additionalProperties: false,
      required: [
        ...Object.keys(appealProperties),
        ...Object.keys(taAppealContext),
      ],
      properties: { ...appealProperties, ...taAppealContext },
    },
    Deduction: {
      type: 'object',
      additionalProperties: false,
      description:
        'Một constraint TA đã xác nhận violation. Không có verdict, unsure hay mẫu.',
      required: [
        'constraintId',
        'constraintText',
        'deduction',
        'evidence',
        'reason',
        'status',
        'appeal',
      ],
      properties: {
        constraintId: { type: 'string' },
        constraintText: { type: 'string' },
        deduction: { type: 'number', exclusiveMinimum: 0, maximum: 10 },
        evidence: {
          type: 'array',
          items: {
            type: 'object',
            required: ['line', 'text'],
            properties: {
              line: { type: 'integer', minimum: 1 },
              text: { type: 'string' },
            },
          },
        },
        reason: {
          type: 'string',
          minLength: 1,
          description:
            'Public justification for the TA-confirmed violation. Never a rejected proposal or diagnostic. Escape untrusted text.',
        },
        status: { type: 'string', enum: ['active', 'removed'] },
        appeal: nullable(ref('Appeal')),
      },
    },
    MarkEvent: {
      type: 'object',
      additionalProperties: false,
      required: [
        'kind',
        'scoreBefore',
        'scoreAfter',
        'reason',
        'by',
        'at',
        'appealId',
      ],
      properties: {
        kind: { type: 'string', enum: ['adjustment', 'appeal-accepted'] },
        scoreBefore: score,
        scoreAfter: score,
        reason: text,
        by: ref('MarkActor'),
        at: time,
        appealId: nullableString,
      },
    },
    Mark: {
      type: 'object',
      additionalProperties: false,
      required: Object.keys(markExample),
      properties: {
        submissionId: nullableString,
        judgeVerdict: {
          type: 'string',
          enum: ['AC', 'WA', 'TLE', 'MLE', 'RE', 'CE'],
          nullable: true,
        },
        baseScore: { type: 'number', enum: [0, 10] },
        computedScore: score,
        score: {
          ...score,
          description:
            'scoreAfter of the newest MarkEvent, otherwise computedScore.',
        },
        deductions: { type: 'array', items: ref('Deduction') },
        history: { type: 'array', items: ref('MarkEvent') },
      },
      example: markExample,
    },
  });

  const markBody = {
    type: 'object' as const,
    required: ['mark'],
    properties: { mark: ref('Mark') },
  };
  const appealBody = {
    type: 'object' as const,
    required: ['appeal'],
    properties: { appeal: ref('Appeal') },
  };

  document.paths!['/labs/{labId}/marks/mine'] = {
    get: {
      tags: ['Marks'],
      operationId: 'getMyMark',
      summary: 'Điểm của mình trong lab (sinh viên)',
      description:
        'Trước Publish chỉ trả `{ labId, published: false }` (FAQ-08).',
      security,
      parameters: [path('labId', 'lab-sort')],
      responses: {
        200: json(
          'Before or after Publish.',
          {
            oneOf: [
              {
                type: 'object',
                additionalProperties: false,
                required: ['labId', 'published'],
                properties: {
                  labId: { type: 'string' },
                  published: { type: 'boolean', enum: [false] },
                },
              },
              {
                type: 'object',
                additionalProperties: false,
                required: [
                  'labId',
                  'published',
                  'publishedAt',
                  'appealDeadline',
                  'mark',
                ],
                properties: {
                  labId: { type: 'string' },
                  published: { type: 'boolean', enum: [true] },
                  publishedAt: time,
                  appealDeadline: {
                    ...time,
                    description: 'publishedAt + 7 × 24 hours.',
                  },
                  mark: ref('Mark'),
                },
              },
            ],
          },
          {
            labId: 'lab-sort',
            published: true,
            publishedAt: '2026-11-09T15:00:00.000Z',
            appealDeadline: '2026-11-16T15:00:00.000Z',
            mark: markExample,
          },
        ),
        400: validation,
        ...common,
        404: labNotFound,
      },
    },
  };
  document.paths!['/labs/{labId}/marks'] = {
    get: {
      tags: ['Marks'],
      operationId: 'listLabMarks',
      summary: 'Bảng điểm của lab (TA của lớp)',
      security,
      parameters: [path('labId', 'lab-sort')],
      responses: {
        200: json(
          'One row per student member, by display name. Before Publish score is null.',
          {
            type: 'object',
            required: [
              'labId',
              'published',
              'publishedAt',
              'appealDeadline',
              'marks',
            ],
            properties: {
              labId: { type: 'string' },
              published: { type: 'boolean' },
              publishedAt: nullable(time),
              appealDeadline: nullable(time),
              marks: {
                type: 'array',
                items: {
                  type: 'object',
                  additionalProperties: false,
                  required: [
                    'studentId',
                    'displayName',
                    'submissionId',
                    'score',
                    'deductionCount',
                    'deductionTotal',
                    'pendingAppealCount',
                    'acceptedAppealCount',
                    'rejectedAppealCount',
                  ],
                  properties: {
                    studentId: { type: 'string' },
                    displayName: { type: 'string' },
                    submissionId: {
                      type: 'string',
                      nullable: true,
                    },
                    score: nullable(score),
                    deductionCount: { type: 'integer', minimum: 0 },
                    deductionTotal: {
                      type: 'number',
                      minimum: 0,
                      description:
                        'Tổng điểm trừ còn hiệu lực, làm tròn đến hai chữ số.',
                    },
                    pendingAppealCount: { type: 'integer', minimum: 0 },
                    acceptedAppealCount: { type: 'integer', minimum: 0 },
                    rejectedAppealCount: { type: 'integer', minimum: 0 },
                  },
                },
              },
            },
          },
          {
            labId: 'lab-sort',
            published: true,
            publishedAt: '2026-11-09T15:00:00.000Z',
            appealDeadline: '2026-11-16T15:00:00.000Z',
            marks: [
              {
                studentId: 'student-2',
                displayName: 'Student Two',
                submissionId: 'sub-2',
                score: 3,
                deductionCount: 2,
                deductionTotal: 7,
                pendingAppealCount: 0,
                acceptedAppealCount: 0,
                rejectedAppealCount: 0,
              },
            ],
          },
        ),
        400: validation,
        ...common,
        404: labNotFound,
      },
    },
  };
  document.paths!['/labs/{labId}/marks/export.csv'] = {
    get: {
      tags: ['Marks'],
      operationId: 'exportLabMarksCsv',
      summary: 'Tải bảng điểm CSV của lab sau Publish',
      description:
        'Chỉ TA phụ trách lớp. Một dòng mỗi sinh viên. Cột MSSV và điểm để trống lần lượt khi chưa có mã hoặc không có bài được tính.',
      security,
      parameters: [path('labId', 'lab-sort')],
      responses: {
        200: {
          description: 'UTF-8 CSV with a BOM and CRLF line endings.',
          headers: {
            ...noStore,
            'Content-Disposition': {
              schema: { type: 'string' },
              example: 'attachment; filename="bang-diem-lab-sort.csv"',
            },
          },
          content: {
            'text/csv': {
              schema: { type: 'string' },
              example:
                'MSSV,Họ tên,Username,Điểm\r\n"QA001","Sinh viên Demo","student.demo",8.5\r\n',
            },
          },
        },
        400: validation,
        ...common,
        404: labNotFound,
        409: error(
          409,
          'lab-not-published',
          'Export is available after Publish.',
        ),
      },
    },
  };
  document.paths!['/labs/{labId}/marks/export.xlsx'] = {
    get: {
      tags: ['Marks'],
      operationId: 'exportLabMarksXlsx',
      summary: 'Tải bảng điểm Excel của lab sau Publish',
      description:
        'Chỉ TA phụ trách lớp. MSSV là văn bản, điểm là số và được lấy từ bảng điểm tại lúc xuất.',
      security,
      parameters: [path('labId', 'lab-sort')],
      responses: {
        200: {
          description:
            'An Excel workbook with one sheet, a frozen header row and filters.',
          headers: {
            ...noStore,
            'Content-Disposition': {
              schema: { type: 'string' },
              example: 'attachment; filename="bang-diem-lab-sort.xlsx"',
            },
          },
          content: {
            'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet':
              {
                schema: { type: 'string', format: 'binary' },
              },
          },
        },
        400: validation,
        ...common,
        404: labNotFound,
        409: error(
          409,
          'lab-not-published',
          'Export is available after Publish.',
        ),
      },
    },
  };
  document.paths!['/submissions/{submissionId}/mark'] = {
    get: {
      tags: ['Marks'],
      operationId: 'getSubmissionMark',
      summary:
        'Điểm của một bài nộp (TA của lớp; sinh viên chủ bài sau Publish)',
      security,
      parameters: [path('submissionId', 'sub-2')],
      responses: {
        200: json('The mark.', markBody, { mark: markExample }),
        400: validation,
        ...common,
        404: submissionNotFound,
        409: error(409, 'lab-not-published', 'Marks are shown after Publish.'),
      },
    },
  };
  document.paths!['/submissions/{submissionId}/mark-adjustments'] = {
    post: {
      tags: ['Marks'],
      operationId: 'adjustMark',
      summary: 'Chỉnh điểm sau Publish, có lý do (TA của lớp, FAQ-12)',
      description:
        'Thêm một MarkEvent kind adjustment; điểm cũ còn trong history. Appeal đang pending vẫn pending.',
      security,
      parameters: [path('submissionId', 'sub-2')],
      requestBody: body(
        {
          type: 'object',
          additionalProperties: false,
          required: ['score', 'reason'],
          properties: { score, reason: text },
        },
        markExamples.adjustment,
      ),
      responses: {
        201: json('Mark adjusted.', markBody, {
          mark: {
            ...markExample,
            score: 8.5,
            history: [
              {
                kind: 'adjustment',
                scoreBefore: 3,
                scoreAfter: 8.5,
                reason: markExamples.adjustment.reason,
                by: actor,
                at: '2026-11-10T10:00:00.000Z',
                appealId: null,
              },
            ],
          },
        }),
        400: validation,
        ...common,
        404: submissionNotFound,
        409: {
          ...error(
            409,
            'lab-not-published',
            'Before Publish, change decisions in the review queue.',
          ),
          description:
            '`lab-not-published` before Publish, or `submission-not-counted`.',
        },
      },
    },
  };
  document.paths!['/submissions/{submissionId}/appeals'] = {
    post: {
      tags: ['Marks'],
      operationId: 'createAppeal',
      summary: 'Appeal một khoản trừ (sinh viên chủ bài, FAQ-13)',
      description:
        'Thứ tự kiểm cố định: 401, 403, 404 submission-not-found (A2), 409 appeal-before-publish (A1), 409 submission-not-counted, 400 validation, 409 appeal-window-closed, 404 deduction-not-found, 409 appeal-already-exists.',
      security,
      parameters: [path('submissionId', 'sub-2')],
      requestBody: body(
        {
          type: 'object',
          additionalProperties: false,
          required: ['constraintId', 'explanation'],
          properties: {
            constraintId: { type: 'string', pattern: '^[a-zA-Z0-9_-]{1,64}$' },
            explanation: text,
          },
        },
        markExamples.appeal,
      ),
      responses: {
        201: {
          ...json('Appeal created, pending.', appealBody, {
            appeal: {
              ...appealExample,
              status: 'pending',
              decidedBy: null,
              decidedAt: null,
              decisionReason: null,
            },
          }),
          headers: {
            ...noStore,
            Location: {
              schema: { type: 'string' as const },
              example: `/appeals/${appealExample.id}`,
            },
          },
        },
        400: validation,
        ...common,
        404: {
          ...submissionNotFound,
          description:
            '`submission-not-found` (A2: not the caller’s, or missing) or `deduction-not-found`.',
        },
        409: {
          ...error(
            409,
            'appeal-before-publish',
            'Appeals open when the lab is published.',
          ),
          description:
            '`appeal-before-publish` (A1), `submission-not-counted`, `appeal-window-closed` (member `appealDeadline`) or `appeal-already-exists` (member `appealId`).',
        },
      },
    },
  };
  document.paths!['/labs/{labId}/appeals'] = {
    get: {
      tags: ['Marks'],
      operationId: 'listLabAppeals',
      summary: 'Appeals của lab, cũ nhất trước (TA của lớp)',
      security,
      parameters: [
        path('labId', 'lab-sort'),
        {
          name: 'status',
          in: 'query',
          required: false,
          schema: { type: 'string', enum: ['pending', 'accepted', 'rejected'] },
          example: 'pending',
        },
      ],
      responses: {
        200: json(
          'Oldest first.',
          {
            type: 'object',
            required: ['appeals'],
            properties: { appeals: { type: 'array', items: ref('Appeal') } },
          },
          { appeals: [appealExample] },
        ),
        400: validation,
        ...common,
        404: labNotFound,
      },
    },
  };
  document.paths!['/ta/appeals'] = {
    get: {
      tags: ['Marks'],
      operationId: 'listTaAppeals',
      summary: 'Khiếu nại theo các lớp TA đang phụ trách',
      security,
      parameters: [
        {
          name: 'status',
          in: 'query',
          schema: {
            type: 'string',
            enum: ['pending', 'accepted', 'rejected'],
            default: 'pending',
          },
        },
      ],
      responses: {
        200: json(
          'Oldest first, across the assigned classes.',
          {
            type: 'object',
            required: ['appeals'],
            properties: { appeals: { type: 'array', items: ref('TaAppeal') } },
          },
          {
            appeals: [
              {
                ...appealExample,
                status: 'pending',
                decidedBy: null,
                decidedAt: null,
                decisionReason: null,
                classId: 'class-1',
                className: 'Class 1',
                labTitle: 'Sorting',
                student: { id: 'student-1', displayName: 'Student One' },
              },
            ],
          },
        ),
        400: validation,
        ...common,
      },
    },
  };
  document.paths!['/appeals/{appealId}'] = {
    get: {
      tags: ['Marks'],
      operationId: 'getAppeal',
      summary: 'Một appeal (TA của lớp hoặc sinh viên chủ bài)',
      security,
      parameters: [path('appealId', appealExample.id)],
      responses: {
        200: json('The appeal.', appealBody, { appeal: appealExample }),
        400: validation,
        ...common,
        404: error(404, 'not-found', 'Appeal not found.'),
      },
    },
  };
  document.paths!['/appeals/{appealId}/decision'] = {
    post: {
      tags: ['Marks'],
      operationId: 'decideAppeal',
      summary: 'Quyết định appeal, luôn có lý do (TA của lớp)',
      description:
        'accepted gỡ khoản trừ và đổi điểm đã công bố ngay; rejected chỉ đổi appeal. Lưu ai, khi nào, vì sao. Không có reopen.',
      security,
      parameters: [path('appealId', appealExample.id)],
      requestBody: body(
        {
          type: 'object',
          additionalProperties: false,
          required: ['decision', 'reason'],
          properties: {
            decision: { type: 'string', enum: ['accepted', 'rejected'] },
            reason: text,
          },
        },
        markExamples.decision,
      ),
      responses: {
        200: json(
          'Decided.',
          {
            type: 'object',
            required: ['appeal', 'mark'],
            properties: { appeal: ref('Appeal'), mark: ref('Mark') },
          },
          { appeal: appealExample, mark: markExample },
        ),
        400: validation,
        ...common,
        404: error(404, 'not-found', 'Appeal not found.'),
        409: error(
          409,
          'appeal-already-decided',
          'This appeal is already decided.',
          { appealStatus: 'rejected' },
        ),
      },
    },
  };
}
