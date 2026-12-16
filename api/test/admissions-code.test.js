import test from 'node:test';
import assert from 'node:assert/strict';
import {
    applicationCodePrefix,
    createApplicationCode,
    isValidApplicationCode,
    normalizeApplicationCode
} from '../src/admissions/application-code.js';

test('genera folios consecutivos en el formato solicitado', () => {
    const date = new Date('2026-10-08T16:00:00.000Z');
    const prefix = applicationCodePrefix(date);

    assert.equal(prefix, 'ADM-2026-OCT-08');
    assert.equal(createApplicationCode(prefix, 1), 'ADM-2026-OCT-08-01');
    assert.equal(createApplicationCode(prefix, 100), 'ADM-2026-OCT-08-100');
    assert.equal(isValidApplicationCode('ADM-2026-OCT-08-01'), true);
    assert.equal(isValidApplicationCode('ADM-2026-OCT-32-01'), false);
});

test('normaliza folios con y sin guiones y conserva códigos de seguimiento anteriores', () => {
    assert.equal(normalizeApplicationCode('adm2026oct0801'), 'ADM-2026-OCT-08-01');
    assert.equal(
        normalizeApplicationCode('adm7k3m9p2x4w8d6h5r'),
        'ADM-7K3M-9P2X-4W8D-6H5R'
    );
    assert.equal(
        normalizeApplicationCode('adm-2026-a1b2c3d4e5f60718293a'),
        'ADM-2026-A1B2C3D4E5F60718293A'
    );
    assert.equal(isValidApplicationCode('ADM-2026-A1B2C3D4E5F60718293A'), true);
    assert.equal(isValidApplicationCode('ADM-7K3M-9P2X-4W8D-6H5R'), true);
});

test('acepta los formatos de folio de seguimiento usados anteriormente', () => {
    assert.equal(isValidApplicationCode('ADM-2026-A1B2C3D4E5F60718293A'), true);
    assert.equal(isValidApplicationCode('ADM-7K3M-9P2X-4W8D-6H5R'), true);
});
