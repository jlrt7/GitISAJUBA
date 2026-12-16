import test from 'node:test';
import assert from 'node:assert/strict';
import app from '../src/app.js';

test('mantiene privadas las vistas y APIs de revisión de admisiones', async (t) => {
    const server = app.listen(0);
    await new Promise((resolve) => server.once('listening', resolve));
    t.after(() => new Promise((resolve, reject) => {
        server.close((error) => error ? reject(error) : resolve());
    }));

    const baseUrl = `http://127.0.0.1:${server.address().port}`;
    const formData = new FormData();
    formData.set('cantidad_estudiantes', '1');
    const [dashboard, applications, documents, invalidSubmission] = await Promise.all([
        fetch(`${baseUrl}/dashboard/admisiones`, { redirect: 'manual' }),
        fetch(`${baseUrl}/api/admisiones/registro`),
        fetch(`${baseUrl}/api/admisiones/registro/1/documentos/1`),
        fetch(`${baseUrl}/api/admisiones`, { method: 'POST', body: formData })
    ]);

    assert.equal(dashboard.status, 302);
    assert.equal(dashboard.headers.get('location'), '/login');
    assert.equal(applications.status, 401);
    assert.equal(documents.status, 401);
    assert.equal(invalidSubmission.status, 400);
});
