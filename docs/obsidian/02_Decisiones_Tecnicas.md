# Decisiones Técnicas

## 2026-12-14 - Bloque 15 y simulación comercial

**Decisión** Registrar cada ensayo en un historial privado independiente de la organización cliente y sus abonos operativos. Una solicitud repetida con la misma carga devuelve su revisión original.

**Motivo** Ensayar rechazos y bajas sin modificar accesos, facturar o confundir la operación de los clientes con el ingreso de SC.

**Impacto** Se requiere una migración y el rol de operador designado. La empresa interna queda fuera del análisis. Los cambios se serializan por operador institucional y cuenta, con revisión esperada.

**Alternativas consideradas** Usar el estado real de acceso afectaría a usuarios. Persistir en el navegador impediría comprobar reintentos entre sesiones.

**Archivos relacionados** 20261214235900_sc_saas_simulation.sql, saas-simulation.js y [[26_Simulacion_comercial_SC]].

## 2026-12-14 - Bloque 14.5 a 14.7 y expedientes por empresa

**Decisión** Cada nota pertenece a un registro de una sola empresa. La lectura depende del permiso vigente sobre ese registro. La constancia de revisión es independiente del resultado comercial o contable.

**Motivo** Evitar que una notificación, un acceso al directorio o un cambio de rol permitan seguir descargando documentos privados. Preservar el estado de pagos y entregas.

**Impacto** El servidor verifica origen y menciones, fija el plazo sugerido y permite revocar descargas sin borrar la historia. El portal solo recibe la marca habilitada para el cliente autenticado.

**Alternativas consideradas** Carpeta compartida por módulo y revisión de la propia carga. Se descartaron por aislamiento insuficiente y falta de revisión independiente.

**Archivos relacionados** Ver [[25_Cierre_del_bloque_14]] y las migraciones 20261214235600 a 20261214235800.

## 2026-12-14 - Bloque 14.4 e historial comercial

**Decisión**
Relacionar el historial mediante las referencias existentes de la oportunidad, el presupuesto y el cliente. Reutilizar `work_entries` para conversaciones internas. Separar PDF dirigidos al cliente en `sales-mail`.

**Motivo**
La conversión puede vincular un cliente anterior sin crear proyecto. La vinculación por propuesta conserva la trazabilidad. Mantener el archivo del correo permite descargar lo preparado sin regenerarlo con datos posteriores.

**Impacto**
Políticas de acceso por organización, módulo y ficha. La versión y fecha de modificación de la propuesta se registran junto con el correo. Cambiar la propuesta requiere preparar nuevamente el paquete antes del envío.

**Alternativas consideradas**
- Duplicar las entradas de la oportunidad en cada cliente. Mezclaría ámbitos de lectura.
- Adjuntar desde el depósito de evidencia interna. Comprometería la separación entre revisión y envío.

**Archivos relacionados**
- `assets/js/sales-history.js`, `assets/js/sales-mail.js`, `supabase/migrations/20261214235500_sales_history.sql` y `supabase/functions/communications/index.ts`.

## 2026-12-14 - Bloque 14.3 y partes de servicio

**Decisión**
Mantener la conversación interna en `work_entries` y las respuestas para el cliente en `support_messages` con publicación explícita por función. Conservar cerrado por defecto el historial existente.

**Motivo**
Un archivo o una mención del equipo puede incluir datos internos. Quien atiende debe revisar el texto y el cliente antes de compartirlo.

**Impacto**
Un registro pertenece a una empresa y a una sola orden, proyecto o ticket. El parte en PDF contiene la descripción de la visita y los datos operativos. La evidencia queda aparte. La interfaz presenta los totales de orden como parciales mientras quedan páginas de historial.

**Alternativas consideradas**
- Abrir al portal todas las respuestas previas. No permite determinar con qué intención se registraron.
- Reutilizar el directorio general de archivos. Los permisos del registro de origen pueden ser más restrictivos.

**Archivos relacionados**
- `supabase/migrations/20261214235000_work_records.sql`
- `assets/js/work-records.js`, `assets/js/visit-pdf.js` y `assets/js/support.js`.

## 2026-12-14 - Bloque 14.2 y colaboración

**Decisión**
Mantener la biblioteca de Documentos y relacionar archivos por tarea y empresa. Las menciones se validan en la base. Las opciones 1A, 2C y 3B se implementan con controles del proyecto.

**Motivo**
Reutilizar un original sin duplicarlo. La ficha se comparte entre el proyecto y el tablero.

**Impacto**
Los archivos conservan la visibilidad de la biblioteca. Reservar expedientes con permisos más estrictos para un desarrollo separado. Los controles de tareas ya usan buscador o segmentos sin instalar librerías.

**Alternativas consideradas**
Copiar archivos por módulo, guardar binarios en el respaldo JSON y reemplazar todas las listas en una única entrega.

**Archivos relacionados**
`assets/js/task-files.js`, `assets/js/task-controls.js`, `assets/js/task-collaboration.js` y [[22_Colaboracion_y_marca]].

## 2026-12-14 - Bloque 14.1 y navegación opcional

**Decisión**
Ofrecer la grilla al iniciar como preferencia local por usuario y empresa. Mantener el acceso directo a la vista elegida.

**Motivo**
La grilla obligatoria interceptó acciones de Configuración al recuperar la sesión. Las personas que trabajan todo el día en una sola pantalla se benefician de la entrada directa.

**Impacto**
La preferencia para abrir la grilla se guarda solo en este navegador. La preferencia anterior de módulo y favoritos mantiene su sincronización. No se cambió el esquema de preferencias.

**Alternativas consideradas**
- Abrir la grilla en cada ingreso o reemplazar la navegación lateral.

**Archivos relacionados**
- `assets/js/launcher.js`, `assets/js/app.js` y `tests/workbench.spec.js`.

## 2026-12-14 - Bloque 14 y preparación de comprobantes

**Decisión**

Ofrecer la preparación manual del comprobante desde la ficha del proyecto y las operaciones finalizadas. Completar solo cliente, proyecto cuando corresponda y moneda. Mantener el importe a cargo del operador y abrir en Borrador.

**Motivo**

Puede haber anticipos, entregas parciales o un comprobante previo. El importe del presupuesto no siempre coincide con lo que corresponde cobrar. No copiar textos de agenda a documentos administrativos.

**Impacto**

La relación de proyecto utiliza el campo existente. En turnos y órdenes se facilita la carga, sin vínculo persistente entre trabajo y documento. Un mismo servicio podría tener más de un comprobante con números distintos. Antes de automatizar se debe definir la relación, las anulaciones y las reglas de duplicación.

**Alternativas consideradas**

Se descartaron la emisión al finalizar el turno y la copia automática del presupuesto. Se conserva el circuito de Administración.

**Archivos relacionados**

`assets/js/app.js`, `assets/js/operations.js` y `tests/pilots.spec.js`.

## 2026-12-14 - Bloque 13 y consultas autorizadas

**Decisión**
Usar claves de consulta predefinidas. Ejecutar la lectura con los permisos y las políticas del usuario. Reservar la configuración de reglas a los propietarios. Cada regla actúa en la pantalla de quien consulta.

**Motivo**
Las colecciones que carga el navegador pueden estar incompletas. La comparación y el detalle deben corresponder a la misma consulta y respetar el alcance de cada sesión.

**Impacto**
La búsqueda filtra palabras en el dispositivo. El servidor recibe una clave, calcula los totales y registra metadatos. Las reglas evaluadas en pantalla no producen envíos ni escrituras comerciales.

**Alternativas consideradas**
Se descartó calcular saldos a partir de una página y se pospuso el uso de un modelo conversacional.

**Archivos relacionados**
`assets/js/insight-data.js`, `assets/js/insights.js` y `supabase/migrations/20261214230000_insight_catalog.sql`.

## 2026-12-14 - Separar reemplazo, identidad y permiso

**Decisión** Registrar una cobertura por ausencia. La empresa elige si es obligatoria al aprobar. Mantener invitaciones independientes para personal y clientes.

**Motivo** Una persona puede cubrir una función sin acceso a la cuenta de su compañero. El cliente debe poder ingresar sin recibir un rol interno.

**Impacto** Reservar el reemplazo desde la solicitud, poder reasignarlo hasta el último día y conservar la decisión original. Las invitaciones al portal se entregan exclusivamente por correo con confirmación del propietario. Una renovación reemplaza el permiso anterior.

**Alternativas consideradas**

- Copiar permisos durante la ausencia ampliaría el acceso a datos de terceros.
- Mostrar al propietario el enlace de alta de un cliente permitiría activar una identidad externa sin comprobar su buzón.

**Archivos relacionados**

- `supabase/migrations/20261214215000_staff_coverage.sql`
- `supabase/migrations/20261214220000_portal_invitations.sql`
- `supabase/functions/send-access/deliver.js`

## 2026-12-14 - Separar disponibilidad, activación y uso

**Decisión**

El plan fija el máximo, el propietario selecciona módulos y los permisos de cada usuario limitan las acciones. Las empresas existentes parten sin pausas. Los favoritos del dispositivo solo almacenan identificadores de vistas por empresa y usuario.

**Motivo**

Una sugerencia por rubro puede cambiar sin interrumpir registros existentes. Un enlace guardado tampoco debe habilitar una función por sí mismo.

**Impacto**

La tienda necesita dependencias, historial y comprobación en servidor. La ayuda parte de consultas permitidas sobre datos ya disponibles. Evitamos agregar bibliotecas para el menú, la animación o las consultas.

**Alternativas consideradas**

- Ocultar solo el menú dejaría rutas y acciones sin cubrir.
- Enviar el contexto completo a un modelo expondría información innecesaria.

**Archivos relacionados**

- `assets/js/module-store.js`, `assets/js/launcher.js`, `assets/js/context-help.js` y la migración `company_module_store`.

## 2026-12-14 - Administración central y fichas laborales por empresa

**Decisión**
Un operador designado que mantiene su rol de propietario en SC abre empresas. El creador queda como propietario de la nueva cuenta. Los propietarios y administradores locales con lectura y edición de empleados gestionan sus propios catálogos. El cargo y el puesto se separan de los permisos. Una ficha admite una cuenta activa y una foto independiente. La foto del usuario es el respaldo visual.

**Motivo**
SC necesita operar su empresa y gestionar las altas del servicio. Un empleado puede trabajar sin ingresar al ERP. Las bajas del catálogo deben conservar las asignaciones históricas.

**Impacto**
El alta queda bloqueada hasta designar operador. Un propietario puede revisar su propio parte para permitir equipos de una persona. Los demás editores de proyectos solo revisan partes ajenos. Ninguna decisión envía dinero o genera facturación automática.

**Alternativas consideradas**
- Autorizar el alta por nombre de empresa o propietario local daría control entre empresas.
- Compartir la foto como único atributo del usuario impediría gestionar fichas de personal sin acceso.

**Archivos relacionados**
- `assets/js/platform.js`, `assets/js/employees.js`, `assets/js/employee-photos.js`, `assets/js/people.js`, `assets/js/project-execution.js` y migraciones del 14 de diciembre desde `043000`.

## 2026-12-14 - Separar relación laboral, acceso y administración de plataforma

**Decisión**
Mantener el puesto, descripción, área y responsable en una ficha laboral por empresa. Reservar Equipo para permisos. La operación global de cuentas exige una asignación privada adicional al rol propietario.

**Motivo**
Se puede incorporar personal sin acceso al ERP y organizar a SC sin mezclar sus datos con las pruebas.

**Impacto**
Las fichas laborales no otorgan acceso ni cambian membresías. Los planes delimitan complementos y no generan cobros. Los operadores no se asignan por nombre o por alta de empresa.

**Alternativas consideradas**
Se descartó deducir jefaturas de roles de acceso o de títulos de perfil globales. Un usuario puede ocupar puestos distintos en distintas empresas.

**Archivos relacionados**
`assets/js/employees.js`, `assets/js/platform.js` y ambas migraciones del 14 de diciembre.

## 2026-12-13 - Perfiles combinables y módulos de operación

**Decisión**
Usar plantillas de rubro para recomendar módulos y configurar campos. Cada propietario confirma su selección. La base controla los módulos incluidos, la activación por empresa y los permisos por usuario.

**Motivo**
Una empresa puede prestar servicios y vender productos a la vez. Los movimientos de stock y los turnos se comparten entre actividades de esa empresa.

**Impacto**
El límite inicial de cuatro perfiles y la inclusión de los cuatro módulos son parámetros del piloto, sin contratación automática. Las empresas existentes arrancan con los complementos apagados. Las bajas conservan registros. La gestión de salud se limita a probar recepción con datos ficticios.

**Alternativas consideradas**
- Una instalación por sector duplicaría reglas de negocio y mantenimiento.
- Mezclar el catálogo con `organizations.settings` permitiría sobrescribir la selección al guardar ajustes comerciales.

**Archivos relacionados**
- `assets/js/industries.js`, `assets/js/operation-data.js` y `supabase/migrations/20261214010811_industry_workspaces.sql`.

## 2026-09-28 - Aislamiento multiempresa por fila

**Decisión:** todas las entidades operativas usan `organization_id` y políticas RLS basadas en membresías.

**Motivo:** una persona puede trabajar con varias empresas sin mezclar información.

**Impacto:** toda consulta y mutación del frontend incluye la empresa activa.

**Alternativas consideradas:** una base por empresa; una aplicación separada por cliente.

**Archivos relacionados:** `supabase/migrations/20260928215846_multi_company_core.sql`, `assets/js/app.js`.

## 2026-09-28 - Autorización fuera de user_metadata

**Decisión:** el rol efectivo vive en `memberships.role`.

**Motivo:** `user_metadata` puede ser editado por el usuario y no es una fuente segura de autorización.

**Impacto:** el trigger crea un perfil básico y RLS verifica membresías activas.

## 2026-09-28 - Administración interna no fiscal

**Decisión:** comprobantes y pagos son registros internos con `is_fiscal=false`.

**Motivo:** el módulo organiza operación y cobranzas, pero no reemplaza ARCA ni un sistema fiscal homologado.

## 2026-09-28 - Repositorio y despliegue separados

**Decisión:** sitio comercial en `Ventas`; portal operativo en `SC-Gestion` con ciclos de publicación separados.

**Motivo:** separar código público, datos internos y ciclo de despliegue.

## 2026-09-29 - Frontend público con datos protegidos

**Decisión:** publicar la interfaz estática en GitHub Pages bajo `erp.scsolucionesconectadas.com.ar`, manteniendo toda autorización y aislamiento de datos en Supabase Auth, permisos y RLS.

**Motivo:** GitHub Pages no ofrece control de acceso al frontend; la aplicación no contiene secretos y el límite de confianza ya está en backend.

**Impacto:** el repositorio y los archivos estáticos son públicos. Se agrega `noindex`, `robots.txt`, CSP, 404 propia y CORS limitado al dominio real. Ningún secreto puede formar parte del bundle.

**Alternativas consideradas:** hosting privado con repositorio privado; queda como evolución posible si se requiere ocultar también el código de interfaz.

**Archivos relacionados:** `index.html`, `agents.html`, `404.html`, `robots.txt`, `supabase/functions/ai-agent/index.ts`, `supabase/functions/communications/index.ts`.

## 2026-09-28 - Cambio obligatorio de contraseña inicial

**Decisión:** las cuentas aprovisionadas con una contraseña temporal no pueden cerrar el diálogo ni operar el portal hasta establecer una clave nueva de al menos ocho caracteres y diferente del usuario.

**Motivo:** las claves iniciales conocidas son útiles solo para el primer acceso y no deben permanecer como credenciales operativas.

**Impacto:** botón de cierre, fondo y tecla `Escape` respetan el bloqueo. El portal se libera únicamente después de actualizar Supabase Auth y limpiar `profiles.must_change_password`.

**Alternativas consideradas:** mostrar solo una recomendación descartable; descartada porque permite conservar credenciales predecibles.

**Archivos relacionados:** `assets/js/app.js`, `docs/obsidian/10_UI_UX_Diseno.md`.

## 2026-09-29 - Perfil global y permisos por empresa

**Decisión:** los datos personales y profesionales se mantienen en `profiles`, mientras que el rol y el estado de acceso pertenecen a `memberships` para cada empresa.

**Motivo:** una persona puede participar en más de una empresa con responsabilidades distintas sin duplicar su identidad.

**Impacto:** el propietario administra perfiles, roles y estado mediante `update_team_member`; las fotos se guardan en el bucket privado `profile-avatars` y se muestran mediante URLs firmadas.

**Alternativas consideradas:** guardar el rol en `profiles` o permitir edición directa desde el navegador; ambas se descartaron porque romperían el modelo multiempresa o debilitarían las validaciones.

**Archivos relacionados:** `supabase/migrations/20260929105003_team_profiles.sql`, `supabase/migrations/20260929105610_team_profile_visibility.sql`, `assets/js/app.js`.

La RPC es deliberadamente `security definer` porque actualiza perfil y membresía en forma atómica. Solo se concede a `authenticated`, vuelve a validar la sesión y el rol `owner` dentro de PostgreSQL, fija `search_path` y no confía en datos del navegador.

## 2026-09-29 - Permisos granulares por empresa

**Decisión:** combinar permisos predeterminados por rol con excepciones JSON por membresía y validarlos tanto en RLS como en las RPC.

**Motivo:** una misma persona puede tener capacidades diferentes según la empresa, sin multiplicar roles rígidos.

**Impacto:** la interfaz oculta acciones por módulo y PostgreSQL continúa siendo la autoridad final. Solo un propietario puede delegar propiedad o capacidades de administración equivalentes.

**Archivos relacionados:** `supabase/migrations/20260929133000_permissions_and_organizations.sql`, `supabase/migrations/20260929141500_permission_rls_enforcement.sql`, `assets/js/app.js`.

## 2026-09-29 - Versionado de agentes y secretos solo en servidor

**Decisión histórica:** separar definiciones editables de versiones publicadas inmutables. La restricción posterior por variable de modelos quedó reemplazada el 2026-09-29 por el catálogo de la cuenta ChatGPT conectada.

**Motivo:** conservar trazabilidad, permitir rollback conceptual y evitar que un valor del navegador elija modelos o credenciales no autorizados.

**Impacto:** `agents.manage` configura y publica; `agents.run` ejecuta. Cada ejecución registra versión, duración y uso informado por la API.

**Archivos relacionados:** `supabase/migrations/20260929140000_agent_studio.sql`, `supabase/functions/ai-agent/index.ts`, `assets/js/agents.js`.

## 2026-09-29 - Comunicaciones y documentos internos

**Decisión:** generar PDF no fiscales en el navegador, almacenarlos de forma privada y enviar correos mediante una Edge Function con Resend e idempotencia.

**Motivo:** la clave del proveedor y el acceso a adjuntos no deben llegar al navegador; los documentos necesitan historial y aislamiento por empresa.

**Impacto:** los envíos requieren `communications.send`; los PDF mantienen marca no fiscal, versión y trazabilidad.

**Alternativas consideradas:** `mailto:` sin trazabilidad y claves de proveedor en el frontend; ambas se descartaron.

**Archivos relacionados:** `assets/js/workspace.js`, `supabase/functions/communications/index.ts`, `supabase/migrations/20260929134500_collaboration_communications.sql`.

## 2026-09-29 - Plan de ChatGPT mediante OAuth por empresa

**Decisión:** reemplazar la autenticación con clave API por Sign in with ChatGPT usando Authorization Code, PKCE y OIDC. Cada empresa mantiene una sola cuenta conectada y Agent Studio usa únicamente sus modelos disponibles.

**Motivo:** SC usará el plan de ChatGPT autorizado por la persona, sin solicitar claves API, copiar cookies ni almacenar contraseñas.

**Impacto:** los tokens se cifran con AES-GCM y se guardan solo en tablas privadas; el callback valida estado, nonce, firma, emisor y audiencia. `ai-agent` ejecuta con `store: false` y `stream: true` y confirma solo `response.completed`.

**Alternativas consideradas:** clave de proyecto OpenAI y automatización de la sesión web. La primera no coincide con el modelo de acceso requerido; la segunda se descarta por insegura y no oficial.

**Archivos relacionados:** `supabase/functions/chatgpt-oauth/index.ts`, `supabase/functions/_shared/chatgpt-plan.ts`, `supabase/functions/ai-agent/index.ts`, `supabase/migrations/20260930005036_chatgpt_oauth_connections.sql`.

## 2026-09-29 - Microinteracciones sin nueva dependencia

**Decisión:** adaptar patrones de feedback visual de Uiverse con CSS propio y el sistema SC, sin copiar un componente completo ni agregar una librería.

**Motivo:** botones, campos y pestañas necesitan mejor respuesta visual, pero las transiciones existentes cubren el caso con menor peso y mantenimiento.

**Impacto:** foco visible, hover, presión, brillo y movimiento breve respetan `prefers-reduced-motion`; las pestañas de Configuración no muestran scrollbar vertical.

**Archivos relacionados:** `assets/css/app.css`, `assets/js/workspace.js`.

## 2026-09-29 - Importación privada e idempotente del CRM provisorio

**Decisión:** migrar los datos operativos directamente desde la hoja autorizada hacia Supabase mediante una única transacción idempotente, sin crear una migración de datos ni guardar el contenido de la hoja en Git.

**Motivo:** los contactos contienen datos personales y comerciales reales; el repositorio público debe conservar solo código y documentación no sensible.

**Impacto:** se incorporaron 65 oportunidades y 65 interacciones a Soluciones Conectadas. La carga evita duplicados por empresa y negocio, conserva responsables y fechas, y revierte el lote completo ante cualquier restricción inválida.

**Alternativas consideradas:** versionar los registros en SQL o importarlos manualmente desde el navegador. Se descartaron por exposición de datos y mayor riesgo de errores parciales.

**Archivos relacionados:** ninguno; la operación se ejecutó de forma controlada contra Supabase y solo se documentan sus conteos.

## 2026-09-30 - Presupuestos guiados separados de facturación

**Decisión:** modelar el presupuesto como una propuesta comercial versionada, compuesta por etapas y conceptos, sin convertir la planilla de referencia en una pantalla ni mezclarla con comprobantes internos.

**Motivo:** el equipo necesita construir alcance y precio desde el requerimiento del cliente, conservar el costo y margen para uso interno y entregar un PDF que muestre únicamente valores comerciales.

**Impacto:** `proposals` conserva la cabecera; `proposal_sections`, `proposal_items` y `proposal_versions` agregan desglose e historial. Solo `save_commercial_proposal` escribe estas tablas, recalcula totales y controla la secuencia `borrador/revisión/aprobada/enviada/aceptada o rechazada`.

**Alternativas consideradas:** replicar el Excel completo y permitir escrituras directas desde el navegador. Se descartaron por complejidad visual, riesgo de datos parciales y manipulación de importes.

**Archivos relacionados:** `assets/js/quotes.js`, `supabase/migrations/20260930024955_commercial_quote_builder.sql`, `supabase/migrations/20260930111554_commercial_quote_fk_indexes.sql`.

## 2026-09-30 - Pipeline acotado y configuración comercial por empresa

**Decisión:** mantener todas las etapas disponibles para arrastrar oportunidades, limitar la cantidad visible por columna y desplazar cada lista internamente. Los valores operativos se guardan en `organizations.settings` bajo `pipeline` y `quotes`.

**Motivo:** el volumen importado hacía crecer la página completa y volvía difícil comparar etapas. A la vez, los criterios documentales deben pertenecer a cada empresa y no quedar fijos en el navegador.

**Impacto:** el propietario define límite por etapa, días sin actividad, ocultamiento de vacías, prefijo, vigencia, impuesto, margen, plazo y condición de pago. El pipeline aplica esos valores inmediatamente y los nuevos presupuestos los toman como base editable.

**Alternativas consideradas:** paginar todo el tablero o crear nuevas tablas de preferencias. Se descartaron por cortar la lectura transversal del kanban y por agregar una migración innecesaria para una configuración estructurada de bajo volumen.

**Archivos relacionados:** `index.html`, `assets/css/app.css`, `assets/js/app.js`, `assets/js/workspace.js`, `assets/js/quotes.js`.

## 2026-09-30 - Propuestas conceptuales sobre el mismo núcleo comercial

**Decisión:** extender `proposals` con un tipo conceptual y metadatos de presentación, manteniendo el presupuesto detallado y la misma escritura transaccional.

**Motivo:** las propuestas reales de SKAL y Hospital combinan relato ejecutivo, módulos, funcionalidades, alternativas e inversión; duplicar el módulo produciría estados, permisos y versiones inconsistentes.

**Impacto:** cada documento elige portada, resumen, objetivo y visibilidad de precios por concepto, módulo o solo total. El PDF adopta una composición administrativa SC inspirada en el recibo de referencia, preserva la proporción del logo, agrega pie por página y superpone una marca de agua clara mientras el documento no fue enviado.

**Alternativas consideradas:** generar un PDF fijo fuera del sistema o crear tablas separadas para propuestas conceptuales. Se descartaron por falta de reutilización, trazabilidad y control de versiones.

**Archivos relacionados:** `assets/js/quotes.js`, `assets/css/app.css`, `supabase/migrations/20260930214821_conceptual_proposals.sql`.

## 2026-09-30 - Conversión asistida y auditoría del pipeline

**Decisión:** convertir una propuesta aceptada únicamente mediante confirmación humana, con búsqueda previa de clientes similares, selección entre vincular o crear y una operación atómica en PostgreSQL.

**Motivo:** aceptar una propuesta expresa intención comercial, pero no garantiza que deba duplicarse un cliente, abrirse un proyecto o crearse siempre el mismo conjunto de tareas.

**Impacto:** el pipeline incorpora valor, probabilidad, antigüedad e historial por etapa. Los cierres perdidos requieren motivo y la conversión deja vínculos de origen en propuesta, cliente y proyecto. `convert_accepted_proposal` es idempotente, usa `security invoker` y vuelve a validar organización y permisos.

**Alternativas consideradas:** conversión automática al aceptar y escrituras separadas desde el navegador. Se descartaron por riesgo de duplicados y estados parciales.

**Archivos relacionados:** `assets/js/conversion.js`, `assets/js/app.js`, `assets/js/quotes.js`, `supabase/migrations/20260930224548_pipeline_conversion_workflow.sql`, `supabase/migrations/20261001004835_pipeline_conversion_indexes.sql`.

## 2026-10-01 - Cliente 360 y consolidación auditable

**Decisión:** construir la ficha 360 desde las relaciones existentes y mantener las vistas del pipeline como preferencias personales. Los duplicados se consolidan mediante una RPC transaccional que inactiva, pero no elimina, el registro origen.

**Motivo:** duplicar resúmenes agregados produciría datos desactualizados; compartir filtros sin un modelo de gobierno agregaría ruido entre roles; borrar un cliente duplicado eliminaría trazabilidad comercial.

**Impacto:** `pipeline_saved_views` usa RLS por empresa y usuario. `clients` incorpora `merged_into_id`, `merged_at` y `merged_by`. `merge_clients` mueve proyectos, documentos, comprobantes y correos directos, completa datos faltantes del cliente definitivo y conserva las propuestas históricas dentro de la familia que Cliente 360 consulta.

**Alternativas consideradas:** tabla materializada de Cliente 360, vistas compartidas por empresa y borrado físico del duplicado. Se descartaron por sincronización, permisos todavía no definidos y pérdida de auditoría.

**Archivos relacionados:** `assets/js/customer360.js`, `assets/js/app.js`, `supabase/migrations/20261001024358_client_360_saved_views_merge.sql`, `supabase/migrations/20261001025917_pipeline_saved_views_user_index.sql`.

## 2026-10-01 - Etapas configurables con identidad técnica estable

**Decisión:** separar la clave técnica de cada etapa de su etiqueta visible. La empresa puede personalizar etiqueta, orden, probabilidad y color, pero los registros comerciales e historiales siguen referenciando una clave inmutable.

**Motivo:** permitir que cada empresa adapte su lenguaje comercial sin reescribir oportunidades, historial ni automatizaciones que dependen de `Prospecto`, `Propuesta enviada`, `Negociación`, `Cliente` y `No interesado`.

**Impacto:** `pipeline_stages` se aísla por empresa con RLS. `save_pipeline_stages` valida y guarda el catálogo en una transacción como `security invoker`; los triggers protegen etapas críticas, etapas ocupadas y transiciones inválidas, y registran cambios en `activity_log`. El frontend consume el catálogo en filtros, formularios, Kanban, métricas y reportes.

**Alternativas consideradas:** guardar solo etiquetas en `organizations.settings` o migrar `prospects.status` al renombrar. Se descartaron porque la primera no modela integridad y la segunda rompería trazabilidad y acoplaría cada edición visual a una migración de datos.

**Archivos relacionados:** `assets/js/app.js`, `assets/js/workspace.js`, `assets/css/app.css`, `supabase/migrations/20261001125652_configurable_pipeline_stages.sql`, `supabase/migrations/20261001131727_pipeline_stage_audit.sql`.

## 2026-10-01 - MFA TOTP y recuperación separada del email técnico

**Decisión:** usar el MFA TOTP nativo de Supabase y una Edge Function propia para recuperación. La función genera el enlace para la identidad interna, pero lo envía al correo profesional del perfil mediante Resend.

**Motivo:** las identidades usan `usuario@crm.sc.local` para conservar el acceso por nombre de usuario; el flujo nativo de email no puede entregar mensajes a ese dominio interno.

**Impacto:** el portal exige el desafío TOTP antes de mostrar datos cuando la cuenta tiene un factor verificado. La recuperación no enumera usuarios, limita cinco solicitudes por hora mediante hashes privados y queda inactiva si faltan secretos o un correo real. Cambiar la contraseña desde una sesión normal exige la contraseña actual.

**Alternativas consideradas:** enviar directamente a `@crm.sc.local`, exponer un buscador público de usuarios o migrar de inmediato todas las identidades Auth a emails reales. Se descartaron por imposibilidad de entrega, enumeración de cuentas y ruptura del acceso actual por usuario.

**Archivos relacionados:** `assets/js/app.js`, `index.html`, `supabase/functions/account-recovery/index.ts`, `supabase/migrations/20261001163024_password_recovery_rate_limit.sql`.
