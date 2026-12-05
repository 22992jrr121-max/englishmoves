# Acceso solo con permiso, roles y panel de administración

## Objetivo
Que nadie pueda usar English Moves si tú no has dado de alta su correo, con dos roles (administradora y estudiante) y un panel dentro de la app para gestionar las altas sin pasar por Lovable.

## Situación actual (comprobada)
- Cualquiera puede registrarse con correo y contraseña o con Google.
- No existen roles ni panel de administración.
- Hay dos cuentas: la tuya (22992jrr121@gmail.com, confirmada) y otra sin confirmar que no es ninguna de las dos que me has dado.
- El catálogo de áreas de Trabajo donde cada persona elige la suya ya existe (hoy con Auditoría CRR3); no necesita cambios.

## Lo que verás

1. **Tu cuenta, administradora.** 22992jrr121@gmail.com queda como administradora y sigue pudiendo estudiar como hasta ahora.
2. **Panel «Administración»** (solo visible para ti, desde la pantalla «¿Qué vas a estudiar hoy?» y desde tu perfil):
   - Lista de personas autorizadas con nombre, correo, teléfono, fecha de alta y estado: «Pendiente de entrar» o «Activa» (con su último acceso).
   - Formulario para dar de alta: correo, nombre, teléfono y una nota opcional.
   - Editar nombre, teléfono y nota.
   - Quitar el acceso, con confirmación. Su progreso se conserva por si vuelves a darla de alta. No puedes quitarte a ti misma.
3. **Lucía, estudiante.** lucia22992@hotmail.com queda dada de alta como estudiante desde el principio, para que veas la app como una clienta.
4. **Primer acceso de una persona autorizada.** Entra en la app, elige «Crear cuenta» con su correo y pone su propia contraseña (o entra con Google con ese mismo correo). Tras confirmar el correo ya puede estudiar.
5. **Correo no autorizado.** Si alguien se registra o entra con un correo que no has dado de alta, solo ve una pantalla «Tu correo todavía no tiene acceso» con el botón de salir. No puede abrir lecciones, ni hablar con Emma, ni hacer llamadas.
6. **Pantalla de entrada.** Se añade el aviso «Acceso solo para correos autorizados» y la opción «He olvidado mi contraseña».

## Efecto sobre las cuentas existentes
- La segunda cuenta que existe hoy (sin confirmar) se queda sin acceso hasta que des de alta su correo en el panel.

## Lo que no entra en este paso
- El cobro mensual. Cuando decidas el precio, el siguiente paso sería conectar los pagos para que el alta se active al pagar; hasta entonces las altas las haces tú a mano.

## Detalles técnicos
- Migración:
  - Enum `app_role` (`admin`, `student`), tabla `user_roles` y función `has_role` (security definer, ejecución solo para `authenticated` y `service_role`), siguiendo el patrón estándar; los roles nunca van en `profiles`.
  - Tabla `allowed_emails` (`email` único en minúsculas, `full_name`, `phone`, `note`, `added_by`, fechas) con GRANT y RLS: solo administradoras leen y escriben. El teléfono vive aquí, no en `profiles`.
  - `handle_new_user` pasa a asignar el rol `student` cuando el correo está en `allowed_emails` y está verificado; un segundo trigger hace lo mismo al confirmarse el correo. Nunca se concede rol a un correo sin verificar.
  - Datos iniciales: rol `admin` para la cuenta 22992jrr121@gmail.com y fila de `allowed_emails` para ella y para lucia22992@hotmail.com.
- Acceso = tener rol `admin` o `student`:
  - `src/routes/_authenticated/route.tsx` consulta el rol y muestra la pantalla sin acceso en lugar del contenido.
  - Se exige también en el servidor, que es lo que protege el gasto: `/api/chat`, el relay de llamadas, y las funciones de `ai.functions.ts` y `daily.functions.ts` rechazan a quien no tenga rol.
- Panel: ruta `src/routes/_authenticated/admin.tsx` y funciones de servidor en `src/lib/admin.functions.ts` (listar, alta, edición, baja). Cada una verifica `has_role(admin)` con la sesión del usuario y solo después usa el cliente de administración para leer el estado de las cuentas y conceder o retirar el rol `student`. El alta de un correo que ya tiene cuenta verificada le concede el rol al momento.
- Reglas puras (normalizar correo, quién tiene acceso, no quitarse a una misma) en `src/lib/access.ts` con tests en `src/test/access.test.ts`.
- Pantalla `/reset-password` pública para la recuperación de contraseña.
- Actualizar `AGENTS.md` con las reglas de roles y acceso.

## Ideas opcionales
- Fecha de caducidad del acceso por persona (útil hasta que haya pago mensual automático).
- Ver en el panel el progreso de cada estudiante por espacio.
