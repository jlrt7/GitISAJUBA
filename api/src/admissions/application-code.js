const RANDOM_CODE_PATTERN = /^ADM-[0-9A-HJKMNP-TV-Z]{4}(?:-[0-9A-HJKMNP-TV-Z]{4}){3}$/;
const LEGACY_CODE_PATTERN = /^ADM-\d{4}-[A-F0-9]{20}$/;

export function applicationCodePrefix(date = new Date()) {
    const parts = new Intl.DateTimeFormat('en-US', {
        timeZone: 'America/Santo_Domingo',
        year: 'numeric',
        month: 'short',
        day: '2-digit'
    }).formatToParts(date);
    const values = Object.fromEntries(parts.map(({ type, value }) => [type, value]));
    return `ADM-${values.year}-${values.month.toUpperCase()}-${values.day}`;
}

export function createApplicationCode(prefix, sequence) {
    if (!Number.isInteger(sequence) || sequence < 1) {
        throw new TypeError('El consecutivo del código de admisión debe ser un entero positivo.');
    }
    return `${prefix}-${String(sequence).padStart(2, '0')}`;
}

export function normalizeApplicationCode(value) {
    if (typeof value !== 'string') return '';
    const code = value.trim().toUpperCase();
    const compact = code.replace(/[\s-]/g, '');
    if (/^ADM[0-9A-HJKMNP-TV-Z]{16}$/.test(compact)) {
        return `ADM-${compact.slice(3).match(/.{4}/g).join('-')}`;
    }
    const dateCode = /^ADM(\d{4})(JAN|FEB|MAR|APR|MAY|JUN|JUL|AUG|SEP|OCT|NOV|DEC)(\d{2})(\d{2,})$/.exec(compact);

    if (dateCode) {
        return `ADM-${dateCode[1]}-${dateCode[2]}-${dateCode[3]}-${dateCode[4]}`;
    }

    return code;
}

export function isValidApplicationCode(value) {
    if (RANDOM_CODE_PATTERN.test(value) || LEGACY_CODE_PATTERN.test(value)) return true;
    const match = /^ADM-(\d{4})-(JAN|FEB|MAR|APR|MAY|JUN|JUL|AUG|SEP|OCT|NOV|DEC)-(\d{2})-(\d{2,})$/.exec(value);
    if (!match) return false;
    return Number(match[3]) >= 1 && Number(match[3]) <= 31 && Number(match[4]) >= 1;
}
