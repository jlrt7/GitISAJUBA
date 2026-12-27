import test from 'node:test';
import assert from 'node:assert/strict';
import { validatePassword } from '../src/password-policy.js';

test('accepts passwords that meet every requirement', () => {
    assert.equal(validatePassword('ClaveSegura1!'), null);
});

test('requires at least eight characters', () => {
    assert.match(validatePassword('Ab1!'), /al menos 8 caracteres/);
});

test('requires uppercase, lowercase, number, and a special character', () => {
    assert.match(validatePassword('clavesegura1!'), /mayúscula/);
    assert.match(validatePassword('CLAVESEGURA1!'), /minúscula/);
    assert.match(validatePassword('ClaveSegura!'), /número/);
    assert.match(validatePassword('ClaveSegura1'), /carácter especial/);
    assert.equal(validatePassword('ContraseñaÑ1!'), null);
});

test('rejects SQL quote, statement separator, and comment syntax', () => {
    for (const password of [
        "ClaveSegura1!'",
        'ClaveSegura1!"',
        'ClaveSegura1!;',
        'ClaveSegura1!#',
        'ClaveSegura1!--',
        'ClaveSegura1!/*',
        'ClaveSegura1!*/'
    ]) {
        assert.match(validatePassword(password), /no puede incluir/);
    }
    assert.equal(validatePassword('Clave-Segura1!'), null);
    assert.equal(validatePassword('Clave/Segura1!'), null);
});

test('rejects non-string values', () => {
    assert.match(validatePassword(null), /al menos 8 caracteres/);
});
