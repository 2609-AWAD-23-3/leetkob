import { describe, expect, it, vi } from 'vitest';
import {
  readToken,
  request,
  saveToken,
  sessionExpired,
  subscribeToSession,
} from '@/api';

describe('request', () => {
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
      saveToken(null, true);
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
