document.addEventListener('DOMContentLoaded', () => {
    const form = document.getElementById('resetForm');
    const mensaje = document.getElementById('resetMensaje');
    const token = new URLSearchParams(window.location.search).get('token');

    if (!token) {
        mensaje.textContent = 'El enlace de recuperación no contiene un token válido.';
        form.querySelector('button').disabled = true;
        return;
    }

    form.addEventListener('submit', async (event) => {
        event.preventDefault();
        const password = document.getElementById('password').value;
        const confirmPassword = document.getElementById('confirmPassword').value;

        if (password !== confirmPassword) {
            mensaje.textContent = 'Las contraseñas no coinciden.';
            return;
        }

        mensaje.textContent = 'Guardando contraseña...';

        try {
            const response = await fetch('/api/auth/reset-password', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                credentials: 'include',
                body: JSON.stringify({ token, password })
            });

            const data = await response.json();
            mensaje.textContent = data.mensaje || 'Solicitud procesada.';

            if (response.ok && data.ok) {
                form.reset();
                setTimeout(() => { window.location.href = '/login'; }, 1200);
            }
        } catch (error) {
            console.error(error);
            mensaje.textContent = 'No se pudo restablecer la contraseña.';
        }
    });
});
