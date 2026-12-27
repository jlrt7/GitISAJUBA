import test, { mock } from 'node:test';
import assert from 'node:assert/strict';
import { createAuthMiddleware, crearHuellaCredencial, ROLES } from '../src/middleware/auth.middleware.js';

const usuarioBase = {
    id: 7,
    usuario: 'admin',
    nombre: 'Admin',
    correo: 'admin@example.edu',
    rol: 'admin',
    puesto: null,
    estado: true,
    password_hash: 'hash-actual'
};

test('reconoce los roles especializados como válidos', () => {
    assert.ok(ROLES.includes('psicologia'));
    assert.ok(ROLES.includes('publicista'));
});

function crearDependencias(usuarioActual = usuarioBase) {
    const pool = {
        request() {
            return {
                input() {
                    return this;
                },
                async query() {
                    return { recordset: usuarioActual ? [usuarioActual] : [] };
                }
            };
        }
    };
    const req = {
        session: {
            usuario: { id: usuarioBase.id, rol: usuarioBase.rol },
            rolAutenticado: usuarioBase.rol,
            huellaCredencial: crearHuellaCredencial(usuarioBase.password_hash),
            destroy(callback) {
                this.destroyed = true;
                callback(null);
            }
        }
    };
    const res = {
        cookiesEliminadas: [],
        clearCookie(nombre) {
            this.cookiesEliminadas.push(nombre);
            return this;
        },
        status(codigo) {
            this.statusCode = codigo;
            return this;
        },
        json(contenido) {
            this.contenido = contenido;
            return this;
        }
    };

    return {
        req,
        res,
        middleware: createAuthMiddleware(async () => pool)
    };
}

test('permite una sesión vigente y actualiza sus datos desde la base', async () => {
    const usuarioActual = { ...usuarioBase, nombre: 'Nombre actualizado' };
    const { req, res, middleware } = crearDependencias(usuarioActual);
    let continuo = false;

    await middleware.requireAuth(req, res, () => {
        continuo = true;
    });

    assert.equal(continuo, true);
    assert.equal(req.session.usuario.nombre, 'Nombre actualizado');
    assert.equal(req.session.destroyed, undefined);
});

test('revoca una sesión cuando la cuenta fue desactivada o eliminada', async () => {
    for (const usuarioActual of [{ ...usuarioBase, estado: false }, null]) {
        const { req, res, middleware } = crearDependencias(usuarioActual);

        await middleware.requireAuth(req, res, () => assert.fail('La sesión no debe continuar'));

        assert.equal(res.statusCode, 401);
        assert.equal(req.session.destroyed, true);
        assert.deepEqual(res.cookiesEliminadas, ['connect.sid']);
    }
});

test('revoca una sesión cuando cambia el rol del usuario', async () => {
    const usuarioActual = { ...usuarioBase, rol: 'docente' };
    const { req, res, middleware } = crearDependencias(usuarioActual);

    await middleware.requireAdmin(req, res, () => assert.fail('La sesión no debe continuar'));

    assert.equal(res.statusCode, 401);
    assert.equal(req.session.destroyed, true);
});

test('revoca una sesión cuando se cambia la contraseña', async () => {
    const usuarioActual = { ...usuarioBase, password_hash: 'hash-nuevo' };
    const { req, res, middleware } = crearDependencias(usuarioActual);

    await middleware.requireAuth(req, res, () => assert.fail('La sesión no debe continuar'));

    assert.equal(res.statusCode, 401);
    assert.equal(req.session.destroyed, true);
});

test('falla de forma cerrada si no puede consultar la cuenta', async () => {
    const { req, res } = crearDependencias();
    const middleware = createAuthMiddleware(async () => {
        throw new Error('database unavailable');
    });
    const registroError = mock.method(console, 'error', () => {});

    await middleware.requireAuth(req, res, () => assert.fail('No debe continuar sin validar'));

    assert.equal(res.statusCode, 503);
    assert.equal(req.session.destroyed, undefined);
    assert.equal(registroError.mock.calls.length, 1);
    registroError.mock.restore();
});
