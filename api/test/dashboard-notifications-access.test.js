import test from 'node:test';
import assert from 'node:assert/strict';
import app from '../src/app.js';

test('protege el endpoint de notificaciones del dashboard y sirve su interfaz', async (t) => {
    const server = app.listen(0);
    await new Promise((resolve) => server.once('listening', resolve));
    t.after(() => new Promise((resolve, reject) => {
        server.close((error) => error ? reject(error) : resolve());
    }));

    const baseUrl = `http://127.0.0.1:${server.address().port}`;
    const [notifications, dashboard, script, stylesheet] = await Promise.all([
        fetch(`${baseUrl}/api/dashboard/notificaciones`),
        fetch(`${baseUrl}/paginas/dashboard.html`),
        fetch(`${baseUrl}/js/dashboard.js`),
        fetch(`${baseUrl}/css/dashboard.css`)
    ]);

    assert.equal(notifications.status, 401);
    assert.equal(dashboard.status, 200);
    assert.match(await dashboard.text(), /dashboardNotificaciones/);
    assert.match(await script.text(), /api\/dashboard\/notificaciones/);
    assert.equal(stylesheet.status, 200);
});
