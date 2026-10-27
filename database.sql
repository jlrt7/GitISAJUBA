USE [pruebas];
GO

/* ==========================================================
   USUARIOS Y ROLES ISJB
   Roles válidos:
   admin, director, empleado, tutores, estudiante,
   docente, coordinador_docente, registro_control_academico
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
        'registro_control_academico'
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
        'registro_control_academico'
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
