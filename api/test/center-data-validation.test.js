import test from 'node:test';
import assert from 'node:assert/strict';
import { validarDatosCentro } from '../src/controllers/admin.controllers.js';

const centroBase = {
    codigo: '01010001',
    nombre: 'Centro Educativo',
    distrito_id: 1
};

test('normaliza los datos opcionales del centro y acepta las clasificaciones válidas', () => {
    const result = validarDatosCentro({
        ...centroBase,
        nombre_director: ' Directora ',
        correo: 'centro@example.edu',
        tanda: 'JEE',
        sector: 'Publico',
        zona: 'Urbana'
    });

    assert.equal(result.nombre_director, 'Directora');
    assert.equal(result.correo, 'centro@example.edu');
    assert.equal(result.tanda, 'JEE');
    assert.equal(result.sector, 'Publico');
    assert.equal(result.zona, 'Urbana');
    assert.equal(result.tanda_otra, null);
});

test('requiere una especificación para tanda Otro y zona Otra', () => {
    const clasificacionesBase = { tanda: 'Matutino', sector: 'Publico', zona: 'Urbana' };
    assert.equal(validarDatosCentro({ ...centroBase, ...clasificacionesBase, tanda: 'Otro' }), null);
    assert.equal(validarDatosCentro({ ...centroBase, ...clasificacionesBase, zona: 'Otra' }), null);

    const result = validarDatosCentro({
        ...centroBase,
        ...clasificacionesBase,
        tanda: 'Otro',
        tanda_otra: 'Turno especial',
        zona: 'Otra',
        zona_otra: 'Comunidad fronteriza'
    });
    assert.equal(result.tanda_otra, 'Turno especial');
    assert.equal(result.zona_otra, 'Comunidad fronteriza');
});

test('rechaza clasificaciones y correos no válidos', () => {
    assert.equal(validarDatosCentro(centroBase), null);
    assert.equal(validarDatosCentro({ ...centroBase, tanda: 'Flexible' }), null);
    assert.equal(validarDatosCentro({ ...centroBase, sector: 'Estatal' }), null);
    assert.equal(validarDatosCentro({ ...centroBase, zona: 'Mixta' }), null);
    assert.equal(validarDatosCentro({ ...centroBase, correo: 'correo-invalido' }), null);
});
