import { getDBConnection } from '../database/connection.js';
import { validarNoticia } from '../noticias/validation.js';
import {
    prepararDecisionAutorizacion,
    prepararSolicitudPublicacion
} from '../noticias/workflow.js';
import { eliminarImagenNoticia, guardarImagenNoticia } from '../noticias/image-storage.js';

const CAMPOS_NOTICIA = `
    id, titulo, categoria, resumen, contenido, imagen_url, imagenes_json,
    CONVERT(char(10), fecha_publicacion, 23) AS fecha_publicacion,
    publicado, estado_autorizacion, fecha_creacion, fecha_actualizacion
`;

function obtenerId(req) {
    const id = Number(req.params.id);
    return Number.isInteger(id) && id > 0 ? id : null;
}

function obtenerArchivos(req) {
    return req.newsImages || (req.file ? [req.file] : []);
}

function leerImagenesGuardadas(noticia) {
    if (typeof noticia.imagenes_json === 'string') {
        try {
            const imagenes = JSON.parse(noticia.imagenes_json);
            if (Array.isArray(imagenes) && imagenes.length <= 5 && imagenes.every((imagen) => typeof imagen === 'string')) {
                return imagenes;
            }
            console.error(`La lista de imágenes de la noticia ${noticia.id} tiene un formato no válido.`);
        } catch (error) {
            console.error(`No se pudo leer la lista de imágenes de la noticia ${noticia.id}:`, error);
        }
    }
    return noticia.imagen_url ? [noticia.imagen_url] : [];
}

function normalizarNoticias(noticias) {
    return noticias.map(({ imagenes_json, ...noticia }) => ({
        ...noticia,
        imagenes: leerImagenesGuardadas({ ...noticia, imagenes_json })
    }));
}

async function limpiarImagen(url, contexto) {
    try {
        await eliminarImagenNoticia(url);
        return true;
    } catch (error) {
        console.error(contexto, error);
        return false;
    }
}

async function limpiarImagenes(urls, contexto) {
    let eliminadas = true;
    for (const url of new Set(urls.filter(Boolean))) {
        if (!await limpiarImagen(url, contexto)) eliminadas = false;
    }
    return eliminadas;
}

function imagenesAnteriores(fila) {
    return [
        ...(fila.imagen_url ? [fila.imagen_url] : []),
        ...leerImagenesGuardadas(fila)
    ];
}

async function guardarImagenes(archivos, urls) {
    for (const archivo of archivos) urls.push(await guardarImagenNoticia(archivo));
    return urls;
}

export async function listarNoticiasPublicas(_req, res) {
    try {
        const pool = await getDBConnection();
        const result = await pool.request().query(`
            SELECT ${CAMPOS_NOTICIA}
            FROM dbo.noticias
            WHERE publicado = 1
              AND estado_autorizacion = 'aprobada'
              AND fecha_publicacion <= CONVERT(date, SYSDATETIME())
            ORDER BY fecha_publicacion DESC, id DESC
        `);
        return res.json({ ok: true, noticias: normalizarNoticias(result.recordset) });
    } catch (error) {
        console.error('Error listando noticias públicas:', error);
        return res.status(500).json({ ok: false, mensaje: 'No se pudieron cargar las noticias' });
    }
}

export async function listarNoticiasGestion(_req, res) {
    try {
        const pool = await getDBConnection();
        const result = await pool.request().query(`
            SELECT ${CAMPOS_NOTICIA}
            FROM dbo.noticias
            ORDER BY fecha_publicacion DESC, id DESC
        `);
        return res.json({ ok: true, noticias: normalizarNoticias(result.recordset) });
    } catch (error) {
        console.error('Error listando noticias para gestión:', error);
        return res.status(500).json({ ok: false, mensaje: 'No se pudieron cargar las noticias' });
    }
}

export async function crearNoticia(req, res) {
    const validacion = validarNoticia(req.body);
    if (validacion.error) {
        return res.status(400).json({ ok: false, mensaje: validacion.error });
    }
    const archivos = obtenerArchivos(req);
    if (archivos.length && validacion.value.imagenes.length) {
        return res.status(400).json({ ok: false, mensaje: 'Sube imágenes o pega un enlace, pero no ambas opciones.' });
    }

    let imagenesSubidas = [];
    try {
        const noticia = validacion.value;
        const solicitud = prepararSolicitudPublicacion(noticia.publicado);
        if (archivos.length) noticia.imagenes = await guardarImagenes(archivos, imagenesSubidas);
        noticia.imagen_url = noticia.imagenes[0] || null;

        const pool = await getDBConnection();
        const result = await pool.request()
            .input('titulo', noticia.titulo)
            .input('categoria', noticia.categoria)
            .input('resumen', noticia.resumen)
            .input('contenido', noticia.contenido)
            .input('imagen_url', noticia.imagen_url)
            .input('imagenes_json', JSON.stringify(noticia.imagenes))
            .input('fecha_publicacion', noticia.fecha_publicacion)
            .input('publicado', solicitud.publicado)
            .input('estado_autorizacion', solicitud.estado_autorizacion)
            .input('creado_por', req.session.usuario.id)
            .query(`
                INSERT INTO dbo.noticias (
                    titulo, categoria, resumen, contenido, imagen_url, imagenes_json,
                    fecha_publicacion, publicado, estado_autorizacion, creado_por
                )
                OUTPUT INSERTED.id
                VALUES (
                    @titulo, @categoria, @resumen, @contenido, @imagen_url, @imagenes_json,
                    CONVERT(date, @fecha_publicacion, 23), @publicado, @estado_autorizacion, @creado_por
                )
            `);
        return res.status(201).json({
            ok: true,
            mensaje: noticia.publicado
                ? 'Noticia enviada al director para autorización'
                : 'Borrador guardado correctamente',
            id: result.recordset[0].id
        });
    } catch (error) {
        await limpiarImagenes(imagenesSubidas, 'No se pudieron limpiar las imágenes tras fallar la creación de la noticia:');
        console.error('Error creando noticia:', error);
        return res.status(500).json({ ok: false, mensaje: 'No se pudo guardar la noticia' });
    }
}

export async function actualizarNoticia(req, res) {
    const id = obtenerId(req);
    if (!id) return res.status(400).json({ ok: false, mensaje: 'ID de noticia no válido' });

    const validacion = validarNoticia(req.body);
    if (validacion.error) {
        return res.status(400).json({ ok: false, mensaje: validacion.error });
    }
    const archivos = obtenerArchivos(req);
    if (archivos.length && validacion.value.imagenes.length) {
        return res.status(400).json({ ok: false, mensaje: 'Sube imágenes o pega un enlace, pero no ambas opciones.' });
    }

    let imagenesSubidas = [];
    try {
        const noticia = validacion.value;
        const solicitud = prepararSolicitudPublicacion(noticia.publicado);
        if (archivos.length) noticia.imagenes = await guardarImagenes(archivos, imagenesSubidas);
        noticia.imagen_url = noticia.imagenes[0] || null;

        const pool = await getDBConnection();
        const result = await pool.request()
            .input('id', id)
            .input('titulo', noticia.titulo)
            .input('categoria', noticia.categoria)
            .input('resumen', noticia.resumen)
            .input('contenido', noticia.contenido)
            .input('imagen_url', noticia.imagen_url)
            .input('imagenes_json', JSON.stringify(noticia.imagenes))
            .input('fecha_publicacion', noticia.fecha_publicacion)
            .input('publicado', solicitud.publicado)
            .input('estado_autorizacion', solicitud.estado_autorizacion)
            .query(`
                UPDATE dbo.noticias
                SET titulo = @titulo,
                    categoria = @categoria,
                    resumen = @resumen,
                    contenido = @contenido,
                    imagen_url = @imagen_url,
                    imagenes_json = @imagenes_json,
                    fecha_publicacion = CONVERT(date, @fecha_publicacion, 23),
                    publicado = @publicado,
                    estado_autorizacion = @estado_autorizacion,
                    fecha_actualizacion = SYSDATETIME()
                OUTPUT DELETED.imagen_url AS imagen_url_anterior,
                       DELETED.imagenes_json AS imagenes_json_anterior
                WHERE id = @id
            `);

        if (!result.rowsAffected[0]) {
            await limpiarImagenes(imagenesSubidas, 'No se pudieron limpiar las imágenes de una noticia inexistente:');
            return res.status(404).json({ ok: false, mensaje: 'No se encontró la noticia' });
        }
        const anterior = result.recordset[0] || {};
        const urlsNuevas = new Set(noticia.imagenes);
        const imagenesPorEliminar = imagenesAnteriores({
            id,
            imagen_url: anterior.imagen_url_anterior,
            imagenes_json: anterior.imagenes_json_anterior
        }).filter((url) => !urlsNuevas.has(url));
        const imagenesEliminadas = await limpiarImagenes(
            imagenesPorEliminar,
            'No se pudieron eliminar las imágenes anteriores de la noticia:'
        );
        return res.json({
            ok: true,
            mensaje: `${noticia.publicado
                ? 'Noticia enviada al director para autorización'
                : 'Borrador actualizado correctamente'}${imagenesEliminadas ? '' : '. Algunas imágenes anteriores quedaron pendientes de limpieza.'}`
        });
    } catch (error) {
        await limpiarImagenes(imagenesSubidas, 'No se pudieron limpiar las imágenes tras fallar la actualización de la noticia:');
        console.error('Error actualizando noticia:', error);
        return res.status(500).json({ ok: false, mensaje: 'No se pudo actualizar la noticia' });
    }
}

export async function listarNoticiasPendientes(_req, res) {
    try {
        const pool = await getDBConnection();
        const result = await pool.request().query(`
            SELECT ${CAMPOS_NOTICIA}
            FROM dbo.noticias
            WHERE estado_autorizacion = 'pendiente'
            ORDER BY fecha_creacion ASC, id ASC
        `);
        return res.json({ ok: true, noticias: normalizarNoticias(result.recordset) });
    } catch (error) {
        console.error('Error listando noticias pendientes de autorización:', error);
        return res.status(500).json({ ok: false, mensaje: 'No se pudieron cargar las noticias pendientes' });
    }
}

export async function autorizarNoticia(req, res) {
    const id = obtenerId(req);
    if (!id) return res.status(400).json({ ok: false, mensaje: 'ID de noticia no válido' });

    const decision = prepararDecisionAutorizacion(req.body?.decision);
    if (!decision) {
        return res.status(400).json({ ok: false, mensaje: 'La decisión debe ser aprobar o rechazar' });
    }

    const aprobada = decision.estado_autorizacion === 'aprobada';
    try {
        const pool = await getDBConnection();
        const result = await pool.request()
            .input('id', id)
            .input('estado_autorizacion', decision.estado_autorizacion)
            .input('publicado', decision.publicado)
            .query(`
                UPDATE dbo.noticias
                SET estado_autorizacion = @estado_autorizacion,
                    publicado = @publicado,
                    fecha_actualizacion = SYSDATETIME()
                WHERE id = @id AND estado_autorizacion = 'pendiente'
            `);

        if (!result.rowsAffected[0]) {
            return res.status(409).json({
                ok: false,
                mensaje: 'La noticia no existe o ya fue revisada'
            });
        }

        return res.json({
            ok: true,
            mensaje: aprobada
                ? 'Noticia autorizada; se publicará en la fecha indicada'
                : 'Noticia rechazada'
        });
    } catch (error) {
        console.error('Error autorizando noticia:', error);
        return res.status(500).json({ ok: false, mensaje: 'No se pudo registrar la decisión' });
    }
}

export async function eliminarNoticia(req, res) {
    const id = obtenerId(req);
    if (!id) return res.status(400).json({ ok: false, mensaje: 'ID de noticia no válido' });

    try {
        const pool = await getDBConnection();
        const result = await pool.request()
            .input('id', id)
            .query(`
                DELETE FROM dbo.noticias
                OUTPUT DELETED.imagen_url AS imagen_url,
                       DELETED.imagenes_json AS imagenes_json
                WHERE id = @id
            `);
        if (!result.rowsAffected[0]) {
            return res.status(404).json({ ok: false, mensaje: 'No se encontró la noticia' });
        }
        const imagenesEliminadas = await limpiarImagenes(
            imagenesAnteriores(result.recordset[0] || {}),
            'No se pudieron eliminar las imágenes de la noticia eliminada:'
        );
        return res.json({
            ok: true,
            mensaje: `Noticia eliminada correctamente${imagenesEliminadas ? '' : '. Algunas imágenes quedaron pendientes de limpieza.'}`
        });
    } catch (error) {
        console.error('Error eliminando noticia:', error);
        return res.status(500).json({ ok: false, mensaje: 'No se pudo eliminar la noticia' });
    }
}
