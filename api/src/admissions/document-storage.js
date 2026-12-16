import fs from 'node:fs/promises';
import { createWriteStream } from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import crypto from 'node:crypto';
import { Transform } from 'node:stream';
import { pipeline } from 'node:stream/promises';
import { fileURLToPath } from 'node:url';
import multer from 'multer';

export const MAX_DOCUMENT_BYTES = 5 * 1024 * 1024;
export const MAX_ADMISSION_UPLOAD_BYTES = Number(
    process.env.ADMISSION_MAX_UPLOAD_BYTES || 160 * 1024 * 1024
);
export const admissionStorageDirectory = path.resolve(
    process.env.ADMISSION_STORAGE_DIR ||
    path.join(os.homedir(), '.isjb-private', 'admission-documents')
);
const publicDirectory = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../../../');
const storageRelativePath = path.relative(publicDirectory, admissionStorageDirectory);

const extensions = new Set(['.pdf', '.jpg', '.jpeg', '.png', '.webp']);

if (
    !Number.isSafeInteger(MAX_ADMISSION_UPLOAD_BYTES) ||
    MAX_ADMISSION_UPLOAD_BYTES < MAX_DOCUMENT_BYTES ||
    MAX_ADMISSION_UPLOAD_BYTES > 500 * 1024 * 1024
) {
    throw new Error('ADMISSION_MAX_UPLOAD_BYTES debe estar entre 5 MB y 500 MB.');
}

if (
    storageRelativePath === '' ||
    (storageRelativePath !== '..' &&
        !storageRelativePath.startsWith(`..${path.sep}`) &&
        !path.isAbsolute(storageRelativePath))
) {
    throw new Error('ADMISSION_STORAGE_DIR debe estar fuera del directorio público del portal.');
}

export const admissionUpload = multer({
    storage: {
        async _handleFile(req, file, callback) {
            const extension = path.extname(file.originalname).toLowerCase();
            const filename = `${crypto.randomUUID()}${extension}`;
            const fullPath = path.join(admissionStorageDirectory, filename);
            try {
                await fs.mkdir(admissionStorageDirectory, { recursive: true, mode: 0o700 });
                if (process.platform !== 'win32') {
                    await fs.chmod(admissionStorageDirectory, 0o700);
                }
                const output = createWriteStream(fullPath, { flags: 'wx', mode: 0o600 });
                let fileSize = 0;
                const totalLimit = new Transform({
                    transform(chunk, encoding, done) {
                        req.admissionUploadBytes = (req.admissionUploadBytes || 0) + chunk.length;
                        fileSize += chunk.length;
                        if (req.admissionUploadBytes > MAX_ADMISSION_UPLOAD_BYTES) {
                            const error = new Error('La carga total excede el límite permitido.');
                            error.code = 'LIMIT_TOTAL_SIZE';
                            done(error);
                            return;
                        }
                        done(null, chunk);
                    }
                });
                await pipeline(file.stream, totalLimit, output);
                callback(null, {
                    destination: admissionStorageDirectory,
                    filename,
                    path: fullPath,
                    size: fileSize
                });
            } catch (error) {
                await fs.rm(fullPath, { force: true });
                callback(error);
            }
        },
        _removeFile(req, file, callback) {
            fs.rm(file.path, { force: true })
                .then(() => callback(null))
                .catch(callback);
        }
    },
    limits: {
        fileSize: MAX_DOCUMENT_BYTES,
        files: 102,
        fields: 250,
        fieldSize: 64 * 1024
    },
    fileFilter(req, file, callback) {
        const extension = path.extname(file.originalname).toLowerCase();
        const acceptedMimeTypes = new Set([
            'application/pdf',
            'image/jpeg',
            'image/png',
            'image/webp'
        ]);

        if (!extensions.has(extension) || !acceptedMimeTypes.has(file.mimetype)) {
            callback(new Error('Formato de documento no permitido. Usa PDF, JPG, PNG o WEBP.'));
            return;
        }

        callback(null, true);
    }
});

export async function inspectDocument(file) {
    const handle = await fs.open(file.path, 'r');
    let header;
    try {
        header = Buffer.alloc(12);
        const { bytesRead } = await handle.read(header, 0, header.length, 0);
        header = header.subarray(0, bytesRead);
    } finally {
        await handle.close();
    }

    let detectedType;
    if (header.subarray(0, 5).toString('ascii') === '%PDF-') {
        detectedType = 'application/pdf';
    } else if (header[0] === 0xff && header[1] === 0xd8 && header[2] === 0xff) {
        detectedType = 'image/jpeg';
    } else if (header.subarray(0, 8).equals(Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]))) {
        detectedType = 'image/png';
    } else if (
        header.subarray(0, 4).toString('ascii') === 'RIFF' &&
        header.subarray(8, 12).toString('ascii') === 'WEBP'
    ) {
        detectedType = 'image/webp';
    }

    const extensionType = {
        '.pdf': 'application/pdf',
        '.jpg': 'image/jpeg',
        '.jpeg': 'image/jpeg',
        '.png': 'image/png',
        '.webp': 'image/webp'
    }[path.extname(file.originalname).toLowerCase()];

    if (!detectedType || detectedType !== file.mimetype || extensionType !== detectedType) {
        throw new Error(`El contenido del archivo "${file.originalname}" no coincide con su formato.`);
    }

    return detectedType;
}

export async function removeUploadedFiles(files = []) {
    await Promise.all(files.map((file) => fs.rm(file.path, { force: true })));
}
