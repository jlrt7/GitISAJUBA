import nodemailer from 'nodemailer';

const CONTACT_SUBJECTS = {
    informacion: 'Solicitud de información',
    admisiones: 'Admisiones',
    academica: 'Información académica',
    administrativa: 'Información administrativa',
    otro: 'Otro'
};

function createEmailTransport() {
    if (!process.env.SMTP_HOST || !process.env.SMTP_USER || !process.env.SMTP_PASSWORD) {
        return null;
    }

    return nodemailer.createTransport({
        host: process.env.SMTP_HOST,
        port: Number(process.env.SMTP_PORT || 587),
        secure: String(process.env.SMTP_SECURE).toLowerCase() === 'true',
        auth: {
            user: process.env.SMTP_USER,
            pass: process.env.SMTP_PASSWORD
        },
        connectionTimeout: 10000,
        socketTimeout: 15000
    });
}

export async function enviarContacto(req, res) {
    const body = req.body && typeof req.body === 'object' ? req.body : {};
    if (typeof body.website === 'string' && body.website.trim()) {
        return res.json({ ok: true, mensaje: 'Tu mensaje ha sido enviado correctamente.' });
    }

    const nombre = typeof body.nombre === 'string' ? body.nombre.trim() : '';
    const correo = typeof body.correo === 'string' ? body.correo.trim() : '';
    const telefono = typeof body.telefono === 'string' ? body.telefono.trim() : '';
    const asunto = typeof body.asunto === 'string' ? body.asunto : '';
    const mensaje = typeof body.mensaje === 'string' ? body.mensaje.trim() : '';

    if (
        !nombre || nombre.length > 120 ||
        !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(correo) || correo.length > 254 ||
        telefono.length > 40 ||
        !Object.hasOwn(CONTACT_SUBJECTS, asunto) ||
        !mensaje || mensaje.length > 5000
    ) {
        return res.status(400).json({
            ok: false,
            mensaje: 'Revisa los datos: completa nombre, correo, asunto y mensaje válidos.'
        });
    }

    const transport = createEmailTransport();
    if (!transport) {
        return res.status(503).json({
            ok: false,
            mensaje: 'El servicio de correo no está disponible. Inténtalo más tarde o comunícate por teléfono.'
        });
    }

    try {
        await transport.sendMail({
            from: process.env.SMTP_FROM || process.env.SMTP_USER,
            to: process.env.CONTACT_TO || 'info@isajuba.edu.do',
            replyTo: correo,
            subject: `[Contacto web] ${CONTACT_SUBJECTS[asunto]}`,
            text: [
                `Nombre: ${nombre}`,
                `Correo: ${correo}`,
                `Teléfono: ${telefono || 'No indicado'}`,
                `Asunto: ${CONTACT_SUBJECTS[asunto]}`,
                '',
                'Mensaje:',
                mensaje
            ].join('\n')
        });
    } catch (error) {
        console.error('No se pudo enviar el mensaje del formulario de contacto:', error);
        return res.status(502).json({
            ok: false,
            mensaje: 'No pudimos enviar tu mensaje en este momento. Inténtalo más tarde o comunícate por teléfono.'
        });
    }

    return res.json({ ok: true, mensaje: 'Tu mensaje ha sido enviado correctamente.' });
}
