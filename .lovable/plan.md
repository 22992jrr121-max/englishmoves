# Corregir el sonido y el tutor de dudas en móvil

## Objetivo
Escuchar la pronunciación al pulsar el icono y poder preguntar y cerrar el tutor sin salir de English Moves.

## Lo comprobado
- La pronunciación utiliza la voz gratuita del dispositivo. El botón espera a cargar las voces antes de iniciar el sonido y no muestra un aviso cuando falla.
- El reproductor de textos de General utiliza otra implementación de voz, distinta del botón de pronunciación.
- El tutor tiene una altura de pantalla completa. Su cabecera y su zona de escritura no están protegidas contra el encogimiento, y la cabecera no contempla el espacio superior reservado del teléfono.
- Al llegar mensajes, el tutor usa un desplazamiento automático que puede afectar también a la página.

Estos son puntos que pueden contribuir a los problemas; la causa exacta del silencio y del cierre inaccesible queda pendiente de reproducción.

## Cambios previstos
### 1. Sonido
- Revisar el inicio de la voz para mantenerlo ligado al toque del alumno, incluso si el dispositivo todavía no ha cargado su lista de voces.
- Gestionar cancelación, finalización y errores, evitando que el icono indique reproducción cuando no ha comenzado.
- Mostrar un aviso comprensible si el navegador no permite reproducir, con posibilidad de reintentar.
- Aplicar la solución tanto a los iconos de pronunciación como al reproductor de textos, conservando el acento británico donde corresponde y las escuchas disponibles.
- Comprobar también los audios grabados de Cotidiano para distinguir un fallo de voz del dispositivo de un archivo que no se carga.
- Mantener el sonido gratuito, sin añadir llamadas a IA.

### 2. Tutor de dudas
- Ajustar el panel al espacio visible del móvil, también al abrir el teclado y al girar el teléfono.
- Mantener siempre visible una cabecera con un botón de cierre fácil de pulsar y respetar los espacios reservados superior e inferior del teléfono.
- Permitir desplazarse por las respuestas dentro del panel, sin empujar el botón de cierre fuera de la pantalla ni desplazar la página de ejercicios.
- Mantener accesible la escritura y permitir cerrar aunque la respuesta esté llegando.
- Utilizar el panel accesible existente de la aplicación, con control del foco y cierre alternativo al tocar fuera cuando haya espacio disponible.
- Conservar las respuestas por espacio y el guardado en la libreta; no cambiar Emma, los ejercicios ni los permisos.

## Verificación
- Reproducir el flujo con una cuenta autorizada: abrir un ejercicio, pulsar sonido, abrir Dudas, enviar una pregunta, leer la respuesta, cerrar y seguir estudiando.
- Revisar los tres espacios en móvil, empezando por 393 × 602, además de una pantalla más estrecha, orientación horizontal y escritorio.
- Añadir y ejecutar pruebas del inicio, fallo y cancelación de voz, así como de la apertura y cierre del tutor después de recibir una respuesta.
- La simulación en ordenador puede comprobar el comportamiento y la posición de los controles, pero no demostrar que un teléfono real emite sonido. La escucha final se confirmará en el móvil de Jessica tras actualizar la versión publicada.

## Detalles técnicos
Cambios centrados en `src/lib/speech.ts`, `src/components/audio.tsx`, el reproductor de `src/components/course.tsx` y `src/components/TutorFab.tsx`. Usar controles del sistema de diseño, alturas limitadas al área visible y desplazamiento interno. No añadir servicios de audio, cambios de datos ni almacenamiento sin conexión.
