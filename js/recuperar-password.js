document.addEventListener('DOMContentLoaded', () => {
    const form = document.getElementById('forgotForm');
    const mensaje = document.getElementById('forgotMensaje');

    form.addEventListener('submit', async (event) => {
        event.preventDefault();
        mensaje.textContent = 'Procesando solicitud...';

        try {
            const response = await fetch('/api/auth/forgot-password', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                credentials: 'include',
                body: JSON.stringify({ correo: document.getElementById('correo').value.trim() })
            });

            const data = await response.json();
            mensaje.textContent = data.mensaje || 'Solicitud procesada.';
        } catch (error) {
            console.error(error);
            mensaje.textContent = 'No se pudo procesar la solicitud.';
        }
    });
});
