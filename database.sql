USE [pruebas];
GO

/* ==========================================================
   USUARIOS Y ROLES ISJB
   Roles válidos:
   admin, director, empleado, tutores, estudiante,
   docente, coordinador_docente, registro_control_academico, psicologia, publicista
   ========================================================== */

IF OBJECT_ID('dbo.usuarios', 'U') IS NULL
BEGIN
    CREATE TABLE dbo.usuarios (
        id INT IDENTITY(1,1) PRIMARY KEY,
        usuario NVARCHAR(50) NOT NULL UNIQUE,
        nombre NVARCHAR(100) NOT NULL,
        correo NVARCHAR(150) NOT NULL UNIQUE,
        password_hash NVARCHAR(255) NOT NULL,
        rol NVARCHAR(30) NOT NULL CONSTRAINT DF_usuarios_rol DEFAULT 'estudiante',
        estado BIT NOT NULL CONSTRAINT DF_usuarios_estado DEFAULT 1,
        fecha_creacion DATETIME2 NOT NULL CONSTRAINT DF_usuarios_fecha DEFAULT SYSDATETIME()
    );
END
GO

IF COL_LENGTH('dbo.usuarios', 'intentos_fallidos') IS NULL
BEGIN
    ALTER TABLE dbo.usuarios
    ADD intentos_fallidos INT NOT NULL
        CONSTRAINT DF_usuarios_intentos_fallidos DEFAULT 0;
END
GO

IF COL_LENGTH('dbo.usuarios', 'bloqueado_hasta') IS NULL
BEGIN
    ALTER TABLE dbo.usuarios
    ADD bloqueado_hasta DATETIME2 NULL;
END
GO

IF COL_LENGTH('dbo.usuarios', 'bloqueado_permanente') IS NULL
BEGIN
    ALTER TABLE dbo.usuarios
    ADD bloqueado_permanente BIT NOT NULL
        CONSTRAINT DF_usuarios_bloqueado_permanente DEFAULT 0;
END
GO

IF COL_LENGTH('dbo.usuarios', 'puesto') IS NULL
BEGIN
    ALTER TABLE dbo.usuarios ADD puesto NVARCHAR(30) NULL;
END
GO

/* Migración de instalaciones anteriores */
IF EXISTS (SELECT 1 FROM sys.default_constraints WHERE name = 'DF_usuarios_rol')
BEGIN
    ALTER TABLE dbo.usuarios DROP CONSTRAINT DF_usuarios_rol;
END
GO

ALTER TABLE dbo.usuarios
ADD CONSTRAINT DF_usuarios_rol DEFAULT 'estudiante' FOR rol;
GO

/* Los usuarios antiguos creados con el rol anterior pasan a empleado. */
UPDATE dbo.usuarios
SET rol = 'empleado'
WHERE rol IS NULL
   OR rol = 'usuario'
   OR rol NOT IN (
        'admin', 'director', 'empleado', 'tutores',
        'estudiante', 'docente', 'coordinador_docente',
        'registro_control_academico', 'psicologia', 'publicista'
   );
GO

IF EXISTS (
    SELECT 1 FROM sys.check_constraints
    WHERE name = 'CK_usuarios_rol'
)
BEGIN
    ALTER TABLE dbo.usuarios DROP CONSTRAINT CK_usuarios_rol;
END
GO

ALTER TABLE dbo.usuarios
ADD CONSTRAINT CK_usuarios_rol CHECK (
    rol IN (
        'admin',
        'director',
        'empleado',
        'tutores',
        'estudiante',
        'docente',
        'coordinador_docente',
        'registro_control_academico',
        'psicologia',
        'publicista'
    )
);
GO

IF NOT EXISTS (
    SELECT 1 FROM sys.indexes
    WHERE object_id = OBJECT_ID('dbo.usuarios')
      AND name = 'UX_usuarios_puesto_registro_academico'
)
BEGIN
    CREATE UNIQUE INDEX UX_usuarios_puesto_registro_academico
    ON dbo.usuarios (puesto)
    WHERE puesto IS NOT NULL;
END
GO

IF OBJECT_ID('dbo.recuperacion_password', 'U') IS NULL
BEGIN
    CREATE TABLE dbo.recuperacion_password (
        id INT IDENTITY(1,1) PRIMARY KEY,
        usuario_id INT NOT NULL,
        token_hash CHAR(64) NOT NULL UNIQUE,
        expires_at DATETIME2 NOT NULL,
        used_at DATETIME2 NULL,
        fecha_creacion DATETIME2 NOT NULL CONSTRAINT DF_recuperacion_fecha DEFAULT SYSDATETIME(),
        CONSTRAINT FK_recuperacion_usuario FOREIGN KEY (usuario_id)
            REFERENCES dbo.usuarios(id) ON DELETE CASCADE
    );

    CREATE INDEX IX_recuperacion_token ON dbo.recuperacion_password(token_hash);
END
GO

/* ==========================================================
   SOLICITUDES DE ADMISION
   ========================================================== */

IF OBJECT_ID('dbo.admisiones', 'U') IS NULL
BEGIN
    CREATE TABLE dbo.admisiones (
        id INT IDENTITY(1,1) PRIMARY KEY,
        codigo NVARCHAR(40) NOT NULL,
        solicitante_nombre NVARCHAR(200) NOT NULL,
        solicitante_nacionalidad NVARCHAR(80) NOT NULL,
        tipo_documento NVARCHAR(20) NOT NULL,
        numero_documento NVARCHAR(50) NOT NULL,
        parentesco NVARCHAR(40) NOT NULL,
        telefono NVARCHAR(30) NOT NULL,
        whatsapp NVARCHAR(20) NOT NULL,
        correo NVARCHAR(254) NOT NULL,
        cantidad_estudiantes INT NOT NULL,
        misma_nacionalidad BIT NOT NULL,
        nacionalidad_comun NVARCHAR(80) NULL,
        estado NVARCHAR(40) NOT NULL CONSTRAINT DF_admisiones_estado DEFAULT 'revision_documentos',
        mensaje_actual NVARCHAR(1500) NOT NULL CONSTRAINT DF_admisiones_mensaje DEFAULT 'Solicitud recibida. Espera la revisión de los documentos.',
        fecha_creacion DATETIME2 NOT NULL CONSTRAINT DF_admisiones_fecha DEFAULT SYSDATETIME(),
        fecha_actualizacion DATETIME2 NOT NULL CONSTRAINT DF_admisiones_actualizacion DEFAULT SYSDATETIME(),
        CONSTRAINT UQ_admisiones_codigo UNIQUE (codigo),
        CONSTRAINT CK_admisiones_estado CHECK (
            estado IN (
                'revision_documentos',
                'documentos_pendientes',
                'documentacion_revisada',
                'evaluacion_autorizada',
                'declinada'
            )
        ),
        CONSTRAINT CK_admisiones_cantidad CHECK (cantidad_estudiantes BETWEEN 1 AND 20)
    );

END
GO

IF NOT EXISTS (
    SELECT 1 FROM sys.indexes
    WHERE object_id = OBJECT_ID('dbo.admisiones')
      AND name = 'IX_admisiones_estado_fecha'
)
BEGIN
    CREATE INDEX IX_admisiones_estado_fecha
        ON dbo.admisiones (estado, fecha_creacion DESC);
END
GO

IF OBJECT_ID('dbo.admisiones_estudiantes', 'U') IS NULL
BEGIN
    CREATE TABLE dbo.admisiones_estudiantes (
        id INT IDENTITY(1,1) PRIMARY KEY,
        admision_id INT NOT NULL,
        numero INT NOT NULL,
        nombre NVARCHAR(100) NOT NULL,
        apellidos NVARCHAR(120) NOT NULL,
        grado_solicitado NVARCHAR(10) NOT NULL,
        colegio_procedencia NVARCHAR(160) NOT NULL,
        fecha_nacimiento DATE NOT NULL,
        nacionalidad NVARCHAR(80) NOT NULL,
        estudio_previo BIT NOT NULL,
        grado_previo NVARCHAR(10) NULL,
        anio_previo SMALLINT NULL,
        modalidad_tecnica NVARCHAR(80) NULL,
        modalidad_previa NVARCHAR(80) NULL,
        CONSTRAINT FK_admisiones_estudiantes_admision
            FOREIGN KEY (admision_id) REFERENCES dbo.admisiones(id) ON DELETE CASCADE,
        CONSTRAINT UQ_admisiones_estudiantes_numero UNIQUE (admision_id, numero),
        CONSTRAINT CK_admisiones_estudiantes_previo CHECK (
            (estudio_previo = 0 AND grado_previo IS NULL AND anio_previo IS NULL)
            OR (estudio_previo = 1 AND grado_previo IS NOT NULL AND anio_previo IS NOT NULL)
        ),
        CONSTRAINT CK_admisiones_estudiantes_grado CHECK (
            grado_solicitado IN (
                'PK', 'KD', 'PP', '1P', '2P', '3P', '4P', '5P', '6P',
                '1S', '2S', '3S', '4S', '5S', '6S', '4T', '5T', '6T'
            )
        ),
        CONSTRAINT CK_admisiones_estudiantes_modalidad CHECK (
            (
                grado_solicitado NOT IN ('4T', '5T', '6T')
                AND modalidad_tecnica IS NULL
                AND modalidad_previa IS NULL
            )
            OR (
                grado_solicitado = '4T'
                AND modalidad_tecnica IN ('multimedia_comunicacion_visual', 'produccion_audiovisual_escenografia')
                AND modalidad_previa IS NULL
            )
            OR (
                grado_solicitado IN ('5T', '6T')
                AND modalidad_tecnica IN ('multimedia_comunicacion_visual', 'produccion_audiovisual_escenografia')
                AND modalidad_previa = modalidad_tecnica
            )
        )
    );
END
GO

IF OBJECT_ID('dbo.admisiones_documentos', 'U') IS NULL
BEGIN
    CREATE TABLE dbo.admisiones_documentos (
        id INT IDENTITY(1,1) PRIMARY KEY,
        admision_id INT NOT NULL,
        estudiante_id INT NULL,
        numero_estudiante INT NOT NULL,
        tipo_documento NVARCHAR(40) NOT NULL,
        nombre_original NVARCHAR(255) NOT NULL,
        storage_key NVARCHAR(100) NOT NULL,
        mime_type NVARCHAR(100) NOT NULL,
        tamano_bytes INT NOT NULL,
        version INT NOT NULL,
        vigente BIT NOT NULL CONSTRAINT DF_admisiones_documentos_vigente DEFAULT 1,
        estado_revision NVARCHAR(20) NOT NULL CONSTRAINT DF_admisiones_documentos_estado DEFAULT 'pendiente',
        observacion NVARCHAR(1000) NULL,
        fecha_carga DATETIME2 NOT NULL CONSTRAINT DF_admisiones_documentos_fecha DEFAULT SYSDATETIME(),
        revisado_por INT NULL,
        fecha_revision DATETIME2 NULL,
        CONSTRAINT FK_admisiones_documentos_admision
            FOREIGN KEY (admision_id) REFERENCES dbo.admisiones(id) ON DELETE CASCADE,
        CONSTRAINT FK_admisiones_documentos_estudiante
            FOREIGN KEY (estudiante_id) REFERENCES dbo.admisiones_estudiantes(id),
        CONSTRAINT FK_admisiones_documentos_revisor
            FOREIGN KEY (revisado_por) REFERENCES dbo.usuarios(id),
        CONSTRAINT UQ_admisiones_documentos_storage UNIQUE (storage_key),
        CONSTRAINT CK_admisiones_documentos_estado CHECK (
            estado_revision IN ('pendiente', 'correcto', 'corregir')
        ),
        CONSTRAINT CK_admisiones_documentos_tipo CHECK (
            tipo_documento IN (
                'documento_padres', 'documento_financiero', 'acta_nacimiento',
                'boletin_notas', 'carta_conducta', 'carta_pago',
                'titulo_tecnico_previo'
            )
        ),
        CONSTRAINT CK_admisiones_documentos_tamano CHECK (tamano_bytes BETWEEN 1 AND 5242880)
    );

END
GO

IF NOT EXISTS (
    SELECT 1 FROM sys.indexes
    WHERE object_id = OBJECT_ID('dbo.admisiones_documentos')
      AND name = 'UX_admisiones_documentos_vigente'
)
BEGIN
    CREATE UNIQUE INDEX UX_admisiones_documentos_vigente
        ON dbo.admisiones_documentos (admision_id, numero_estudiante, tipo_documento)
        WHERE vigente = 1;
END
GO

IF NOT EXISTS (
    SELECT 1 FROM sys.indexes
    WHERE object_id = OBJECT_ID('dbo.admisiones_documentos')
      AND name = 'IX_admisiones_documentos_admision'
)
BEGIN
    CREATE INDEX IX_admisiones_documentos_admision
        ON dbo.admisiones_documentos (admision_id, vigente);
END
GO

IF OBJECT_ID('dbo.admisiones_historial', 'U') IS NULL
BEGIN
    CREATE TABLE dbo.admisiones_historial (
        id INT IDENTITY(1,1) PRIMARY KEY,
        admision_id INT NOT NULL,
        estado NVARCHAR(40) NOT NULL,
        mensaje NVARCHAR(1500) NOT NULL,
        creado_por INT NULL,
        fecha DATETIME2 NOT NULL CONSTRAINT DF_admisiones_historial_fecha DEFAULT SYSDATETIME(),
        CONSTRAINT FK_admisiones_historial_admision
            FOREIGN KEY (admision_id) REFERENCES dbo.admisiones(id) ON DELETE CASCADE,
        CONSTRAINT FK_admisiones_historial_usuario
            FOREIGN KEY (creado_por) REFERENCES dbo.usuarios(id)
    );

END
GO

IF NOT EXISTS (
    SELECT 1 FROM sys.indexes
    WHERE object_id = OBJECT_ID('dbo.admisiones_historial')
      AND name = 'IX_admisiones_historial_admision'
)
BEGIN
    CREATE INDEX IX_admisiones_historial_admision
        ON dbo.admisiones_historial (admision_id, fecha);
END
GO

IF OBJECT_ID('dbo.admisiones_evaluaciones_psicologia', 'U') IS NULL
BEGIN
    CREATE TABLE dbo.admisiones_evaluaciones_psicologia (
        id INT IDENTITY(1,1) PRIMARY KEY,
        estudiante_id INT NOT NULL,
        fecha_evaluacion DATE NOT NULL,
        hora_evaluacion TIME(0) NOT NULL,
        resultado NVARCHAR(2000) NULL,
        recomendacion NVARCHAR(2000) NULL,
        creado_por INT NOT NULL,
        actualizado_por INT NOT NULL,
        fecha_creacion DATETIME2 NOT NULL
            CONSTRAINT DF_admisiones_evaluaciones_psicologia_fecha DEFAULT SYSDATETIME(),
        fecha_actualizacion DATETIME2 NOT NULL
            CONSTRAINT DF_admisiones_evaluaciones_psicologia_actualizacion DEFAULT SYSDATETIME(),
        CONSTRAINT UQ_admisiones_evaluaciones_psicologia_estudiante UNIQUE (estudiante_id),
        CONSTRAINT FK_admisiones_evaluaciones_psicologia_estudiante
            FOREIGN KEY (estudiante_id) REFERENCES dbo.admisiones_estudiantes(id) ON DELETE CASCADE,
        CONSTRAINT FK_admisiones_evaluaciones_psicologia_creado_por
            FOREIGN KEY (creado_por) REFERENCES dbo.usuarios(id),
        CONSTRAINT FK_admisiones_evaluaciones_psicologia_actualizado_por
            FOREIGN KEY (actualizado_por) REFERENCES dbo.usuarios(id)
    );
END
GO

/* ==========================================================
   NOTICIAS INSTITUCIONALES
   ========================================================== */

IF OBJECT_ID('dbo.noticias', 'U') IS NULL
BEGIN
    CREATE TABLE dbo.noticias (
        id INT IDENTITY(1,1) PRIMARY KEY,
        titulo NVARCHAR(180) NOT NULL,
        categoria NVARCHAR(80) NOT NULL,
        resumen NVARCHAR(500) NOT NULL,
        contenido NVARCHAR(MAX) NOT NULL,
        imagen_url NVARCHAR(500) NULL,
        imagenes_json NVARCHAR(MAX) NULL,
        fecha_publicacion DATE NOT NULL,
        publicado BIT NOT NULL CONSTRAINT DF_noticias_publicado DEFAULT 0,
        estado_autorizacion NVARCHAR(20) NOT NULL
            CONSTRAINT DF_noticias_estado_autorizacion DEFAULT 'borrador',
        creado_por INT NOT NULL,
        fecha_creacion DATETIME2 NOT NULL
            CONSTRAINT DF_noticias_fecha_creacion DEFAULT SYSDATETIME(),
        fecha_actualizacion DATETIME2 NOT NULL
            CONSTRAINT DF_noticias_fecha_actualizacion DEFAULT SYSDATETIME(),
        CONSTRAINT FK_noticias_creado_por FOREIGN KEY (creado_por)
            REFERENCES dbo.usuarios(id)
    );
END
GO

IF COL_LENGTH('dbo.noticias', 'imagenes_json') IS NULL
BEGIN
    ALTER TABLE dbo.noticias ADD imagenes_json NVARCHAR(MAX) NULL;
END
GO

IF COL_LENGTH('dbo.noticias', 'estado_autorizacion') IS NULL
BEGIN
    ALTER TABLE dbo.noticias ADD estado_autorizacion NVARCHAR(20) NULL;
END
GO

UPDATE dbo.noticias
SET estado_autorizacion = CASE WHEN publicado = 1 THEN 'aprobada' ELSE 'borrador' END
WHERE estado_autorizacion IS NULL;
GO

IF NOT EXISTS (
    SELECT 1 FROM sys.default_constraints
    WHERE parent_object_id = OBJECT_ID('dbo.noticias')
      AND name = 'DF_noticias_estado_autorizacion'
)
BEGIN
    ALTER TABLE dbo.noticias
    ADD CONSTRAINT DF_noticias_estado_autorizacion DEFAULT 'borrador' FOR estado_autorizacion;
END
GO

ALTER TABLE dbo.noticias ALTER COLUMN estado_autorizacion NVARCHAR(20) NOT NULL;
GO

IF NOT EXISTS (
    SELECT 1 FROM sys.check_constraints
    WHERE parent_object_id = OBJECT_ID('dbo.noticias')
      AND name = 'CK_noticias_estado_autorizacion'
)
BEGIN
    ALTER TABLE dbo.noticias
    ADD CONSTRAINT CK_noticias_estado_autorizacion
    CHECK (estado_autorizacion IN ('borrador', 'pendiente', 'aprobada', 'rechazada'));
END
GO

IF NOT EXISTS (
    SELECT 1 FROM sys.indexes
    WHERE object_id = OBJECT_ID('dbo.noticias')
      AND name = 'IX_noticias_publicadas_fecha'
)
BEGIN
    CREATE INDEX IX_noticias_publicadas_fecha
        ON dbo.noticias (publicado, fecha_publicacion DESC, id DESC);
END
GO

--============================================================================
-- 1. CREACIÓN DE TABLAS MAESTRAS (CATÁLOGOS)
-- ============================================================================
IF OBJECT_ID('dbo.Regionales', 'U') IS NULL
BEGIN
CREATE TABLE Regionales (
    Id INT IDENTITY(1,1) NOT NULL,
    Codigo VARCHAR(10) NOT NULL, -- Ej: '10'
    Nombre VARCHAR(100) NOT NULL, -- Ej: 'Santo Domingo II'
    CONSTRAINT PK_Regionales PRIMARY KEY (Id)
);
END
GO

IF OBJECT_ID('dbo.Distritos', 'U') IS NULL
BEGIN
CREATE TABLE Distritos (
    Id INT IDENTITY(1,1) NOT NULL,
    Fk_Regional INT NOT NULL,
    Codigo VARCHAR(10) NOT NULL, -- Ej: '01'
    Nombre VARCHAR(100) NOT NULL,
    CONSTRAINT PK_Distritos PRIMARY KEY (Id),
    CONSTRAINT FK_Distritos_Regionales FOREIGN KEY (Fk_Regional) REFERENCES Regionales(Id)
);
END
GO

IF OBJECT_ID('dbo.Centros_Educativos', 'U') IS NULL
BEGIN
CREATE TABLE Centros_Educativos (
    Id INT IDENTITY(1,1) NOT NULL,
    Fk_Distrito INT NOT NULL,
    CodigoMINERD VARCHAR(20) NOT NULL, -- Código oficial del centro
    Nombre VARCHAR(150) NOT NULL,      -- Ej: 'ISAJUBA'
    CONSTRAINT PK_Centros PRIMARY KEY (Id),
    CONSTRAINT FK_Centros_Distritos FOREIGN KEY (Fk_Distrito) REFERENCES Distritos(Id)
);
END
GO

IF OBJECT_ID('dbo.Niveles_Educativos', 'U') IS NULL
BEGIN
CREATE TABLE Niveles_Educativos (
    Id INT IDENTITY(1,1) NOT NULL,
    Nombre VARCHAR(50) NOT NULL, -- 'Inicial', 'Primario', 'Secundario'
    CONSTRAINT PK_Niveles PRIMARY KEY (Id)
);
END
GO

IF OBJECT_ID('dbo.Modalidades', 'U') IS NULL
BEGIN
CREATE TABLE Modalidades (
    Id INT IDENTITY(1,1) NOT NULL,
    Fk_Nivel INT NOT NULL,
    Nombre VARCHAR(100) NOT NULL, -- 'Académica/General', 'Técnico-Profesional', 'Artes', 'PREPARA'
    CONSTRAINT PK_Modalidades PRIMARY KEY (Id),
    CONSTRAINT FK_Modalidades_Niveles FOREIGN KEY (Fk_Nivel) REFERENCES Niveles_Educativos(Id)
);
END
GO

IF OBJECT_ID('dbo.Grados_Secciones', 'U') IS NULL
BEGIN
CREATE TABLE Grados_Secciones (
    Id INT IDENTITY(1,1) NOT NULL,
    Grado VARCHAR(30) NOT NULL,   -- Ej: '3er Grado', '4to Año'
    Seccion CHAR(2) NOT NULL,     -- Ej: 'A', 'B', 'C'
    CupoMaximo INT DEFAULT 35,
    CONSTRAINT PK_GradosSecciones PRIMARY KEY (Id)
);
END
GO

IF OBJECT_ID('dbo.Asignaturas', 'U') IS NULL
BEGIN
CREATE TABLE Asignaturas (
    Id INT IDENTITY(1,1) NOT NULL,
    Nombre VARCHAR(100) NOT NULL, -- Ej: 'Lengua Española', 'Matemáticas'
    CodigoAsignatura VARCHAR(20) NULL,
    CONSTRAINT PK_Asignaturas PRIMARY KEY (Id)
);
END
GO

IF COL_LENGTH('dbo.Regionales', 'Localidad') IS NULL
    ALTER TABLE dbo.Regionales ADD Localidad NVARCHAR(120) NULL;
GO

IF COL_LENGTH('dbo.Distritos', 'Localidad') IS NULL
    ALTER TABLE dbo.Distritos ADD Localidad NVARCHAR(120) NULL;
GO

IF COL_LENGTH('dbo.Centros_Educativos', 'NombreDirector') IS NULL
    ALTER TABLE dbo.Centros_Educativos ADD NombreDirector NVARCHAR(150) NULL;
GO
IF COL_LENGTH('dbo.Centros_Educativos', 'Telefono') IS NULL
    ALTER TABLE dbo.Centros_Educativos ADD Telefono NVARCHAR(30) NULL;
GO
IF COL_LENGTH('dbo.Centros_Educativos', 'Direccion') IS NULL
    ALTER TABLE dbo.Centros_Educativos ADD Direccion NVARCHAR(250) NULL;
GO
IF COL_LENGTH('dbo.Centros_Educativos', 'Correo') IS NULL
    ALTER TABLE dbo.Centros_Educativos ADD Correo NVARCHAR(254) NULL;
GO
IF COL_LENGTH('dbo.Centros_Educativos', 'ContactoDirector') IS NULL
    ALTER TABLE dbo.Centros_Educativos ADD ContactoDirector NVARCHAR(150) NULL;
GO
IF COL_LENGTH('dbo.Centros_Educativos', 'CodigoSIGERD') IS NULL
    ALTER TABLE dbo.Centros_Educativos ADD CodigoSIGERD NVARCHAR(30) NULL;
GO
IF COL_LENGTH('dbo.Centros_Educativos', 'Tanda') IS NULL
    ALTER TABLE dbo.Centros_Educativos ADD Tanda NVARCHAR(30) NULL;
GO
IF COL_LENGTH('dbo.Centros_Educativos', 'TandaOtra') IS NULL
    ALTER TABLE dbo.Centros_Educativos ADD TandaOtra NVARCHAR(100) NULL;
GO
IF COL_LENGTH('dbo.Centros_Educativos', 'Sector') IS NULL
    ALTER TABLE dbo.Centros_Educativos ADD Sector NVARCHAR(20) NULL;
GO
IF COL_LENGTH('dbo.Centros_Educativos', 'Zona') IS NULL
    ALTER TABLE dbo.Centros_Educativos ADD Zona NVARCHAR(20) NULL;
GO
IF COL_LENGTH('dbo.Centros_Educativos', 'ZonaOtra') IS NULL
    ALTER TABLE dbo.Centros_Educativos ADD ZonaOtra NVARCHAR(100) NULL;
GO

IF NOT EXISTS (SELECT 1 FROM sys.check_constraints WHERE name = 'CK_Centros_Educativos_Tanda')
BEGIN
    ALTER TABLE dbo.Centros_Educativos
    ADD CONSTRAINT CK_Centros_Educativos_Tanda CHECK (
        Tanda IS NULL OR Tanda IN ('JEE', 'Matutino', 'Vespertino', 'Nocturno', 'Sabatino', 'Dominical', 'Otro')
    );
END
GO

IF NOT EXISTS (SELECT 1 FROM sys.check_constraints WHERE name = 'CK_Centros_Educativos_TandaOtra')
BEGIN
    ALTER TABLE dbo.Centros_Educativos
    ADD CONSTRAINT CK_Centros_Educativos_TandaOtra CHECK (
        (Tanda = 'Otro' AND NULLIF(LTRIM(RTRIM(TandaOtra)), '') IS NOT NULL)
        OR (Tanda <> 'Otro' AND TandaOtra IS NULL)
        OR (Tanda IS NULL AND TandaOtra IS NULL)
    );
END
GO

IF NOT EXISTS (SELECT 1 FROM sys.check_constraints WHERE name = 'CK_Centros_Educativos_Sector')
BEGIN
    ALTER TABLE dbo.Centros_Educativos
    ADD CONSTRAINT CK_Centros_Educativos_Sector CHECK (
        Sector IS NULL OR Sector IN ('Publico', 'Privado', 'Semioficial')
    );
END
GO

IF NOT EXISTS (SELECT 1 FROM sys.check_constraints WHERE name = 'CK_Centros_Educativos_Zona')
BEGIN
    ALTER TABLE dbo.Centros_Educativos
    ADD CONSTRAINT CK_Centros_Educativos_Zona CHECK (
        Zona IS NULL OR Zona IN ('Rural', 'Urbana', 'Otra')
    );
END
GO

IF NOT EXISTS (SELECT 1 FROM sys.check_constraints WHERE name = 'CK_Centros_Educativos_ZonaOtra')
BEGIN
    ALTER TABLE dbo.Centros_Educativos
    ADD CONSTRAINT CK_Centros_Educativos_ZonaOtra CHECK (
        (Zona = 'Otra' AND NULLIF(LTRIM(RTRIM(ZonaOtra)), '') IS NOT NULL)
        OR (Zona <> 'Otra' AND ZonaOtra IS NULL)
        OR (Zona IS NULL AND ZonaOtra IS NULL)
    );
END
GO

IF COL_LENGTH('dbo.Centros_Educativos', 'Estado') IS NULL
BEGIN
    ALTER TABLE dbo.Centros_Educativos
    ADD Estado BIT NOT NULL
        CONSTRAINT DF_Centros_Educativos_Estado DEFAULT 1;
END
GO

IF COL_LENGTH('dbo.usuarios', 'Fk_Centro') IS NULL
BEGIN
    ALTER TABLE dbo.usuarios ADD Fk_Centro INT NULL;
END
GO

IF NOT EXISTS (
    SELECT 1 FROM sys.foreign_keys
    WHERE name = 'FK_usuarios_Centros_Educativos'
      AND parent_object_id = OBJECT_ID('dbo.usuarios')
)
BEGIN
    ALTER TABLE dbo.usuarios
    ADD CONSTRAINT FK_usuarios_Centros_Educativos
        FOREIGN KEY (Fk_Centro) REFERENCES dbo.Centros_Educativos(Id);
END
GO

IF NOT EXISTS (
    SELECT 1 FROM sys.indexes
    WHERE object_id = OBJECT_ID('dbo.Centros_Educativos')
      AND name = 'UX_Centros_Educativos_CodigoMINERD'
)
AND NOT EXISTS (
    SELECT CodigoMINERD
    FROM dbo.Centros_Educativos
    GROUP BY CodigoMINERD
    HAVING COUNT(*) > 1
)
BEGIN
    CREATE UNIQUE INDEX UX_Centros_Educativos_CodigoMINERD
        ON dbo.Centros_Educativos (CodigoMINERD);
END
GO

IF NOT EXISTS (
    SELECT 1 FROM sys.indexes
    WHERE object_id = OBJECT_ID('dbo.Regionales')
      AND name = 'UX_Regionales_Codigo'
)
AND NOT EXISTS (
    SELECT Codigo
    FROM dbo.Regionales
    GROUP BY Codigo
    HAVING COUNT(*) > 1
)
BEGIN
    CREATE UNIQUE INDEX UX_Regionales_Codigo ON dbo.Regionales (Codigo);
END
GO

IF NOT EXISTS (
    SELECT 1 FROM sys.indexes
    WHERE object_id = OBJECT_ID('dbo.Distritos')
      AND name = 'UX_Distritos_Regional_Codigo'
)
AND NOT EXISTS (
    SELECT Fk_Regional, Codigo
    FROM dbo.Distritos
    GROUP BY Fk_Regional, Codigo
    HAVING COUNT(*) > 1
)
BEGIN
    CREATE UNIQUE INDEX UX_Distritos_Regional_Codigo
        ON dbo.Distritos (Fk_Regional, Codigo);
END
GO

/* Los administradores son globales; las cuentas existentes se asignan al
   primer centro disponible y las nuevas cuentas requieren una asignación. */
UPDATE dbo.usuarios
SET Fk_Centro = NULL
WHERE rol = 'admin' AND Fk_Centro IS NOT NULL;
GO

UPDATE dbo.usuarios
SET Fk_Centro = (SELECT MIN(Id) FROM dbo.Centros_Educativos)
WHERE rol <> 'admin'
  AND Fk_Centro IS NULL
  AND EXISTS (SELECT 1 FROM dbo.Centros_Educativos);
GO

