import test from 'node:test';
import assert from 'node:assert/strict';
import {
    prepararDecisionAutorizacion,
    prepararSolicitudPublicacion
} from '../src/noticias/workflow.js';

test('solicitar publicación deja la noticia sin publicar hasta la autorización', () => {
    assert.deepEqual(prepararSolicitudPublicacion(true), {
        publicado: false,
        estado_autorizacion: 'pendiente'
    });
    assert.deepEqual(prepararSolicitudPublicacion(false), {
        publicado: false,
        estado_autorizacion: 'borrador'
    });
});

test('solo aprobar habilita la publicación y rechazar la mantiene oculta', () => {
    assert.deepEqual(prepararDecisionAutorizacion('aprobar'), {
        publicado: true,
        estado_autorizacion: 'aprobada'
    });
    assert.deepEqual(prepararDecisionAutorizacion('rechazar'), {
        publicado: false,
        estado_autorizacion: 'rechazada'
    });
    assert.equal(prepararDecisionAutorizacion('otra'), null);
});
