# Guía de integración ISAJUBA

La documentación principal del proyecto, incluyendo instalación, configuración, estructura, roles, endpoints, base de datos, seguridad y módulos pendientes, está en [README.md](./README.md).

Para conectar la aplicación a un entorno:

1. Configura `api/.env` con las variables SQL Server y, para producción, HTTPS, `SESSION_SECRET`, SMTP y `APP_URL`; consulta la tabla de variables en [Configuración](./README.md#configuración).
2. Ejecuta `database.sql` en la base seleccionada por el script (`pruebas` de forma predeterminada).
3. Instala dependencias y crea el administrador inicial: `npm --prefix api install` y `npm run create-admin`.
4. Ejecuta `npm run dev` localmente o `npm start` para iniciar el servidor.
5. Comprueba `/health`, inicia sesión en `/login` y administra cuentas desde `/admin`.

No configures `.env` con credenciales reales en el repositorio. Antes de producción, completa las recomendaciones de [Seguridad y despliegue](./README.md#seguridad-y-despliegue) y considera que los módulos académicos, familiares y financieros todavía no están conectados a datos.
