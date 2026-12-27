import test from 'node:test';
import assert from 'node:assert/strict';
import { detectarTipoImagen } from '../src/noticias/image-storage.js';

test('reconoce JPEG, PNG y WebP por su firma binaria', () => {
    assert.deepEqual(
        detectarTipoImagen(Buffer.from([0xff, 0xd8, 0xff, 0x00])),
        { mimeType: 'image/jpeg', extension: 'jpg' }
    );
    assert.deepEqual(
        detectarTipoImagen(Buffer.from([137, 80, 78, 71, 13, 10, 26, 10])),
        { mimeType: 'image/png', extension: 'png' }
    );
    assert.deepEqual(
        detectarTipoImagen(Buffer.from('RIFF0000WEBP', 'ascii')),
        { mimeType: 'image/webp', extension: 'webp' }
    );
    assert.equal(detectarTipoImagen(Buffer.from('not an image')), null);
});
