import sql from 'mssql';
import dotenv from 'dotenv';

dotenv.config();

const dbSettings = {
    server: process.env.DB1_SERVER,
    database: process.env.DB1_DATABASE,
    user: process.env.DB1_USER,
    password: process.env.DB1_PASSWORD,
    port: Number(process.env.DB1_PORT || 1433),
    options: {
        encrypt: String(process.env.DB1_ENCRYPT || 'true').toLowerCase() === 'true',
        trustServerCertificate: String(process.env.DB1_TRUST_SERVER_CERTIFICATE || 'false').toLowerCase() === 'true'
    }
};
let pool = null;

export async function getDBConnection() {
    if (pool?.connected) return pool;

    if (!dbSettings.server || !dbSettings.database || !dbSettings.user || !dbSettings.password) {
        throw new Error('La conexión a la base de datos no está configurada completamente en api/.env');
    }
    if (process.env.NODE_ENV === 'production' &&
        (!dbSettings.options.encrypt || dbSettings.options.trustServerCertificate)) {
        throw new Error('En producción la conexión SQL requiere cifrado y validación del certificado del servidor');
    }

    try {
        console.log(`Conectando a SQL Server: ${dbSettings.server} / ${dbSettings.database}`);
        pool = await new sql.ConnectionPool(dbSettings).connect();
        console.log(`Conectado a SQL Server: ${dbSettings.server} / ${dbSettings.database}`);
        return pool;
    } catch (error) {
        console.error('Error conectando a SQL Server:', error);
        throw error;
    }
}
