import type { StaticDocumentSpec } from '@fastify/swagger';
type Document = Extract<StaticDocumentSpec['document'], { openapi: string }>;
type Schema = NonNullable<
  NonNullable<Document['components']>['schemas']
>[string];

// Request examples run against the API in tests/contract/classes.test.mjs.
export const classExamples = {
  createUser: {
    username: 'ta.new',
    password: 'example-ta-password-15',
    displayName: 'New TA',
    role: 'TA',
  },
  createClass: { name: 'CS101 — Nhóm 1' },
  assignTa: { userId: 'ta-1' },
  join: { inviteCode: 'K7MP3QX9' },
  resetPassword: { password: 'example-new-password-15' },
  renameClass: { name: 'CS101 — Nhóm 1 (sáng)' },
} as const;

const classExample = {
  id: '0b6a8f6e-1d3c-4a53-9f2f-0f3c7c1e2a10',
  name: 'CS101 — Nhóm 1',
  inviteCode: 'K7MP3QX9',
  taCount: 1,
  studentCount: 2,
  createdAt: '2026-12-05T08:00:00.000Z',
  tas: [{ id: 'ta-1', displayName: 'TA One' }],
};
const userExample = {
  id: 'ta-1',
  username: 'ta1',
  displayName: 'TA One',
  role: 'TA',
};

export function addClassesOpenApi(document: Document): void {
  const ref = (name: string): Schema => ({
    $ref: `#/components/schemas/${name}`,
  });
  const noStore = {
    'Cache-Control': {
      schema: { type: 'string' as const },
      example: 'no-store',
    },
  };
  const json = (description: string, schema: Schema, example?: unknown) => ({
    description,
    headers: noStore,
    content: {
      'application/json': {
        schema,
        ...(example === undefined ? {} : { example }),
      },
    },
  });
  const error = (status: number, slug: string, description: string) => ({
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
      ...(status === 429
        ? {
            'Retry-After': {
              schema: { type: 'integer' as const, minimum: 1 },
              description: 'Seconds until the next window.',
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
    403: error(403, 'forbidden', 'This role cannot use this class operation.'),
    500: error(500, 'internal', 'An internal error occurred.'),
    503: error(503, 'internal', 'Service temporarily unavailable.'),
  };
  const validation = error(400, 'validation', '1 request input is invalid.');
  const classNotFound = error(404, 'not-found', 'Class not found.');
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
  const classes = { type: 'array' as const, items: ref('ClassDetails') };
  const users = { type: 'array' as const, items: ref('User') };
  const studentNumber: Schema = {
    type: 'string',
    pattern: '^[A-Z0-9][A-Z0-9-]{0,31}$',
  };
  const normalizedContactFields = {
    email: {
      type: 'string' as const,
      format: 'email',
      maxLength: 254,
      nullable: true,
    },
    studentNumber: {
      ...studentNumber,
      nullable: true,
      description: 'Chỉ dành cho sinh viên. Mã được chuẩn hóa thành chữ hoa.',
    },
  };
  const userSchema = document.components?.schemas?.User;
  if (!userSchema || !('properties' in userSchema) || !userSchema.properties)
    throw new TypeError('User schema is required for the admin API');
  const userProperties = userSchema.properties;
  const userProfileBody = {
    type: 'object' as const,
    required: ['user'],
    properties: { user: ref('AdminUserProfile') },
  };
  const tas = { type: 'array' as const, items: ref('ClassTaContact') };

  document.tags!.push(
    {
      name: 'Admin',
      description:
        'Admin tạo tài khoản TA hoặc sinh viên, tạo lớp, gán và gỡ TA. Admin chỉ đến từ seed.',
    },
    {
      name: 'Classes',
      description:
        'Lớp của người gọi và vào lớp bằng mã mời. Lớp không thuộc người gọi trả 404 giống lớp không tồn tại.',
    },
  );
  Object.assign(document.components!.schemas!, {
    AdminUserSummary: {
      type: 'object',
      additionalProperties: false,
      required: ['id', 'username', 'displayName', 'role'],
      properties: { ...userProperties, studentNumber },
    },
    AdminUserProfile: {
      type: 'object',
      additionalProperties: false,
      required: [
        'id',
        'username',
        'displayName',
        'role',
        'email',
        'studentNumber',
      ],
      properties: { ...userProperties, ...normalizedContactFields },
    },
    UserContactUpdate: {
      type: 'object',
      additionalProperties: false,
      minProperties: 1,
      properties: {
        email: {
          type: 'string',
          nullable: true,
          description:
            'Email liên hệ hợp lệ, tối đa 254 ký tự sau khi bỏ khoảng trắng ở hai đầu. Dùng null hoặc chuỗi trống để xóa.',
        },
        studentNumber: {
          type: 'string',
          nullable: true,
          pattern: '^\\s*(?:[A-Za-z0-9][A-Za-z0-9-]{0,31})?\\s*$',
          description:
            'Chỉ dành cho sinh viên. Server bỏ khoảng trắng ở hai đầu và chuyển mã sang chữ hoa. Dùng null hoặc chuỗi trống để xóa.',
        },
      },
    },
    ClassTaContact: {
      type: 'object',
      additionalProperties: false,
      required: ['id', 'displayName'],
      properties: { id: { type: 'string' }, displayName: { type: 'string' } },
    },
    ClassDetails: {
      type: 'object',
      additionalProperties: false,
      description: 'Admin và TA của lớp thấy đủ trường.',
      required: [
        'id',
        'name',
        'inviteCode',
        'taCount',
        'studentCount',
        'createdAt',
        'tas',
      ],
      properties: {
        id: { type: 'string' },
        name: { type: 'string', minLength: 1, maxLength: 100 },
        inviteCode: {
          type: 'string',
          pattern: '^[ABCDEFGHJKMNPQRSTUVWXYZ23456789]{8}$',
        },
        taCount: { type: 'integer', minimum: 0 },
        studentCount: { type: 'integer', minimum: 0 },
        createdAt: { type: 'string', format: 'date-time' },
        tas,
      },
      example: classExample,
    },
    StudentClass: {
      type: 'object',
      additionalProperties: false,
      description: 'Sinh viên không thấy mã mời và số thành viên.',
      required: ['id', 'name', 'createdAt', 'tas'],
      properties: {
        id: { type: 'string' },
        name: { type: 'string' },
        createdAt: { type: 'string', format: 'date-time' },
        tas,
      },
    },
    CreateUserInput: {
      type: 'object',
      additionalProperties: false,
      required: ['username', 'password', 'displayName', 'role'],
      properties: {
        username: {
          type: 'string',
          description: 'Trimmed and lower-cased; [a-z0-9._-]{3,32}.',
        },
        password: { type: 'string', minLength: 15, maxLength: 128 },
        displayName: { type: 'string', minLength: 1, maxLength: 100 },
        role: {
          type: 'string',
          enum: ['TA', 'student'],
          description: 'admin is refused with 400.',
        },
      },
    },
  });

  document.paths!['/admin/users'] = {
    post: {
      tags: ['Admin'],
      operationId: 'createUser',
      summary: 'Tạo tài khoản TA hoặc sinh viên (admin)',
      security,
      requestBody: body(ref('CreateUserInput'), classExamples.createUser),
      responses: {
        201: json(
          'Account created.',
          {
            type: 'object',
            required: ['user'],
            properties: { user: ref('User') },
          },
          {
            user: {
              id: '5d0f2c4e-8a1b-4c7d-9e3f-2a6b1c0d4e5f',
              username: 'ta.new',
              displayName: 'New TA',
              role: 'TA',
            },
          },
        ),
        400: validation,
        ...common,
        409: error(409, 'conflict', 'Username is unavailable.'),
      },
    },
    get: {
      tags: ['Admin'],
      operationId: 'listUsers',
      summary: 'Danh sách tài khoản theo role (admin)',
      security,
      parameters: [
        {
          name: 'role',
          in: 'query',
          required: false,
          schema: { type: 'string', enum: ['TA', 'student'] },
          example: 'TA',
        },
      ],
      responses: {
        200: json(
          'Ordered by username, no pagination.',
          {
            type: 'object',
            required: ['users'],
            properties: {
              users: { type: 'array', items: ref('AdminUserSummary') },
            },
          },
          { users: [userExample] },
        ),
        400: validation,
        ...common,
      },
    },
  };

  document.paths!['/admin/users/{userId}'] = {
    get: {
      tags: ['Admin'],
      operationId: 'getUserProfile',
      summary: 'Xem chi tiết tài khoản và các lớp của người dùng',
      security,
      parameters: [path('userId', 'student-1')],
      responses: {
        200: json('Thông tin tài khoản và các lớp của người dùng.', {
          ...userProfileBody,
          required: ['user', 'classes'],
          properties: {
            ...userProfileBody.properties,
            classes: {
              type: 'array',
              items: {
                type: 'object',
                required: ['id', 'name'],
                properties: {
                  id: { type: 'string' },
                  name: { type: 'string' },
                },
              },
            },
          },
        }),
        400: validation,
        ...common,
        404: error(404, 'not-found', 'User not found.'),
      },
    },
    patch: {
      tags: ['Admin'],
      operationId: 'updateUserContact',
      summary: 'Cập nhật email liên hệ hoặc MSSV',
      security,
      parameters: [path('userId', 'student-1')],
      requestBody: body(ref('UserContactUpdate'), {
        email: 'student@example.test',
        studentNumber: '00123',
      }),
      responses: {
        200: json('Thông tin tài khoản đã cập nhật.', userProfileBody),
        400: validation,
        ...common,
        404: error(404, 'not-found', 'User not found.'),
        409: error(409, 'conflict', 'Student number is already in use.'),
      },
    },
  };
  document.paths!['/admin/users/{userId}/password'] = {
    post: {
      tags: ['Admin'],
      operationId: 'resetPassword',
      summary: 'Đặt lại mật khẩu TA hoặc sinh viên (admin)',
      description:
        'Mật khẩu mới theo luật của đăng ký (15–128 ký tự), chỉ lưu dạng băm. Mọi phiên đăng nhập của user đó kết thúc ngay. Không đặt lại mật khẩu admin qua API.',
      security,
      parameters: [path('userId', 'student-1')],
      requestBody: body(
        {
          type: 'object',
          additionalProperties: false,
          required: ['password'],
          properties: {
            password: { type: 'string', minLength: 15, maxLength: 128 },
          },
        },
        classExamples.resetPassword,
      ),
      responses: {
        204: {
          description: 'Password replaced; sessions ended.',
          headers: noStore,
        },
        400: validation,
        ...common,
        403: error(
          403,
          'forbidden',
          'Admin passwords are not reset through the API.',
        ),
        404: error(404, 'not-found', 'User not found.'),
      },
    },
  };
  document.paths!['/admin/classes'] = {
    post: {
      tags: ['Admin'],
      operationId: 'createClass',
      summary: 'Tạo lớp, sinh mã mời (admin)',
      security,
      requestBody: body(
        {
          type: 'object',
          additionalProperties: false,
          required: ['name'],
          properties: {
            name: {
              type: 'string',
              description: '1–100 ký tự sau khi bỏ khoảng trắng hai đầu.',
            },
          },
        },
        classExamples.createClass,
      ),
      responses: {
        201: {
          ...json(
            'Class created.',
            {
              type: 'object',
              required: ['class'],
              properties: { class: ref('ClassDetails') },
            },
            { class: { ...classExample, taCount: 0, studentCount: 0 } },
          ),
          headers: {
            ...noStore,
            Location: {
              schema: { type: 'string' },
              description: '/classes/<id>',
            },
          },
        },
        400: validation,
        ...common,
      },
    },
    get: {
      tags: ['Admin'],
      operationId: 'listAllClasses',
      summary: 'Mọi lớp (admin)',
      security,
      responses: {
        200: json(
          'Oldest first.',
          { type: 'object', required: ['classes'], properties: { classes } },
          { classes: [classExample] },
        ),
        ...common,
      },
    },
  };
  document.paths!['/admin/classes/{classId}/tas'] = {
    post: {
      tags: ['Admin'],
      operationId: 'assignTa',
      summary: 'Gán TA vào lớp (admin)',
      security,
      parameters: [path('classId', 'demo-class-1')],
      requestBody: body(
        {
          type: 'object',
          additionalProperties: false,
          required: ['userId'],
          properties: {
            userId: { type: 'string', pattern: '^[a-zA-Z0-9_-]{1,64}$' },
          },
        },
        classExamples.assignTa,
      ),
      responses: {
        200: json('Already assigned; same body.', ref('TaAssignment')),
        201: json('Assigned.', ref('TaAssignment'), {
          classId: 'demo-class-1',
          userId: 'ta-1',
          role: 'TA',
        }),
        400: validation,
        ...common,
        404: error(404, 'not-found', 'Class or user not found.'),
        409: error(409, 'not-a-ta', 'Only a TA account can be assigned.'),
      },
    },
    get: {
      tags: ['Admin'],
      operationId: 'listClassTas',
      summary: 'TA của lớp (admin)',
      security,
      parameters: [path('classId', 'demo-class-1')],
      responses: {
        200: json(
          'Ordered by username.',
          { type: 'object', required: ['users'], properties: { users } },
          { users: [userExample] },
        ),
        ...common,
        404: classNotFound,
      },
    },
  };
  Object.assign(document.components!.schemas!, {
    TaAssignment: {
      type: 'object',
      additionalProperties: false,
      required: ['classId', 'userId', 'role'],
      properties: {
        classId: { type: 'string' },
        userId: { type: 'string' },
        role: { type: 'string', enum: ['TA'] },
      },
    },
  });
  document.paths!['/admin/classes/{classId}/tas/{userId}'] = {
    delete: {
      tags: ['Admin'],
      operationId: 'removeTa',
      summary: 'Gỡ TA khỏi lớp (admin)',
      description:
        'Gỡ TA chưa được gán cũng trả 204. Sau đó TA nhận 404 như TA lớp khác.',
      security,
      parameters: [path('classId', 'demo-class-1'), path('userId', 'ta-1')],
      responses: {
        204: { description: 'Removed or not assigned.', headers: noStore },
        ...common,
        404: error(404, 'not-found', 'Class or user not found.'),
      },
    },
  };
  document.paths!['/admin/classes/{classId}/invite-code'] = {
    post: {
      tags: ['Admin'],
      operationId: 'rotateInviteCode',
      summary: 'Đổi mã mời (admin hoặc TA của lớp)',
      description: 'Mã cũ hết hiệu lực ngay; thành viên giữ nguyên.',
      security,
      parameters: [path('classId', 'demo-class-1')],
      responses: {
        200: json(
          'New invite code.',
          {
            type: 'object',
            required: ['class'],
            properties: { class: ref('ClassDetails') },
          },
          { class: classExample },
        ),
        ...common,
        404: classNotFound,
      },
    },
  };
  document.paths!['/classes'] = {
    get: {
      tags: ['Classes'],
      operationId: 'listMyClasses',
      summary: 'Lớp của tôi',
      description:
        'Admin: mọi lớp. TA và sinh viên: lớp mình là thành viên. Sinh viên nhận StudentClass.',
      security,
      responses: {
        200: json('Oldest first.', {
          type: 'object',
          required: ['classes'],
          properties: {
            classes: {
              type: 'array',
              items: { oneOf: [ref('ClassDetails'), ref('StudentClass')] },
            },
          },
        }),
        401: common[401],
        500: common[500],
        503: common[503],
      },
    },
  };
  document.paths!['/classes/{classId}'] = {
    get: {
      tags: ['Classes'],
      operationId: 'getClass',
      summary: 'Một lớp (admin hoặc thành viên)',
      security,
      parameters: [path('classId', 'demo-class-1')],
      responses: {
        200: json('Class.', {
          type: 'object',
          required: ['class'],
          properties: {
            class: { oneOf: [ref('ClassDetails'), ref('StudentClass')] },
          },
        }),
        400: validation,
        401: common[401],
        404: classNotFound,
        500: common[500],
        503: common[503],
      },
    },
  };
  document.paths!['/admin/classes/{classId}'] = {
    patch: {
      tags: ['Admin'],
      operationId: 'renameClass',
      summary: 'Đổi tên lớp (admin)',
      description:
        'Mã mời, thành viên và lab giữ nguyên. Không có API xoá lớp; tên sai thì đổi ở đây.',
      security,
      parameters: [path('classId', 'demo-class-1')],
      requestBody: body(
        {
          type: 'object',
          additionalProperties: false,
          required: ['name'],
          properties: {
            name: {
              type: 'string',
              description: '1–100 ký tự sau khi bỏ khoảng trắng hai đầu.',
            },
          },
        },
        classExamples.renameClass,
      ),
      responses: {
        200: json(
          'Class renamed.',
          {
            type: 'object',
            required: ['class'],
            properties: { class: ref('ClassDetails') },
          },
          { class: { ...classExample, name: classExamples.renameClass.name } },
        ),
        400: validation,
        ...common,
        404: classNotFound,
      },
    },
  };
  document.paths!['/classes/{classId}/students'] = {
    get: {
      tags: ['Classes'],
      operationId: 'listClassStudents',
      summary: 'Sinh viên của lớp (admin hoặc TA của lớp)',
      security,
      parameters: [path('classId', 'demo-class-1')],
      responses: {
        200: json(
          'Ordered by username.',
          { type: 'object', required: ['users'], properties: { users } },
          {
            users: [
              {
                id: 'student-1',
                username: 'student1',
                displayName: 'Student One',
                role: 'student',
              },
            ],
          },
        ),
        ...common,
        404: classNotFound,
      },
    },
  };
  document.paths!['/classes/{classId}/students/{userId}'] = {
    delete: {
      tags: ['Classes'],
      operationId: 'removeStudent',
      summary: 'Gỡ sinh viên vào nhầm lớp (admin hoặc TA của lớp)',
      description:
        'Chỉ gỡ được khi sinh viên chưa nộp bài nào trong lab của lớp. Gỡ người không phải thành viên cũng trả 204. Sinh viên bị gỡ có thể vào lại bằng mã mời hiện tại.',
      security,
      parameters: [
        path('classId', 'demo-class-1'),
        path('userId', 'student-1'),
      ],
      responses: {
        204: { description: 'Removed or not a member.', headers: noStore },
        ...common,
        404: error(404, 'not-found', 'Class or user not found.'),
        409: error(
          409,
          'student-has-submissions',
          'This student has submitted to a lab of this class and cannot be removed.',
        ),
      },
    },
  };
  document.paths!['/classes/join'] = {
    post: {
      tags: ['Classes'],
      operationId: 'joinClass',
      summary: 'Vào lớp bằng mã mời (sinh viên)',
      description:
        'Không phân biệt hoa thường, bỏ khoảng trắng hai đầu. Tối đa 10 lần mỗi phút mỗi sinh viên.',
      security,
      requestBody: body(
        {
          type: 'object',
          additionalProperties: false,
          required: ['inviteCode'],
          properties: { inviteCode: { type: 'string' } },
        },
        classExamples.join,
      ),
      responses: {
        200: json('Already a member; same body.', {
          type: 'object',
          required: ['class'],
          properties: { class: ref('StudentClass') },
        }),
        201: json(
          'Joined.',
          {
            type: 'object',
            required: ['class'],
            properties: { class: ref('StudentClass') },
          },
          {
            class: {
              id: classExample.id,
              name: classExample.name,
              createdAt: classExample.createdAt,
            },
          },
        ),
        400: validation,
        ...common,
        404: error(
          404,
          'invite-code-invalid',
          'No class has this invite code.',
        ),
        429: error(429, 'rate-limited', 'Too many join attempts.'),
      },
    },
  };
}
