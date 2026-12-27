import test from 'node:test';
import assert from 'node:assert/strict';
import app from '../src/app.js';

test('protege el dashboard y las rutas de Psicología', async (t) => {
    const server = app.listen(0);
    await new Promise((resolve) => server.once('listening', resolve));
    t.after(() => new Promise((resolve, reject) => {
        server.close((error) => error ? reject(error) : resolve());
    }));

    const baseUrl = `http://127.0.0.1:${server.address().port}`;
    const [dashboard, applications, evaluation, roleTemplate, pageScript] = await Promise.all([
        fetch(`${baseUrl}/dashboard/psicologia/admisiones`, { redirect: 'manual' }),
        fetch(`${baseUrl}/api/psicologia/admisiones`),
        fetch(`${baseUrl}/api/psicologia/admisiones/1/evaluacion`, {
            method: 'PUT',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ fecha: '2025-02-28', hora: '08:30' })
        }),
        fetch(`${baseUrl}/componentes/dashboards/psicologia.html`),
        fetch(`${baseUrl}/js/psicologia-admisiones.js`)
    ]);

    assert.equal(dashboard.status, 302);
    assert.equal(dashboard.headers.get('location'), '/login');
    assert.equal(applications.status, 401);
    assert.equal(evaluation.status, 401);
    assert.equal(roleTemplate.status, 200);
    assert.match(await roleTemplate.text(), /\/dashboard\/psicologia\/admisiones/);
    assert.equal(pageScript.status, 200);
});
