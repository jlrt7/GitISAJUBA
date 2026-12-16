# Informe de revisión de seguridad

## Alcance

Revisión de autenticación, sesiones, control de acceso, configuración de despliegue y dependencias de producción del proyecto ISJB. No se realizaron pruebas contra un despliegue público.

## Hallazgo confirmado

| Severidad | Hallazgo | Estado |
|---|---|---|
| Alta | Las sesiones podían conservar privilegios después de desactivar una cuenta, cambiar su rol o restablecer su contraseña. | Corregido: cada solicitud protegida y la consulta de sesión vuelven a validar estado, rol y huella de contraseña contra SQL Server. La sesión y su cookie se invalidan al detectar cambios. |
| Baja | El servidor estático podía exponer archivos internos del proyecto mediante rutas codificadas que evitaban el bloqueo de `/api`. | Corregido el 2026-11-02: Express solo publica `assets`, `componentes`, `css`, `js`, `paginas` y `index.html`. La prueba de regresión verifica la ruta codificada y `database.sql`. |

La corrección se implementó en [api/src/middleware/auth.middleware.js](./api/src/middleware/auth.middleware.js) y se conecta al inicio de sesión/consulta de sesión en [api/src/controllers/auth.controllers.js](./api/src/controllers/auth.controllers.js). Las pruebas están en [api/test/auth-middleware.test.js](./api/test/auth-middleware.test.js).

La restricción de archivos públicos está en [api/src/app.js](./api/src/app.js) y su prueba en [api/test/static-serving.test.js](./api/test/static-serving.test.js). La suite del backend pasó con 10 pruebas.

## Condiciones antes de publicar

- Confirmar que `api/.env` y cualquier copia local no se incluyan en la imagen, artefacto ni repositorio de despliegue. El archivo está excluido por `.gitignore`; si alguna credencial se expuso, rotarla.
- Definir secretos y credenciales de producción mediante un gestor seguro de configuración. No reutilizar los valores de desarrollo.
- Se actualizaron Nodemailer y dependencias transitivas afectadas por advisories. `npm audit --omit=dev` todavía reporta 2 alertas altas asociadas a MSAL Node a través de `@azure/identity` (usado indirectamente por `tedious`). La aplicación configura SQL Server con usuario y contraseña, no con el flujo de autorización de MSAL afectado. No se forzó una versión mayor de MSAL porque `@azure/identity` declara compatibilidad con la rama 6 y un override podría romper la autenticación de Azure. Revalidar y actualizar esta cadena cuando exista una versión compatible, o aceptar formalmente el riesgo residual.
- `express-session` conserva el almacén predeterminado en memoria. Antes de operar en producción, configurar un almacén persistente adecuado al entorno, especialmente si habrá varias instancias. La memoria predeterminada no es apropiada para producción.
- Usar HTTPS en producción y verificar las variables de configuración de SQL Server, SMTP, cookies y orígenes permitidos.

## Estado de publicación

Las vulnerabilidades confirmadas de sesiones y exposición de archivos internos quedan corregidas en el código. No se recomienda publicar todavía: falta verificar los secretos y la configuración real de despliegue, sustituir el almacén de sesiones en memoria y resolver o aceptar formalmente el advisory residual de MSAL.
