# Base de Datos

## 2026-12-14 - Bloque 15

20261214235900_sc_saas_simulation.sql crea private.sc_saas_events, sin acceso directo de usuarios y con RLS. Clave por empresa operadora, cuenta y revisión. Solicitud única por par de empresas. Índice por cuenta, fecha y revisión para consultar el corte. La escritura valida private.sc_operator_home(), excluye la empresa interna, serializa por par con pg_advisory_xact_lock, verifica cupo, plan, fecha y estado. La función pública invoca una función privada con search_path vacío y permisos explícitos. Ver [[09_API_y_Webhooks]] y [[26_Simulacion_comercial_SC]].

## 2026-12-14 - Bloque 14.5 a 14.7

Las migraciones 20261214235600_record_notes, 20261214235700_document_review y 20261214235800_portal_brand se aplican en ese orden. public.record_notes identifica una única entidad por empresa con claves foráneas. RLS y private.record_access vuelven a validar el acceso al registro y al objeto privado. El trigger de agenda deja constancia de reprogramaciones. private.stamp_document registra las preferencias vigentes al subir. La decisión bloquea la fila y conserva la revocación. private.client_portal limita la marca al cliente autenticado. Pruebas y límites en [[25_Cierre_del_bloque_14]].

## 2026-12-14 - Bloque 14.4

- `20261214235500_sales_history.sql` extiende `work_entries` con claves de oportunidad, cliente o presupuesto. Restricción de una única referencia, claves compuestas por empresa e índices parciales por fecha. Conserva las políticas de servicio y agrega acceso comercial con verificación de ficha, rol y destinatario.
- `public.save_pipeline_view` admite `sales` con `all`, `none`, `due`, `expired` o `convert`. La organización conserva `settings.quotes.alert_days` y `allow_annexes`.
- `email_messages.quote_version` y `quote_updated_at` vinculan el mensaje con la revisión elegida. Un disparador valida la versión, el tamaño agregado, el propietario y las rutas de adjuntos. Protege los datos del paquete una vez registrado. El depósito privado `sales-mail` permite inserciones de PDF comerciales y consulta según permisos y vínculo con el correo. Ver [políticas de Supabase Storage](https://supabase.com/docs/guides/storage/security/access-control).

## 2026-12-14 - Bloque 14.3

- `supabase/migrations/20261214235000_work_records.sql` añade categoría y canal a tickets, `portal_visible` a respuestas y `work_entries` para notas y partes. Cada entrada tiene una sola referencia compuesta con la empresa. Índices por registro y fecha. RLS de lectura e inserción y disparadores de permisos, destinatarios, estado, archivo, notificación y entrega.
- `organizations.settings.work` conserva categorías, objetivo de primera respuesta, guía, requisito de entrega y referencia semanal. Sin configuración, el parte es opcional. El requisito se verifica al entregar. El modo más estricto exige archivo y nombre en el mismo parte.
- El bucket privado `work-evidence` utiliza la ruta empresa / área / registro / entrada. Se valida la pertenencia al registro, propietario del objeto, tipo y tamaño. El control de píxeles es del formulario. El acceso de lectura requiere una entrada asociada y visible. Probar Storage administrado y conciliar objetos sin entrada en ensayo. Ver [políticas de Storage](https://supabase.com/docs/guides/storage/security/access-control).

## 2026-12-14 - Bloque 14.2

`20261214233000_task_documents.sql` vincula una tarea con documentos de la misma empresa. Clave primaria por organización, tarea y documento. Claves foráneas compuestas y borrado en cascada del vínculo. Se indexan documento y autor. RLS exige lectura de Tareas y Documentos, y escritura de ambos al vincular o desvincular. El original permanece al retirar la relación.

`private.check_task_mentions` limita a 30 y comprueba pertenencia activa, perfil, permiso y módulo mediante `private.task_recipient`. `public.notify_task_comment` unifica responsables, seguidores y menciones, omite al autor y evita copiar el cuerpo en el aviso. La apariencia se guarda en `organizations.settings.appearance`. Validar con `tests/sql/task-documents.sql`.

## 2026-12-14 - Bloque 14.1

Se reutilizan `organizations.brand_color` y `organizations.logo_url` con la autorización de gestión existente. La imagen es un PNG reescalado a un máximo de 440 × 200 y una URL de datos de hasta 190.000 caracteres en el cliente. Solo se escribe el logo si cambió. Estas restricciones de tamaño son del editor, no una restricción de PostgreSQL. Revisar peso de la consulta de membresías antes de escalar. Las tareas pueden recibir `tasks.project_id` del proyecto de la empresa activa. Las subtareas nuevas heredan el vínculo. No se modificaron tablas, políticas ni datos reales.

## 2026-12-14 - Bloque 13

La migración `20261214230000_insight_catalog.sql` crea `private.insight_rules` con clave empresa y tema, revisión, umbral, período, efecto y último editor. `private.insight_events` registra empresa, actor, tema, operación, fecha, período, página, cantidad y efecto. Los índices sirven al historial por tema y al límite por minuto. Ambas tablas tienen RLS y acceso directo denegado a los clientes. El manifiesto de copia incluye las dos.

`public.company_insight` y `private.insight_rows` trabajan con las políticas de las tablas de origen. `private.insight_allowed` comprueba sesión, MFA cuando corresponde, pertenencia activa y permisos. `private.insight_check_limit` serializa por empresa y actor antes del cálculo. `private.insight_control` limita el historial al actor y la edición al propietario, con bloqueo por empresa y tema para comparar revisiones. Mantener `private` fuera de los esquemas expuestos.

Los importes pendientes se calculan por moneda a partir de documentos internos emitidos, débitos y pagos de la misma empresa. Se excluyen borradores, créditos y documentos anulados. La fecha de referencia de cada fuente usa el calendario de la empresa. Una fecha ausente cuenta en el total sin filtro. Faltan métricas de carga y una decisión de retención para los eventos.

## 2026-12-14 - Coberturas e invitaciones

- `staff_coverage` agrega `industry_profiles.coverage_required` inicialmente desactivado y `staff_days.replacement_id` con referencia compuesta a la misma organización. La exclusión GiST cubre un intervalo inclusivo por reemplazante, incluso pendiente. Se bloquean las fichas en orden de ID para controlar también ausencias cruzadas. Se prohíbe archivar a quien debe cubrir una ausencia vigente o futura o tiene una solicitud sin resolver.
- Se puede cambiar el reemplazo aprobado mientras la ausencia no haya terminado. `coverage_at` y `coverage_by` registran el último cambio. El autor y la fecha de aprobación original se conservan. La misma persona no puede reemplazarse. La asistencia no admite reemplazo.
- `portal_invitations` agrega permisos pendientes sin visor en `private.portal_access`. Reserva y vigencia de envío en servidor. Índices por prueba criptográfica, cliente e invitaciones de la última hora. La confirmación diferida en Auth verifica prueba del servidor, correo confirmado, permisos del emisor, empresa y cliente activos. Al consumir el enlace se borra la prueba. No se asigna rol interno.
- El cambio de regla de cobertura actualiza la revisión y el historial de preferencias por empresa mediante `log_industry`.
- `private.team_invitations` conserva la entrega por separado. Ambos historiales muestran hasta 20 registros sin direcciones ni pruebas criptográficas. El portal devuelve como máximo 30 registros por sección disponible. Solo calcula deuda en facturas y notas de débito. Descuenta pagos del mismo documento, empresa y moneda y omite datos privados de cobro.

## 2026-12-14 - Control económico por empresa

`20261214210000_project_balances.sql` agrega en `industry_profiles` los enteros `margin_goal` (0 a 100), `renewal_notice` (0 a 90 días) y `usage_notice` (1 a 100). `private.log_industry` incluye los tres en la revisión y en `industry_history.preferences`. Continúan las políticas de actualización del propietario.

`private.apply_invoice_payment` bloquea el comprobante, admite la repetición exacta del identificador y evita repetir una referencia no vacía en ese comprobante, ignorando mayúsculas y espacios exteriores. Admite pagos de comprobantes y débitos emitidos, vencidos o parcialmente pagados. La vista `billing_summary` conserva `security_invoker` y agrupa por empresa y moneda. Los créditos disminuyen el emitido neto. No hay asignación automática de una nota a una deuda sin vínculo explícito.

Los importes de mano de obra provienen de `project_time_costs`. Se mantiene el valor registrado al aprobar o completar la tarifa faltante. Las bolsas se leen desde `support_usage`, por ticket y fecha de trabajo. El cambio no recalcula históricos.

## 2026-12-14 - Bloque 10. Reservas y saldos

- `20261214200000_schedule_approval.sql` amplía `industry_profiles` y sus instantáneas. `service_jobs` usa hora local de la empresa. Dos exclusiones GiST por organización impiden cruces de recurso y profesional en intervalos semiabiertos. Los bloqueos tienen una sola dimensión y carecen de cliente. El disparador exige agenda válida, revisa estados y aumenta la revisión. La marca de inasistencia acompaña la cancelación de un turno confirmado.
- `private.portal_access.sections` añade `orders` por selección expresa. El cliente ve título y horario, sin recurso interno. Solo `review_order` cambia la decisión con usuario, fecha y revisión. Un trabajo pendiente o rechazado no puede iniciarse.
- `depot_leads` identifica depósito por organización y nombre normalizado y vincula la membresía de la misma empresa. Lectura por Inventario, administración por propietario con acceso de escritura. Se incluye en respaldo y verificación de copia.
- `20261214202500_trade_balances.sql` reemplaza la unicidad de `pos_tickets.refund_of` por un índice y conserva los reintegros previos. El ticket original guarda cantidades por producto y medios acumulados en `returned`. Se bloquean caja y ticket original antes de validar. El precio neto proviene del ticket y los cálculos usan centavos.
- `operating_expenses` mantiene importe bruto y pago original. `purchase_quantities` indica las unidades facturadas netas. `credit_notes` y `credited_amount` permiten reconstruir cantidades e importes. Una devolución fallida revierte también el crédito. La fecha y autor del pago se mantienen cuando se agrega una nota. El costo del proyecto usa el neto.

## 2026-12-14 - Bloque 9. Vistas y seguimientos

`20261214192000_commercial_workspace.sql` conserva `pipeline_saved_views`. La clave opcional `filters.layout` admite `board`, `list` y `forecast`. La vista predeterminada pertenece a la persona dentro de la empresa. `organizations.settings.pipeline.layout` da el valor inicial si falta una preferencia.

`record_crm_activity` bloquea por ID y empresa la oportunidad legible y editable. Inserta en `interactions` con el autor de la sesión y, cuando corresponde, actualiza `prospects.next_action` y `next_followup` en la misma transacción. Un fallo revierte ambas operaciones. Ambas funciones ejecutan con los permisos del llamante, con RLS, esquema explícito y sin ejecución anónima. Prueba de aislamiento en `tests/sql/commercial.sql`. Ver [[09_API_y_Webhooks]].

## 2026-12-14 - Altas internas de Equipo

- `20261214184000_team_invitations.sql` guarda en `private.team_invitations` empresa, emisor, ficha opcional, usuario, nombre, correo, rol, vencimiento y aceptación o cancelación. La aplicación autenticada no tiene acceso directo. Solo se persiste una huella SHA-256 del enlace.
- Índices por empresa y fecha, empresa y empleado y unicidad de usuario pendiente por empresa. El alta toma el bloqueo de la suscripción para controlar el cupo de miembros e invitaciones vigentes. Una invitación vencida se descarta al emitir otra o por acción del propietario.
- El disparador diferido `sc_finish_staff_invite` vuelve a leer la marca de servidor en `auth.users` antes del commit. Verifica empresa activa, propietario habilitado, alias, vigencia, módulo y ficha sin cambios. En la misma transacción completa perfil, membresía y ficha, consume la invitación y conserva la dirección compartida. Un rechazo revierte el alta.
- El manifiesto de copia incluye las invitaciones en el cálculo agregado. En la verificación de un traslado revisar enlaces pendientes y caducidad. Ver [[09_API_y_Webhooks]].

## 2026-12-14 - Preferencias de navegación

`20261214173000_navigation_preferences.sql` agrega una fila opcional por membresía con `favorites`, `home_view` y `revision`. Clave primaria y foránea compuestas por empresa y usuario, con baja en cascada. La lista admite hasta 40 claves internas. La política de [seguridad por fila](https://supabase.com/docs/guides/database/postgres/row-level-security) exige identidad propia y membresía activa para lectura y escritura. No se autoriza borrado por aplicación ni edición de las claves. Las preferencias no otorgan permisos.

`navigation-preferences.js` aplica inserción inicial y actualización condicionada a revisión para detectar escrituras simultáneas. La carga por sesión y el guardado tienen límites de tiempo. El manifiesto de copia incluye la tabla.

## 2026-12-14 - Dirección compartida y acceso previsto

`20261214170000_shared_management.sql` agrega `co_manager_id` a `employees` con clave compuesta por empresa, índice parcial y restricciones de integridad. Se permite cero, uno o dos responsables activos distintos. El disparador recorre ambas ramas con deduplicación y serializa cambios por empresa. Para archivar un responsable hay que reasignar primero todo su equipo.

`pending_username` y `pending_role` se guardan juntos, solo sin perfil, con unicidad de nombre previsto por empresa y sin roles administrativos. Son datos de la ficha visibles bajo la política de Empleados, sin efecto en Auth, membresías ni SC Admin. Una cuenta vinculada elimina la previsión. `private.staff_snapshot` conserva los cambios en `staff_history`.

La carga inicial por SQL requiere conexión directa con sesión y rol efectivo `postgres`, sin identidad de aplicación, y `sc.staff_import` limitado a la organización en la transacción. Solo se admite para inserciones. Mantener la operación fuera del cliente, comprobar empresa activa, directorio vacío y responsables antes de insertar. El historial identifica esta carga por autor nulo. Las políticas de la aplicación permanecen vigentes.

## 2026-12-14 - Preferencias y restricciones por empresa

`20261214153000_company_module_store.sql` agrega a `industry_profiles` listas separadas de pausas y exclusiones. Las exclusiones deben estar pausadas. Pausar CRM exige pausar Reportes y Presupuestos. Pausar Tareas exige pausar Mesa de ayuda. Se registran nueve parámetros tipados, la revisión y el cambio en `industry_history.preferences`. El propietario no puede escribir directamente `excluded_modules`.

`private.has_org_permission` consulta las pausas antes del rol. Se actualizan soporte, portal, lecturas de agentes y plantillas, altas guiadas y SC Admin. Cuatro políticas restrictivas alcanzan el depósito `organization-documents`. En SC Admin las restricciones de gestión aplican solo a empresas externas y exigen la revisión esperada. Las pruebas SQL cubren propietario, miembro, operador, cuenta externa, aislamiento, historial y reactivación.

## 2026-12-14 - Detalle de compra y parámetros por empresa

`20261214143053_purchase_lines.sql` crea `purchase_lines` con RLS de lectura por empresa y permiso, secuencia inmutable, lote único por orden y claves compuestas. Copia cada cabecera anterior a su primera línea. `purchase_quotes.unit_prices`, `purchase_receipts.quantities` y `operating_expenses.purchase_quantities` conservan el orden de las líneas. `stock_movements.purchase_receipt_id` identifica el remito o la devolución. La operación transaccional bloquea la orden, valida la revisión y registra los movimientos por producto en orden estable.

`20261214143911_module_preferences.sql` agrega valores iniciales tipados y banderas de Compras y Caja a `industry_profiles` con escritura del propietario y copia de preferencias en `industry_history`. Conserva plan y revisión. El alta guiada decide los valores iniciales, sin reconfigurar empresas existentes. `has_org_permission` exige que el módulo esté habilitado para `purchases.*` y `pos.*`. Los límites de compra también comprueban la activación. Los disparadores validan ofertas activas, apertura y bloqueo de bajas con una caja abierta.

## 2026-12-14 - Caja y ventas

`20261214141500_point_of_sale.sql` incorpora `pos_catalog` por posición y moneda, `pos_sessions` con exclusividad de cajero y nombre de caja abiertos dentro de la empresa, y `pos_tickets` con líneas históricas, devolución única y medios expresados en centavos. `stock_movements.ticket_id` vincula los movimientos al ticket del mismo tenant. Los permisos de inserción directa en inventario no cubren ese vínculo.

La función privada comprueba empresa, módulos y permisos. Bloquea turno y posiciones en orden de UUID. Valida precio de catálogo, sumas y stock, usa los disparadores de Inventario y actualiza el saldo en la misma transacción. El descuento se redondea al centavo por unidad. El reintegro total genera otro ticket que repone stock y revierte los medios originales en la caja abierta. RLS limita las lecturas a la empresa y los turnos propios salvo gestión delegada.

## 2026-12-14 - Posiciones de depósito

`inventory_control` incorpora `stock_items.depot` con valor inicial Principal. La unicidad contempla empresa, SKU, lote y depósito normalizados. El mismo artículo puede existir en dos depósitos. Un traslado bloquea la posición de origen, usa un bloqueo transaccional por empresa para los traslados y crea el destino con mínimo cero si hace falta. Las dos patas comparten `transfer_id`. Un conteo guarda motivo y saldos anterior y nuevo. El disparador preexistente `post_stock` sigue siendo la única vía para modificar unidades. Las ventas de lotes vencidos se rechazan según la fecha de la empresa.

## 2026-12-14 - Compras

`purchasing` agrega proveedores, límites por moneda, solicitudes, cotizaciones y recepciones. Las cinco tablas usan RLS y referencias entre registros de la misma empresa. `private.purchase_step` bloquea la solicitud y verifica su revisión. La numeración de órdenes se serializa por empresa al aprobar. La orden conserva los datos del proveedor elegidos al aprobar. Se admite una oferta por proveedor y solicitud.

Los remitos tienen referencia única por orden. La recepción de mercadería comparte UUID con el movimiento de entrada. `operating_expenses` conserva la cantidad y referencia facturadas por orden y proveedor. Los comprobantes anulados liberan cantidad facturable, los pagos no. El respaldo incluye las nuevas relaciones.

## 2026-12-14 - Acceso externo por ficha

`client_portal` crea `private.portal_access`, protegida por RLS, sin lecturas ni escrituras directas para roles web. La clave compuesta mantiene el cliente dentro de su empresa. El índice parcial garantiza una autorización sin revocar por ficha. Un segundo índice permite consultar por usuario y vencimiento. Las renovaciones sustituyen al permiso anterior bajo bloqueo y preservan el historial mientras exista la ficha. Cambiar el correo de la ficha, desactivarla o unificarla cierra la autorización.

Cada consulta verifica cuenta, perfil, correo confirmado, vigencia, empresa activa, ausencia de membresías internas y segundo factor si corresponde. `scripts/sql/verify-sc-copy.sql` incluye esta tabla. El comparador exige también la conservación del operador y las suscripciones.

## 2026-12-14 - Historial de administración

`sc_account_history` consulta los 20 eventos más recientes de una empresa mediante el índice `sc_events_by_target`. El operador se comprueba en cada petición. Los identificadores del actor y el JSON de detalle completo permanecen privados.

## 2026-12-14 - Soporte y bolsas de horas

`20261214061500_support_tickets.sql` vincula `support_tickets` con cliente, responsable, proyecto y abono opcionales en la misma empresa. `support_messages` se alimenta por `add_support_message` con control de revisión y bloqueo del ticket. La lectura requiere `tasks.view` y `clients.view`. La escritura agrega `tasks.write`. Vincular proyectos o contratos requiere además poder consultarlos. No se otorgan permisos por el nombre de usuario.

`project_time_entries.ticket_id` valida empresa, proyecto y ticket abierto. `support_usage` ejecuta con los permisos del lector y agrupa horas aprobadas por fecha de trabajo, ticket, abono y período emitido. La consulta necesita acceso a facturación y proyectos. Quedan fuera los borradores, anulaciones, partes pendientes y devueltos. El margen de proyecto conserva sus reglas. Se ampliaron los controles del inventario de traslado con las tablas de los nuevos módulos.

## 2026-12-14 - Abonos de clientes

`20261214060000_service_contracts.sql` separa los abonos comerciales de los planes de la plataforma. `service_contracts` contiene cliente, responsable, proyecto opcional, precio, moneda, horas, vigencia, frecuencia y plazo de pago. La lectura requiere `billing.view` y las operaciones requieren además `billing.write`. Al dar de alta se verifica el acceso al cliente y, si corresponde, al proyecto.

`prepare_service_period` bloquea la fila del abono, comprueba la fecha esperada, crea un borrador interno con su concepto y conserva un vínculo único en `service_periods`. La misma solicitud devuelve el mismo documento. Una segunda renovación espera la emisión de la primera. `issue_service_period` marca el comprobante como emitido y calcula el vencimiento en la fecha local de la organización. No registra pagos ni despacha correos. El último período acortado conserva el importe completo.

## 2026-12-14 - Tarifas y costos de proyectos

`20261214053500_project_costs.sql` crea `project_hour_rates` con vigencia única por empresa, persona y moneda y `project_time_costs` con una valoración por parte. El propietario necesita lectura de proyectos y facturación, y para agregar tarifas requiere edición de facturación. Una tarifa corresponde a un integrante activo. Las tablas tienen RLS. La aplicación no puede modificar las valoraciones ni editar o borrar tarifas.

Al aprobar un parte o añadir una tarifa, `private.price_approved_time` toma la última vigencia aplicable en la fecha de trabajo y moneda del proyecto. El importe se redondea a centavos por parte. Un bloqueo transaccional por empresa y persona coordina ambas operaciones. Se conservan los importes cerrados incluso si se añade una vigencia retroactiva. `tests/sql/project-costs.sql` verifica fechas, redondeo, permisos, moneda e inmutabilidad.

## 2026-12-14 - Planificación de personal

`20261214052000_staff_planning.sql` amplía `staff_catalog` y las relaciones por empresa. Los horarios admiten días ISO 1 a 7 y un solo tramo local dentro del día. Los empleados pueden mantener el área escrita o vincular un departamento. Se conserva el texto original en fichas históricas. Los catálogos archivados no permiten nuevas asignaciones.

`staff_history` registra altas y cambios en las asignaciones desde la instalación. Guarda actor, instante, área, título visible, estado e identificadores anteriores y nuevos. Las etiquetas de las referencias se resuelven con el catálogo vigente. Una edición del catálogo no equivale a una nueva asignación. El disparador excluye la foto y el nombre. Solo quienes pueden administrar legajos consultan los eventos. Probar `tests/sql/staff-planning.sql` en una copia descartable.

## 2026-12-14 - Cambios locales para administración y personal

- `20261214043000_sc_central_governance.sql` crea `private.sc_subscriptions` y `private.sc_events`. Un bloqueo por suscripción serializa el control de cupos y las reactivaciones. La revisión tiene fecha informativa.
- `20261214043500_people_operations.sql` añade `staff_catalog`, `staff_files` y `staff_days`. Un índice único limita la vinculación de cada usuario a una ficha por empresa, incluso archivada. Desvincular para reutilizar la cuenta. Se verifican pertenencia, tipos de catálogo y relaciones compuestas. Legajos por permiso específico. Los intervalos de asistencia o ausencia no rechazados no se superponen.
- `20261214044500_operating_expenses.sql` crea `operating_expenses`. El vínculo opcional con el proyecto se limita a la empresa. Solo se puede pagar o anular un pendiente. Se guarda quién resolvió el movimiento y cuándo.
- `20261214045500_project_time_reviews.sql` incorpora `review_state` y `review_history`. Los partes anteriores comienzan pendientes. El servidor bloquea la fila y valida la revisión antes de escribir, registra el autor y conserva los datos anteriores en cada corrección.
- `20261214050500_employee_positions_photos.sql` agrega cargo, puesto y ruta de foto. Las políticas de catálogo exigen propietario o administrador con lectura y escritura de empleados. Se puede editar o archivar sin eliminar referencias. Storage protege lectura, alta y eliminación de fotos por empresa. La exportación general del propietario incluye catálogo y fichas. Los archivos privados de Storage, los contratos y las asistencias requieren respaldo separado.

## 2026-12-14 - Directorio y planes

`20261214015500_employee_directory.sql` añade `employees` con clave compuesta por organización e ID para el responsable. RLS requiere `employees.view` y también `employees.write` para modificar. El propietario tiene acceso por la regla de la empresa. Los demás necesitan permisos delegados. No se concede DELETE. El archivo conserva la ficha y elimina su vínculo superior. El trigger serializa cambios de jerarquía por empresa, impide ciclos y rechaza archivar responsables con equipo. La interfaz comprueba la revisión en cada actualización. El respaldo del propietario incluye las fichas.

`20261214013424_sc_platform_plans.sql` añade plan y cobertura al historial de rubros. `private.sc_operators` queda vacía por defecto, sin lectura directa. La operación transversal requiere asignación explícita y propiedad vigente en la empresa de origen. No se registran empleados, operadores ni empresas de ejemplo al migrar.

## Motor

PostgreSQL 17 en Supabase.

## Rubros y operación

Migración `supabase/migrations/20261214010811_industry_workspaces.sql`. El piloto usa `btree_gist` para excluir intervalos superpuestos. El único cambio de publicación de Realtime es la tabla de perfiles. No modifica registros del CRM existente.

- `industry_profiles` tiene una fila por empresa. La migración crea las faltantes y el trigger de alta cubre empresas nuevas. Los campos `sectors` y `modules` son editables por el propietario. `included` lo define el servidor. `revision` evita pisar un guardado concurrente desde el formulario. `industry_history` registra cada versión y su autor.
- `private.module_access` verifica empresa activa, perfil activo, membresía, inclusión y activación del módulo, lectura y, si corresponde, escritura. Se agregan permisos `view` y `write` para `agenda`, `orders`, `stock` y `sales`. Fuera del propietario deben delegarse explícitamente. Las políticas de los módulos existentes no cambian.
- `service_jobs` relaciona la ficha del cliente y la empresa por clave compuesta. Registra una reserva o una orden. La reserva usa hora local de la empresa, un recurso textual normalizado, duración de 5 a 720 minutos y un intervalo que excluye el final. Cancelar libera el horario. La actualización del usuario se limita al estado, con validación de transiciones en servidor.
- `stock_items` identifica una posición por empresa, SKU y lote. `stock_movements` guarda entradas, consumos y ventas inmutables. El trigger de alta aplica una variación condicional al saldo. Si faltan unidades falla la transacción. El precio de venta requiere acceso a Ventas y queda en la moneda de la empresa al registrar el movimiento.
- Los índices cubren empresa y fecha, cliente, artículo y exclusión por recurso. El respaldo JSON descargable solo contiene registros operativos activos y autorizados. La restauración completa requiere un respaldo independiente de la base.

## Hitos y partes de horas

La migración `20261202005604_project_execution_hours.sql` crea `project_milestones` y `project_time_entries`. Las claves compuestas vinculan empresa, proyecto, hito y tarea. El autor del parte se toma de la sesión. La lectura requiere `projects.view`, la planificación requiere además `projects.write` y la carga de horas admite `projects.write` o `tasks.write`. Vincular una tarea también requiere `tasks.view`.

Al convertir una propuesta se copian título, posición, versión y cantidad de las líneas con unidad «hora». La migración recorre proyectos ya vinculados y usa las líneas persistidas cuando falta el snapshot. La cuenta autenticada solo puede modificar entrega, responsable y aceptación de un hito abierto. Los hitos manuales arrancan con cero horas vendidas. Los partes guardan centésimas de hora y se pueden registrar después de la aceptación para reflejar trabajo ya realizado.

## Entidades principales

- Acceso: `profiles`, `organizations`, `memberships`.
- Comercial: `pipeline_stages`, `prospects`, `prospect_stage_history`, `pipeline_saved_views`, `interactions`, `meetings`, `proposals`, `proposal_sections`, `proposal_items`, `proposal_versions`.
- Operación: `clients`, `projects`, `project_comments`, `tasks`, `task_comments`, `task_watchers`, `documents`.
- Administración: `invoices`, `invoice_items`, `payments`.
- Comunicaciones: `email_templates`, `email_messages`, `generated_documents`.
- IA y control: `agent_definitions`, `agent_versions`, `agent_runs`, `pricing_catalog`, `quote_estimates`, `chatgpt_connections`, `chatgpt_oauth_transactions`, `activity_log`, `notifications`.
- Autorización: `permission_catalog`, `role_permission_defaults` y excepciones en `memberships.permission_overrides`.

## Integridad

Las relaciones operativas usan claves compuestas con `organization_id` para impedir referencias entre empresas. Finanzas se limita a `owner`, `admin` y `accounting`.

Los presupuestos usan columnas generadas para precio unitario y subtotales. La RPC `save_commercial_proposal` vuelve a calcular descuento, impuesto y total dentro de PostgreSQL, guarda un snapshot por versión y deja las tablas de detalle en modo de lectura para `authenticated`.

`proposals.proposal_type` distingue `detailed` y `conceptual`. `pricing_display` limita la exposición de importes a `itemized`, `section_total` o `total_only`; `cover_enabled`, `cover_subtitle`, `executive_summary` y `objective` conservan la narrativa del documento. PostgreSQL valida tipos y longitudes antes de que la RPC reemplace el detalle y publique la nueva versión atómicamente.

`prospects` conserva `estimated_value`, `currency`, `probability`, `lost_reason` y `stage_entered_at`. Un trigger valida el motivo de pérdida, actualiza la fecha de etapa y registra cada alta o transición en `prospect_stage_history`. `clients` y `proposals` conservan los vínculos de origen y conversión para evitar duplicados y permitir auditoría.

La RPC `convert_accepted_proposal` usa `security invoker`, exige una propuesta aceptada, valida permisos y organización, vincula o crea el cliente y opcionalmente crea proyecto y tareas en una única transacción. Una segunda ejecución devuelve la conversión existente sin repetir registros.

`pipeline_saved_views` guarda filtros de bajo volumen por empresa y usuario. RLS restringe cada fila a su propietario y exige `crm.view`; un índice parcial garantiza una sola vista predeterminada. `save_pipeline_view` valida nombre, tamaño y claves admitidas antes del `upsert`.

`pipeline_stages` conserva una clave técnica inmutable y una etiqueta visible editable por empresa. El catálogo limita tipos, colores, probabilidades y posiciones; mantiene una única etapa activa ganada y perdida. `save_pipeline_stages` usa `security invoker`, RLS y permisos efectivos de propietario. Los triggers impiden desactivar etapas críticas u ocupadas, rechazan cualquier transición de una oportunidad hacia una etapa inexistente o inactiva y auditan altas y modificaciones en `activity_log`.

`clients.merged_into_id`, `merged_at` y `merged_by` conservan la procedencia de una unificación. `merge_clients` usa `security invoker`, bloquea origen y destino, exige propietario y permisos de escritura para cada relación afectada, traslada proyectos, documentos, comprobantes y correos directos, y marca el origen como inactivo dentro de la misma transacción.

## Configuración comercial

`organizations.settings` conserva preferencias de bajo volumen separadas por dominio. `pipeline` incluye `card_limit`, `hide_empty` y `stale_days`; `quotes` incluye `document_prefix`, `validity_days`, `tax_percent`, `margin_percent`, `delivery_weeks` y `payment_terms`. La interfaz mezcla estos valores con predeterminados seguros y solo el propietario puede actualizarlos.

## Migraciones

- `20261202003456_billing_payment_balances.sql` (local): `private.apply_invoice_payment` bloquea el comprobante al insertar, verifica moneda y saldo, admite la repetición idéntica del mismo ID y actualiza el estado dentro de la transacción. `billing_summary` suma los cobros por moneda y descuenta los parciales. Un borrador o un comprobante pendiente de aprobación no constituye deuda exigible.
- `20261202003655_verified_recovery_email.sql` (local): `recovery_email_verifications` registra el correo verificado por identidad y un único desafío pendiente. Solo el servidor usa la tabla y la función `reserve_recovery_verification`; ninguna dirección preexistente se verifica automáticamente.

- Migraciones heredadas: esquema CRM e IA.
- `20260928215846_multi_company_core.sql`: tenant, módulos, seguridad e índices.
- `20260928224400_cover_foreign_keys.sql`: índices de cobertura para las 27 claves foráneas señaladas por el Performance Advisor.
- `20260929105003_team_profiles.sql`: campos profesionales, bucket privado de avatares, políticas y RPC de administración del equipo.
- `20260929105610_team_profile_visibility.sql`: visibilidad de integrantes inactivos y sus fotos para propietarios.
- `20260929111500_consolidate_profile_update_policy.sql`: política única para autoedición y administración de perfiles.
- `20260929133000_permissions_and_organizations.sql`: catálogo de permisos, preferencias y RPC administrativas.
- `20260929134500_collaboration_communications.sql`: colaboración, comunicaciones, PDF privados y notificaciones.
- `20260929140000_agent_studio.sql`: definiciones y versiones inmutables de agentes.
- `20260929141500_permission_rls_enforcement.sql`: RLS granular por módulo.
- `20260929142000_notification_preferences.sql`: actualización segura de preferencias personales.
- `20260929143500_collaboration_performance.sql`: índices de claves foráneas y políticas sin superposición.
- `20260929144000_task_watcher_user_index.sql`: cobertura específica de la relación entre seguidores y perfiles.
- `20260929150000_schedule_overdue_notifications.sql`: `pg_cron` diario para avisos de tareas vencidas, filtrado por preferencias y membresías activas.
- `20260930005036_chatgpt_oauth_connections.sql`: conexión ChatGPT por empresa y transacciones OAuth de un solo uso, sin acceso para `anon` ni `authenticated`.
- `20260930005207_chatgpt_oauth_indexes.sql`: índices de cobertura para usuario y empresa detectados por Performance Advisor.
- `20260930024955_commercial_quote_builder.sql`: permisos, cabecera extendida, etapas, conceptos, versiones, RLS, estados y guardado transaccional de presupuestos.
- `20260930111554_commercial_quote_fk_indexes.sql`: índices de cobertura en el orden exacto de las claves foráneas del módulo comercial.
- `20260930214821_conceptual_proposals.sql`: tipo de propuesta, presentación de precios, portada, narrativa ejecutiva y actualización atómica de la RPC comercial. Aplicada en Supabase como `conceptual_proposals`.
- `20260930224548_pipeline_conversion_workflow.sql`: datos de valor y probabilidad, historial de etapas, motivo de pérdida y conversión atómica de propuestas aceptadas.
- `20261001004835_pipeline_conversion_indexes.sql`: índices de cobertura para las nuevas relaciones comerciales.
- `20261001024358_client_360_saved_views_merge.sql`: vistas personales con RLS, metadatos de unificación e implementación transaccional de `save_pipeline_view` y `merge_clients`.
- `20261001025917_pipeline_saved_views_user_index.sql`: cobertura de la clave foránea de usuario detectada por Performance Advisor.
- `20261001125652_configurable_pipeline_stages.sql`: catálogo de etapas por empresa, sembrado automático, RLS, guardado transaccional y validación de movimientos. Aplicada en Supabase como versión `20261001131105`.
- `20261001131727_pipeline_stage_audit.sql`: auditoría de altas y modificaciones del catálogo. Aplicada en Supabase como versión `20261001131743`.
- `20261001163024_password_recovery_rate_limit.sql`: bitácora privada de solicitudes de recuperación con hashes, estados limitados, índices por ventana temporal, RLS sin políticas de navegador y privilegios exclusivos para `service_role`. Aplicada en Supabase como versión `20261001163306`.

## Perfiles y membresías

`profiles` contiene identidad global: nombre, email de contacto, teléfono, cargo, biografía y ruta de foto. `memberships` contiene rol, empresa y estado activo. La función `update_team_member` es `security definer`, revoca acceso anónimo, exige sesión autenticada y propietario activo, y evita desactivar o degradar al último propietario.

## Credenciales ChatGPT

`chatgpt_connections` mantiene una fila por empresa, metadatos públicos de la cuenta, modelos disponibles y tokens cifrados. `chatgpt_oauth_transactions` conserva durante diez minutos el estado hasheado, PKCE cifrado y nonce; cada fila se consume una sola vez. Ambas tablas tienen RLS sin políticas de navegador y privilegios exclusivos para `service_role`.

## Importaciones controladas

- 2026-09-29: importación transaccional del CRM provisorio para Soluciones Conectadas.
- Resultado: 65 filas en `prospects` y 65 filas relacionadas en `interactions`.
- Control posterior: cero negocios duplicados por nombre normalizado y cero interacciones huérfanas.
- Trazabilidad: las oportunidades importadas usan `source = 'Google Sheets · CRM Comercial SC y Click'`.
- Privacidad: la carga no se almacena en migraciones, scripts ni documentación del repositorio público.
