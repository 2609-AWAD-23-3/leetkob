import { describe, expect, it, vi } from 'vitest';
import { loadConfigFromFile } from 'vite';
import {
  readToken,
  request,
  saveToken,
  sessionExpired,
  subscribeToSession,
} from '@/api';
import { apiRoots } from '@/api/paths';

describe('request', () => {
  it('gửi Bearer khi đọc khiếu nại và khi ghi quyết định', async () => {
    saveToken('fixture');
    const appeal = { id: 'appeal-1', status: 'accepted' };
    const fetch = vi.fn(async (_path: string, _options: RequestInit) =>
      Response.json({ appeal }),
    );
    vi.stubGlobal('fetch', fetch);

    await expect(request('/appeals/appeal-1')).resolves.toEqual({ appeal });
    const decision = { decision: 'accepted', reason: 'Đã kiểm tra lại' };
    await expect(
      request('/appeals/appeal-1/decision', { method: 'POST', json: decision }),
    ).resolves.toEqual({ appeal });

    expect(fetch.mock.calls.map(([path]) => path)).toEqual([
      '/appeals/appeal-1',
      '/appeals/appeal-1/decision',
    ]);
    for (const [, options] of fetch.mock.calls)
      expect(new Headers(options.headers).get('Authorization')).toBe(
        'Bearer fixture',
      );
    expect(fetch.mock.calls[1]?.[1]).toMatchObject({
      method: 'POST',
      body: JSON.stringify(decision),
    });
  });

  it('client và proxy dev/preview chấp nhận cùng danh sách tiền tố API', async () => {
    const loaded = await loadConfigFromFile({ command: 'serve', mode: 'test' });
    const dev = loaded?.config.server?.proxy;
    expect(loaded?.config.preview?.proxy).toEqual(dev);
    const patterns = Object.keys(dev ?? {});
    expect(patterns).toHaveLength(apiRoots.length);

    const fetch = vi.fn(
      async (_path: string) => new Response(null, { status: 204 }),
    );
    vi.stubGlobal('fetch', fetch);
    for (const root of apiRoots) {
      for (const path of [`/${root}`, `/${root}?page=1`, `/${root}/id`]) {
        expect(
          patterns.filter((pattern) => new RegExp(pattern).test(path)),
        ).toHaveLength(1);
        await request(path);
      }
    }
    expect(fetch).toHaveBeenCalledTimes(apiRoots.length * 3);
    expect(
      patterns.some((pattern) => new RegExp(pattern).test('/appeals-other/id')),
    ).toBe(false);
    await expect(request('/appeals-other/id')).rejects.toThrow(TypeError);
    expect(fetch).toHaveBeenCalledTimes(apiRoots.length * 3);
  });

  it('gửi Bearer ở header và đọc JSON', async () => {
    saveToken('fixture');
    const fetch = vi.fn().mockResolvedValue(Response.json({ items: [] }));
    vi.stubGlobal('fetch', fetch);
    await expect(
      request('/labs/lab-1', { method: 'POST', json: { value: 1 } }),
    ).resolves.toEqual({ items: [] });
    expect(fetch.mock.calls[0]?.[0]).toBe('/labs/lab-1');
    const options = fetch.mock.calls[0]?.[1];
    expect(options.headers.get('Authorization')).toBe('Bearer fixture');
    expect(options.headers.get('Content-Type')).toBe('application/json');
    expect(options.body).toBe('{"value":1}');
  });

  it('đọc problem+json và lỗi theo field', async () => {
    const errors = [{ pointer: '/username', detail: 'Invalid username' }];
    vi.stubGlobal(
      'fetch',
      vi.fn().mockResolvedValue(
        Response.json(
          {
            type: 'https://leetkob.example/problems/validation',
            title: 'Invalid request',
            status: 400,
            detail: 'Invalid fields',
            errors,
          },
          {
            status: 400,
            headers: {
              'Content-Type': 'application/problem+json; charset=utf-8',
            },
          },
        ),
      ),
    );
    await expect(request('/auth/login')).rejects.toMatchObject({
      type: 'https://leetkob.example/problems/validation',
      slug: 'validation',
      status: 400,
      title: 'Invalid request',
      detail: 'Invalid fields',
      errors,
    });
  });

  it('xoá phiên khi API trả 401 với token hiện tại', async () => {
    saveToken('fixture');
    vi.stubGlobal(
      'fetch',
      vi.fn().mockResolvedValue(new Response(null, { status: 401 })),
    );
    await expect(request('/auth/me')).rejects.toMatchObject({
      slug: 'unauthenticated',
    });
    expect(readToken()).toBeNull();
    expect(sessionExpired()).toBe(true);
  });

  it('giữ thông báo hết phiên khi nhận thêm sự kiện xoá token', () => {
    const unsubscribe = subscribeToSession(() => {});
    try {
      saveToken(null, 'expired');
      window.dispatchEvent(
        new StorageEvent('storage', { key: 'leetkob.session' }),
      );
      expect(sessionExpired()).toBe(true);
      saveToken('restored');
      expect(sessionExpired()).toBe(false);
    } finally {
      unsubscribe();
    }
  });

  it('giữ phiên mới nếu response 401 thuộc phiên cũ', async () => {
    saveToken('old-fixture');
    let respond!: (response: Response) => void;
    vi.stubGlobal(
      'fetch',
      vi.fn(
        () =>
          new Promise<Response>((resolve) => {
            respond = resolve;
          }),
      ),
    );
    const pending = request('/auth/me');
    saveToken('new-fixture');
    respond(new Response(null, { status: 401 }));
    await expect(pending).rejects.toMatchObject({ status: 401 });
    expect(readToken()).toBe('new-fixture');
  });

  it('không gắn token vào request công khai và không xoá phiên khi có 401', async () => {
    saveToken('fixture');
    const fetch = vi
      .fn()
      .mockResolvedValue(new Response(null, { status: 401 }));
    vi.stubGlobal('fetch', fetch);
    await expect(request('/version', { auth: false })).rejects.toMatchObject({
      status: 401,
    });
    expect(fetch.mock.calls[0]?.[1].headers.has('Authorization')).toBe(false);
    expect(readToken()).toBe('fixture');
  });

  it('chuẩn hoá lỗi mạng và từ chối URL khác origin trước khi fetch', async () => {
    await expect(request('/auth/me')).rejects.toMatchObject({
      slug: 'network',
      status: 0,
    });
    const fetch = vi.mocked(globalThis.fetch);
    await expect(request('https://example.org/auth/me')).rejects.toThrow(
      TypeError,
    );
    expect(fetch).toHaveBeenCalledTimes(1);
  });
});
