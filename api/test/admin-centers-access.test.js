import test from 'node:test';
import assert from 'node:assert/strict';
import app from '../src/app.js';

test('protege la configuración de centros con permisos de administrador', async (t) => {
    const server = app.listen(0);
    await new Promise((resolve) => server.once('listening', resolve));
    t.after(() => new Promise((resolve, reject) => {
        server.close((error) => error ? reject(error) : resolve());
    }));

    const baseUrl = `http://127.0.0.1:${server.address().port}`;
    const [page, ...responses] = await Promise.all([
        fetch(`${baseUrl}/admin/centros`, { redirect: 'manual' }),
        fetch(`${baseUrl}/api/admin/centros`),
        fetch(`${baseUrl}/api/admin/distritos`),
        fetch(`${baseUrl}/api/admin/regionales`),
        fetch(`${baseUrl}/api/admin/centros`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ codigo: '001', nombre: 'Centro', distrito_id: 1 })
        }),
        fetch(`${baseUrl}/api/admin/regionales`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ codigo: '10', nombre: 'Regional' })
        }),
        fetch(`${baseUrl}/api/admin/regionales/1`, {
            method: 'PUT',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ codigo: '10', nombre: 'Regional', localidad: 'Ciudad' })
        }),
        fetch(`${baseUrl}/api/admin/distritos/1`, {
            method: 'PUT',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ codigo: '01', nombre: 'Distrito', localidad: 'Ciudad', regional_id: 1 })
        })
    ]);

    assert.equal(page.status, 302);
    assert.equal(page.headers.get('location'), '/login');
    assert.deepEqual(responses.map((response) => response.status), [401, 401, 401, 401, 401, 401, 401]);
});
