import { randomUUID } from 'crypto';
import { mkdir, unlink, writeFile } from 'fs/promises';
import path from 'path';
import { fileURLToPath } from 'url';
import multer from 'multer';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const newsImagesDirectory = path.resolve(__dirname, '../../../assets/noticias');
const imageTypes = {
    'image/jpeg': 'jpg',
    'image/png': 'png',
    'image/webp': 'webp'
};

export function detectarTipoImagen(buffer) {
    if (buffer.length >= 3 && buffer[0] === 0xff && buffer[1] === 0xd8 && buffer[2] === 0xff) {
        return { mimeType: 'image/jpeg', extension: 'jpg' };
    }
    if (buffer.length >= 8 && buffer.subarray(0, 8).equals(Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]))) {
        return { mimeType: 'image/png', extension: 'png' };
    }
    if (buffer.length >= 12 && buffer.toString('ascii', 0, 4) === 'RIFF' && buffer.toString('ascii', 8, 12) === 'WEBP') {
        return { mimeType: 'image/webp', extension: 'webp' };
    }
    return null;
}

const imageUpload = multer({
    storage: multer.memoryStorage(),
    limits: { fileSize: 5 * 1024 * 1024, files: 5 },
    fileFilter(_req, file, callback) {
        if (file.mimetype && !Object.hasOwn(imageTypes, file.mimetype)) {
            callback(new Error('La imagen debe ser JPEG, PNG o WebP.'));
            return;
        }
        callback(null, true);
    }
});

export function uploadNewsImage(req, res, next) {
    imageUpload.fields([
        { name: 'imagenes', maxCount: 5 },
        { name: 'imagen', maxCount: 1 }
    ])(req, res, (error) => {
        if (error) {
            if (error instanceof multer.MulterError && error.code === 'LIMIT_FILE_SIZE') {
                return res.status(413).json({ ok: false, mensaje: 'La imagen no debe exceder 5 MB.' });
            }
            if (
                error instanceof multer.MulterError &&
                ['LIMIT_FILE_COUNT', 'LIMIT_UNEXPECTED_FILE'].includes(error.code)
            ) {
                return res.status(400).json({ ok: false, mensaje: 'Puedes cargar un máximo de 5 imágenes.' });
            }
            return res.status(400).json({
                ok: false,
                mensaje: error.message || 'No se pudo recibir la imagen.'
            });
        }

        const imagenes = req.files?.imagenes || [];
        const imagenAnterior = req.files?.imagen || [];
        if (imagenes.length && imagenAnterior.length) {
            return res.status(400).json({ ok: false, mensaje: 'Envía las imágenes en un solo campo.' });
        }
        req.newsImages = imagenes.length ? imagenes : imagenAnterior;

        for (const imagen of req.newsImages) {
            const type = detectarTipoImagen(imagen.buffer);
            if (!type || (imagen.mimetype && type.mimeType !== imagen.mimetype)) {
                return res.status(400).json({
                    ok: false,
                    mensaje: 'El archivo no contiene una imagen JPEG, PNG o WebP válida.'
                });
            }
            imagen.extension = type.extension;
        }
        return next();
    });
}

export async function guardarImagenNoticia(file) {
    const nombre = `${randomUUID()}.${file.extension}`;
    await mkdir(newsImagesDirectory, { recursive: true });
    await writeFile(path.join(newsImagesDirectory, nombre), file.buffer, { flag: 'wx' });
    return `/assets/noticias/${nombre}`;
}

export async function eliminarImagenNoticia(url) {
    const coincidencia = typeof url === 'string'
        ? url.match(/^\/assets\/noticias\/([0-9a-f-]{36})\.(jpg|png|webp)$/i)
        : null;
    if (!coincidencia) return;

    try {
        await unlink(path.join(newsImagesDirectory, `${coincidencia[1]}.${coincidencia[2]}`));
    } catch (error) {
        if (error.code !== 'ENOENT') throw error;
    }
}
