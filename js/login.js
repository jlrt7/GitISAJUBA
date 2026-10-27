document.addEventListener('DOMContentLoaded', () => {
    const loginForm = document.getElementById('loginForm');
    const loginMensaje = document.getElementById('loginMensaje');

    if (!loginForm || !loginMensaje) return;

    loginForm.addEventListener('submit', async (event) => {
        event.preventDefault();

        const usuario = document.getElementById('usuario').value.trim();
        const password = document.getElementById('password').value;
        const remember = document.querySelector('input[name="remember"]')?.checked ?? false;

        loginMensaje.textContent = 'Iniciando sesión...';

        try {
            const response = await fetch('/api/auth/login', {
                method: 'POST',
                credentials: 'include',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ usuario, password, remember })
            });

            const data = await response.json();

            if (!response.ok) {
                loginMensaje.textContent =
                    data.mensaje || 'Error al iniciar sesión';
                return;
            }

            loginMensaje.textContent = 'Inicio de sesión correcto';

            setTimeout(() => {
                window.location.href = '/dashboard';
            }, 500);

        } catch (error) {
            console.error(error);
            loginMensaje.textContent =
                'No se pudo conectar con el servidor';
        }
    });
});
