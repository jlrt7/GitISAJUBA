import bcrypt from 'bcrypt';
import dotenv from 'dotenv';
import { getDBConnection } from './database/connection.js';
import { validatePassword } from './password-policy.js';

dotenv.config();

const usuario = process.env.ADMIN_USER || 'admin';
const nombre = process.env.ADMIN_NAME || 'Administrador';
const correo = process.env.ADMIN_EMAIL || 'admin@isajuba.edu.do';
const password = process.env.ADMIN_PASSWORD;

if (!password) {
    console.error('Falta ADMIN_PASSWORD. No se creará una cuenta de administrador.');
    process.exit(1);
}

const errorPolitica = validatePassword(password);
if (errorPolitica) {
    console.error(`ADMIN_PASSWORD no cumple la política: ${errorPolitica}`);
    process.exit(1);
}

const pool = await getDBConnection();

const existe = await pool
    .request()
    .input('usuario', usuario)
    .input('correo', correo)
    .query(`
        SELECT id
        FROM usuarios
        WHERE usuario = @usuario OR correo = @correo
    `);

if (existe.recordset.length > 0) {
    console.log('El usuario o correo ya existe. No se creó otro registro.');
    process.exit(0);
}

const passwordHash = await bcrypt.hash(password, 12);

await pool
    .request()
    .input('usuario', usuario)
    .input('nombre', nombre)
    .input('correo', correo)
    .input('password_hash', passwordHash)
    .input('rol', 'admin')
    .query(`
        INSERT INTO usuarios
        (
            usuario,
            nombre,
            correo,
            password_hash,
            rol,
            estado
        )
        VALUES
        (
            @usuario,
            @nombre,
            @correo,
            @password_hash,
            @rol,
            1
        )
    `);

console.log(`Usuario administrador "${usuario}" creado correctamente.`);
process.exit(0);
