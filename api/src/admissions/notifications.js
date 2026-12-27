import nodemailer from 'nodemailer';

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

function statusUrl(codigo) {
    const baseUrl = process.env.APP_URL || 'http://localhost:3000';
    return `${baseUrl.replace(/\/+$/, '')}/paginas/estado-admision.html?codigo=${encodeURIComponent(codigo)}`;
}

async function notifyByEmail({ correo, codigo, estado, mensaje }) {
    const transport = createEmailTransport();
    if (!transport) {
        return { canal: 'correo', estado: 'no_configurado' };
    }

    await transport.sendMail({
        from: process.env.SMTP_FROM || process.env.SMTP_USER,
        to: correo,
        subject: `Actualización de admisión ${codigo}`,
        text: [
            `Folio de admisión: ${codigo}`,
            `Estado: ${estado}`,
            mensaje,
            `Consulta tu proceso: ${statusUrl(codigo)}`
        ].join('\n\n')
    });

    return { canal: 'correo', estado: 'enviado' };
}

async function notifyByWhatsApp({ whatsapp, codigo, estado, mensaje }) {
    const {
        WHATSAPP_ACCESS_TOKEN,
        WHATSAPP_PHONE_NUMBER_ID,
        WHATSAPP_API_VERSION,
        WHATSAPP_TEMPLATE_NAME
    } = process.env;

    if (
        !WHATSAPP_ACCESS_TOKEN ||
        !WHATSAPP_PHONE_NUMBER_ID ||
        !WHATSAPP_API_VERSION ||
        !WHATSAPP_TEMPLATE_NAME
    ) {
        return { canal: 'whatsapp', estado: 'no_configurado' };
    }

    const response = await fetch(
        `https://graph.facebook.com/${encodeURIComponent(WHATSAPP_API_VERSION)}/${encodeURIComponent(WHATSAPP_PHONE_NUMBER_ID)}/messages`,
        {
            method: 'POST',
            headers: {
                Authorization: `Bearer ${WHATSAPP_ACCESS_TOKEN}`,
                'Content-Type': 'application/json'
            },
            body: JSON.stringify({
                messaging_product: 'whatsapp',
                to: whatsapp.replace(/^\+/, ''),
                type: 'template',
                template: {
                    name: WHATSAPP_TEMPLATE_NAME,
                    language: { code: process.env.WHATSAPP_TEMPLATE_LANGUAGE || 'es' },
                    components: [{
                        type: 'body',
                        parameters: [
                            { type: 'text', text: codigo },
                            { type: 'text', text: estado },
                            { type: 'text', text: mensaje },
                            { type: 'text', text: statusUrl(codigo) }
                        ]
                    }]
                }
            }),
            signal: AbortSignal.timeout(10000)
        }
    );

    if (!response.ok) {
        throw new Error(`Meta WhatsApp devolvió HTTP ${response.status}`);
    }

    return { canal: 'whatsapp', estado: 'enviado' };
}

export async function notificarActualizacionAdmision(datos) {
    const results = await Promise.all([
        ['correo', () => notifyByEmail(datos)],
        ['whatsapp', () => notifyByWhatsApp(datos)]
    ].map(async ([canal, send]) => {
        try {
            return await send();
        } catch (error) {
            console.error(`No se pudo enviar la notificación de admisión por ${canal}:`, error);
            return { canal, estado: 'fallido' };
        }
    }));

    return results;
}
