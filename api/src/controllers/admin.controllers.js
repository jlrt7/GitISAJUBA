import bcrypt from 'bcrypt';
import { getDBConnection } from '../database/connection.js';
import { ROLES } from '../middleware/auth.middleware.js';
import { validatePassword } from '../password-policy.js';

const PUESTOS_REGISTRO_ACADEMICO = ['encargado', 'asistente', 'digitador'];
const PUESTOS_PSICOLOGIA = [
    'secundario_1er_ciclo',
    'secundario_2do_ciclo',
    'nivel_primario',
    'nivel_inicial',
    'nivel_tecnico_profesional'
];
const TANDAS_CENTRO = ['JEE', 'Matutino', 'Vespertino', 'Nocturno', 'Sabatino', 'Dominical', 'Otro'];
const SECTORES_CENTRO = ['Publico', 'Privado', 'Semioficial'];
const ZONAS_CENTRO = ['Rural', 'Urbana', 'Otra'];

function validarPuesto(rol, puesto) {
    if (rol === 'registro_control_academico') {
        return PUESTOS_REGISTRO_ACADEMICO.includes(puesto);
    }
    if (rol === 'psicologia') {
        return PUESTOS_PSICOLOGIA.includes(puesto);
    }
    return !puesto;
}

export function validarDatosCentro(datos) {
    if (!datos || typeof datos !== 'object' || Array.isArray(datos)) return null;
    const { codigo, nombre, distrito_id } = datos;
    const distritoId = Number(distrito_id);
    if (typeof codigo !== 'string' || !codigo.trim() || codigo.trim().length > 20 ||
        typeof nombre !== 'string' || !nombre.trim() || nombre.trim().length > 150 ||
        !Number.isInteger(distritoId) || distritoId <= 0) return null;

    const limits = {
        nombre_director: 150,
        telefono: 30,
        direccion: 250,
        correo: 254,
        contacto_director: 150,
        codigo_sigerd: 30,
        tanda_otra: 100,
        zona_otra: 100
    };
    const fields = {};
    for (const [field, maxLength] of Object.entries(limits)) {
        const value = datos[field];
        if (value !== undefined && value !== null && typeof value !== 'string') return null;
        const normalized = typeof value === 'string' ? value.trim() : '';
        if (normalized.length > maxLength) return null;
        fields[field] = normalized || null;
    }

    if (fields.correo && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(fields.correo)) return null;

    const tanda = datos.tanda || null;
    const sector = datos.sector || null;
    const zona = datos.zona || null;
    if (!TANDAS_CENTRO.includes(tanda) ||
        !SECTORES_CENTRO.includes(sector) ||
        !ZONAS_CENTRO.includes(zona)) return null;
    if ((tanda === 'Otro') !== Boolean(fields.tanda_otra)) return null;
    if ((zona === 'Otra') !== Boolean(fields.zona_otra)) return null;

    return {
        codigo: codigo.trim(),
        nombre: nombre.trim(),
        distrito_id: distritoId,
        ...fields,
        tanda: tanda || null,
        sector: sector || null,
        zona: zona || null
    };
}

function datosCatalogoValidos(codigo, nombre) {
    return typeof codigo === 'string' && codigo.trim().length > 0 && codigo.trim().length <= 10 &&
        typeof nombre === 'string' && nombre.trim().length > 0 && nombre.trim().length <= 100;
}

function datosLocalidadValidos(codigo, nombre, localidad) {
    return datosCatalogoValidos(codigo, nombre) &&
        typeof localidad === 'string' && localidad.trim().length > 0 && localidad.trim().length <= 120;
}

async function validarCentro(pool, centroId, usuarioId = null) {
    if (!Number.isInteger(centroId) || centroId <= 0) return false;
    const request = pool.request().input('centro_id', centroId);
    if (usuarioId !== null) request.input('usuario_id', usuarioId);
    const result = await request.query(`
        SELECT TOP 1 c.Id
        FROM dbo.Centros_Educativos c
        WHERE c.Id = @centro_id
          AND (
              c.Estado = 1
              ${usuarioId !== null ? `OR EXISTS (
                  SELECT 1 FROM dbo.usuarios u
                  WHERE u.id = @usuario_id AND u.Fk_Centro = c.Id
              )` : ''}
          )
    `);
    return result.recordset.length > 0;
}

function errorCentroDuplicado(error) {
    return error.number === 2627 || error.number === 2601;
}

export async function listarRegionales(req, res) {
    try {
        const pool = await getDBConnection();
        const result = await pool.request().query(`
            SELECT Id AS id, Codigo AS codigo, Nombre AS nombre, Localidad AS localidad
            FROM dbo.Regionales
            ORDER BY Nombre
        `);
        return res.json({ ok: true, regionales: result.recordset });
    } catch (error) {
        console.error('Error listando regionales:', error);
        return res.status(500).json({ ok: false, mensaje: 'No se pudieron cargar las regionales' });
    }
}

export async function crearRegional(req, res) {
    try {
        const { codigo, nombre, localidad } = req.body;
        if (!datosLocalidadValidos(codigo, nombre, localidad)) {
            return res.status(400).json({ ok: false, mensaje: 'Complete el código, nombre y localidad de la regional' });
        }

        const pool = await getDBConnection();
        const result = await pool.request()
            .input('codigo', codigo.trim())
            .input('nombre', nombre.trim())
            .input('localidad', localidad.trim())
            .query(`
                INSERT INTO dbo.Regionales (Codigo, Nombre, Localidad)
                OUTPUT INSERTED.Id AS id
                VALUES (@codigo, @nombre, @localidad)
            `);
        return res.status(201).json({ ok: true, mensaje: 'Regional creada correctamente', id: result.recordset[0].id });
    } catch (error) {
        console.error('Error creando regional:', error);
        if (errorCentroDuplicado(error)) {
            return res.status(409).json({ ok: false, mensaje: 'El código de regional ya está registrado' });
        }
        return res.status(500).json({ ok: false, mensaje: 'No se pudo crear la regional' });
    }
}

export async function actualizarRegional(req, res) {
    try {
        const id = Number(req.params.id);
        const { codigo, nombre, localidad } = req.body;
        if (!Number.isInteger(id) || id <= 0 || !datosLocalidadValidos(codigo, nombre, localidad)) {
            return res.status(400).json({ ok: false, mensaje: 'Complete los datos válidos de la regional' });
        }

        const pool = await getDBConnection();
        const result = await pool.request()
            .input('id', id)
            .input('codigo', codigo.trim())
            .input('nombre', nombre.trim())
            .input('localidad', localidad.trim())
            .query(`
                UPDATE dbo.Regionales
                SET Codigo = @codigo, Nombre = @nombre, Localidad = @localidad
                WHERE Id = @id
            `);
        if (!result.rowsAffected[0]) {
            return res.status(404).json({ ok: false, mensaje: 'No se encontró la regional' });
        }
        return res.json({ ok: true, mensaje: 'Regional actualizada correctamente' });
    } catch (error) {
        console.error('Error actualizando regional:', error);
        if (errorCentroDuplicado(error)) {
            return res.status(409).json({ ok: false, mensaje: 'El código de regional ya está registrado' });
        }
        return res.status(500).json({ ok: false, mensaje: 'No se pudo actualizar la regional' });
    }
}

export async function crearDistrito(req, res) {
    try {
        const { codigo, nombre, localidad, regional_id } = req.body;
        const regionalId = Number(regional_id);
        if (!datosLocalidadValidos(codigo, nombre, localidad) || !Number.isInteger(regionalId) || regionalId <= 0) {
            return res.status(400).json({ ok: false, mensaje: 'Complete el código, nombre, localidad y regional del distrito' });
        }

        const pool = await getDBConnection();
        const result = await pool.request()
            .input('codigo', codigo.trim())
            .input('nombre', nombre.trim())
            .input('localidad', localidad.trim())
            .input('regional_id', regionalId)
            .query(`
                INSERT INTO dbo.Distritos (Fk_Regional, Codigo, Nombre, Localidad)
                OUTPUT INSERTED.Id AS id
                SELECT @regional_id, @codigo, @nombre, @localidad
                WHERE EXISTS (SELECT 1 FROM dbo.Regionales WHERE Id = @regional_id)
            `);
        if (!result.recordset.length) {
            return res.status(400).json({ ok: false, mensaje: 'La regional seleccionada no existe' });
        }
        return res.status(201).json({ ok: true, mensaje: 'Distrito creado correctamente', id: result.recordset[0].id });
    } catch (error) {
        console.error('Error creando distrito:', error);
        if (errorCentroDuplicado(error)) {
            return res.status(409).json({ ok: false, mensaje: 'El código de distrito ya está registrado en esa regional' });
        }
        return res.status(500).json({ ok: false, mensaje: 'No se pudo crear el distrito' });
    }
}

export async function actualizarDistrito(req, res) {
    try {
        const id = Number(req.params.id);
        const { codigo, nombre, localidad, regional_id } = req.body;
        const regionalId = Number(regional_id);
        if (!Number.isInteger(id) || id <= 0 ||
            !datosLocalidadValidos(codigo, nombre, localidad) ||
            !Number.isInteger(regionalId) || regionalId <= 0) {
            return res.status(400).json({ ok: false, mensaje: 'Complete los datos válidos del distrito' });
        }

        const pool = await getDBConnection();
        const result = await pool.request()
            .input('id', id)
            .input('codigo', codigo.trim())
            .input('nombre', nombre.trim())
            .input('localidad', localidad.trim())
            .input('regional_id', regionalId)
            .query(`
                UPDATE dbo.Distritos
                SET Fk_Regional = @regional_id,
                    Codigo = @codigo,
                    Nombre = @nombre,
                    Localidad = @localidad
                WHERE Id = @id
                  AND EXISTS (SELECT 1 FROM dbo.Regionales WHERE Id = @regional_id)
            `);
        if (!result.rowsAffected[0]) {
            return res.status(404).json({ ok: false, mensaje: 'No se encontró el distrito o la regional' });
        }
        return res.json({ ok: true, mensaje: 'Distrito actualizado correctamente' });
    } catch (error) {
        console.error('Error actualizando distrito:', error);
        if (errorCentroDuplicado(error)) {
            return res.status(409).json({ ok: false, mensaje: 'El código de distrito ya está registrado en esa regional' });
        }
        return res.status(500).json({ ok: false, mensaje: 'No se pudo actualizar el distrito' });
    }
}

export async function listarDistritos(req, res) {
    try {
        const pool = await getDBConnection();
        const result = await pool.request().query(`
            SELECT d.Id AS id, d.Fk_Regional AS regional_id,
                   d.Codigo AS codigo, d.Nombre AS nombre, d.Localidad AS localidad,
                   r.Nombre AS regional, r.Localidad AS regional_localidad
            FROM dbo.Distritos d
            INNER JOIN dbo.Regionales r ON r.Id = d.Fk_Regional
            ORDER BY r.Nombre, d.Nombre
        `);
        return res.json({ ok: true, distritos: result.recordset });
    } catch (error) {
        console.error('Error listando distritos:', error);
        return res.status(500).json({ ok: false, mensaje: 'No se pudieron cargar los distritos' });
    }
}

export async function listarCentros(req, res) {
    try {
        const pool = await getDBConnection();
        const result = await pool.request().query(`
            SELECT c.Id AS id, c.Fk_Distrito AS distrito_id,
                   c.CodigoMINERD AS codigo, c.Nombre AS nombre, c.Estado AS estado,
                   c.NombreDirector AS nombre_director, c.Telefono AS telefono,
                   c.Direccion AS direccion, c.Correo AS correo,
                   c.ContactoDirector AS contacto_director, c.CodigoSIGERD AS codigo_sigerd,
                   c.Tanda AS tanda, c.TandaOtra AS tanda_otra,
                   c.Sector AS sector, c.Zona AS zona, c.ZonaOtra AS zona_otra,
                   d.Nombre AS distrito, d.Localidad AS distrito_localidad,
                   r.Nombre AS regional, r.Localidad AS regional_localidad,
                   COUNT(u.id) AS usuarios
            FROM dbo.Centros_Educativos c
            INNER JOIN dbo.Distritos d ON d.Id = c.Fk_Distrito
            INNER JOIN dbo.Regionales r ON r.Id = d.Fk_Regional
            LEFT JOIN dbo.usuarios u ON u.Fk_Centro = c.Id
            GROUP BY c.Id, c.Fk_Distrito, c.CodigoMINERD, c.Nombre, c.Estado,
                     d.Nombre, d.Localidad, r.Nombre, r.Localidad,
                     c.NombreDirector, c.Telefono, c.Direccion, c.Correo,
                     c.ContactoDirector, c.CodigoSIGERD, c.Tanda, c.TandaOtra,
                     c.Sector, c.Zona, c.ZonaOtra
            ORDER BY c.Nombre
        `);
        return res.json({ ok: true, centros: result.recordset });
    } catch (error) {
        console.error('Error listando centros:', error);
        return res.status(500).json({ ok: false, mensaje: 'No se pudieron cargar los centros' });
    }
}

export async function crearCentro(req, res) {
    try {
        const centro = validarDatosCentro(req.body);
        if (!centro) {
            return res.status(400).json({ ok: false, mensaje: 'Revise los datos del centro y las opciones de tanda, sector y zona' });
        }

        const pool = await getDBConnection();
        const result = await pool.request()
            .input('codigo', centro.codigo)
            .input('nombre', centro.nombre)
            .input('distrito_id', centro.distrito_id)
            .input('nombre_director', centro.nombre_director)
            .input('telefono', centro.telefono)
            .input('direccion', centro.direccion)
            .input('correo', centro.correo)
            .input('contacto_director', centro.contacto_director)
            .input('codigo_sigerd', centro.codigo_sigerd)
            .input('tanda', centro.tanda)
            .input('tanda_otra', centro.tanda_otra)
            .input('sector', centro.sector)
            .input('zona', centro.zona)
            .input('zona_otra', centro.zona_otra)
            .query(`
                INSERT INTO dbo.Centros_Educativos (
                    Fk_Distrito, CodigoMINERD, Nombre, NombreDirector, Telefono,
                    Direccion, Correo, ContactoDirector, CodigoSIGERD,
                    Tanda, TandaOtra, Sector, Zona, ZonaOtra
                )
                OUTPUT INSERTED.Id AS id
                SELECT @distrito_id, @codigo, @nombre, @nombre_director, @telefono,
                       @direccion, @correo, @contacto_director, @codigo_sigerd,
                       @tanda, @tanda_otra, @sector, @zona, @zona_otra
                WHERE EXISTS (SELECT 1 FROM dbo.Distritos WHERE Id = @distrito_id)
            `);

        if (!result.recordset.length) {
            return res.status(400).json({ ok: false, mensaje: 'El distrito seleccionado no existe' });
        }
        return res.status(201).json({ ok: true, mensaje: 'Centro creado correctamente', id: result.recordset[0].id });
    } catch (error) {
        console.error('Error creando centro:', error);
        if (errorCentroDuplicado(error)) {
            return res.status(409).json({ ok: false, mensaje: 'El código MINERD ya está registrado' });
        }
        return res.status(500).json({ ok: false, mensaje: 'No se pudo crear el centro' });
    }
}

export async function actualizarCentro(req, res) {
    try {
        const id = Number(req.params.id);
        const centro = validarDatosCentro(req.body);
        const { estado } = req.body;
        if (!Number.isInteger(id) || id <= 0 || !centro ||
            ![0, 1, true, false].includes(estado)) {
            return res.status(400).json({ ok: false, mensaje: 'Datos del centro no válidos' });
        }

        const pool = await getDBConnection();
        const result = await pool.request()
            .input('id', id)
            .input('codigo', centro.codigo)
            .input('nombre', centro.nombre)
            .input('distrito_id', centro.distrito_id)
            .input('nombre_director', centro.nombre_director)
            .input('telefono', centro.telefono)
            .input('direccion', centro.direccion)
            .input('correo', centro.correo)
            .input('contacto_director', centro.contacto_director)
            .input('codigo_sigerd', centro.codigo_sigerd)
            .input('tanda', centro.tanda)
            .input('tanda_otra', centro.tanda_otra)
            .input('sector', centro.sector)
            .input('zona', centro.zona)
            .input('zona_otra', centro.zona_otra)
            .input('estado', estado ? 1 : 0)
            .query(`
                UPDATE dbo.Centros_Educativos
                SET Fk_Distrito = @distrito_id,
                    CodigoMINERD = @codigo,
                    Nombre = @nombre,
                    NombreDirector = @nombre_director,
                    Telefono = @telefono,
                    Direccion = @direccion,
                    Correo = @correo,
                    ContactoDirector = @contacto_director,
                    CodigoSIGERD = @codigo_sigerd,
                    Tanda = @tanda,
                    TandaOtra = @tanda_otra,
                    Sector = @sector,
                    Zona = @zona,
                    ZonaOtra = @zona_otra,
                    Estado = @estado
                WHERE Id = @id
                  AND EXISTS (SELECT 1 FROM dbo.Distritos WHERE Id = @distrito_id)
            `);

        if (!result.rowsAffected[0]) {
            return res.status(404).json({ ok: false, mensaje: 'No se encontró el centro o el distrito' });
        }
        return res.json({ ok: true, mensaje: 'Centro actualizado correctamente' });
    } catch (error) {
        console.error('Error actualizando centro:', error);
        if (errorCentroDuplicado(error)) {
            return res.status(409).json({ ok: false, mensaje: 'El código MINERD ya está registrado' });
        }
        return res.status(500).json({ ok: false, mensaje: 'No se pudo actualizar el centro' });
    }
}

export async function dashboard(req, res) {
    try {
        const pool = await getDBConnection();

        const [users, active, admins] = await Promise.all([
            pool.request().query(`SELECT COUNT(*) AS total FROM usuarios`),
            pool.request().query(`SELECT COUNT(*) AS total FROM usuarios WHERE estado = 1`),
            pool.request().query(`SELECT COUNT(*) AS total FROM usuarios WHERE rol = 'admin' AND estado = 1`)
        ]);

        return res.json({
            ok: true,
            estadisticas: {
                usuarios: users.recordset[0].total,
                activos: active.recordset[0].total,
                administradores: admins.recordset[0].total
            }
        });
    } catch (error) {
        console.error('Error dashboard:', error);
        return res.status(500).json({ ok: false, mensaje: 'No se pudieron cargar las estadísticas' });
    }
}

export async function listarUsuarios(req, res) {
    try {
        const pool = await getDBConnection();
        const result = await pool.request().query(`
            SELECT u.id, u.usuario, u.nombre, u.correo, u.rol, u.puesto, u.estado,
                   u.Fk_Centro AS centro_id, c.Nombre AS centro_nombre,
                   u.fecha_creacion, u.intentos_fallidos, u.bloqueado_hasta,
                   u.bloqueado_permanente
            FROM dbo.usuarios u
            LEFT JOIN dbo.Centros_Educativos c ON c.Id = u.Fk_Centro
            ORDER BY u.id DESC
        `);

        return res.json({ ok: true, usuarios: result.recordset });
    } catch (error) {
        console.error('Error listando usuarios:', error);
        return res.status(500).json({ ok: false, mensaje: 'No se pudieron cargar los usuarios' });
    }
}

export async function crearUsuario(req, res) {
    try {
        const { usuario, nombre, correo, password, rol = 'estudiante', puesto, centro_id } = req.body;

        if (!usuario || !nombre || !correo || !password) {
            return res.status(400).json({ ok: false, mensaje: 'Complete todos los campos obligatorios' });
        }

        const errorPolitica = validatePassword(password);
        if (errorPolitica) return res.status(400).json({ ok: false, mensaje: errorPolitica });

        if (!ROLES.includes(rol)) {
            return res.status(400).json({ ok: false, mensaje: 'Rol no válido' });
        }
        if (!validarPuesto(rol, puesto)) {
            return res.status(400).json({ ok: false, mensaje: 'Seleccione un puesto válido para el rol seleccionado' });
        }

        const pool = await getDBConnection();
        const centroId = rol === 'admin' ? null : Number(centro_id);
        if (rol !== 'admin' && !await validarCentro(pool, centroId)) {
            return res.status(400).json({ ok: false, mensaje: 'Seleccione un centro educativo activo para el usuario' });
        }

        const passwordHash = await bcrypt.hash(password, 12);
        await pool.request()
            .input('usuario', usuario.trim())
            .input('nombre', nombre.trim())
            .input('correo', correo.trim().toLowerCase())
            .input('password_hash', passwordHash)
            .input('rol', rol)
            .input('puesto', ['registro_control_academico', 'psicologia'].includes(rol) ? puesto : null)
            .input('centro_id', centroId)
            .query(`
                INSERT INTO dbo.usuarios (usuario, nombre, correo, password_hash, rol, puesto, Fk_Centro)
                VALUES (@usuario, @nombre, @correo, @password_hash, @rol, @puesto, @centro_id)
            `);

        return res.status(201).json({ ok: true, mensaje: 'Usuario creado correctamente' });
    } catch (error) {
        console.error('Error creando usuario:', error);
        if (error.number === 2627 || error.number === 2601) {
            if (String(error.message).includes('UX_usuarios_puesto_registro_academico')) {
                return res.status(409).json({ ok: false, mensaje: 'Ya existe un usuario asignado a ese puesto' });
            }
            return res.status(409).json({ ok: false, mensaje: 'El usuario o correo ya existe' });
        }
        return res.status(500).json({ ok: false, mensaje: 'No se pudo crear el usuario' });
    }
}

export async function actualizarUsuario(req, res) {
    try {
        const id = Number(req.params.id);
        const { nombre, correo, rol, puesto, estado } = req.body;

        if (!Number.isInteger(id)) {
            return res.status(400).json({ ok: false, mensaje: 'ID no válido' });
        }

        if (!nombre || !correo || !ROLES.includes(rol) || ![0, 1, true, false].includes(estado)) {
            return res.status(400).json({ ok: false, mensaje: 'Datos no válidos' });
        }
        if (!validarPuesto(rol, puesto)) {
            return res.status(400).json({ ok: false, mensaje: 'Seleccione un puesto válido para el rol seleccionado' });
        }

        const pool = await getDBConnection();

        if (id === req.session.usuario.id && (estado === 0 || estado === false || rol !== 'admin')) {
            return res.status(400).json({ ok: false, mensaje: 'No puedes desactivar o quitarte el rol de administrador a ti mismo' });
        }

        const centroId = rol === 'admin' ? null : Number(req.body.centro_id);
        if (rol !== 'admin' && !await validarCentro(pool, centroId, id)) {
            return res.status(400).json({ ok: false, mensaje: 'Seleccione un centro educativo activo para el usuario' });
        }

        await pool.request()
            .input('id', id)
            .input('nombre', nombre.trim())
            .input('correo', correo.trim().toLowerCase())
            .input('rol', rol)
            .input('puesto', ['registro_control_academico', 'psicologia'].includes(rol) ? puesto : null)
            .input('centro_id', centroId)
            .input('estado', estado ? 1 : 0)
            .query(`
                UPDATE usuarios
                SET nombre = @nombre,
                    correo = @correo,
                    rol = @rol,
                    puesto = @puesto,
                    Fk_Centro = @centro_id,
                    estado = @estado
                WHERE id = @id
            `);

        return res.json({ ok: true, mensaje: 'Usuario actualizado correctamente' });
    } catch (error) {
        console.error('Error actualizando usuario:', error);
        if (error.number === 2627 || error.number === 2601) {
            if (String(error.message).includes('UX_usuarios_puesto_registro_academico')) {
                return res.status(409).json({ ok: false, mensaje: 'Ya existe un usuario asignado a ese puesto' });
            }
            return res.status(409).json({ ok: false, mensaje: 'El correo ya está registrado' });
        }
        return res.status(500).json({ ok: false, mensaje: 'No se pudo actualizar el usuario' });
    }
}

export async function cambiarPasswordUsuario(req, res) {
    try {
        const id = Number(req.params.id);
        const { password } = req.body;

        if (!Number.isInteger(id) || !password) {
            return res.status(400).json({ ok: false, mensaje: 'ID o contraseña no válidos' });
        }
        const errorPolitica = validatePassword(password);
        if (errorPolitica) return res.status(400).json({ ok: false, mensaje: errorPolitica });

        const passwordHash = await bcrypt.hash(password, 12);
        const pool = await getDBConnection();

        await pool.request()
            .input('id', id)
            .input('password_hash', passwordHash)
            .query(`
                UPDATE usuarios
                SET password_hash = @password_hash,
                    intentos_fallidos = 0,
                    bloqueado_hasta = NULL,
                    bloqueado_permanente = 0
                WHERE id = @id
            `);

        return res.json({ ok: true, mensaje: 'Contraseña actualizada correctamente' });
    } catch (error) {
        console.error('Error cambiando contraseña:', error);
        return res.status(500).json({ ok: false, mensaje: 'No se pudo cambiar la contraseña' });
    }
}

export async function desbloquearUsuario(req, res) {
    try {
        const id = Number(req.params.id);
        if (!Number.isInteger(id) || id <= 0) {
            return res.status(400).json({ ok: false, mensaje: 'ID no válido' });
        }

        const pool = await getDBConnection();
        const result = await pool.request()
            .input('id', id)
            .query(`
                UPDATE dbo.usuarios
                SET intentos_fallidos = 0,
                    bloqueado_hasta = NULL,
                    bloqueado_permanente = 0
                WHERE id = @id
            `);

        if (!result.rowsAffected[0]) {
            return res.status(404).json({ ok: false, mensaje: 'No se encontró el usuario' });
        }
        return res.json({ ok: true, mensaje: 'Cuenta desbloqueada correctamente' });
    } catch (error) {
        console.error('Error desbloqueando usuario:', error);
        return res.status(500).json({ ok: false, mensaje: 'No se pudo desbloquear la cuenta' });
    }
}
