# ISAJUBA — Portal institucional

Portal web del Instituto San Juan Bautista. Incluye páginas institucionales servidas por Express, autenticación por sesión, recuperación de contraseña, dashboards por rol y gestión de noticias con autorización del Director.

> **Estado funcional:** el inicio de sesión, las sesiones, la administración de cuentas, las noticias institucionales, la recuperación de contraseña y la primera fase del proceso de admisión están conectados a SQL Server. Admisiones incluye recepción, documentos privados, revisión de Registro y Control Académico, correcciones y consulta por código. La agenda de Psicología, los resultados, el contrato y la matrícula continúan pendientes. Los demás módulos académicos, familiares, de centro y financieros son interfaces preliminares sin persistencia.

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

# SMTP para contacto, recuperación de contraseña y notificaciones de admisión
SMTP_HOST=smtp.example.com
SMTP_PORT=587
SMTP_SECURE=false
SMTP_USER=cuenta@example.com
SMTP_PASSWORD=contraseña_smtp
SMTP_FROM=cuenta@example.com
# Bandeja que recibirá los mensajes del formulario de contacto
CONTACT_TO=info@isajuba.edu.do
APP_URL=https://portal.example.com

# Almacenamiento privado, fuera de la carpeta pública del portal
ADMISSION_STORAGE_DIR=C:/isjb-private/admission-documents
ADMISSION_MAX_UPLOAD_BYTES=167772160

# WhatsApp Business Platform (Meta Cloud API)
WHATSAPP_ACCESS_TOKEN=token_privado
WHATSAPP_PHONE_NUMBER_ID=id_del_numero
WHATSAPP_API_VERSION=vXX.0
WHATSAPP_TEMPLATE_NAME=isjb_admision_actualizacion
WHATSAPP_TEMPLATE_LANGUAGE=es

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
| `CONTACT_TO` | Bandeja del centro que recibe el formulario de contacto; predeterminada: `info@isajuba.edu.do`. |
| `APP_URL` | URL pública incluida en los enlaces de recuperación y seguimiento de admisiones. En producción debe usar HTTPS. |
| `ADMISSION_STORAGE_DIR` | Directorio privado para archivos de admisión. Por defecto: `~/.isjb-private/admission-documents`; no debe estar dentro de una carpeta pública. |
| `ADMISSION_MAX_UPLOAD_BYTES` | Tope total por carga; predeterminado: 160 MiB, máximo: 500 MiB. Cada archivo admite hasta 5 MiB. |
| `WHATSAPP_ACCESS_TOKEN`, `WHATSAPP_PHONE_NUMBER_ID`, `WHATSAPP_API_VERSION` | Credenciales y versión de Graph API de Meta. Mantén el token solo en `api/.env`. |
| `WHATSAPP_TEMPLATE_NAME`, `WHATSAPP_TEMPLATE_LANGUAGE` | Plantilla aprobada de WhatsApp Business; el idioma predeterminado es `es`. |
| `ADMIN_USER`, `ADMIN_NAME`, `ADMIN_EMAIL`, `ADMIN_PASSWORD` | Datos del administrador inicial; contraseña obligatoria para `npm run create-admin`. |
| `CORS_ORIGINS` | Lista de orígenes adicionales permitidos, separados por comas. |

En desarrollo, si SMTP no está configurado, la solicitud de recuperación devuelve una respuesta genérica y escribe el enlace en la consola. En producción, SMTP debe estar configurado. La plantilla de WhatsApp debe estar aprobada en Meta y tener cuatro variables de cuerpo, en este orden: código, estado, mensaje y enlace a la consulta. Si SMTP o WhatsApp no están configurados o el proveedor rechaza un envío, la solicitud permanece disponible en la página de estado y el resultado del canal se informa a Registro.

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
- `js/admin.js` administra las cuentas.
- `js/publicista-noticias.js` permite al Publicista redactar noticias y solicitar autorización; `js/director-noticias.js` gestiona las aprobaciones.
- `js/noticias.js` carga y presenta las noticias publicadas en la página pública.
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
| `/dashboard/psicologia/admisiones` | Sesión `psicologia` con puesto válido | Agenda y registra evaluaciones de admisión de los estudiantes asignados a su nivel. |
| `/dashboard/publicista/noticias` | Solo `publicista` | Panel para crear, editar, programar y eliminar noticias. |
| `/dashboard/director/noticias-autorizacion` | Solo `director` | Bandeja para revisar, aprobar o rechazar noticias enviadas por el Publicista. |
| `/health` | Público | Estado básico del servidor. |

Las páginas institucionales restantes se visitan mediante su ruta estática, por ejemplo `/paginas/nosotros.html`, `/paginas/galeria.html`, `/paginas/admisiones.html` o `/paginas/contacto.html`.

## Autenticación y cuentas

- El login busca la cuenta por nombre de usuario, compara el hash de contraseña usando bcrypt y almacena en sesión el identificador, nombre, correo, rol y puesto.
- La sesión se renueva al iniciar sesión. La cookie es `HttpOnly`, `SameSite=Lax`; su duración predeterminada es un día o 30 días si se selecciona “recordarme”.
- La contraseña se guarda como hash bcrypt (factor de coste 12), nunca en texto plano.
- La política exige al menos 8 caracteres, una letra mayúscula, una minúscula, un número y un carácter especial. También rechaza comillas simples/dobles, punto y coma, `#` y las secuencias SQL de comentario `--`, `/*` y `*/`. Esta regla es una restricción de política, no una defensa contra inyección SQL: las consultas deben seguir usando parámetros.
- Tras 5 fallos consecutivos se impone un bloqueo temporal de 5 minutos. Al décimo fallo consecutivo, el bloqueo pasa a permanente. Un login correcto, un restablecimiento de contraseña o el desbloqueo administrativo reinician el contador.
- La recuperación usa tokens aleatorios; en la base se guarda el hash SHA-256 del token. El enlace expira a los 30 minutos y solo se puede usar una vez. La respuesta de solicitud es genérica para no revelar si un correo está registrado.
- El panel administrativo permite crear cuentas, editar nombre/correo/rol/estado, restablecer la contraseña y desbloquear cuentas.
- El Publicista puede crear, editar y eliminar noticias, guardarlas como borrador o enviarlas al Director para autorización. Una solicitud no se publica hasta que el Director la aprueba; las aprobadas con fecha futura se muestran automáticamente al llegar esa fecha. Puede seleccionar hasta cinco imágenes JPEG, PNG o WebP de hasta 5 MB cada una, que el sistema guarda en `assets/noticias`, o pegar una ruta de `/assets/`/URL HTTPS para una sola imagen. Las noticias con varias imágenes se presentan como carrusel y las imágenes se muestran completas.
- Solo `admin` puede consumir `/api/admin/*`; el middleware rechaza las demás sesiones.

## Roles y dashboards

Roles válidos:

| Valor | Nombre | Contenido del dashboard |
|---|---|---|
| `admin` | Administrador | Accesos administrativos y estadísticas globales. La gestión de usuarios está en `/admin`; la configuración de regionales, distritos y centros está en `/admin/centros`. |
| `director` | Director | Indicadores generales y autorización de noticias enviadas por el Publicista. |
| `empleado` | Empleado | Accesos previstos para funciones institucionales. |
| `tutores` | Tutor | Accesos académicos y sección visual de balances e historial financiero. |
| `estudiante` | Estudiante | Accesos previstos a cursos, calificaciones, horario y asistencia. |
| `docente` | Docente | Accesos previstos a cursos, estudiantes, calificaciones y asistencia. |
| `coordinador_docente` | Coordinador docente | Accesos previstos a coordinación y seguimiento académico. |
| `registro_control_academico` | Registro y Control Académico | Accesos visuales a gestión académica; disponibles según el puesto asignado. |
| `psicologia` | Psicología | Admisiones autorizadas para evaluación, asignadas por nivel; permite agendar y registrar resultado y recomendación. |
| `publicista` | Publicista | Gestión de borradores y solicitudes de publicación de noticias. |

La página de dashboard y la bienvenida son compartidas. Las estadísticas de usuarios activos, usuarios del mismo rol, estudiantes y personal docente se muestran solo a `admin` y `director`.
El dashboard de administrador enlaza a módulos separados de gestión de usuarios y configuración de centros; solo el rol `admin` puede abrir sus páginas y administrar el catálogo.

Las plantillas de cada rol están en `componentes/dashboards/`. El rol `registro_control_academico` acepta los puestos `encargado`, `asistente` y `digitador`; `psicologia` acepta `secundario_1er_ciclo`, `secundario_2do_ciclo`, `nivel_primario`, `nivel_inicial` y `nivel_tecnico_profesional`. Se asignan al crear o editar una cuenta desde el panel administrativo, y cada puesto solo puede asignarse a una cuenta. Psicología ve únicamente estudiantes con evaluación autorizada por Registro y cuyo grado solicitado corresponda a su puesto; puede guardar fecha/hora, resultado y recomendación. El resultado psicológico no cambia automáticamente el estado general de admisión. El dashboard del Encargado presenta módulos visuales de asignaturas/calificaciones, familias/estudiantes, datos del centro y usuarios docentes/coordinadores; las operaciones correspondientes todavía no están conectadas. Los otros puestos de Registro no tienen módulos asignados actualmente.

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
| `GET /api/admin/regionales`, `POST /api/admin/regionales`, `PUT /api/admin/regionales/:id` | Lista, crea y edita regionales con `codigo`, `nombre` y `localidad`. |
| `GET /api/admin/distritos`, `POST /api/admin/distritos`, `PUT /api/admin/distritos/:id` | Lista, crea y edita distritos con `codigo`, `nombre`, `localidad` y `regional_id`. |
| `GET /api/admin/centros`, `POST /api/admin/centros`, `PUT /api/admin/centros/:id` | Lista, crea y edita centros con datos de dirección, director y contacto, código SIGERD, tanda, sector y zona. Tanda, sector y zona son obligatorios; en tanda y zona, elegir “Otro/Otra” requiere su campo de especificación. Al editar también permite cambiar `estado`. |
| `GET /api/admin/usuarios` | Lista usuarios, estado de bloqueo y centro educativo asignado. |
| `POST /api/admin/usuarios` | Crea cuenta. Campos requeridos: `usuario`, `nombre`, `correo`, `password`; `rol` predeterminado a `estudiante`. Toda cuenta que no sea `admin` requiere `centro_id` activo. Para Registro y Psicología requiere además `puesto`. |
| `PUT /api/admin/usuarios/:id` | Edita `nombre`, `correo`, `rol`, `estado` y `centro_id`; requiere `puesto` cuando el rol es Registro y Control Académico o Psicología. Para `admin`, el centro se guarda como nulo y el acceso es global. |
| `PUT /api/admin/usuarios/:id/password` | Cambia la contraseña del usuario. JSON: `{ "password": "..." }`. |
| `POST /api/admin/usuarios/:id/desbloquear` | Reinicia el bloqueo e intentos fallidos. |

### Noticias — `/api/noticias`

| Método y ruta | Acceso | Descripción |
|---|---|---|
| `GET /api/noticias` | Público | Lista las noticias aprobadas cuya fecha ya llegó, de la más reciente a la más antigua. |

### Publicista — `/api/publicista`

Todas estas operaciones requieren iniciar sesión con rol `publicista`.

| Método y ruta | Descripción |
|---|---|
| `GET /api/publicista/noticias` | Lista todas las noticias, incluidos borradores y solicitudes de autorización. |
| `POST /api/publicista/noticias` | Crea una noticia. `multipart/form-data`: `titulo`, `categoria`, `resumen`, `contenido`, `fecha_publicacion` (`YYYY-MM-DD`), `publicado` (`true` solicita autorización; `false` guarda borrador) y hasta cinco archivos `imagenes`; alternativamente envía `imagenes_url` como arreglo JSON de hasta cinco rutas `/assets/` o URLs HTTPS. |
| `PUT /api/publicista/noticias/:id` | Actualiza los mismos campos que la creación. Si no envía nuevas imágenes, conserva las actuales; los cambios vuelven a requerir aprobación. |
| `DELETE /api/publicista/noticias/:id` | Elimina una noticia. |

### Dirección — `/api/director`

Todas estas operaciones requieren iniciar sesión con rol `director`.

| Método y ruta | Descripción |
|---|---|
| `GET /api/director/noticias/pendientes` | Lista las noticias pendientes de autorización. |
| `PATCH /api/director/noticias/:id/autorizacion` | Registra `{ "decision": "aprobar" }` o `{ "decision": "rechazar" }`. |

Valores válidos de `puesto`: `encargado`, `asistente`, `digitador`, `secundario_1er_ciclo`, `secundario_2do_ciclo`, `nivel_primario`, `nivel_inicial` y `nivel_tecnico_profesional`. Un conflicto con un puesto ya ocupado devuelve HTTP 409.

### Dashboard — `/api/dashboard`

| Método y ruta | Acceso | Descripción |
|---|---|---|
| `GET /api/dashboard` | Sesión autenticada | Devuelve datos básicos del usuario. Agrega estadísticas para `admin` y `director`. |

### Admisiones — `/api/admisiones`

| Método y ruta | Acceso | Descripción |
|---|---|---|
| `POST /api/admisiones` | Público; multipart/form-data | Registra solicitante, estudiantes y documentos; devuelve un folio secuencial y una clave privada aleatoria que solo se muestra al crear la solicitud. Hasta 20 estudiantes, 5 MiB por archivo y el límite total configurado. |
| `GET /api/admisiones/:codigo` | Público; folio y encabezado `X-Admission-Key` para folios nuevos | Consulta el estado, la línea del proceso, los estudiantes y las observaciones visibles. |
| `POST /api/admisiones/:codigo/documentos` | Público; folio y encabezado `X-Admission-Key` para folios nuevos | Permite volver a cargar todos los documentos que Registro marcó para corrección. La solicitud no se cierra. |
| `GET /api/admisiones/registro` | Encargado de Registro y Control Académico | Lista las solicitudes recibidas y pendientes de revisión. |
| `GET /api/admisiones/registro/:id` | Encargado de Registro y Control Académico | Devuelve el detalle y los metadatos de los documentos vigentes. |
| `GET /api/admisiones/registro/:id/documentos/:documentoId` | Encargado de Registro y Control Académico | Visualiza o descarga un documento privado. |
| `POST /api/admisiones/registro/:id/revision` | Encargado de Registro y Control Académico | JSON con `accion` (`guardar_revision`, `solicitar_correccion`, `autorizar_evaluacion` o `declinar`), `documentos` y observación. |

### Psicología — `/api/psicologia`

| Método y ruta | Acceso | Descripción |
|---|---|---|
| `GET /api/psicologia/admisiones` | Rol `psicologia` con puesto válido | Lista únicamente estudiantes con evaluación autorizada, filtrados por el nivel del puesto. |
| `PUT /api/psicologia/admisiones/:estudianteId/evaluacion` | Psicólogo asignado al nivel del estudiante | Guarda la fecha/hora de evaluación y, opcionalmente, su resultado y recomendación (hasta 2,000 caracteres cada uno). |

Cada estudiante mantiene su grado, datos de estudios previos y documentos dentro de una solicitud familiar con un único folio, por ejemplo `ADM-2026-OCT-08-01`. Cada solicitud nueva también recibe una clave privada aleatoria de 80 bits, enviada junto al folio en la confirmación inicial por los canales configurados; el servidor conserva solo su hash y la clave se debe guardar, pues no puede recuperarse ni reenviarse en avisos posteriores. El folio por sí solo no permite consultar datos ni cargar documentos. Los códigos antiguos, generados aleatoriamente, continúan funcionando sin clave adicional. Para 4to Técnico solo se aceptan Multimedia y Comunicación Visual o Producción Audiovisual y Escenografía. Para 5to/6to Técnico se exige el mismo título profesional y una constancia de procedencia.

### Sistema

| Método y ruta | Descripción |
|---|---|
| `GET /health` | Devuelve `ok: true` si el servidor responde. |

## Base de datos

`database.sql` prepara SQL Server y puede aplicarse para crear o migrar el esquema. Por defecto selecciona la base `pruebas`. En bases existentes, vuelve a ejecutar el script para agregar `dbo.noticias.imagenes_json`, `dbo.noticias.estado_autorizacion` y la asignación de centros a los usuarios; las noticias ya publicadas se consideran aprobadas para conservar su visibilidad.

### Tablas

- **`dbo.usuarios`**: cuenta, nombre, correo, hash de contraseña, rol, centro educativo, estado, fecha de creación, intentos fallidos, bloqueo temporal/permanente y puesto para Registro y Control Académico o Psicología. Usuario y correo son únicos; las cuentas no administrativas requieren un centro asignado y el administrador tiene acceso global.
- **`dbo.Regionales`**, **`dbo.Distritos`** y **`dbo.Centros_Educativos`**: catálogos jerárquicos para configurar códigos y localidades. Los centros guardan director, teléfono, dirección, correo, contacto del director, código SIGERD, tanda, sector, zona y estado; la administración permite editar esos datos.
- **`dbo.recuperacion_password`**: usuario, hash único del token, expiración, fecha de uso y creación. Tiene clave foránea a `usuarios` con borrado en cascada.
- **`dbo.noticias`**: título, categoría, resumen, contenido, imagen principal y lista JSON de hasta cinco imágenes, fecha, estado de autorización/publicación y usuario que la creó.
- **`dbo.admisiones`**, **`dbo.admisiones_estudiantes`**, **`dbo.admisiones_documentos`**, **`dbo.admisiones_historial`** y **`dbo.admisiones_evaluaciones_psicologia`**: solicitud y código, personas solicitantes, estudiantes, versiones/revisión de documentos, eventos del proceso y citas/resultados de Psicología.

La restricción `CK_usuarios_rol` limita los valores de rol. El índice filtrado único `UX_usuarios_puesto_registro_academico` impide duplicar cualquier valor no nulo de `puesto`. El script convierte roles antiguos no reconocidos (incluido `usuario`) a `empleado`. Si ya hay centros, la migración asigna al primero las cuentas no administrativas que aún no tengan uno; si los catálogos están vacíos, crea la regional, el distrito y los centros desde `/admin` y asigna después el centro a cada cuenta existente.

### Modificar el esquema

1. Realiza y verifica un respaldo de la base.
2. Revisa `database.sql` y confirma su `USE [pruebas]` antes de ejecutarlo en el entorno destino.
3. Ejecuta el script con una cuenta que pueda alterar las tablas e índices.
4. Mantén `DB1_DATABASE` alineado con la base modificada.

Los documentos se guardan como archivos privados en `ADMISSION_STORAGE_DIR`; SQL Server conserva metadatos, estado y versiones. Restringe el acceso al directorio y agrégalo al plan de respaldos. Las evaluaciones y recomendaciones psicológicas se guardan por estudiante y solo se exponen al puesto de Psicología asignado a su nivel. Los módulos académicos/familiares/financieros restantes aún no tienen tablas asociadas.

## Pruebas

Desde la raíz:

```bash
npm --prefix api test
```

El comando usa el runner integrado `node --test`. Incluye pruebas de política de contraseñas, validación/revocación de sesiones, reglas de admisión y acceso a sus vistas privadas.

## Seguridad y despliegue

### Desplegar desde Git en SmartASP

1. Sube el repositorio a GitHub con la estructura del proyecto intacta. La raíz del repositorio debe incluir `package.json`, `index.html`, `api/`, `assets/`, `css/`, `js/` y `paginas/`.
2. En SmartASP, habilita Node.js 20 o posterior y conecta el repositorio/branch desde **Despliegue desde GitHub**. Usa como raíz de la aplicación la carpeta raíz del repositorio y como archivo de inicio `api/src/index.js`. No configures la raíz en `api/`, porque Express sirve también los archivos del portal que están en la raíz.
3. Deja que SmartASP ejecute `npm install` en la raíz. El `postinstall` del `package.json` raíz instala las dependencias de `api/`; `npm start` también está disponible para paneles que acepten un comando de inicio. El servidor escucha en el puerto asignado por la plataforma mediante `PORT`.
4. Configura las variables de entorno desde el panel de SmartASP, no dentro del repositorio: `NODE_ENV=production`, `SESSION_SECRET`, `DB1_SERVER`, `DB1_DATABASE`, `DB1_USER`, `DB1_PASSWORD`, `DB1_PORT`, `DB1_ENCRYPT=true`, `DB1_TRUST_SERVER_CERTIFICATE=false`, `APP_URL` HTTPS y las credenciales SMTP. Añade las variables de WhatsApp si activarás esas notificaciones. No establezcas `PORT` manualmente si SmartASP lo asigna.
5. Ejecuta `database.sql` en la base destino antes de usar la aplicación. Configura `ADMISSION_STORAGE_DIR` como una carpeta escribible fuera de la raíz pública del sitio.
6. Después del primer despliegue, crea una sola vez el administrador inicial con `npm run create-admin`, configurando temporalmente `ADMIN_PASSWORD` en el panel o en el entorno de ejecución. Comprueba `https://tu-dominio/health` y luego elimina `ADMIN_PASSWORD` de la configuración si no se necesita.

El `.gitignore` de la raíz excluye `.env` y `node_modules`; confirma que el archivo de credenciales local nunca aparezca entre los archivos que vas a publicar. El directorio privado de documentos debe persistir entre despliegues y contar con respaldo.

- En producción usa HTTPS para el sitio y la API; define `NODE_ENV=production`, `SESSION_SECRET`, SMTP, la configuración de Meta WhatsApp y `APP_URL` HTTPS.
- La conexión SQL de producción requiere cifrado y validación del certificado (`DB1_ENCRYPT=true`, `DB1_TRUST_SERVER_CERTIFICATE=false`). Configura un certificado SQL válido.
- La sesión usa el almacén predeterminado de `express-session` (MemoryStore); no es adecuado para producción escalable ni persiste entre reinicios. Configura un almacén compartido y persistente antes de desplegar varias instancias.
- `CORS_ORIGINS` debe contener únicamente los orígenes HTTPS de confianza que realmente necesiten consumir la API desde otro dominio.
- Las consultas que reciben valores del usuario usan parámetros SQL. No concatene datos externos en consultas.
- Los encabezados de seguridad incluyen `X-Content-Type-Options`, `X-Frame-Options` y `Referrer-Policy`; HSTS se activa en producción.
- No expongas `.env`, certificados privados, respaldos ni registros con información sensible. Rota cualquier secreto que haya sido publicado.
- Los documentos de admisión contienen datos personales: mantenlos fuera de Express static, protege `ADMISSION_STORAGE_DIR` y prueba su respaldo y restauración. El límite de consultas por IP de admisiones está en memoria por instancia; usa un limitador compartido al escalar horizontalmente.
- Considera añadir limitación de solicitudes por IP para login/recuperación, MFA administrativo, auditoría de cambios, mínimo privilegio SQL y un proceso de respaldo/restauración probado.

## Trabajo pendiente

- Conectar a datos reales los módulos de cursos, calificaciones, horario, asistencia, familias y estudiantes.
- Diseñar e implementar cargos, balances, historial de pagos, acuerdos de pago e integración de pagos.
- Crear las operaciones de asignaturas y sus esquemas de calificación.
- Implementar edición de los datos institucionales del centro.
- Implementar administración restringida para que el Encargado gestione únicamente cuentas Docente y Coordinador docente; hoy el CRUD existente es exclusivo de `admin`.
- Añadir pruebas de integración para autenticación, permisos, administración y endpoints del dashboard.
- Completar las fases siguientes de admisión: agenda y resultados de Psicología, aceptación del contrato, datos familiares, matrícula y cierre del proceso.

## Documentación complementaria

Consulta [README-INTEGRACION.md](./README-INTEGRACION.md) para una referencia breve de integración. Esta documentación es el punto de partida principal del proyecto.
