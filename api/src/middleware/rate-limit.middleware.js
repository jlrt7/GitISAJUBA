export function createRateLimiter({ limit, windowMs, mensaje }) {
    const requestsByIp = new Map();

    return (req, res, next) => {
        const now = Date.now();
        const key = req.ip || req.socket.remoteAddress || 'unknown';
        const current = requestsByIp.get(key);
        if (!current && requestsByIp.size >= 10000) {
            for (const [ip, entry] of requestsByIp) {
                if (entry.expiresAt <= now) requestsByIp.delete(ip);
            }
            if (requestsByIp.size >= 10000) {
                return res.status(503).json({
                    ok: false,
                    mensaje: 'El servicio de consulta está temporalmente ocupado. Inténtalo más tarde.'
                });
            }
        }
        const bucket = current && current.expiresAt > now
            ? current
            : { count: 0, expiresAt: now + windowMs };

        bucket.count += 1;
        requestsByIp.set(key, bucket);

        if (bucket.count > limit) {
            res.setHeader('Retry-After', String(Math.ceil((bucket.expiresAt - now) / 1000)));
            return res.status(429).json({ ok: false, mensaje });
        }

        return next();
    };
}
