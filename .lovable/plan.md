# Menos IA + Inglés Cotidiano con tu paquete «Vida cotidiana»

## Qué he revisado
- El ZIP trae 36 unidades (6 por nivel, de A1 a C2), cada una con 3 situaciones (Viajes, Trabajo, Vida diaria), 108 audios de práctica, una prueba de nivel con 6 bloques y 12 exámenes (2 por nivel) con 30 audios.
- Hoy Inglés Cotidiano son 8 títulos sueltos y la IA redacta cada lección al abrirla. El audio y el micrófono también pasan por la IA, y las traducciones y respuestas abiertas las corrige la IA.
- Trabajo sigue creando su temario y sus lecciones con IA. Todavía no hay paquete para ese espacio.

## Parte 1 · Lo que concluimos sobre la IA

| Dónde | Antes | Después |
|---|---|---|
| Emma (chat) | IA | IA (se mantiene) |
| Llamadas de Speaking | IA | IA (se mantiene) |
| Escuchar pronunciación | IA | Voz del propio móvil u ordenador, gratis, eligiendo la mejor voz inglesa disponible |
| Micrófono (leer en voz alta) | IA | Reconocimiento de voz del navegador, gratis; si el dispositivo no lo tiene, se ofrece escribir la frase |
| Corrección de ejercicios y traducciones | IA | Comparación de texto en la app (ignora mayúsculas, signos, espacios y contracciones) y muestra la respuesta modelo |
| Lecciones de Cotidiano | IA | Tu paquete, fijo |
| Lecciones de General | Fijo | Fijo (sin cambios) |
| Redacción y conversación del examen de Cotidiano | — | IA (tu elección: resultado inmediato) |
| Temario y lecciones de Trabajo | IA | Sigue igual por ahora; pasará a catálogo fijo por áreas profesionales cuando tengamos ese paquete |

No se usa clave propia de OpenAI: seguimos con la IA integrada de Lovable.

## Parte 2 · Inglés Cotidiano con tu paquete

1. **Catálogo.** Al entrar en Cotidiano se ven las 6 unidades del nivel del alumno, en cualquier orden, con su objetivo, la situación sugerida y el estado (nueva, en curso, completada). Desaparecen los 8 temas antiguos y la casilla «¿Otra situación?».
2. **Preferencia de contexto.** Variado, Trabajo, Viajes o Compras y vida diaria. Se puede cambiar cuando se quiera y solo cambia la situación que se sugiere primero.
3. **Unidad.** Botones para cambiar entre las 3 situaciones y seis pasos: lectura, escucha (con tu audio grabado y transcripción de apoyo), lengua en contexto, escritura (borrador, modelo y lista de comprobación), conversación (dos turnos, modelo y lista) y revisión. El avance se guarda por situación; la unidad queda completada al terminar una.
4. **Prueba de nivel de Cotidiano.** La primera vez que se entra en Cotidiano: empieza en B1, sube o baja según lectura y escucha, y fija el nivel de este espacio. Se puede dejar a medias y retomar. El test de 10 preguntas sigue para General y Trabajo.
5. **Examen de nivel.** Dos textos, dos audios, 12 preguntas, una redacción y una conversación. Lectura y escucha se corrigen con la clave; redacción y conversación las puntúa la IA con la rúbrica del paquete. Aprueba con 70 % en total y al menos 50 % en cada destreza. Al aprobar se abre el siguiente nivel; en C2 se registra el cierre. Si no aprueba, el siguiente intento usa la otra forma del examen.
6. **Repaso, libreta, progreso e histórico de Cotidiano** siguen funcionando: las expresiones de «lengua en contexto» alimentan el repaso de este espacio.
7. **Lecciones antiguas de Cotidiano** creadas con IA se conservan en el histórico de quien ya las tenga.

## Decisiones que tomo salvo que digas otra cosa
- En la prueba de nivel, la redacción y la conversación no se piden (así no gasta IA); el nivel sale de lectura y escucha.
- La regla provisional «6 lecciones con media de 70 %» deja de aplicarse en Cotidiano: se sube solo con el examen. En Trabajo se mantiene.
- El nivel de Cotidiano deja de poder cambiarse a mano desde el perfil; lo fijan la prueba de nivel y el examen.
- El examen de Cotidiano está disponible desde el principio, sin exigir un número de unidades.

## Orden de trabajo
1. Audio y micrófono gratuitos y corrección local en toda la app.
2. Catálogo y unidad de Cotidiano, empezando por «Cambiar una reserva» (A2) y después las 36.
3. Progreso por situación y preferencia de contexto.
4. Prueba de nivel de Cotidiano.
5. Exámenes y subida de nivel.
6. Comprobación en la app con una cuenta de prueba: catálogo por nivel, cambio de situación, progreso guardado, examen aprobado y suspendido.

## Detalles técnicos
- Práctica: `contenido/practica-*.json` a `src/content/daily/`, cargados por nivel bajo demanda con un `src/lib/daily.ts` análogo a `course.ts`. Los 108 WAV se convierten a MP3 y se suben como assets (CDN), con un mapa `id de audio → URL`.
- Evaluación: `ubicacion.privado.json` y `examenes.privado.json` solo en servidor (importados desde módulos `.server.ts`); las funciones de servidor entregan enunciados sin `answer`, `why`, `model` ni `transcript`. Los 30 audios de evaluación van a un bucket privado y se sirven con URL firmada por intento.
- Reglas (`planPlacement`, `promotionDecision`, cortes 70/50) portadas de `herramientas/reglas-evaluacion.mjs` a `src/lib/learning.ts` con tests en `src/test/learning.test.ts`.
- Datos: progreso en `units` (`block = daily`, `topic` = id de unidad, `content` = estado por variante). Migración aditiva: `profiles.daily_context`, tabla `daily_attempts` (tipo, nivel, forma, versión, estado, respuestas, notas por destreza; un intento en curso por tipo y nivel) con RLS de solo lectura para el alumno; escritura de resultados y cambio de `level_daily` solo desde funciones de servidor, con protección contra doble envío. Se bloquea la edición directa de `level_daily` por el alumno.
- IA: una única llamada por examen (`gradeDailyExam` en `ai.server.ts`) que devuelve 4 criterios de 0 a 4 para escritura y para conversación; la conversación se responde por escrito o dictada con el reconocimiento de voz del navegador.
- Audio: `ListenButton` pasa a `speechSynthesis` con selección de voz inglesa de mayor calidad; `MicButton` a Web Speech; se retiran `speak`, `transcribe`, `correctAnswer` y `generateUnit` para `daily`. `generateUnit` y `generateWorkTopics` se mantienen solo para Trabajo.

## Pendiente fuera de este plan
- Paquete de Trabajo por áreas profesionales, para dejar ese espacio también sin IA.
