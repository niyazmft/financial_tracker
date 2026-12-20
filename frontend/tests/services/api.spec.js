import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { api } from '@/services/api';

const jsonResponse = (status, body) => ({
    ok: status >= 200 && status < 300,
    status,
    json: vi.fn().mockResolvedValue(body)
});

describe('api token handling', () => {
    let fetchMock;

    beforeEach(() => {
        fetchMock = vi.fn();
        vi.stubGlobal('fetch', fetchMock);
    });

    afterEach(() => {
        vi.unstubAllGlobals();
        vi.restoreAllMocks();
    });

    it('uses the cached token (no forced refresh) for successful requests', async () => {
        const getToken = vi.fn().mockResolvedValue('cached-token');
        fetchMock.mockResolvedValue(jsonResponse(200, { success: true, categories: [] }));

        const client = api(getToken);
        await client.fetchCategories();

        expect(getToken).toHaveBeenCalledWith(false);
        expect(getToken).toHaveBeenCalledTimes(1);
        expect(fetchMock).toHaveBeenCalledTimes(1);
        expect(fetchMock.mock.calls[0][1].headers.Authorization).toBe('Bearer cached-token');
    });

    it('retries once with a force-refreshed token on 401', async () => {
        const getToken = vi
            .fn()
            .mockResolvedValueOnce('stale-token')
            .mockResolvedValueOnce('fresh-token');
        fetchMock
            .mockResolvedValueOnce(jsonResponse(401, { message: 'Unauthorized' }))
            .mockResolvedValueOnce(jsonResponse(200, { success: true, categories: [{ Id: 1 }] }));

        const client = api(getToken);
        const result = await client.fetchCategories();

        expect(result).toEqual({ success: true, categories: [{ Id: 1 }] });
        expect(getToken).toHaveBeenNthCalledWith(1, false);
        expect(getToken).toHaveBeenNthCalledWith(2, true);
        expect(fetchMock).toHaveBeenCalledTimes(2);
        expect(fetchMock.mock.calls[0][1].headers.Authorization).toBe('Bearer stale-token');
        expect(fetchMock.mock.calls[1][1].headers.Authorization).toBe('Bearer fresh-token');
    });

    it('throws after a second 401 without retrying further', async () => {
        const getToken = vi
            .fn()
            .mockResolvedValueOnce('stale-token')
            .mockResolvedValueOnce('still-bad-token');
        fetchMock
            .mockResolvedValueOnce(jsonResponse(401, { message: 'Unauthorized' }))
            .mockResolvedValueOnce(jsonResponse(401, { message: 'Unauthorized' }));

        const client = api(getToken);

        await expect(client.fetchCategories()).rejects.toThrow(/status: 401/);
        expect(getToken).toHaveBeenCalledTimes(2);
        expect(fetchMock).toHaveBeenCalledTimes(2);
    });

    it('does not force a token refresh on non-401 errors', async () => {
        const getToken = vi.fn().mockResolvedValue('cached-token');
        fetchMock.mockResolvedValue(jsonResponse(500, { message: 'Server error' }));

        const client = api(getToken);

        await expect(client.fetchCategories()).rejects.toThrow(/status: 500/);
        expect(getToken).toHaveBeenCalledTimes(1);
        expect(getToken).toHaveBeenCalledWith(false);
        expect(fetchMock).toHaveBeenCalledTimes(1);
    });

    it('caches cacheable GET responses for repeat requests', async () => {
        const getToken = vi.fn().mockResolvedValue('token-1');
        fetchMock.mockResolvedValue(jsonResponse(200, { success: true, installments: [] }));

        const client = api(getToken);
        const first = await client.fetchInstallments();
        const second = await client.fetchInstallments();

        expect(first).toEqual(second);
        expect(fetchMock).toHaveBeenCalledTimes(1);
    });

    it('keeps cached GET responses separate per token', async () => {
        const getToken = vi
            .fn()
            .mockResolvedValueOnce('token-a')
            .mockResolvedValueOnce('token-b');
        fetchMock.mockResolvedValue(jsonResponse(200, { success: true, installments: [] }));

        const client = api(getToken);
        await client.fetchInstallments();
        await client.fetchInstallments();

        expect(fetchMock).toHaveBeenCalledTimes(2);
    });

    it('clears cached GET responses after a successful mutation', async () => {
        const getToken = vi.fn().mockResolvedValue('token-1');
        fetchMock
            .mockResolvedValueOnce(jsonResponse(200, { success: true, installments: [] }))
            .mockResolvedValueOnce(jsonResponse(201, { success: true }))
            .mockResolvedValueOnce(jsonResponse(200, { success: true, installments: [{ Id: 2 }] }));

        const client = api(getToken);
        await client.fetchInstallments();
        await client.createTransaction({ amount: 10 });
        const afterMutation = await client.fetchInstallments();

        expect(afterMutation.installments).toHaveLength(1);
        expect(fetchMock).toHaveBeenCalledTimes(3);
    });

    it('expires cached GET responses after 30 seconds', async () => {
        const nowSpy = vi.spyOn(Date, 'now').mockReturnValue(1000000);
        try {
            const getToken = vi.fn().mockResolvedValue('token-1');
            fetchMock.mockResolvedValue(jsonResponse(200, { success: true, installments: [] }));

            const client = api(getToken);
            await client.fetchInstallments();
            await client.fetchInstallments();
            expect(fetchMock).toHaveBeenCalledTimes(1);

            nowSpy.mockReturnValue(1000000 + 30001);
            await client.fetchInstallments();
            expect(fetchMock).toHaveBeenCalledTimes(2);
        } finally {
            nowSpy.mockRestore();
        }
    });

    it('does not cache GET endpoints outside the allowlist', async () => {
        const getToken = vi.fn().mockResolvedValue('token-1');
        fetchMock.mockResolvedValue(jsonResponse(200, { success: true }));

        const client = api(getToken);
        await client.getTelegramStatus();
        await client.getTelegramStatus();

        expect(fetchMock).toHaveBeenCalledTimes(2);
    });

    it('bypasses the browser HTTP cache with cache: no-store', async () => {
        const getToken = vi.fn().mockResolvedValue('token-1');
        fetchMock.mockResolvedValue(jsonResponse(200, { success: true, installments: [] }));

        const client = api(getToken);
        await client.fetchInstallments();

        expect(fetchMock.mock.calls[0][1].cache).toBe('no-store');
    });

    it('deduplicates concurrent identical GET requests', async () => {
        const getToken = vi.fn().mockResolvedValue('token-1');
        let resolveFetch;
        fetchMock.mockReturnValue(new Promise((resolve) => {
            resolveFetch = () => resolve(jsonResponse(200, { success: true, installments: [] }));
        }));

        const client = api(getToken);
        const first = client.fetchInstallments();
        const second = client.fetchInstallments();
        await new Promise((resolve) => setTimeout(resolve, 0));

        expect(fetchMock).toHaveBeenCalledTimes(1);
        resolveFetch();
        const [r1, r2] = await Promise.all([first, second]);

        expect(r1).toEqual(r2);
    });

    it('exposes clearCache for manual invalidation', async () => {
        const getToken = vi.fn().mockResolvedValue('token-1');
        fetchMock.mockResolvedValue(jsonResponse(200, { success: true, installments: [] }));

        const client = api(getToken);
        await client.fetchInstallments();
        client.clearCache();
        await client.fetchInstallments();

        expect(fetchMock).toHaveBeenCalledTimes(2);
    });
});
