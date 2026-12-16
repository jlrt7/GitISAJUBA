import test from 'node:test';
import assert from 'node:assert/strict';
import app from '../src/app.js';

test('protege la gestión de noticias del publicista y la autorización del director', async (t) => {
    const server = app.listen(0);
    await new Promise((resolve) => server.once('listening', resolve));
    t.after(() => new Promise((resolve, reject) => {
        server.close((error) => error ? reject(error) : resolve());
    }));

    const baseUrl = `http://127.0.0.1:${server.address().port}`;
    const responses = await Promise.all([
        fetch(`${baseUrl}/api/publicista/noticias`),
        fetch(`${baseUrl}/api/publicista/noticias`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: '{}' }),
        fetch(`${baseUrl}/api/publicista/noticias/1`, { method: 'PUT', headers: { 'Content-Type': 'application/json' }, body: '{}' }),
        fetch(`${baseUrl}/api/publicista/noticias/1`, { method: 'DELETE' }),
        fetch(`${baseUrl}/api/director/noticias/pendientes`),
        fetch(`${baseUrl}/api/director/noticias/1/autorizacion`, {
            method: 'PATCH',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ decision: 'aprobar' })
        }),
        fetch(`${baseUrl}/dashboard/publicista/noticias`, { redirect: 'manual' }),
        fetch(`${baseUrl}/dashboard/publicista`, { redirect: 'manual' }),
        fetch(`${baseUrl}/dashboard/director/noticias-autorizacion`, { redirect: 'manual' })
    ]);

    assert.deepEqual(responses.slice(0, 4).map((response) => response.status), [401, 401, 401, 401]);
    assert.deepEqual(responses.slice(4, 6).map((response) => response.status), [401, 401]);
    assert.deepEqual(responses.slice(6).map((response) => response.status), [302, 302, 302]);
    assert.equal(responses[6].headers.get('location'), '/login');
});
