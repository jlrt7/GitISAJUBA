import test from 'node:test';
import assert from 'node:assert/strict';
import { validarNoticia } from '../src/noticias/validation.js';

const noticiaValida = {
    titulo: 'Celebración institucional',
    categoria: 'Actividades',
    resumen: 'La comunidad educativa participó en una actividad especial.',
    contenido: 'El Instituto San Juan Bautista celebró una actividad con estudiantes y familias.',
    imagen_url: '/assets/noticias/celebracion.jpg',
    fecha_publicacion: '2026-11-12',
    publicado: true
};

test('normaliza el contenido de noticias y permite borradores sin imagen', () => {
    const resultado = validarNoticia({
        ...noticiaValida,
        titulo: '  Celebración institucional  ',
        imagen_url: '',
        publicado: false
    });

    assert.deepEqual(resultado, {
        value: {
            ...noticiaValida,
            titulo: 'Celebración institucional',
            imagen_url: null,
            imagenes: [],
            publicado: false
        }
    });
});

test('rechaza fechas imposibles, contenido vacío y URLs de imagen inseguras', () => {
    assert.match(validarNoticia({ ...noticiaValida, fecha_publicacion: '2026-02-30' }).error, /fecha/i);
    assert.match(validarNoticia({ ...noticiaValida, contenido: '  ' }).error, /contenido/i);
    assert.match(validarNoticia({ ...noticiaValida, imagen_url: 'javascript:alert(1)' }).error, /HTTPS/i);
    assert.match(validarNoticia({ ...noticiaValida, imagen_url: '/assets/../database.sql' }).error, /HTTPS/i);
    assert.match(validarNoticia({ ...noticiaValida, imagen_url: 12 }).error, /HTTPS/i);
});

test('rechaza campos fuera de los límites definidos', () => {
    assert.match(validarNoticia({ ...noticiaValida, titulo: 'x'.repeat(181) }).error, /180/);
    assert.match(validarNoticia({ ...noticiaValida, publicado: 'sí' }).error, /publicación/i);
    assert.match(validarNoticia(null).error, /título/i);
});

test('acepta los valores de publicación enviados desde un formulario multipart', () => {
    assert.equal(validarNoticia({ ...noticiaValida, publicado: 'true' }).value.publicado, true);
    assert.equal(validarNoticia({ ...noticiaValida, publicado: 'false' }).value.publicado, false);
});

test('acepta hasta cinco imágenes y rechaza listas inválidas o mayores al límite', () => {
    const imagenes = Array.from({ length: 5 }, (_, indice) => `/assets/noticias/foto-${indice}.jpg`);
    const resultado = validarNoticia({
        ...noticiaValida,
        imagen_url: imagenes[0],
        imagenes_url: JSON.stringify(imagenes)
    });

    assert.deepEqual(resultado.value.imagenes, imagenes);
    assert.equal(validarNoticia({
        ...noticiaValida,
        imagenes_url: JSON.stringify([...imagenes, '/assets/noticias/foto-6.jpg'])
    }).error, 'Una noticia puede tener un máximo de 5 imágenes.');
    assert.match(validarNoticia({ ...noticiaValida, imagenes_url: 'no es json' }).error, /lista de imágenes/i);
    assert.match(validarNoticia({
        ...noticiaValida,
        imagenes_url: JSON.stringify(['/assets/../privado.jpg'])
    }).error, /cada imagen/i);
});
