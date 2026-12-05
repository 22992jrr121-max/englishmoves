# Temario estático de Trabajo: Auditoría interna CRR3

## Objetivo
Sustituir el temario de Trabajo creado con IA por el paquete que has adjuntado, como primera área de un catálogo de áreas profesionales. Sin IA para crear ni corregir estas lecciones.

## Lo que verá el alumno

1. **Elegir área** la primera vez que entra en Trabajo: una pantalla con el catálogo. Hoy muestra una tarjeta, «Auditoría interna · CRR3», y queda preparada para las áreas que subas después. Se puede cambiar desde el perfil.
2. **Elegir nivel** (A1–C2) directamente, o hacer el diagnóstico orientativo del paquete: seis situaciones, una por nivel, en las que el alumno escribe, compara con lo que debe contener la respuesta y marca si le resultó fácil. Se sugiere el nivel más alto que maneja; no certifica nada.
3. **Seis unidades por nivel**, en el orden del paquete, con título, situación y minutos estimados.
4. **Dentro de cada unidad**, por pasos:
   - Caso y objetivo
   - Vocabulario (tarjetas con audio)
   - Lectura con pregunta
   - Escucha: se reproduce el diálogo con voz británica del dispositivo; el guion se oculta hasta responder
   - Frase: traducción español → inglés
   - Correo: redacción con rango de palabras y rúbrica
   - Conversación: dos turnos, de uno en uno; el segundo no aparece hasta completar el primero, con segundo intento tras ver el modelo
   - Lectura oficial: enlace a la fuente, tarea y aviso de comprobar la versión vigente
5. **Aviso de privacidad** en la unidad: casos ficticios, no escribir datos reales de clientes.

## Corrección (sin IA)
- Opción múltiple: automática.
- Lectura, escucha y frase: comparación local (ignora mayúsculas, puntuación, contracciones y espacios). Si no coincide, se muestra la respuesta modelo y el alumno indica si su respuesta era equivalente.
- Correo y conversación: el alumno escribe o dicta, ve la respuesta modelo y la rúbrica (claridad, inglés, terminología, criterio de auditoría), se autoevalúa y puede reintentar. Se guardan el primer intento y el segundo para ver el progreso.

## Progreso y nivel
- Una unidad queda completada al intentar lectura, escucha, frase, correo y los dos turnos de conversación. Repetir no penaliza.
- El vocabulario de cada unidad entra en el repaso de Trabajo; histórico y progreso siguen funcionando igual.
- Tras dos unidades completadas, la app pregunta si el nivel resulta adecuado y ofrece subir o bajar.
- Al completar las seis unidades de un nivel se muestra un resumen (términos dominados y fallos repetidos) y se abre el siguiente. Esto sustituye la regla provisional de 6 lecciones con 70 %.

## Lo que se retira
- La creación del temario de Trabajo con IA y la generación de lecciones con IA en ese espacio.
- La pregunta del puesto de trabajo en el registro; en su lugar se elige el área al entrar en Trabajo.
- Emma y las llamadas de Trabajo no cambian (siguen usando IA, como acordamos).

## Detalles técnicos
- Contenido en `src/content/work/auditoria-crr3/<LEVEL>.json` más `src/content/work/index.json` (catálogo de áreas y lista de unidades), cargado bajo demanda desde `src/lib/work.ts`, igual que Cotidiano.
- Reglas puras (unidad completada, sugerencia del diagnóstico, apertura de nivel, reevaluación tras dos unidades) en `src/lib/work-rules.ts` con tests en `src/test/work-rules.test.ts`.
- Progreso: una fila `units` por unidad (`block = work`, `topic` = id `CRR3-A1-01`…, `content` = estado con intentos por `exercise.id`); vocabulario como `learned_items`.
- Migración aditiva: columna `profiles.work_area` (texto, opcional). `work_topics` y `job_description` se dejan de usar y se marcan como obsoletas con un comentario; no se borran.
- `profiles.level_work` lo elige el alumno (no hay examen en este paquete), así que se mantiene editable por él.
- Rutas nuevas: `work.$id.tsx` (unidad) y `work-placement.tsx` (diagnóstico); `block.$block.index.tsx` deja de llamar a `generateWorkTopics`/`generateUnit` para Trabajo, y esas funciones se eliminan si nada más las usa. Se quita el campo de puesto de `onboarding.tsx`.
- Corrección con `checkLocal` existente; audio con `src/lib/speech.ts` en `en-GB`.
- Actualizar `AGENTS.md` con las reglas del paquete de Trabajo.

## Ideas opcionales
- Grabar audios MP3 de las escuchas, como en Cotidiano, en lugar de la voz del dispositivo.
- Examen de cambio de nivel para Trabajo si más adelante preparas uno.
