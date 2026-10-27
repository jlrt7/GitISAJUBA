# ISAJUBA — Portal institucional

Portal web del Instituto San Juan Bautista. Incluye páginas institucionales estáticas servidas por Express, autenticación por sesión, recuperación de contraseña, panel de administración y dashboards por rol.

> **Estado funcional:** el inicio de sesión, las sesiones, la administración de cuentas y la recuperación de contraseña están conectados a SQL Server. Los módulos académicos, familiares, de centro y financieros que aparecen en los dashboards son interfaces preliminares; no tienen todavía API ni persistencia de esos datos.

## Índice

- [Requisitos](#requisitos)
- [Instalación y puesta en marcha](#instalación-y-puesta-en-marcha)
- [Configuración](#configuración)
- [Estructura del proyecto](#estructura-del-proyecto)
- [Páginas y navegación](#páginas-y-navegación)
- [Autenticación y cuentas](#autenticación-y-cuentas)
- [Roles y dashboards](#roles-y-dashboards)
- [API HTTP](#api-http)
- [Base de datos](#base-de-datos)
- [Pruebas](#pruebas)
- [Seguridad y despliegue](#seguridad-y-despliegue)
- [Trabajo pendiente](#trabajo-pendiente)

## Requisitos

- Node.js 20 o posterior y npm.
- SQL Server accesible desde el servidor de la aplicación.
- Una base de datos SQL Server seleccionada en `database.sql` y las credenciales correspondientes.
- SMTP para enviar correos de recuperación en producción.

## Instalación y puesta en marcha

1. Crea `api/.env` siguiendo [Configuración](#configuración).
2. Ejecuta `database.sql` en SQL Server. El script comienza con `USE [pruebas]`; si usarás otra base, cambia esa selección y configura `DB1_DATABASE` con el mismo nombre.
3. Instala dependencias y crea el administrador inicial desde la raíz:

   ```bash
   npm --prefix api install
   npm run create-admin
   ```

   `ADMIN_PASSWORD` debe cumplir la política de contraseñas. Si el usuario o correo ya existe, el comando no crea una cuenta duplicada.

4. Inicia el servidor:

   ```bash
   npm run dev
   ```

   Para ejecución normal:

   ```bash
   npm start
   ```

El servidor usa `PORT` o, si no está definido, el puerto `3000`. En desarrollo queda disponible en `http://localhost:3000`.

## Configuración

Guarda las variables en `api/.env`. No guardes credenciales reales en el repositorio.

```dotenv
PORT=3000
NODE_ENV=development
SESSION_SECRET=cambia-esto-por-un-secreto-largo-y-aleatorio

DB1_SERVER=localhost
DB1_DATABASE=pruebas
DB1_USER=usuario_sql
DB1_PASSWORD=contraseña_sql
DB1_PORT=1433
DB1_ENCRYPT=true
DB1_TRUST_SERVER_CERTIFICATE=false

# Necesarias para correo de recuperación en producción
SMTP_HOST=smtp.example.com
SMTP_PORT=587
SMTP_SECURE=false
SMTP_USER=cuenta@example.com
SMTP_PASSWORD=contraseña_smtp
SMTP_FROM=cuenta@example.com
APP_URL=https://portal.example.com

# Opcionales para npm run create-admin
ADMIN_USER=admin
ADMIN_NAME=Administrador
ADMIN_EMAIL=admin@isjb.edu.do
ADMIN_PASSWORD=una-contraseña-que-cumpla-la-política

# Solo cuando el frontend se sirve desde otro origen
CORS_ORIGINS=https://frontend.example.com
```

### Variables

| Variable | Uso |
|---|---|
| `PORT` | Puerto HTTP del servidor; valor predeterminado: `3000`. |
| `NODE_ENV` | En `production` activa requisitos adicionales de seguridad. |
| `SESSION_SECRET` | Firma de las sesiones; obligatorio en producción. En desarrollo, si falta, se genera un secreto aleatorio que cambia al reiniciar. |
| `DB1_SERVER`, `DB1_DATABASE`, `DB1_USER`, `DB1_PASSWORD` | Servidor, base, usuario y contraseña de SQL Server; obligatorios para las operaciones persistentes. |
| `DB1_PORT` | Puerto SQL Server; valor predeterminado: `1433`. |
| `DB1_ENCRYPT` | Cifrado de la conexión SQL; predeterminado: `true`. |
| `DB1_TRUST_SERVER_CERTIFICATE` | Aceptación de certificados SQL no validados; predeterminado: `false`. No se permite activarlo en producción. |
| `SMTP_HOST`, `SMTP_USER`, `SMTP_PASSWORD` | Configuran el transporte SMTP. Si falta alguno, no se crea el transporte. |
| `SMTP_PORT`, `SMTP_SECURE`, `SMTP_FROM` | Puerto, modo TLS y remitente SMTP; el puerto predeterminado es `587`. |
| `APP_URL` | URL pública incluida en los enlaces de recuperación. En producción debe usar HTTPS. |
| `ADMIN_USER`, `ADMIN_NAME`, `ADMIN_EMAIL`, `ADMIN_PASSWORD` | Datos del administrador inicial; contraseña obligatoria para `npm run create-admin`. |
| `CORS_ORIGINS` | Lista de orígenes adicionales permitidos, separados por comas. |

En desarrollo, si SMTP no está configurado, la solicitud de recuperación devuelve una respuesta genérica y escribe el enlace en la consola. En producción, SMTP debe estar configurado.

## Estructura del proyecto

```text
/
├── index.html                  Página institucional de inicio
├── database.sql                Esquema y migraciones SQL Server
├── README.md                   Documentación principal
├── README-INTEGRACION.md       Referencia breve a esta documentación
├── api/
│   ├── package.json            Dependencias y comandos del backend
│   ├── src/
│   │   ├── app.js              Middleware, rutas y páginas servidas
│   │   ├── index.js            Inicio del servidor HTTP
│   │   ├── config.js           Configuración general
│   │   ├── create-user.js      Creación idempotente del administrador inicial
│   │   ├── password-policy.js  Política común de contraseñas
│   │   ├── controllers/        Lógica de autenticación, administración y dashboard
│   │   ├── database/           Pool compartido de SQL Server
│   │   ├── middleware/         Autenticación y autorización por rol
│   │   └── routes/             Definición de endpoints API
│   └── test/                   Pruebas automatizadas del backend
├── assets/                     Logotipos, imágenes y documentos institucionales
├── componentes/                Fragmentos compartidos y vistas de dashboards por rol
├── css/                        Estilos globales y estilos de páginas
├── js/                         Comportamiento del frontend
└── paginas/                    Páginas HTML institucionales y privadas
```

### Frontend

- `componentes/header.html`, `menu.html` y `footer.html` son fragmentos cargados por `js/layout.js` en las páginas que incluyen sus contenedores.
- `js/auth.js` consulta la sesión, actualiza el acceso de usuario y ofrece cierre de sesión.
- `js/login.js`, `recuperar-password.js` y `restablecer-password.js` consumen la API de autenticación.
- `js/admin.js` administra la tabla y el formulario de cuentas.
- `js/dashboard.js` carga el módulo por rol, presenta bienvenida y estadísticas permitidas y gestiona la selección en el sidebar.
- Las vistas HTML de cada rol están en `componentes/dashboards/`; el dashboard común está en `paginas/dashboard.html`.
- Las páginas institucionales se encuentran en `paginas/`; sus estilos están repartidos entre los CSS de `css/`.

## Páginas y navegación

El middleware estático de Express sirve `index.html`, recursos (`/assets`, `/css`, `/js`) y páginas bajo `/paginas/`. También existen estas rutas:

| Ruta | Acceso | Descripción |
|---|---|---|
| `/` | Público | Inicio institucional. |
| `/login` | Público | Inicio de sesión. |
| `/recuperar-password` | Público | Solicitud de recuperación por correo. |
| `/restablecer-password?token=...` | Público | Formulario para establecer contraseña nueva. |
| `/admin` | Solo `admin` | Panel de gestión de usuarios. |
| `/dashboard` | Sesión autenticada | Dashboard asociado al rol del usuario. |
| `/dashboard/<rol>` | Sesión autenticada del rol indicado | Ruta directa al dashboard de ese rol. Si no coincide con la sesión, redirige a `/dashboard`. |
| `/health` | Público | Estado básico del servidor. |

Las páginas institucionales restantes se visitan mediante su ruta estática, por ejemplo `/paginas/nosotros.html`, `/paginas/admisiones.html` o `/paginas/contacto.html`.

## Autenticación y cuentas

- El login busca la cuenta por nombre de usuario, compara el hash de contraseña usando bcrypt y almacena en sesión el identificador, nombre, correo, rol y puesto.
- La sesión se renueva al iniciar sesión. La cookie es `HttpOnly`, `SameSite=Lax`; su duración predeterminada es un día o 30 días si se selecciona “recordarme”.
- La contraseña se guarda como hash bcrypt (factor de coste 12), nunca en texto plano.
- La política exige al menos 8 caracteres, una letra mayúscula, una minúscula, un número y un carácter especial.
- Tras 5 fallos consecutivos se impone un bloqueo temporal de 5 minutos. Al décimo fallo consecutivo, el bloqueo pasa a permanente. Un login correcto, un restablecimiento de contraseña o el desbloqueo administrativo reinician el contador.
- La recuperación usa tokens aleatorios; en la base se guarda el hash SHA-256 del token. El enlace expira a los 30 minutos y solo se puede usar una vez. La respuesta de solicitud es genérica para no revelar si un correo está registrado.
- El panel administrativo permite crear cuentas, editar nombre/correo/rol/estado, restablecer la contraseña y desbloquear cuentas.
- Solo `admin` puede consumir `/api/admin/*`; el middleware rechaza las demás sesiones.

## Roles y dashboards

Roles válidos:

| Valor | Nombre | Contenido del dashboard |
|---|---|---|
| `admin` | Administrador | Accesos administrativos y estadísticas globales. La gestión completa de usuarios está en `/admin`. |
| `director` | Director | Indicadores generales y accesos institucionales. |
| `empleado` | Empleado | Accesos previstos para funciones institucionales. |
| `tutores` | Tutor | Accesos académicos y sección visual de balances e historial financiero. |
| `estudiante` | Estudiante | Accesos previstos a cursos, calificaciones, horario y asistencia. |
| `docente` | Docente | Accesos previstos a cursos, estudiantes, calificaciones y asistencia. |
| `coordinador_docente` | Coordinador docente | Accesos previstos a coordinación y seguimiento académico. |
| `registro_control_academico` | Registro y Control Académico | Accesos visuales a gestión académica; disponibles según el puesto asignado. |

La página de dashboard y la bienvenida son compartidas. Las estadísticas de usuarios activos, usuarios del mismo rol, estudiantes y personal docente se muestran solo a `admin` y `director`.

Las plantillas de cada rol están en `componentes/dashboards/`. El rol `registro_control_academico` acepta los puestos `encargado`, `asistente` y `digitador`, asignados al crear o editar una cuenta desde el panel administrativo. Cada puesto solo puede asignarse a una cuenta. El dashboard del Encargado presenta módulos visuales de asignaturas/calificaciones, familias/estudiantes, datos del centro y usuarios docentes/coordinadores; las operaciones correspondientes todavía no están conectadas. Los otros puestos no tienen módulos asignados actualmente.

La sección de balances de tutores también es solo visual: no hay todavía vínculos tutor-estudiante, cargos, pagos ni integración de una pasarela de pago. Los enlaces `#` de módulos no implementados son marcadores y no ejecutan operaciones.

## API HTTP

Todas las respuestas de API usan JSON. Las rutas de administración requieren una sesión con rol `admin`. Las rutas API no reconocidas devuelven JSON 404 y no exponen los archivos estáticos.

### Autenticación — `/api/auth`

| Método y ruta | Acceso | Descripción |
|---|---|---|
| `POST /api/auth/login` | Público | Inicia sesión. JSON: `{ "usuario": "...", "password": "...", "remember": false }`. |
| `GET /api/auth/session` | Público | Devuelve si existe sesión y, de ser así, el usuario autenticado. |
| `POST /api/auth/logout` | Público; destruye la sesión actual si existe | Destruye la sesión y limpia la cookie. |
| `POST /api/auth/forgot-password` | Público | Solicita enlace de recuperación. JSON: `{ "correo": "..." }`. |
| `POST /api/auth/reset-password` | Público | Cambia contraseña con token vigente. JSON: `{ "token": "...", "password": "..." }`. |

### Administración — `/api/admin`

| Método y ruta | Descripción |
|---|---|
| `GET /api/admin/dashboard` | Estadísticas de cuentas para el panel de administración. |
| `GET /api/admin/usuarios` | Lista usuarios y estado de bloqueo. |
| `POST /api/admin/usuarios` | Crea cuenta. Campos requeridos: `usuario`, `nombre`, `correo`, `password`; `rol` predeterminado a `estudiante`. Para Registro y Control Académico requiere además `puesto`. |
| `PUT /api/admin/usuarios/:id` | Edita `nombre`, `correo`, `rol`, `estado`; requiere `puesto` cuando el rol es Registro y Control Académico. |
| `PUT /api/admin/usuarios/:id/password` | Cambia la contraseña del usuario. JSON: `{ "password": "..." }`. |
| `POST /api/admin/usuarios/:id/desbloquear` | Reinicia el bloqueo e intentos fallidos. |

Valores válidos de `puesto`: `encargado`, `asistente`, `digitador`. Un conflicto con un puesto ya ocupado devuelve HTTP 409.

### Dashboard — `/api/dashboard`

| Método y ruta | Acceso | Descripción |
|---|---|---|
| `GET /api/dashboard` | Sesión autenticada | Devuelve datos básicos del usuario. Agrega estadísticas para `admin` y `director`. |

### Sistema

| Método y ruta | Descripción |
|---|---|
| `GET /health` | Devuelve `ok: true` si el servidor responde. |

## Base de datos

`database.sql` prepara SQL Server y puede aplicarse para crear o migrar el esquema. Por defecto selecciona la base `pruebas`.

### Tablas

- **`dbo.usuarios`**: cuenta, nombre, correo, hash de contraseña, rol, estado, fecha de creación, intentos fallidos, bloqueo temporal/permanente y, para Registro y Control Académico, el puesto. Usuario y correo son únicos.
- **`dbo.recuperacion_password`**: usuario, hash único del token, expiración, fecha de uso y creación. Tiene clave foránea a `usuarios` con borrado en cascada.

La restricción `CK_usuarios_rol` limita los valores de rol. El índice filtrado único `UX_usuarios_puesto_registro_academico` impide duplicar cualquier valor no nulo de `puesto`. El script convierte roles antiguos no reconocidos (incluido `usuario`) a `empleado`.

### Modificar el esquema

1. Realiza y verifica un respaldo de la base.
2. Revisa `database.sql` y confirma su `USE [pruebas]` antes de ejecutarlo en el entorno destino.
3. Ejecuta el script con una cuenta que pueda alterar las tablas e índices.
4. Mantén `DB1_DATABASE` alineado con la base modificada.

Los módulos académicos/familiares/financieros aún no tienen tablas asociadas en el esquema actual.

## Pruebas

Desde la raíz:

```bash
npm --prefix api test
```

El comando usa el runner integrado `node --test`. Incluye pruebas de política de contraseñas y de validación/revocación de sesiones.

## Seguridad y despliegue

- En producción usa HTTPS para el sitio y la API; define `NODE_ENV=production`, `SESSION_SECRET`, SMTP y `APP_URL` HTTPS.
- La conexión SQL de producción requiere cifrado y validación del certificado (`DB1_ENCRYPT=true`, `DB1_TRUST_SERVER_CERTIFICATE=false`). Configura un certificado SQL válido.
- La sesión usa el almacén predeterminado de `express-session` (MemoryStore); no es adecuado para producción escalable ni persiste entre reinicios. Configura un almacén compartido y persistente antes de desplegar varias instancias.
- `CORS_ORIGINS` debe contener únicamente los orígenes HTTPS de confianza que realmente necesiten consumir la API desde otro dominio.
- Las consultas que reciben valores del usuario usan parámetros SQL. No concatene datos externos en consultas.
- Los encabezados de seguridad incluyen `X-Content-Type-Options`, `X-Frame-Options` y `Referrer-Policy`; HSTS se activa en producción.
- No expongas `.env`, certificados privados, respaldos ni registros con información sensible. Rota cualquier secreto que haya sido publicado.
- Considera añadir limitación de solicitudes por IP para login/recuperación, MFA administrativo, auditoría de cambios, mínimo privilegio SQL y un proceso de respaldo/restauración probado.

## Trabajo pendiente

- Conectar a datos reales los módulos de cursos, calificaciones, horario, asistencia, familias y estudiantes.
- Diseñar e implementar cargos, balances, historial de pagos, acuerdos de pago e integración de pagos.
- Crear las operaciones de asignaturas y sus esquemas de calificación.
- Implementar edición de los datos institucionales del centro.
- Implementar administración restringida para que el Encargado gestione únicamente cuentas Docente y Coordinador docente; hoy el CRUD existente es exclusivo de `admin`.
- Añadir pruebas de integración para autenticación, permisos, administración y endpoints del dashboard.

## Documentación complementaria

Consulta [README-INTEGRACION.md](./README-INTEGRACION.md) para una referencia breve de integración. Esta documentación es el punto de partida principal del proyecto.
