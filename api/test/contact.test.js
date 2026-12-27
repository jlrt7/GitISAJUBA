import test from 'node:test';
import assert from 'node:assert/strict';
import app from '../src/app.js';

test('valida los datos del formulario público de contacto', async (t) => {
    const server = app.listen(0);
    await new Promise((resolve) => server.once('listening', resolve));
    t.after(() => new Promise((resolve, reject) => {
        server.close((error) => error ? reject(error) : resolve());
    }));

    const response = await fetch(`http://127.0.0.1:${server.address().port}/api/contacto`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
            nombre: 'Visitante',
            correo: 'correo-invalido',
            telefono: '',
            asunto: 'otro',
            mensaje: 'Consulta'
        })
    });

    assert.equal(response.status, 400);
    assert.equal((await response.json()).ok, false);
});

test('ignora envíos que completan el campo trampa sin contactar al SMTP', async (t) => {
    const server = app.listen(0);
    await new Promise((resolve) => server.once('listening', resolve));
    t.after(() => new Promise((resolve, reject) => {
        server.close((error) => error ? reject(error) : resolve());
    }));

    const response = await fetch(`http://127.0.0.1:${server.address().port}/api/contacto`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ website: 'bot' })
    });

    assert.equal(response.status, 200);
    assert.equal((await response.json()).ok, true);
});
