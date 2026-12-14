# Integraciones

## 2026-12-14 - Correo de invitaciones

El propietario confirma cada envío desde la empresa activa. `send-access` usa `SUPABASE_URL`, `SUPABASE_ANON_KEY`, `SUPABASE_SERVICE_ROLE_KEY`, `RESEND_API_KEY` y `RESEND_FROM` en el servidor. El remitente debe estar habilitado. Desactivar el seguimiento de enlaces en los mensajes de acceso. La entrega manual privada sigue disponible solo en Equipo.

[Envío de correo de Resend](https://resend.com/docs/api-reference/emails/send-email) y [alta administrativa de Supabase](https://supabase.com/docs/reference/javascript/auth-admin-createuser). El proveedor puede aceptar el mensaje sin que llegue al buzón. No guardar enlaces en registros. Ver [[09_API_y_Webhooks]].

## 2026-12-14 - Alta interna por enlace

El servidor llama a [Supabase Auth Admin](https://supabase.com/docs/reference/javascript/auth-admin-createuser) con `SUPABASE_URL` y `SUPABASE_SERVICE_ROLE_KEY` del entorno de la función. El usuario ingresa con su identificador habitual. Confirmar el alias interno no acredita la titularidad del correo de contacto. El propietario comprueba el destinatario antes de entregar el enlace por un canal privado. Este flujo no usa Resend ni requiere compartir contraseñas.

[Supabase Auth](https://github.com/supabase/auth/blob/master/internal/api/admin.go) puede completar `app_metadata` después de insertar al usuario. El disparador de [[08_Base_de_Datos]] controla la prueba de servidor al cierre de la transacción. Ver [[09_API_y_Webhooks]].

## 2026-12-14 - Proyectos de Supabase

El destino elegido es [SC-Gestion](https://supabase.com/dashboard/project/qawfzhkljxietwxgnchs) de la organización `zesldbfvrmerqcwruzan`. La conexión efectiva se determina con `SUPABASE_URL` en la aplicación publicada. Hasta el corte, Resend para el ERP actual corresponde al proyecto original. Una clave de base de datos no sirve para enviar correos. Los secretos se cargan de forma privada por proyecto. Ver [[13_Deploy_Infraestructura]].

## 2026-12-14 - Correo de SC Gestión

El frontend publicado y el conector de Supabase identifican el proyecto `sc-crm-comercial` en la organización `Sc Soluciones Conectadas`. Ir a [Edge Functions → Secrets](https://supabase.com/dashboard/project/rcvzfzuisnactwepvcup/functions/secrets) desde una cuenta con acceso a [la organización original](https://supabase.com/dashboard/org/sdhtlrjzecvdabajxgyt). Una cuenta de GitHub con una organización nueva puede necesitar una invitación al equipo original. No crear un segundo backend para cargar una clave.

En Configuración → Integraciones el modal muestra la referencia del proyecto activo. `connection_status` comprueba que existan `RESEND_API_KEY` y `RESEND_FROM`. `RESEND_REPLY_TO` es opcional. La validez de la clave, el dominio de envío y la entrega requieren comprobaciones independientes. No se envían mensajes al verificar las variables.

## Fotos de empleados · 2026-12-14

Supabase Storage usa el contenedor privado `staff-portraits` y el cliente autenticado del ERP. El navegador prepara una miniatura JPEG cuadrada de hasta 320 píxeles. Las rutas se agrupan por empresa y los enlaces firmados duran 30 minutos. Se usa una nueva ruta al reemplazar la imagen. La eliminación se intenta una vez guardado el cambio de ficha. Si falla, verificar objetos sin referencia en un entorno autorizado. La foto del perfil de usuario sigue en `profile-avatars`. No se requieren secretos nuevos en el frontend.

## Supabase

- Auth: login por email interno derivado del nombre de usuario.
- Database: PostgreSQL con RLS.
- Storage: buckets privados `organization-documents`, `profile-avatars` y `generated-pdfs`.
- Realtime: refresco de entidades filtradas por `organization_id`.
- Edge Functions: `ai-agent` y `communications` con JWT; `chatgpt-oauth` valida manualmente las acciones autenticadas y deja público solo el callback protegido por OAuth.
- `pg_cron`: evaluación diaria de tareas vencidas y creación deduplicada de avisos internos.

Usuarios iniciales aprovisionados:

- `mbetancourt`: `owner`.
- `areyes`: `commercial`.
- `orojas`: `commercial`.

Las contraseñas no se documentan. `mbetancourt` y `orojas` completaron el cambio inicial; `areyes` lo mantiene pendiente.

MFA TOTP usa las APIs nativas de Supabase Auth. Si una sesión pasa de `aal1` a `aal2`, el portal exige el código antes de cargar datos. El Centro de seguridad permite enrolar, verificar y retirar el factor, además de cerrar las demás sesiones.

La recuperación usa `account-recovery` porque los emails Auth terminan en `@crm.sc.local`. En la revisión de diciembre, el envío por Resend requiere que el correo de contacto actual coincida con el correo verificado por el usuario. La clave del servidor genera el enlace para la identidad Auth interna. Consultar [[09_API_y_Webhooks]] antes de habilitar los envíos.

```env
RECOVERY_HASH_SECRET=
```

Este secreto debe ser aleatorio y permanecer únicamente en Supabase Secrets. También se requieren las variables de Resend documentadas más abajo.

Las fotos admiten JPEG, PNG o WebP de hasta 2 MB, se guardan bajo `{user_id}/archivo` y se entregan con URLs firmadas. La membresía determina quién puede ver o administrar esos archivos.

Variables administrativas:

```env
SUPABASE_URL=
SUPABASE_SERVICE_ROLE_KEY=
```

## ChatGPT

La conexión usa Sign in with ChatGPT, Authorization Code con PKCE y OIDC. La cuenta queda asociada a la empresa activa. Variables privadas:

```env
CHATGPT_CLIENT_ID=
CHATGPT_CLIENT_SECRET=
CHATGPT_TOKEN_AUTH_METHOD=none
CHATGPT_REDIRECT_URI=https://rcvzfzuisnactwepvcup.supabase.co/functions/v1/chatgpt-oauth/callback
CHATGPT_TOKEN_ENCRYPTION_KEY=
CHATGPT_AGENT_HOST_ID=
ALLOWED_ORIGINS=https://erp.scsolucionesconectadas.com.ar
```

Los tokens de acceso, renovación e identidad se cifran antes de guardarse y nunca se devuelven al navegador. Se puede conectar, reconectar, cambiar de cuenta, actualizar modelos o desconectar. No hay acciones destructivas automáticas y cada ejecución queda registrada. La conexión productiva depende de que OpenAI apruebe a SC como aplicación alojada y entregue su `client_id`.

## Resend

La función `communications` entrega correos preparados desde el portal. Valida permiso, destinatarios, frecuencia e idempotencia; los adjuntos se obtienen desde Storage privado.

```env
RESEND_API_KEY=
RESEND_FROM=
RESEND_REPLY_TO=
```

No hay envíos hasta configurar un remitente verificado y realizar una prueba controlada.
