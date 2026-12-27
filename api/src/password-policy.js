export function validatePassword(password) {
    if (typeof password !== 'string' || password.length < 8) {
        return 'La contraseña debe tener al menos 8 caracteres';
    }
    if (!/\p{Lu}/u.test(password)) {
        return 'La contraseña debe incluir al menos una letra mayúscula';
    }
    if (!/\p{Ll}/u.test(password)) {
        return 'La contraseña debe incluir al menos una letra minúscula';
    }
    if (!/\p{N}/u.test(password)) {
        return 'La contraseña debe incluir al menos un número';
    }
    if (/['";#]|--|\/\*|\*\//u.test(password)) {
        return 'La contraseña no puede incluir comillas, punto y coma, # ni secuencias de comentarios SQL (--, /* o */)';
    }
    if (!/[^\p{L}\p{N}\s]/u.test(password)) {
        return 'La contraseña debe incluir al menos un carácter especial';
    }
    return null;
}
