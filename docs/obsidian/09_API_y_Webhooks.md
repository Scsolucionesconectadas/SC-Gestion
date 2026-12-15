# API y Webhooks

## 2026-12-14 - Bloque 15

RPC disponibles para authenticated, limitadas por private.sc_operator_home(). Sin webhooks de pago.

- `sc_saas_summary(as_of)` devuelve las condiciones al cierre, apertura del mes, costo, cobros y bajas por empresa con actividad.
- `sc_saas_history(target, before_rev)` devuelve hasta 50 movimientos de revisión estrictamente inferior al cursor. El primer cursor es la revisión del corte más uno.
- `sc_saas_apply(target, expected_revision, request_id, on_day, operation, params)` devuelve la revisión. trial recibe plan, seats, fee, currency y days. activate, renew y retry exigen confirm, fee y currency coincidentes. fail usa objeto vacío. support usa minutes y hourly. cancel requiere confirm.
- Ante respuesta perdida, repetir exactamente la solicitud y su UUID. 40001 requiere consultar el corte de nuevo. 23514 indica condiciones inválidas y 42501 falta de acceso. No mostrar trazas. Ver [[26_Simulacion_comercial_SC]].

## 2026-12-14 - Bloque 14.5 a 14.7

La RPC `decide_record_file(team uuid, note uuid, decision text)` requiere sesión y permisos sobre el expediente. Acepta `approved`, `rejected` o `revoke` y devuelve void. Ante un conflicto de decisión, actualizar el expediente antes de volver a actuar. El portal recibe únicamente el logo y color permitidos por la configuración de marca junto a los datos del cliente habilitado. Las notas internas y archivos de revisión no se envían al portal.

## 2026-12-14 - Bloque 14.4

- `communications` conserva la operación de envío por identificador de correo y JWT del remitente. Para mensajes de propuestas con adjuntos se verifica autor, estado en cola, versión, actualización y pertenencia de cada PDF a la empresa, versión y mensaje. La cuenta requiere permiso de comunicación y lectura de presupuesto y CRM para recuperar el archivo.
- Una discrepancia de versión devuelve HTTP 409. Una ruta incorrecta o PDF inválido se rechaza antes de llamar al proveedor. Máximo tres archivos y 10 MB entre todos. Las facturas conservan su depósito original.
- Los borradores y las descargas en el navegador no disparan correo. Si la respuesta del proveedor es incierta, revisar Comunicaciones antes de reintentar. La función conserva la clave de idempotencia por identificador del mensaje. Ver [[24_Historial_comercial]].

## 2026-12-14 - Bloque 14.3

- `share_ticket_reply(company, ticket, expected_revision, body)` delega en el registro de respuesta con control de revisión y señala únicamente ese mensaje para el portal dentro de la misma transacción. Revisar el estado ante un conflicto antes de reintentar.
- `client_portal()` incluye en cada ticket las últimas 20 respuestas compartidas como `replies`. Respeta cuenta, segundo factor y alcance. El portal recibe texto y fecha, sin nombres de integrantes, notas de equipo ni rutas de archivo.
- El cliente autenticado consulta `work_entries` en páginas de 100 por empresa y registro. La carga privada precede al alta del registro. Un corte puede dejar un objeto sin vínculo. Los avisos internos de mención no incluyen el texto ni el archivo. No se envían correos por estas acciones.

## 2026-12-14 - Bloque 14.2

`attach_task_file(p_org, p_task, p_file, p_title, p_mime, p_bytes)` es una RPC para una sesión autenticada. Opera con permisos del solicitante. Genera la ruta de empresa a partir del identificador del archivo y escribe el documento y el vínculo en una transacción. Devuelve el UUID del documento. La carga de Storage es independiente y anterior.

El cliente enlaza y desvincula mediante `task_documents`. La consulta lleva organización y tarea. La lectura de binarios usa la biblioteca privada existente. Ante un fallo ambiguo verificar la operación en el servidor antes de repetirla. La RPC valida metadatos y no inspecciona los bytes del objeto.

## 2026-12-14 - Bloque 13

`POST /rest/v1/rpc/company_insight` requiere sesión autenticada. Ejemplo de parámetros para un informe de 30 días en su primera página.

```json
{"org":"00000000-0000-0000-0000-000000000001","subject":"billing","op":"report","span":30,"idx":0}
```

- `subject` admite `today`, `follow`, `tasks`, `clients`, `quotes`, `billing`, `agenda`, `orders` y `stock`. Se exige acceso a la fuente. `help` solo admite el período general. `report`, `history`, `preview` y `save` requieren además `reports.view`.
- `span` acepta 0, 7, 30 o 90. `idx` va de 0 a 199 con seis filas por página. El resultado trae `day`, `total`, `previous`, `undated`, `money`, `rows`, `rule` y `effect`. `history` devuelve hasta 20 eventos del actor para esa empresa y tema.
- Solo propietarios pueden simular y guardar. Pasar `threshold` entre 1 y 10000, `behavior` entre `off`, `highlight` y `expand` y `expected` igual a la revisión observada. La UI pide una vista previa antes de guardar. El servidor controla permisos y revisión en ambas operaciones.
- Se admiten 60 operaciones registradas por minuto por persona y empresa. El historial se consulta aparte. Manejar `42501`, `22023`, `40001` e `insight_limit`. El navegador cancela a los 12 segundos. No se reintenta una escritura automáticamente. Si se interrumpe un guardado, volver a consultar su revisión.

## 2026-12-14 - Accesos

- `manage_client_portal` mantiene status, grant y revoke. Agrega history e invite. Requiere propietario, sesión apta y verificación adicional cuando corresponde. Secciones disponibles según plan y pausa. Permisos por 7, 30 o 90 días desde el otorgamiento, activación en 24 horas, hasta 20 invitaciones externas por empresa en una hora.
- `team_invitation` devuelve history en list. `client_portal` agrega identificador del permiso y saldo pendiente por comprobante interno. Cada llamada vuelve a comprobar la autorización.
- `POST /functions/v1/send-access` exige JWT, origen ERP, JSON de hasta 1024 bytes y confirmación en la interfaz. En equipo recibe scope team, org y token. Para clientes recibe scope portal, org, customer y access. Obtiene el destinatario de la reserva, jamás del cuerpo. Solo el propietario emisor puede enviar. Un intento de entrega por enlace interno. Para el portal se puede reenviar tras cinco minutos invalidando el anterior. Sin reintentos automáticos.
- `reserve_access_delivery` y `resolve_portal_invite` se reservan al rol de servicio. `POST /functions/v1/activate-team` antes de iniciar sesión acepta scope portal para la cuenta externa y mantiene el flujo interno por defecto. El enlace se retira de la barra al abrir la página.
- `QUEUED` indica aceptación por el proveedor. `UNCONFIGURED` indica falta de servicio. Frente a `STALE` consultar el estado antes de reintentar. Ante un resultado incierto comprobar el buzón. Ver [[07_Integraciones]].

## 2026-12-14 - Cobros y renovación

Se conserva la firma de `register_invoice_payment`. Para reintentar una operación, reutilizar el identificador con los mismos datos. El error `23505` indica conflicto de identificador o referencia y `23514` exige revisar documento, moneda e importe. Actualizar los saldos antes de otro intento. Una referencia vacía no identifica una transferencia repetida con otro UUID.

`prepare_service_period` conserva la fecha inicial esperada y devuelve el mismo comprobante si el período ya existe. La emisión sigue siendo manual. El recibo de cada cobro se genera con jsPDF en el navegador y no crea una segunda deuda, un envío o un archivo remoto.

## 2026-12-14 - Bloque 10. Contratos de operación

- El cliente autorizado por `manage_client_portal` con sección `orders` puede llamar a `review_order(job, expected, accept)` con UUID, revisión y decisión booleana. El servidor comprueba identidad, acceso vigente, empresa, ficha, módulo y estado. Solo se admite la primera decisión. Ante una respuesta perdida, volver a consultar `client_portal()`.
- `pos_step` con acción `refund` recibe ticket, motivo, lista `quantities` en el orden original y `prior` con el acumulado visible. Un reintegro total anterior al cambio sigue siendo válido si no hubo devoluciones previas. El servidor recalcula el precio descontado y distribuye el reintegro por tarjeta, transferencia y efectivo hasta agotar el saldo original de cada medio.
- `credit_purchase(team,target,expected,payload)` exige acceso a Compras, devoluciones, recepción, Inventario y Administración. El cuerpo contiene `expense_id`, `paid_on`, `quantities`, `reference` y `reason`. Registra una nota interna y reutiliza la devolución de mercadería de la orden en una transacción.
- Las funciones expuestas usan permisos del invocador y delegan operaciones atómicas a funciones privadas con validación de identidad y permisos. Acceso anónimo revocado. Ante `40001` actualizar, ante `23514` revisar estado o saldos y ante `42501` comprobar permisos. Los cruces de agenda devuelven `23P01`. No reintentar pagos o devoluciones automáticamente.

## 2026-12-14 - Seguimientos y filtros comerciales

- `save_pipeline_view(p_organization_id, p_name, p_filters, p_is_default)` conserva los filtros anteriores y acepta `layout`. Requiere `crm.view`. La pantalla restaura la opción guardada para la empresa.
- `record_crm_activity(org, lead, channel, outcome, occurred, next_action_text, due, finish)` devuelve el UUID de la interacción. Requiere sesión con `crm.view` y `crm.write`. Sin fecha ni acción mantiene la agenda. Con `finish=true` limpia ambas y rechaza una reprogramación simultánea. Errores `42501` por acceso y `22023` por parámetros inválidos. Evitar reintentar a ciegas si se pierde la respuesta.
- El correo conserva `related_type` y `related_id` para propuesta, cliente u oportunidad. El editor vuelve a comprobar empresa y acceso antes de guardar. Guardar borrador no invoca al proveedor. Verificar el estado antes de repetir un envío si se pierde la confirmación.

## 2026-12-14 - Invitaciones internas

- `team_invitation(org, op, details)` exige propietario activo con `team.manage`. `list` devuelve fichas pendientes permitidas e invitaciones sin correo ni enlace. `create` recibe `employee` opcional, `username`, `name`, `email` y `role`. Devuelve el enlace como identificador de un uso y la fecha de vencimiento. Máximo 40 por hora y empresa. `revoke` recibe el `id` de invitación. El alta excluye propietarios, administradores y operadores.
- `POST /functions/v1/activate-team` recibe JSON con `token`, `email` y `password` desde la página de activación. Autorización previa al ingreso mediante invitación de 24 horas y correo coincidente. Sin JWT de sesión. Solo el servicio invoca `resolve_staff_invite`. Límite de 4 KiB, 12 solicitudes por IP y minuto por instancia, origen web exacto, sin caché. Contraseña de al menos 12 caracteres y hasta 72 bytes.
- 201 confirma alta. 400/409 exigen revisar los datos o el enlace. 403/405/413/415 rechazan origen, método, tamaño o contenido. 429/503 permiten reintentar más tarde. Ante fallo de red confirmar el estado en Equipo antes de reemitir. Sin reintentos automáticos, registro de credenciales ni correos salientes.
- `upsert_organization_member` sigue destinado a cuentas existentes. Se respeta `new_active`.

## 2026-12-14 - Límites de gestión por cuenta

`sc_accounts()` devuelve `paused_modules` y `excluded_modules` por empresa al operador. `sc_set_module_limits(target uuid, excluded text[], expected_revision integer)` cambia exclusiones en una empresa externa. Solo puede retirar opciones previamente pausadas. Una revisión desactualizada o una opción activa exige recargar y revisar. La empresa puede actualizar `paused_modules` y los parámetros de `industry_profiles` con su revisión vigente. No hay cobro, reactivación automática ni nuevo endpoint de consultas libres.

## 2026-12-14 - Compras por línea

`purchase_step(team,target,expected,action,payload)` conserva su firma. Para `request` usar UUID de orden nuevo, revisión 0, fecha requerida, moneda, proyecto opcional y `lines` con 1 a 40 elementos de concepto `subject`, `quantity` entera e `item_id` opcional. Luego usar la revisión leída. `quote` recibe `unit_prices`, `approve` selecciona `quote_id`, `receive` y `return` reciben `reference` y `quantities` en orden de línea. La devolución requiere `reason`, `purchases.return`, recepción y escritura de inventario. `bill` recibe cantidades, precios acordados por línea, referencia y vencimiento. Los pedidos anteriores de un artículo mantienen el formato escalar. Ante revisión vencida recargar antes de reintentar. Las diferencias bloquean el gasto completo.

`industry_profiles` se modifica con ámbito de empresa y revisión esperada. El alta `create_guided_organization` conserva la firma y toma la selección de Inventario y Ventas para configurar Compras y Punto de venta respectivamente.

## 2026-12-14 - Operaciones de caja

`pos_step(team,action,shift_id,event_id,expected,payload)` recibe los UUID de empresa, turno y operación, revisión entera y objeto JSON. Requiere Ventas activa con escritura, lectura de Inventario y `pos.use`. Las acciones `price` y `open` usan la moneda vigente y no necesitan turno anterior. `sale` recibe hasta 50 líneas únicas con referencia a la posición, cantidad y precio esperado, porcentaje de descuento entero y montos en centavos para cash, card y transfer. `refund` recibe ticket y motivo. `close` recibe counted y note, obligatoria ante diferencia. Los permisos específicos son `pos.manage`, `pos.discount` y `pos.refund`.

Ante revisión o precio desactualizado (40001), refrescar y consultar el historial antes de decidir si corresponde repetir la operación. Una transacción confirmada cambia la revisión. No hay interacción con terminales de pago, correo ni servicios fiscales.

## 2026-12-14 - Inventario

`stock_control(team,target,expected,operation,quantity,note,destination,event_id)` exige Inventario habilitado y permisos de lectura y escritura. En `count` la cantidad es el conteo físico absoluto. En `transfer` es lo que debe trasladarse al depósito de destino. Se comprueba el saldo esperado y se rechaza una referencia repetida. Tras un conflicto `40001`, actualizar y volver a verificar el saldo. Los movimientos directos existentes no pueden atribuirse datos de auditoría de conteos ni traslados.

## 2026-12-14 - Compras

`purchase_step(team,target,expected,action,payload)` opera sobre una solicitud. Admitidos `quote` con proveedor, precio y días, `approve` con oferta, `cancel` antes de recibir, `receive` con cantidad y remito, y `bill` con cantidad, referencia y vencimiento. Los importes se calculan en el servidor. Un conflicto de revisión devuelve `40001`. Un duplicado devuelve `23505`. Actualizar la ficha antes de reintentar. Se requieren permisos explícitos de Compras, más escritura en Inventario al recibir mercadería y lectura y escritura de Administración para facturar.

## 2026-12-14 - Acceso del cliente

- `manage_client_portal(team,customer,operation,expected,recipient,features,days)` acepta `status`, `grant` o `revoke` con rol propietario activo. La operación de escritura requiere la versión vigente del acceso, o nulo en la primera alta. Un cambio concurrente devuelve `40001`. Validación `23514` y denegación `42501`. No hay reintentos automáticos de escritura.
- `client_portal()` deriva el usuario de Auth sin identificadores del navegador. Devuelve cuentas habilitadas y hasta 30 registros por sección autorizada. Las demás devuelven nulo. Solo expone nombres, fechas, estados, avances y totales de comprobantes internos emitidos y presupuestos vinculados, sin costos, notas, adjuntos ni mensajes internos. Los totales no representan saldos.
- Sesión de portal aislada en memoria con comprobación TOTP cuando corresponda. Al fallar la actualización se vacía la vista. La consulta se interrumpe a los 12 segundos.

## 2026-12-14 - Historial de SC Admin

`sc_account_history(target uuid)` devuelve una lista de hasta 20 movimientos ordenada del más reciente al más antiguo. Requiere sesión de operador y pertenencia activa con rol propietario en SC. La respuesta limita los campos a fecha, acción, nombre del actor, plan anterior y nuevo, estado, cupo y revisión.

## 2026-12-14 - Abonos y soporte internos

- `prepare_service_period(company, contract, expected_start)` devuelve el identificador del comprobante para el inicio solicitado. Repetir la misma fecha conserva el documento. Un período no vigente o con otra revisión pendiente se rechaza.
- `issue_service_period(company, document)` emite un borrador interno y establece vencimiento según los días para pagar.
- `add_support_message(company, ticket, expected_revision, action, body)` registra un movimiento y devuelve la nueva revisión. Las actualizaciones concurrentes obsoletas devuelven `40001`. Solo se admite reapertura tras una resolución. El cuerpo es texto plano de hasta 3000 caracteres.
- Las tres operaciones requieren sesión y permisos de empresa. No hacen cargos ni envían mensajes externos.

## 2026-12-14 - Operaciones con sesión de empresa

- `sc_accounts()` entrega al operador designado el inventario de empresas, módulos, usuarios, cupos y revisiones. `sc_change_subscription(target, seat_limit, next_review, new_status, expected_revision)` rechaza cambios sobre la propia SC, estados archivados, cupos insuficientes y versiones desactualizadas.
- `review_project_time(company, entry_id, expected_revision, decision, reason, corrected_hours, corrected_date, corrected_note)` acepta `approve`, `return` con motivo o `resubmit` del autor. La versión es la longitud del historial. Ante conflicto se vuelve a leer antes de decidir. El servidor asigna fecha y actor.
- Las operaciones de empleados, legajos, catálogo y gastos respetan permisos por organización. Las fichas y el catálogo usan revisión para evitar sobrescrituras. Las fotos se suben con nombre aleatorio y sin reemplazar objetos existentes. Ver [[07_Integraciones]] y [[08_Base_de_Datos]].

## 2026-12-14 - Empresa, plan y empleados

- `create_guided_organization(new_name,new_slug,new_currency,activity,features)` devuelve el UUID tras crear empresa, membresía y perfil inicial en una transacción.
- `sc_accounts()` devuelve metadatos de cuentas para operadores habilitados o una lista vacía. `sc_set_plan(target,code,expected_revision)` exige revisión vigente y cobertura de los módulos activos. Rechaza cambiar la cuenta de origen. No realiza cobros.
- `employees` permite leer por empresa en páginas de 500 y crear o editar con permisos. Se filtra la actualización por organización, ID y revisión. Una respuesta sin filas requiere refrescar la ficha. Ante errores de integridad se revisa la jerarquía. No se reintentan escrituras automáticamente.

## Operación por rubro

El cliente autenticado usa PostgREST con RLS. Consulta `industry_profiles` por `organization_id`. Para aplicar cambios actualiza solo `sectors` y `modules` filtrando también por `revision`. Si no retorna la fila, se recarga el perfil para revisar el conflicto. Las versiones quedan en `industry_history`.

Los módulos cargan `service_jobs`, `stock_items` y `stock_movements` por empresa con cursor de ID. Un alta envía el mismo UUID mientras se reintenta desde el mismo formulario. Las transiciones filtran por empresa, ID y estado previo. Se muestran mensajes específicos ante conflicto de reserva, duplicado, transición inválida, falta de permiso o saldo insuficiente. Sin servicios externos ni webhooks nuevos.

La firma de `convert_accepted_proposal(uuid,jsonb)` se conserva. La función autoriza la empresa y los módulos en el servidor, bloquea la propuesta y delega la conversión en una función privada. Un reintento devuelve los identificadores existentes. La lectura paginada de hitos y partes usa PostgREST con filtros de empresa y proyecto. Las altas llevan un identificador de solicitud y los cambios de planificación solo alcanzan filas abiertas.

## Edge Function `ai-agent`

`POST /functions/v1/ai-agent`

Entrada mínima:

```json
{
  "organization_id": "uuid",
  "agent_id": "uuid",
  "input": {}
}
```

También admite los agentes especializados heredados mediante `agent_type`. Requiere JWT de Supabase. Valida origen, tamaño, organización, permiso `agents.run`, versión publicada, modelo autorizado y límite horario. Responde errores públicos sin trazas internas.

La ejecución toma el token OAuth cifrado de la empresa, lo renueva si corresponde, valida el modelo contra `GET /v1/models` y consume Responses API con `store: false` y `stream: true`.

## Edge Function `chatgpt-oauth`

`POST /functions/v1/chatgpt-oauth` admite `status`, `start`, `models`, `verify` y `disconnect`. Todas estas acciones autentican manualmente el JWT de Supabase y exigen `agents.manage` para la empresa indicada.

`GET /functions/v1/chatgpt-oauth/callback` es el redirect OAuth público. Valida transacción vigente, estado de un solo uso, PKCE, nonce, firma OIDC, emisor, audiencia y scope antes de cifrar los tokens. Nunca devuelve tokens al frontend.

## Edge Function `communications`

`POST /functions/v1/communications`

Operaciones: `connection_status` y `send_email`. `send_email` recibe `organization_id` y `message_id`; el cuerpo, destinatarios y adjuntos se recuperan desde la base y Storage privados. Requiere JWT, permiso `communications.send`, límite de frecuencia e idempotencia por mensaje.

No existen webhooks públicos en esta versión.

## Edge Function `account-recovery`

`POST /functions/v1/account-recovery`

La revisión local acepta `{ "username": "usuario" }` para solicitar un enlace. Devuelve una respuesta genérica y usa el destino fijo del ERP. Mantiene el registro de intentos con hashes privados.

El envío requiere que el correo actual coincida con el verificado para esa identidad. Las acciones `verification-status`, `request-code` y `confirm-code` requieren un JWT válido. Para solicitar o confirmar un código se requiere autenticación reciente por contraseña y AAL2 si hay MFA activo. El código expira a los 15 minutos y se consume una sola vez; se admite un envío cada cinco minutos por cuenta. Sin `RECOVERY_HASH_SECRET`, `RESEND_API_KEY` o `RESEND_FROM`, responde `503 RECOVERY_UNAVAILABLE`.

## RPC `register_invoice_payment`

La nueva operación de cobros es `POST /rest/v1/rpc/register_invoice_payment`. Recibe identificadores de solicitud, empresa y comprobante, importe, fecha, método, referencia y notas. El servidor obtiene la moneda del comprobante y el usuario del JWT. Un reintento conserva el ID. Se requieren los permisos de lectura y escritura de facturación de la empresa.

## RPC `save_commercial_proposal`

`POST /rest/v1/rpc/save_commercial_proposal`

Recibe `p_proposal` con la cabecera y `p_sections` con etapas y conceptos. Requiere JWT de Supabase y permiso `quotes.write`; `quotes.approve` es adicional para aprobar. La función valida la empresa, reemplaza el detalle dentro de una transacción, recalcula importes, conserva el snapshot de versión y actualiza el avance de la oportunidad al enviar o aceptar.

Las tablas `proposals`, `proposal_sections`, `proposal_items` y `proposal_versions` ofrecen solo lectura directa a `authenticated`; no se admiten mutaciones parciales desde REST. Los estados cerrados requieren crear una nueva versión.

## RPC `convert_accepted_proposal`

`POST /rest/v1/rpc/convert_accepted_proposal`

Recibe `p_proposal_id` y `p_conversion`. Requiere JWT, `quotes.write`, acceso a la organización y una propuesta en estado `aceptada`. Permite indicar un cliente existente o los datos del nuevo cliente, crear opcionalmente un proyecto y seleccionar tareas iniciales. La respuesta contiene los identificadores resultantes y marca si la conversión ya existía.

La operación es atómica e idempotente. No expone una conversión automática al cambiar de estado ni admite saltarse la revisión de duplicados presentada por la interfaz.

## RPC `save_pipeline_view`

`POST /rest/v1/rpc/save_pipeline_view`

Recibe empresa, nombre, filtros e indicador de vista predeterminada. Requiere JWT y `crm.view`. Solo acepta las claves de filtro conocidas, guarda la fila para `auth.uid()` y desmarca cualquier predeterminada anterior del mismo usuario y empresa.

## RPC `merge_clients`

`POST /rest/v1/rpc/merge_clients`

Recibe cliente origen y cliente definitivo. Requiere JWT, rol propietario, `clients.write` y los permisos de escritura de cada módulo con registros afectados. Ambos clientes deben estar activos y pertenecer a la misma empresa. La respuesta informa los identificadores y cantidades trasladadas; el origen queda inactivo y enlazado para auditoría.

## RPC `save_pipeline_stages`

`POST /rest/v1/rpc/save_pipeline_stages`

Recibe `p_organization_id` y `p_stages`, un arreglo de entre 3 y 20 etapas con clave, etiqueta, tipo, probabilidad, color, posición y estado activo. Requiere JWT, rol propietario y `organization.manage`. La función opera como `security invoker`, rechaza campos adicionales, claves duplicadas y etapas personalizadas de tipo terminal. Devuelve el catálogo completo ordenado.

## CORS productivo

`ai-agent`, `communications`, `account-recovery` y las acciones POST de `chatgpt-oauth` permiten `https://erp.scsolucionesconectadas.com.ar` y los orígenes locales documentados. Una preflight desde otro origen recibe `403`; CORS complementa autenticación, permisos y RLS, pero no los reemplaza.
