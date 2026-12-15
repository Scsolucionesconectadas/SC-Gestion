# Bitácora de Desarrollo

## 2026-12-14 - Bloque 15

**Cambios realizados** Simulación comercial con plan, cupo, prueba, importe confirmado, renovación, mora, atención, baja y exportación. Indicadores por cuenta y moneda.

**Archivos modificados** index.html, platform.js, app.js, saas-simulation.js, saas-views.js, saas.css, ayuda, migración 20261214235900, tests/session-employees.spec.js y tests/sql/saas-simulation.sql.

**Validaciones realizadas** Pasaron npm run lint, las 123 pruebas Playwright y 29 archivos SQL tras aplicar 68 migraciones en una base aislada. Prueba de dos renovaciones concurrentes, recorrido de navegador contra RPC locales y exportación de seis eventos. Ver [[26_Simulacion_comercial_SC]].

**Pendientes detectados** Ensayo con Supabase real y portabilidad. Sin publicación ni cargos.

## 2026-12-14 - Bloque 14.5 a 14.7

**Cambios realizados** Notas con menciones y evidencia operativa, revisión y revocación en Administración y Empleados, marca por canal, detalle de indicadores y control de acceso directo.

**Archivos modificados** record-dialog, record-notes, document-review, review-queue, commercial-report, brand, workspace, portal, agents, app, formularios y estilos relacionados. Migraciones y pruebas en [[25_Cierre_del_bloque_14]].

**Validaciones realizadas** Lint, 67 migraciones desde cero, 28 archivos SQL en PostgreSQL aislado, concurrencia con dos operadores, pruebas de navegador y plan de 40 páginas. Ver resultados en [[25_Cierre_del_bloque_14]].

**Pendientes detectados** Ensayo con sesiones reales de dos empresas, archivos y correo controlado. Sin cambios remotos.

## 2026-12-14 - Bloque 14.4

**Cambios realizados**
- Recorrido de la venta y registros privados por ficha. Filtros de vigencia y conversión, parámetros del propietario y guía contextual. Paquete opcional con presupuesto y anexos revisados.
- Los PDF aprobados usan la marca de la empresa sin la indicación de borrador. Los dos ejemplos breves caben en una página.

**Archivos modificados**
- `index.html`, módulos comerciales de `assets/js/`, `assets/css/sales-history.css`, migración `20261214235500_sales_history.sql` y función `communications`. Pruebas y documentación en [[24_Historial_comercial]].

**Validaciones realizadas**
- Lint, 110 pruebas de navegador y 14 pruebas enfocadas tras los últimos ajustes visuales. Tres pruebas de la función con dependencias simuladas, 64 migraciones en PostgreSQL 17 aislado y ocho guiones SQL. Revisión de PDF en ARS y USD y del plan de 34 páginas.

**Pendientes detectados**
- Autenticación y Storage administrados, conciliación de archivos, inspección de contenido y entrega por correo en ensayo. Sin publicación ni mensajes externos.

## 2026-12-14 - Bloque 14.3

**Cambios realizados**
- Configuración de servicio por empresa. Vistas de carga semanal, archivos privados, notas, menciones, partes, descarga de PDF y respuesta con vista previa para el cliente. Recorrido en [[23_Servicio_y_entregas]].

**Archivos modificados**
- `index.html`, `portal.html`, módulos de servicio, soporte, proyectos y operación en `assets/js/` y estilos en `assets/css/`.
- Migración `20261214235000_work_records.sql`, pruebas SQL y Playwright. Ver [[06_Comandos_Runbook]].

**Validaciones realizadas**
- Reproducción local de 63 migraciones en PostgreSQL 17 con servicios simulados y seis guiones SQL. Pasaron las 106 pruebas de navegador. Revisión visual del PDF y de vistas entre 320 y 1366 px. Lint del proyecto.

**Pendientes detectados**
- Storage real, sesiones de dos empresas, revocaciones en línea, conciliación de archivos y piloto antes de publicar. Ver [[05_Pendientes]].

## 2026-12-14 - Bloque 14.2

**Cambios realizados**
Ficha de tarea compartida entre Tareas y Proyectos con edición, archivos, búsqueda de personas y menciones. Selector de empresa bajo el perfil, cabecera adaptable, preferencia de fondo y controles 1A, 2C y 3B. Plan actualizado y materiales de revisión externos al sitio.

**Archivos modificados**
`index.html`, `assets/css/collaboration.css`, `assets/js/app.js`, `workspace.js`, `brand.js`, ayuda y tres archivos `task-*.js`. Migración `20261214233000_task_documents.sql`, `tests/collaboration.spec.js`, `tests/sql/task-documents.sql` y notas de seguimiento.

**Validaciones realizadas**
`npm run lint` correcto. `npm test` con 102 pruebas aprobadas. PostgreSQL 17 local con 62 migraciones y sustitutos para servicios de Supabase. Pasaron los ensayos SQL de adjuntos, ejecución de proyecto y consultas de ayuda. En 16 combinaciones de cuatro anchos y cuatro formularios el botón final quedó a entre 13 y 23 px del borde. Plan de 26 páginas verificado en HTML y PDF.

**Pendientes detectados**
Pruebas con el almacenamiento y roles en un entorno autorizado, conciliación de archivos y expansión por módulo. Sin despliegue ni cambios en producción. Ver [[22_Colaboracion_y_marca]].

## 2026-12-14 - Bloque 14.1

**Cambios realizados**
- Se añadió una opción local de grilla inicial, íconos en dos capas, marca por empresa, ayudas en la tienda y logo para presupuestos, comprobantes, recibos, compras y tickets.
- El proyecto se abre en cuatro secciones enlazables. El alta admite un proyecto de la empresa activa y las subtareas nuevas heredan el vínculo.
- El plan ilustrado de 21 páginas distingue las implementaciones locales, los pilotos y el trabajo pendiente. La nota [[21_Revision_de_experiencia]] consolida el alcance.

**Archivos modificados**
- `index.html`, `assets/css/workbench.css`, `assets/js/app.js`, `workspace.js`, `project-space.js`, `brand.js`, `module-sign.js`, `launcher.js`, `context-help.js`, `industry-settings.js`, `workflow-guide.js`, documentos y llamadas de compras y POS. Pruebas en `tests/workbench.spec.js`.

**Validaciones realizadas**
- `npm run lint` y `npm test`. La primera regresión encontró dos accesos interceptados por el menú. Tras la corrección pasaron 98 pruebas de navegador. Se verificaron preferencias, historial, tarea vinculada, filtros de acceso, logo local y cambio de empresa.
- Revisión de pantallas en Edge, proporción de un logo de prueba vertical en jsPDF y descarte de un origen externo. Plan HTML comprobado en 320, 390, 768, 1024 y 1440 px. Inspección del PDF renderizado con PDFium.

**Pendientes detectados**
- Contrastar costos, impresiones y permisos con dos empresas de ensayo. Completar el inventario de unidades y estilos módulo por módulo. Cambios locales, sin publicación ni migración.

## 2026-12-14 - Bloque 14

**Cambios realizados**
- Se agregaron los espacios aislados de cosmética, taller y consultorio general. El enlace anterior de consultorio mantiene su perfil combinado y se muestra como Oftalmología. Cada una de las siete pruebas incluye su recorrido.
- La demo conserva la fecha de envío de la propuesta. Se puede iniciar un comprobante desde la ficha de proyecto, un turno finalizado o una orden entregada. La aplicación vuelve a comprobar el acceso y la empresa al guardar.
- El formulario permanece en borrador hasta seleccionar un estado y guardar. Se evita el doble envío mientras se procesa y se comprueba el número interno en la colección de la empresa.

**Archivos modificados**
- `index.html`, `assets/css/platform.css`, `assets/js/app.js`, `assets/js/platform.js`, `assets/js/workspace.js`, `assets/js/operations.js`, `assets/js/quotes.js`, `tests/pilots.spec.js` y notas relacionadas.

**Validaciones realizadas**
- Browser plugin not available. Playwright en Microsoft Edge con datos sintéticos. Se revisó la guía de Servicios en escritorio, la de Taller a 390 px y el formulario de comprobante sin desborde horizontal a 390 px. Se comprobó el ancho de las guías de operación a 360 px.
- La suite general pasó 94 de 95 casos. El selector de la prueba de permisos coincidía con un botón oculto. Se acotó a `#projectGrid` y pasó al repetir el caso. Después pasaron juntos los ocho casos de `pilots.spec.js`. Duraciones en [[19_Navegacion_y_modulos]].
- `npm run lint` y las cuatro pruebas de `node --test tests/sc-copy.test.mjs` pasaron.

**Pendientes detectados**
- Pilotos de ensayo con permisos de servidor y sesiones reales. Decidir sobre la relación persistente entre comprobantes y trabajos. Sin cambios en la base, servicios externos, credenciales o publicación. Ver [[05_Pendientes]].

## 2026-12-14 - Bloque 13

**Cambios realizados**
- Nueve consultas con comprobación de acceso por empresa, permisos de origen, paginación, límite por actor y registro de eventos. Ayuda reconoce términos de búsqueda locales.
- Reportes compara períodos, muestra fechas ausentes y desglosa saldos por moneda. El propietario puede simular, confirmar y desactivar una regla visual.

**Archivos modificados**
- `index.html`, `assets/css/insights.css` y los módulos de Ayuda, Reportes y Configuración de `assets/js/`.
- `20261214230000_insight_catalog.sql`, pruebas de navegador y SQL, verificación de copias y notas de Obsidian.

**Validaciones realizadas**
- 87 pruebas de Playwright en Edge. Tras los ajustes finales se repitieron las 7 de Ayuda y Reportes. Revisión de escritorio y móvil con la demo de servicios y el consultorio de prueba.
- PostgreSQL 17 aislado, 60 migraciones sin cron y 23 archivos de pruebas. Se repitió `insights.sql` con acceso a cobros sin permiso del directorio, revocación de la membresía y desactivación de la regla.
- `npm run lint` y las cuatro pruebas de `sc-copy` pasaron. La prueba del cliente usa una RPC simulada y la de PostgreSQL ejecuta la función real en local.

**Pendientes detectados**
- Pilotear con PostgREST y dos sesiones en ensayo. Quedan pendientes la publicación de los bloques 12.2 y 13 y la integración conversacional. Ver [[20_Plan_Maestro_SC]].

## 2026-12-14 - Bloque 12.2. Personas y portal

**Cambios realizados**

- Filtro de cuentas, equipos plegables, reemplazo por ausencia, regla de aprobación y calendario de coberturas.
- Invitaciones por correo con confirmación, historial de altas y autorizaciones, activación externa aislada y consulta del saldo por comprobante.

**Archivos modificados**

- Empleados, Equipo, Clientes, portal, activación, guías y estilos. Funciones `activate-team` y `send-access`. Migraciones `staff_coverage` y `portal_invitations`. Pruebas y control de copia.

**Validaciones realizadas**

- PostgreSQL 17 aislado, 59 migraciones sin cron y 22 archivos de pruebas SQL con datos ficticios. Dos conexiones intentaron reservar y ausentar al mismo reemplazante en fechas coincidentes. Se aceptó una solicitud y la otra recibió `coverage_conflict`.
- Políticas de fotos y documentos con dos empresas simuladas, vencimientos, revocación, aprobación y separación de cuentas. Las seis funciones sustituidas coincidían con sus definiciones de origen antes del cambio.
- 84 pruebas de regresión aprobadas en la segunda corrida, pantallas de Empleados de 320 a 1600 px, lint y cuatro pruebas de comparación. Después pasaron las 28 pruebas dirigidas de Empleados, Equipo, sesión y portal. El caso ampliado confirmó que la regla de reemplazo se guarda, informa el resultado y bloquea la aprobación sin cobertura. Correo simulado.

**Pendientes detectados**

- Piloto autorizado con correo real y dos sesiones. Mantener la recuperación personal y el alta real de la ficha pendiente fuera de estas pruebas. Ver [[05_Pendientes]].

## 2026-12-14 - Bloque 11. Rentabilidad, cobros y abonos

**Cambios realizados**

- Contraste de la versión aceptada con el presupuesto vigente, horas aprobadas por tarifa, gastos netos y ejecución por moneda. Historial con recibos PDF por pago. Alertas de renovación y consumo por período.
- Parámetros por empresa y escenario de prueba de servicios independiente. Protección de cobros repetidos por referencia en el mismo documento.

**Archivos modificados**

- `assets/js/financials.js`, `project-performance.js`, `receipt.js`, `services-sample.js`, módulos de empresa y operaciones, `assets/css/financials.css` e `index.html`.
- Migración `project_balances`, control de copia, pruebas de navegador y PostgreSQL.

**Validaciones realizadas**

- PostgreSQL 17 local con 57 migraciones sin cron y 22 archivos SQL. En dos conexiones concurrentes, una renovación produjo un solo período. Con un cargo de 1250,25 y dos pedidos por la misma transferencia de 400 se registró un pago y quedaron 850,25.
- Parámetros y datos aislados, moneda, tarifas, soporte y PDF en Edge. Lectura del PDF de ensayo con pypdf, pruebas de interfaz desde 320 hasta 1440 px, lint y cuatro verificaciones de copia. Las tres definiciones del servidor coincidían con la línea base local antes del cambio.

**Pendientes detectados**

- Piloto con dos empresas y roles reales. Ver [[05_Pendientes]] y [[20_Plan_Maestro_SC]].

## 2026-12-14 - Bloque 10. Agenda, órdenes, devoluciones y saldos

**Cambios realizados**

- Agenda con reglas por empresa, turnos por profesional y recurso, bloqueos, reprogramación y ausencias. Aprobación de órdenes por clientes expresamente habilitados.
- Devoluciones parciales por línea con control de medios, conciliación de inventario, responsables por depósito y notas internas de crédito en compras. Separación de deuda, pagos y crédito a favor.

**Archivos modificados**

- `assets/js/schedule.js`, `depots.js`, módulos de operaciones, configuración, portal, caja, compras, proyectos, Tesorería, navegación y ayuda. `index.html`, `portal.html` y `assets/css/schedule.css`.
- Migraciones `schedule_approval` y `trade_balances`, scripts de verificación de copia y pruebas SQL y Playwright.

**Validaciones realizadas**

- PostgreSQL 17 temporal, 56 migraciones locales sin la tarea cron y 21 archivos SQL aprobados. Verificación de definición anterior de las cinco funciones involucradas. Pruebas de agenda, permisos, compras, caja y portal con identidades de prueba. Revisión de móvil y escritorio, validación HTML y JavaScript y cuatro pruebas del verificador de copia.

**Pendientes detectados**

- Piloto conectado, ausencias de RR. HH. y aplicación de créditos del proveedor. Ver [[05_Pendientes]], [[20_Plan_Maestro_SC]] y [[13_Deploy_Infraestructura]].

## 2026-12-14 - Bloque 9. Gestión comercial por empresa

**Cambios realizados**

- Unificamos la detección de coincidencias, la búsqueda por responsable y las vistas personales. Agregamos el pronóstico por etapa y moneda, el cambio de etapa con teclado y el registro de seguimiento con agenda en una transacción.
- Integramos la comparación de presupuestos, la identidad de la empresa en el PDF y el borrador de seguimiento. La conversión requiere revisar una propuesta aceptada.

**Archivos modificados**

- `index.html`, `assets/css/commercial.css` y los módulos `commercial`, `app`, `conversion`, `customer360`, `quotes`, `workspace`, `workflow-guide` y `context-help` en `assets/js/`.
- Migración `20261214192000_commercial_workspace.sql`, `scripts/compare-sc-copy.mjs`, `tests/commercial.spec.js` y `tests/sql/commercial.sql`.

**Validaciones realizadas**

- PostgreSQL 17 aislado, 21 pruebas SQL, 6 escenarios comerciales con Playwright, 14 pruebas generales del ERP, 4 pruebas del verificador de copia y `npm run lint`. Revisión visual de tablero, agenda y pronóstico con datos ficticios.

**Pendientes detectados**

- Piloto con dos cuentas y entrega de correo autorizada. Revisar [[05_Pendientes]] y [[20_Plan_Maestro_SC]].

## 2026-12-14 - Equipo e inicio 8.2.2

- Se separaron alta por invitación y vinculación de cuentas. Se añadió la vista de pendientes, activación mediante enlace revocable y validación conjunta con la ficha de empleado. No se enviaron correos ni se crearon usuarios reales.
- Aplicaciones sugiere un inicio por rol. Ayuda y Mi día abren los registros del indicador. Se actualizaron `index.html`, `activar.html`, módulos de Equipo y Ayuda, estilos, pruebas, verificación de copia, función `activate-team` y migración de [[08_Base_de_Datos]].
- Validación local con 53 migraciones sin cron, 20 archivos SQL, 22 casos de navegador y servicio, cuatro pruebas del manifiesto y revisión a partir de 320 px. Queda el ciclo con una identidad autorizada de prueba y sesiones reales en dos dispositivos. Ver [[05_Pendientes]].

## 2026-12-14 - Preferencias de inicio y validación de Personas

- Verificada la publicación de `e0fbf29` y la carga inicial de tres fichas en la empresa de origen. Dos perfiles propietarios, un solo operador y una ficha bajo dirección compartida cuyo acceso sigue pendiente. Sin alta de usuario ni envío de invitación.
- En Aplicaciones agregamos elección de inicio y favoritos sincronizados por membresía. Cambios en el lanzador, `navigation-preferences.js`, inicio de sesión, guía contextual, estilos, manifiesto de copia y migración `navigation_preferences`.
- Pasaron 19 pruebas SQL en PostgreSQL local y 20 pruebas de navegación y sesión. Comprobamos el modo de prueba de 320 px a escritorio y el rechazo de accesos ajenos. Falta prueba entre dos dispositivos reales con sesiones independientes. Ver [[20_Plan_Maestro_SC]].

## 2026-12-14 - Jerarquía de dos responsables y acceso pendiente

- Adelantamos la parte de organigrama de [[20_Plan_Maestro_SC]]. Se separan cargo, puesto, acceso a la empresa y operación de la plataforma. Cada integrante figura una sola vez y puede tener dos responsables.
- Cambios en `employees.js`, `employees.css`, `people.js`, la guía contextual y sus referencias. Migración `shared_management`, comprobación de copias y pruebas homónimas de SQL y navegador. Sin dependencias nuevas.
- Pasaron 18 archivos de pruebas PostgreSQL, la carga aislada con datos de prueba, 20 pruebas de navegador de Empleados y sesión, lint y cuatro comparaciones de copia. Verificación visual en móvil y escritorio. El ensayo local no incluye el programador de tareas.
- Pendientes en [[05_Pendientes]]. Mantener el acceso previsto sin credenciales hasta disponer del correo verificado.

## 2026-12-14 - Tienda de gestión, navegación y ayuda contextual

**Cambios realizados**

Primera entrega de los bloques 7 y 8. El propietario activa módulos dentro del plan, ve dependencias y configura valores iniciales. SC Admin limita opciones en pausa. El menú de aplicaciones, favoritos por usuario y empresa, los recorridos y las preguntas de lectura usan el contexto activo. Ajustada la conversión sin proyectos o tareas. Actualizado el prototipo con 26 fichas. El orden vigente queda en [[20_Plan_Maestro_SC]].

**Archivos modificados**

`index.html`, `prototipo.html`, `portal.html`, `agents.html`, estilos y módulos de `assets`, `company_module_store`, comparación de copia, pruebas y notas enlazadas desde el plan.

**Validaciones realizadas**

59 pruebas de Playwright, 17 archivos SQL en PostgreSQL aislado, 4 pruebas del comparador, validación HTML y revisión visual de menú, guía y ayuda. El ensayo local omite la programación de cron. Las funciones modificadas se compararon con las definiciones previas del proyecto activo.

**Pendientes detectados**

Validación independiente de dos empresas en staging, restauración aislada, sincronización de favoritos y fuentes filtradas. No se conectó IA ni se ejecutaron comunicaciones.

## 2026-12-14 - Acceso al prototipo de navegación

Se separaron el HTML, los estilos y el script del prototipo en `prototipo.html` y `assets`. El servidor de pruebas admite la ruta. `tests/prototipo.spec.js` comprobó las tres entradas, tienda, teclado, anchos entre 320 y 1440 px y ausencia de peticiones al ERP. El selector de empresa solo alterna ejemplos ficticios.

## 2026-12-14 - Compras por artículo y tienda por empresa

Se actualizaron Compras, su PDF y el respaldo. Se agregaron las migraciones `purchase_lines` y `module_preferences`, parámetros en Configuración, valores iniciales en Operación, alta guiada y accesos específicos en las tres pruebas locales. Se documentaron tres propuestas de inicio y 26 fichas en [[19_Navegacion_y_modulos]].

PostgreSQL 17 aislado reprodujo 49 migraciones, excluido el cron, y pasó 16 archivos SQL. Edge validó formularios, permisos, parámetros, recepción, devolución, precio discrepante y una sola deuda de dos líneas. Se inspeccionaron la tienda y el diálogo de compra en escritorio y la tienda a 320 px. Pasaron lint y cuatro pruebas de comparación. Falta el piloto de usuarios delegados en dos empresas conectadas.

## 2026-12-14 - Caja y punto de venta

Se incorporaron `pos.js`, `pos-data.js`, `pos-pdf.js`, `pos.css` y la migración `point_of_sale` con pruebas de interfaz y SQL. Se actualizaron Operación, el respaldo y el comparador de copias. PostgreSQL 17 aislado reprodujo 47 migraciones sin el cron y superó los 14 archivos SQL. Dos cajeros disputando la última unidad registraron una sola venta. Se probaron en Edge el cobro combinado, ticket, devolución, permisos, arqueo y restauración de turno. Revisión visual local entre 320 y 1366 px. Queda el piloto con usuarios delegados en dos empresas.

## 2026-12-14 - Inventario por depósito y reposición

`operations.js`, `operation-data.js` y `operations.css` incorporan alertas, conteos y traslados. `inventory_control` aplica las validaciones en base. Se agregaron pruebas del enlace con Compras y de permisos, y se actualizó el comparador de copias. Se ensayaron 46 migraciones en PostgreSQL 17 sin el cron y pasaron las 13 suites SQL. Dos recepciones simultáneas con la misma revisión dieron una sola entrada y un conflicto. En Edge mediante Playwright, sin complemento de navegador, pasaron los recorridos de conteo, reposición, compra de servicios, PDF, pago y acceso restringido.

## 2026-12-14 - Compras y cuentas por pagar

Implementados `purchases.js`, `purchase-data.js`, `purchase-pdf.js`, `purchases.css` y la migración `purchasing`, integrados con el menú, el respaldo, Inventario y Tesorería. La prueba SQL aislada verificó límites, permisos, duplicados, anulaciones y cantidades. En Playwright se compararon dos ofertas, descargó la orden, recibieron 4 y 6 unidades y registró el pago. Se corrigió una colisión de botones con el formulario general. Probado entre 320 y 1440 px. Ver [[08_Base_de_Datos]] y [[09_API_y_Webhooks]].

## 2026-12-14 - Consulta externa por cliente

Se incorporaron `portal.html`, estilos, módulos de portal y control desde Cliente 360°, migración `client_portal`, pruebas, control de copias y validación HTML. Se ensayaron 44 migraciones en PostgreSQL 17 aislado sin la tarea de pg_cron y pasaron 11 suites SQL. También se probaron los dos niveles de autenticación con factores ficticios, 4 pruebas del comparador, lint y los recorridos de concesión, consulta y revocación en Edge. Se usó Playwright local porque el complemento de navegador no estaba disponible. No se crearon identidades reales ni se enviaron correos. Ver [[06_Comandos_Runbook]] y [[13_Deploy_Infraestructura]].

## 2026-12-14 - Operador habilitado y control de empresas

Con autorización del propietario se registró y verificó el primer operador en la base activa. Se ampliaron `platform.js`, `platform.css` y las pruebas de SC Admin. La migración `sc_account_history` incorpora la lectura acotada del historial. Se corrigió la limpieza de filtros tras el reinicio del formulario. Pasaron la prueba de control en PostgreSQL aislado y las 11 pruebas de sesión, administración y personal en Edge. Ver [[13_Deploy_Infraestructura]].

## 2026-12-14 - Servidor de pruebas de navegador

`scripts/serve-tests.py` reutiliza conexiones locales. Tras un error de red en la prueba de Empleados pasaron dos repeticiones individuales. Se comprobó el transporte de HTML y módulos por una conexión y la restricción de directorios. El cambio se limita a las pruebas. Ver [[04_Errores_y_Soluciones]].

## 2026-12-14 - Publicación por etapas en el dominio del ERP

Se publicó `b2305ca` y se preparó `11bdfc7` para la segunda entrega sobre la misma base. Las nueve migraciones de [[13_Deploy_Infraestructura]] quedaron aplicadas. La verificación del inventario conservó los totales de usuarios, membresías, oportunidades y objetos. Se comprobaron RLS y permisos anónimos de soporte. Pasaron diez suites SQL locales, tres pruebas del comparador y las pruebas dirigidas de ambas entregas. Se actualizaron [[00_Contexto_Proyecto]], [[05_Pendientes]] y [[16_Plan_Operativo_SC]]. Siguen pendientes la asignación del operador, el ensayo con usuarios reales y la copia al destino.

## 2026-12-14 - Mesa de ayuda y consumo de abonos

Se conectaron `support.js`, `project-execution.js` y `customer360.js` con el registro interno de soporte. La migración `support_tickets` controla permisos, relaciones y revisión. `tests/support.spec.js` prueba el flujo abono → emisión → consulta → parte aprobado → consumo → resolución y reapertura. `tests/sql/support.sql` cubre aislamiento y estados. Se verificaron móvil y escritorio con Playwright local en Edge porque el plugin de navegador no estaba disponible. Ver [[08_Base_de_Datos]], [[09_API_y_Webhooks]] y [[10_UI_UX_Diseno]].

## 2026-12-14 - Abonos y renovaciones

Se incorporaron `contracts.js`, `contracts.css`, la integración con Administración y la migración `service_contracts`. Pasaron las pruebas SQL de permisos, fechas e idempotencia y las dos pruebas Playwright de `contracts.spec.js`. Dos sesiones concurrentes sobre una copia aislada generaron un solo comprobante y un solo período. Probado el editor de 320 a 1440 px. Ver [[08_Base_de_Datos]] y [[10_UI_UX_Diseno]].

## 2026-12-14 - Tarifas históricas y margen del proyecto

Se integró `project-costs.js` con `project-execution.js` y `app.css`. La migración `project_costs` valora cada parte aprobado una sola vez. Se añadieron pruebas de costos, facturación por moneda y visualización a 360 px. Pasaron `npm run lint`, 38 pruebas Playwright, ocho suites SQL en PostgreSQL 17 aislado y las tres pruebas del comparador. Se reprodujeron 40 migraciones locales sin la de pg_cron, extensión ausente en el contenedor. Las bases alojadas se consultaron solo en lectura. Quedan pendientes la comparación contra el costo planificado y la verificación de la migración en destino. Ver [[16_Plan_Operativo_SC]].

## 2026-12-14 - Planificación y trazabilidad en RR. HH.

Cambios en `employees.js`, `people.js`, `employees.css`, la migración `staff_planning` y las pruebas de personal. Pasaron las cinco pruebas de `tests/people.spec.js` y siete suites PostgreSQL locales con datos sintéticos. Probado el cruce de mes, rechazo, conservación de asignaciones y aislamiento entre empresas. Falta la validación en staging. Ver [[08_Base_de_Datos]] y [[10_UI_UX_Diseno]].

## 2026-12-14 - Preparación del traslado a la organización de SC

Inventario del origen consultado con `scripts/sql/verify-sc-copy.sql`. La CLI confirmó que el destino estaba vacío y devolvió 403 para el origen. `scripts/compare-sc-copy.mjs` contrasta informes sin imprimir registros. Pasaron las tres pruebas de `tests/sc-copy.test.mjs`. No se copió información ni se cambió la publicación. Ver [[13_Deploy_Infraestructura]] y [[06_Comandos_Runbook]].

## 2026-12-14 - Destino de Resend

En `assets/js/workspace.js` el modal deriva el enlace de la URL de Supabase activa y diferencia la existencia de variables de un envío real. [[07_Integraciones]] registra el proyecto publicado. El segundo proyecto de la captura permanece desvinculado. La prueba de `tests/session-employees.spec.js` verificó el destino y una única consulta de estado simulada. Quedan pendientes la configuración privada del remitente y el envío autorizado.

## 2026-12-14 - Estructura laboral, administración de SC, partes y caja

**Cambios realizados**
- Se separó el operador de SC del propietario de cada cliente y se agregaron controles de cupos, revisión y suspensión.
- Se incorporó la pestaña Empleados, la asignación de cuentas existentes, fotos privadas, puestos, cargos, sucursales, centros de costos, legajos, licencias y asistencias.
- Se agregó revisión de partes con corrección e historial, gastos internos por proveedor y proyección de cobros y pagos a 90 días por proyecto y moneda.

**Archivos modificados**
- `index.html`, estilos de la aplicación, empleados, plataforma y tesorería. Módulos de `assets/js` para la aplicación, espacio de trabajo, empleados, fotos, personal, plataforma, ejecución de proyectos y tesorería.
- Cinco migraciones de `supabase/migrations` desde `20261214043000` hasta `20261214050500`, `scripts/sql/authorize-sc-operator.sql` y pruebas en `tests` y `tests/sql`. Consultar [[08_Base_de_Datos]].

**Validaciones realizadas**
- Lint, validación HTML, comprobaciones de sintaxis JS y recorrido de escritorio y móvil en Edge. Pasaron las 34 pruebas con Playwright, incluidas las de permisos y cliente de fotos simulado. El selector de la prueba de proveedor se acotó a la lista de gastos tras agregar otro encabezado de proyección.
- Reproducción del esquema en PostgreSQL 17 descartable sin cron. Seis suites SQL, prueba de alta controlada del operador y prueba adicional con objetos ficticios para comprobar aislamiento, protección de la foto en uso y eliminación tras desvincularla.

**Pendientes detectados**
- Validación de las cinco migraciones en staging, Storage real, restauración de copias y designación del operador autorizada por SC. Se postergó la recuperación de contraseña. No se modificaron credenciales, servicios remotos ni datos de producción en este lote.

## 2026-12-14 - Sesión, organigrama y espacios de empresa

**Cambios realizados**
- La recarga espera la sesión y vuelve al módulo y la pestaña válidos.
- Se incorporaron fichas laborales independientes de las cuentas, jerarquía automática, archivo y consulta por área.
- Se separaron las pruebas por rubro de la operación comercial de SC, con alta guiada y cobertura de planes.

**Archivos modificados**
- `index.html`, `app.js`, `workspace.js`, `employees.js`, `platform.js` y estilos asociados. Migraciones y pruebas en `supabase/migrations` y `tests`.

**Validaciones realizadas**
- Lint y 26 pruebas en Edge. Autenticación simulada para los escenarios de sesión. Tres suites SQL en PostgreSQL 17 descartable con servicios simulados, sin cron. Dos actualizaciones concurrentes incompatibles dejaron una sola relación válida.
- Supabase conservó una empresa y 65 oportunidades después de migrar. Cero fichas laborales y cero operadores globales nuevos.

**Pendientes detectados**
- Verificar con personal autorizado la estructura real y los permisos delegados. El envío de recuperación continúa pendiente.

## 2026-12-13 - Piloto de rubros en SC Gestión

- Se incorporaron el catálogo de 42 perfiles, configuración por propietario, accesos de Inicio y cuatro módulos compartidos. El detalle y los objetivos están en [[17_SaaS_por_rubros]].
- Archivos principales en `assets/js/industries.js`, `industry-settings.js`, `operations.js`, `operation-data.js`, `app.js`, `workspace.js`, `assets/css/operations.css`, `index.html`, `package.json`, migración `20261214010811_industry_workspaces.sql` y pruebas de interfaz y SQL.
- Verificados lint, 19 pruebas Playwright en Edge y pantallas de 320 a 1440 px. Se corrigió el contraste de cancelación en tema oscuro y la posición de entrada al módulo.
- En PostgreSQL 17 desechable se reprodujeron las migraciones excepto el cron de vencimientos, con Auth y Storage de prueba. Pasaron las regresiones de operaciones y ejecución de proyectos. Dos ventas concurrentes de cuatro unidades sobre cinco disponibles dejaron una venta y una unidad.
- Pendientes la validación en staging, la entrega de eventos Realtime en Supabase y el despliegue. Sin operaciones en la base de producción ni alta de clientes reales.

## 2026-12-01 - Del presupuesto aceptado al registro de horas

- El editor de presupuestos muestra horas por etapa. La ficha del proyecto permite planificar la entrega, aceptar hitos y registrar trabajo. El respaldo incluye los hitos y partes visibles para el usuario.
- Se revisaron el recorrido en Edge, los permisos por empresa, la aceptación terminal, la conversión repetida y la copia de un proyecto histórico en PostgreSQL 17. La prueba usa Auth y Storage mínimos de laboratorio y omite el cron ajeno a esta entrega.
- La regresión SQL quedó en `tests/sql/project-execution.sql`. El entorno publicado de recuperación sigue respondiendo HTTP 503 a una solicitud vacía. Quedan pendientes staging y despliegue.
- Pasaron las 15 pruebas del ERP en Edge. Dos sesiones concurrentes con la misma propuesta devolvieron una conversión nueva y una existente. La base conservó un proyecto, dos hitos y una tarea.

## 2026-12-01 - Cobros, acceso y ficha de proyecto

- Administración y Cliente 360° calculan el saldo por moneda a partir de los pagos del comprobante. En PostgreSQL el registro del pago y la actualización del estado comparten transacción. Archivos principales: `app.js`, `customer360.js` y la migración `billing_payment_balances`.
- El Centro de seguridad verifica el correo mediante código temporal. El backend consulta la prueba de titularidad antes de generar un enlace. Cambios en `account-recovery` y la migración `verified_recovery_email`. Si Auth exige MFA y no hay un autenticador compatible disponible, el portal mantiene el acceso bloqueado.
- La ficha de proyecto enlaza tareas y documentos y reúne presupuesto de origen y cobros por permiso. Se documentaron alcance y dependencias en [[16_Plan_Operativo_SC]].
- Validación local: regresión de 320.000 ARS con dos pagos de 160.000, registro concurrente y reintento en PostgreSQL 17 aislado. El recorrido de conversión abre el proyecto y una tarea asociada. Se comprobó el ancho de la ficha en 1440 y 390 px. Las pruebas de código de correo usan un transporte simulado.
- Pasaron las 14 pruebas automatizadas, el lint y el chequeo de tipos de Deno. La función pública ejecutada en Deno con proveedor simulado devolvió el mismo mensaje en ambos casos y generó un envío únicamente para el correo verificado. La RPC de cobros conservó un único pago al repetir el identificador y cerró un comprobante en USD con centavos.
- Pendiente de publicación, configuración del remitente y prueba de recuperación completa con una cuenta y buzón controlados. No se han cambiado cuentas reales.

## 2026-10-01 - Centro de seguridad y recuperación protegida

**Cambios realizados:**
- Se incorporó un Centro de seguridad con estado de cuenta, cambio de contraseña, MFA TOTP y cierre de otras sesiones.
- El login ahora interpone el desafío MFA antes de cargar la aplicación cuando Supabase indica `aal1 -> aal2`.
- Se endureció la contraseña a 12 caracteres, mayúscula, minúscula y número; los cambios voluntarios exigen la clave actual.
- Se creó y desplegó `account-recovery`, con CORS estricto, respuesta no enumerable, rate limiting por hashes y envío futuro mediante Resend al correo profesional.
- Se aplicó `password_recovery_attempts` con RLS, sin privilegios de navegador y acceso exclusivo de `service_role`.

**Archivos modificados:**
- `index.html`, `assets/css/app.css`, `assets/js/app.js`, `assets/js/workspace.js`.
- `supabase/config.toml`, `supabase/functions/account-recovery/index.ts`.
- `supabase/migrations/20261001163024_password_recovery_rate_limit.sql`.
- `tests/app-shell.spec.js`.

**Validaciones realizadas:**
- Sintaxis JavaScript y HTML Validate aprobados.
- Suite Playwright completa aprobada: 11/11 recorridos.
- Inspección visual del Centro de seguridad en 390x844: sin desborde horizontal, controles legibles y desplazamiento vertical correcto.
- Prueba real con `areyes`: API MFA disponible, `aal1`, Centro de seguridad sin errores y cero desborde horizontal.
- Alta reversible de TOTP: QR generado y cancelación confirmada con cero factores residuales.
- Edge Function activa; mientras faltan secretos responde `503 RECOVERY_UNAVAILABLE` sin procesar usuarios.
- RLS verificada: `anon` y `authenticated` sin acceso; `service_role` con acceso explícito.

**Pendientes detectados:**
- Configurar `RECOVERY_HASH_SECRET`, Resend y correos profesionales reales para habilitar el envío.
- Enrolar TOTP en cuentas propietarias y activar protección contra contraseñas filtradas en Supabase Auth.

## 2026-09-28 - Portal multiempresa

**Cambios realizados:**
- Migración multiempresa, roles, RLS, Storage y auditoría.
- Clientes, proyectos, documentos, administración, pagos y equipo.
- Selector de empresa y permisos visuales por rol.
- Agentes IA aislados por empresa y con límite de uso.
- Script seguro de aprovisionamiento.
- Pruebas E2E responsive y validación HTML.

**Validaciones realizadas:**
- `npm run check`.
- `npm run lint:html`.
- `npm run test:e2e`.
- Supabase Security Advisor.
- Supabase Performance Advisor y corrección de índices de claves foráneas.
- Security Advisor sin hallazgos; Performance Advisor quedó solo con avisos informativos de índices aún no usados porque no hay carga productiva.

**Pendientes detectados:**
- Usuarios reales, prueba cruzada entre tenants y hosting privado.

## 2026-09-28 - Aprovisionamiento inicial

**Cambios realizados:**
- Se creó la organización Soluciones Conectadas en Supabase.
- Se registraron `mbetancourt` como `owner` y `areyes` y `orojas` como `commercial`.
- Las cuentas quedaron activas, con identidad email confirmada y cambio obligatorio de contraseña inicial.
- Se bloqueó el uso del portal hasta completar ese cambio; el diálogo no puede cerrarse mediante botón, fondo ni teclado.
- No se guardaron contraseñas ni tokens en el repositorio.

**Validaciones realizadas:**
- Inicio de sesión real aprobado para los tres usuarios.
- Cada sesión recuperó exactamente una membresía de Soluciones Conectadas mediante RLS.
- Se verificaron perfil activo, rol efectivo e identidad Auth para cada cuenta.
- Se validó sintaxis, HTML, flujo demo y bloqueo de contraseña con una sesión real.
- Security Advisor sin hallazgos de RLS o exposición; mantiene un aviso por protección de contraseñas filtradas desactivada.

**Pendientes detectados:**
- Confirmar el cambio de las contraseñas temporales.
- Probar aislamiento RLS con una segunda empresa y usuarios independientes.

## 2026-09-29 - Perfiles, equipo y formularios

**Cambios realizados:**
- Se rediseñó la barra lateral para escritorio, tablet y móvil, con cierre, fondo, foco restaurado y desplazamiento interno controlado.
- Se incorporaron perfiles profesionales con foto privada, cargo, teléfono, email y biografía.
- El propietario puede editar los datos, rol y estado de cada integrante sin dejar a la empresa sin un propietario activo.
- Se renovaron formularios, selectores, modales y animaciones, respetando `prefers-reduced-motion`.
- Se corrigió el cierre de formularios creados dinámicamente mediante delegación de eventos.
- Se corrigió el estado de `mbetancourt` para que no vuelva a pedir el cambio inicial ya completado; `areyes` y `orojas` permanecen pendientes.

**Archivos modificados:**
- `index.html`, `assets/css/app.css`, `assets/js/app.js`.
- `supabase/migrations/20260929105003_team_profiles.sql`.
- `supabase/migrations/20260929105610_team_profile_visibility.sql`.
- `tests/app-shell.spec.js`.

**Validaciones realizadas:**
- Sintaxis JavaScript, validación HTML y pruebas Playwright responsive.
- Ejecución reversible de `update_team_member` con sesión autenticada y rol propietario.
- Verificación visual de equipo, perfil y barra lateral en escritorio y móvil.
- Supabase Security Advisor: conserva el aviso esperado por la RPC `security definer` y el aviso de protección de contraseñas filtradas pendiente.
- Supabase Performance Advisor: sin políticas permisivas duplicadas; solo informa índices aún no utilizados por falta de tráfico productivo.

**Pendientes detectados:**
- Limpiar una foto recién subida si una actualización posterior del perfil falla.
- Confirmar el cambio inicial de contraseña de `areyes` y `orojas`.

## 2026-09-29 - Permisos, colaboración, comunicaciones y Agent Studio

**Cambios realizados:**
- Se agregó administración multiempresa de datos de empresa, usuarios, roles, permisos y preferencias de notificación.
- Se incorporaron comentarios, menciones, seguidores y notificaciones de tareas asignadas o vencidas.
- Se implementaron comunicaciones con historial, plantillas y envío autenticado mediante Resend.
- Se agregó generación y descarga de PDF internos no fiscales con logo proporcionado, marca visible y almacenamiento privado.
- Se creó Agent Studio para definir prompts, contexto, herramientas, aprobación humana y versiones publicadas.
- Se actualizó la interfaz con menús de creación, notificaciones, usuario, configuración y microinteracciones con movimiento reducido accesible.
- Se separaron visualmente los permisos de lectura y escritura por módulo.

**Archivos modificados:**
- `index.html`, `agents.html`, `assets/css/app.css`, `assets/css/agents-studio.css`.
- `assets/js/app.js`, `assets/js/workspace.js`, `assets/js/agents.js`.
- `supabase/functions/ai-agent/index.ts`, `supabase/functions/communications/index.ts`.
- Migraciones `20260929133000` a `20260929144000`.

**Validaciones realizadas:**
- `npm run check`, `npm run lint:html` y Playwright en escritorio y móvil.
- Inicio autenticado con rol comercial para comprobar módulos ocultos y ejecución de agentes publicada.
- Supabase Security y Performance Advisor después de aplicar índices y consolidar políticas.

**Pendientes detectados:**
- Configurar Resend y validar un envío controlado.
- Activar protección contra contraseñas filtradas desde Supabase Auth.
- Completar prueba de aislamiento con una segunda empresa real.

## 2026-09-29 - Robustez de perfiles y avisos de vencimiento

**Cambios realizados:**
- La carga de avatares conserva la ruta temporal y elimina el archivo nuevo si falla la persistencia del perfil.
- Cuando el reemplazo se confirma, se elimina de forma segura el avatar anterior para evitar archivos huérfanos.
- Se programó `enqueue_overdue_task_notifications()` todos los días a las 08:15 de Argentina.
- Los avisos omiten usuarios o membresías inactivas y respetan la preferencia personal `in_app`.

**Archivos modificados:**
- `assets/js/app.js`.
- `supabase/migrations/20260929150000_schedule_overdue_notifications.sql`.

**Validaciones realizadas:**
- Job `sc-overdue-task-notifications` confirmado como activo en `cron.job`.
- Validación de sintaxis, HTML y pruebas E2E.

## 2026-09-29 - Checklist y subtareas

**Cambios realizados:**
- El detalle de tarea incorpora pasos comprobables con progreso, alta, marcado y eliminación.
- Se pueden crear subtareas heredando oportunidad, prioridad y vencimiento de la tarea principal.
- Las subtareas permiten responsable, acceso a su propio detalle y cambio rápido de estado.
- La composición se adapta a una columna en móvil sin desborde horizontal.

**Archivos modificados:**
- `assets/js/workspace.js`, `assets/css/app.css` y `tests/app-shell.spec.js`.

**Validaciones realizadas:**
- Playwright cubre alta y completado de checklist y alta de subtarea en modo demo.

## 2026-09-29 - Dominio productivo y endurecimiento del frontend

**Cambios realizados:**
- Se confirmó GitHub Pages activo con HTTPS en `erp.scsolucionesconectadas.com.ar`.
- Las Edge Functions ahora autorizan el dominio productivo y rechazan orígenes ajenos.
- Se agregaron CSP, política de referencia, `noindex`, `robots.txt`, favicon y página 404 con identidad SC.
- Se actualizó la documentación para reflejar que el repositorio y el frontend son públicos.

**Validaciones realizadas:**
- GitHub Pages respondió `200`, certificado aprobado y HTTPS forzado.
- CORS devolvió `204` para el dominio productivo y `403` para un origen no autorizado.
- Lint, validación HTML y Playwright con cobertura de la página 404.

## 2026-09-29 - Configuración y diagnóstico de agentes IA

**Cambios realizados:**
- Se corrigió el corte vertical de Agent Studio con una composición flexible, editor desplazable y acciones fijas.
- Se incorporó un selector de modelos ampliado y alimentado por los modelos autorizados y disponibles en el proyecto de OpenAI.
- La cabecera de agentes muestra conexión y etiqueta de cuenta solo a quienes administran agentes; Integraciones permite verificar y abrir un asistente de configuración seguro.
- La Edge Function valida la credencial con `GET /v1/models`, informa cuenta, proyecto y modelos sin exponer secretos.
- Los errores de credencial, cuota, permisos y modelo ahora llegan al usuario como mensajes claros en lugar de `Edge Function returned a non-2xx status code`.
- Se compactó la barra superior y se adaptaron sus controles por resolución.

**Archivos modificados:**
- `agents.html`, `index.html`, `assets/css/app.css`, `assets/css/agents-studio.css`.
- `assets/js/app.js`, `assets/js/workspace.js`, `assets/js/agents.js`.
- `supabase/functions/ai-agent/index.ts`, `.env.example`, documentación y pruebas.

**Validaciones realizadas:**
- Sintaxis JavaScript y validación HTML.
- Playwright en escritorio, pantalla baja y móvil.
- Logs de Supabase: el `503` ocurrió antes de crear una corrida porque faltaba `OPENAI_API_KEY`.

**Pendientes detectados:**
- Este pendiente quedó reemplazado por la habilitación OAuth de ChatGPT documentada en la entrada siguiente.

## 2026-09-29 - OAuth de ChatGPT y refinamiento de Configuración

**Cambios realizados:**
- Se reemplazó el flujo de clave API por conexión oficial de ChatGPT con OAuth, PKCE y OIDC por empresa.
- Se agregaron cifrado de tokens, renovación rotativa, catálogo de modelos, reconexión, cambio de cuenta, revocación y desconexión.
- `ai-agent` usa el token de la empresa, entrada estructurada, `store: false`, `stream: true` y espera `response.completed`.
- Configuración y Agent Studio muestran cuenta y modelos reales sin secretos; mientras falta aprobación del proveedor se informa el bloqueo.
- Se eliminó la barra vertical de las pestañas y se mejoraron botones, campos e integraciones con microinteracciones accesibles.

**Archivos modificados:**
- `supabase/functions/_shared/chatgpt-plan.ts`, `supabase/functions/chatgpt-oauth/index.ts`, `supabase/functions/ai-agent/index.ts`.
- `supabase/migrations/20260930005036_chatgpt_oauth_connections.sql`, `supabase/config.toml`.
- `assets/js/workspace.js`, `assets/js/agents.js`, `assets/css/app.css`, `.env.example` y pruebas.

**Validaciones realizadas:**
- `npm run lint`: correcto.
- Playwright: 5 pruebas aprobadas en escritorio, móvil y pantalla baja.
- Búsqueda de referencias runtime a `OPENAI_API_KEY`: sin coincidencias.
- Migraciones de conexión e índices aplicadas en Supabase; `ai-agent` v6 y `chatgpt-oauth` v2 activos.
- Acción OAuth sin JWT rechazada con `401`; callback sin estado redirigido como error controlado.
- `anon` y `authenticated` sin privilegio de lectura; Performance Advisor sin claves foráneas nuevas sin índice.
- Revisión visual a 1650 x 790 y 390 x 844 sin desborde ni scrollbar vertical en las pestañas.

**Pendientes detectados:**
- Obtener el `client_id` aprobado por OpenAI, configurar secretos y realizar el recorrido OAuth real.

## 2026-09-29 - Migración comercial y refinamiento visual global

**Cambios realizados:**
- Se migraron 65 oportunidades y 65 seguimientos desde el CRM provisorio hacia `prospects` e `interactions`.
- Se preservaron responsables, fechas, contactos, necesidades, próximos pasos y observaciones sin almacenar la fuente en el repositorio.
- Se corrigió definitivamente el scrollbar lateral de Configuración con recorte vertical y desplazamiento horizontal solo en pantallas pequeñas.
- Se unificó la escala tipográfica de navegación, tablas, formularios, tarjetas, modales e Integraciones.
- Se incorporaron transiciones de entrada, foco, hover y selección con desactivación mediante `prefers-reduced-motion`.
- Se registró que OpenAI recibió la solicitud comercial y prevé ampliar el acceso durante el cuarto trimestre.

**Archivos modificados:**
- `assets/css/app.css`, `tests/app-shell.spec.js` y documentación Obsidian.

**Validaciones realizadas:**
- Auditoría posterior: 65 oportunidades, 65 interacciones, cero duplicados y cero relaciones huérfanas.
- `npm run lint`: correcto.
- Playwright: 5 pruebas aprobadas.
- Revisión visual en 1440 x 900 y 390 x 844, sin desborde horizontal; cabecera de 64 px y 56 px respectivamente.

**Pendientes detectados:**
- Esperar la respuesta de OpenAI antes de configurar credenciales o ejecutar el primer agente real.

## 2026-09-30 - Constructor de presupuestos comerciales

**Cambios realizados:**
- Se incorporó el módulo Presupuestos con KPIs, filtros, estados, edición, nueva versión y acceso desde creación rápida.
- El constructor organiza identificación, alcance, exclusiones, etapas, conceptos, cantidades, unidades, costos, márgenes, descuentos, impuestos, condiciones y control previo.
- El PDF comercial muestra alcance, conceptos, precios y condiciones sin exponer costos internos ni márgenes.
- PostgreSQL recalcula los totales, conserva snapshots, impide saltos de estado y bloquea la edición de documentos cerrados.
- Se retiró el formulario antiguo que escribía directamente en `proposals` y se limitaron las tablas comerciales a lectura desde el navegador.

**Archivos modificados:**
- `index.html`, `assets/css/app.css`, `assets/js/app.js`, `assets/js/workspace.js`, `assets/js/quotes.js`.
- `supabase/migrations/20260930024955_commercial_quote_builder.sql` y `supabase/migrations/20260930111554_commercial_quote_fk_indexes.sql`.
- `package.json`, `tests/app-shell.spec.js` y documentación Obsidian.

**Validaciones realizadas:**
- `npm run lint`: correcto.
- Playwright: 6 pruebas aprobadas; creación, cálculo, PDF, versión y responsive a 390 x 844 incluidos.
- Prueba transaccional real en Supabase: total calculado por servidor, recorrido completo de estados y bloqueo posterior a aceptación; todos los datos temporales se revirtieron.
- Security Advisor revisado; la RPC `security definer` es intencional, valida sesión, empresa y permisos. Performance Advisor quedó sin claves foráneas sin índice.

**Pendientes detectados:**
- Validar el primer presupuesto real con un usuario autenticado y definir si la aceptación abrirá un asistente de conversión a cliente y proyecto.

## 2026-09-30 - Filtros de pipeline y control comercial por empresa

**Cambios realizados:**
- Se agregaron búsqueda y filtros por responsable, rubro y estado del seguimiento, junto con limpieza, conteo de resultados y ocultamiento de etapas vacías.
- Cada etapa limita sus tarjetas y usa scroll interno, evitando que una columna numerosa extienda toda la página.
- Se incorporó la pestaña exclusiva para propietarios `Comercial y documentos` con preferencias de pipeline y valores iniciales de presupuestos.
- Los nuevos presupuestos toman prefijo, vigencia, impuesto, margen, plazo y condición de pago de la empresa activa.
- Se corrigió un desborde horizontal causado por el checkbox visual de Configuración y se ajustaron filtros para notebook, tablet y móvil.

**Archivos modificados:**
- `index.html`, `assets/css/app.css`, `assets/js/app.js`, `assets/js/workspace.js`, `assets/js/quotes.js`.
- `tests/app-shell.spec.js` y documentación Obsidian.

**Validaciones realizadas:**
- `npm run lint`: correcto.
- Playwright: 7 pruebas aprobadas, incluida persistencia de preferencias y valores iniciales del presupuesto.
- Revisión visual en 1440 x 900 y 390 x 844; ancho del documento estable y controles sin superposiciones.

**Pendientes detectados:**
- Diseñar vistas guardadas, etapas configurables y conversión asistida de oportunidad aceptada a cliente y proyecto.

## 2026-09-30 - Propuestas conceptuales y rediseño de PDF

**Cambios realizados:**
- Se incorporó el tipo `Propuesta conceptual` sin retirar el presupuesto detallado.
- El editor agrega portada opcional, resumen ejecutivo, objetivo, módulos, funcionalidades por concepto y presentación de precios configurable.
- El PDF se rediseñó con identidad SC, logo sin deformación, portada, metadatos, módulos, inversión, condiciones, próximos pasos, pie consistente y marca de agua clara por encima del contenido.
- Supabase guarda y valida los nuevos campos mediante la RPC transaccional existente.

**Archivos modificados:**
- `assets/js/quotes.js`, `assets/js/app.js`, `assets/css/app.css`.
- `supabase/migrations/20260930214821_conceptual_proposals.sql`.
- `tests/app-shell.spec.js` y documentación Obsidian.

**Validaciones realizadas:**
- `npm run lint`: correcto.
- Playwright: 8 pruebas aprobadas; incluye creación, persistencia demo, PDF y reapertura responsive de una propuesta conceptual a 390 x 844.
- Revisión visual del editor en escritorio/móvil y de las tres páginas del PDF de ejemplo.
- Migración `conceptual_proposals` aplicada a `sc-crm-comercial`; columnas, restricciones y función `security definer` verificadas.
- Security y Performance Advisors revisados: no se introdujeron alertas nuevas atribuibles a esta migración.

**Pendientes detectados:**
- Validar una propuesta conceptual con datos reales y un usuario autenticado.
- Implementar la conversión guiada de propuesta aceptada a cliente y proyecto, con confirmación para evitar duplicados.

## 2026-09-30 - Pipeline avanzado y conversión asistida

**Cambios realizados:**
- Se agregaron valor estimado, moneda, probabilidad, antigüedad por etapa, motivo de pérdida e historial comercial.
- El pipeline muestra valor abierto y ponderado, oportunidades estancadas, propuestas listas para convertir y filtros por probabilidad, moneda y resultado.
- Se incorporó un asistente de tres pasos para revisar coincidencias, vincular o crear cliente, abrir opcionalmente un proyecto y generar tareas iniciales.
- La conversión exige una propuesta aceptada, no se ejecuta automáticamente y queda protegida contra reintentos duplicados.

**Archivos modificados:**
- `index.html`, `assets/css/app.css`, `assets/js/app.js`, `assets/js/quotes.js`, `assets/js/conversion.js`.
- `supabase/migrations/20260930224548_pipeline_conversion_workflow.sql` y `supabase/migrations/20261001004835_pipeline_conversion_indexes.sql`.
- `package.json`, `tests/app-shell.spec.js` y documentación Obsidian.

**Validaciones realizadas:**
- Migraciones aplicadas a `sc-crm-comercial`; 65 movimientos iniciales de etapa, cero oportunidades sin fecha de etapa o probabilidad y cero cierres sin motivo.
- RPC de conversión verificada como `security invoker`; índices revisados con Performance Advisor sin nuevas claves foráneas pendientes.
- Revisión visual del pipeline y del asistente en escritorio y móvil; Playwright aprobó 9 de 9 pruebas, incluida la conversión completa y el control de desborde a 390 x 844.

**Pendientes detectados:**
- Ejecutar una conversión controlada con una propuesta real y un usuario autenticado.
- Diseñar vistas guardadas, etapas configurables y combinación asistida de duplicados.

## 2026-10-01 - Cliente 360, vistas personales y unificación

**Cambios realizados:**
- Se incorporó una ficha Cliente 360° con datos comerciales, proyectos, tareas, documentos, comprobantes, cobros, correos y actividad cronológica.
- Se agregaron búsqueda, filtro e indicadores al módulo Clientes, y vistas guardadas personales con opción predeterminada al pipeline.
- Se implementó la unificación asistida de duplicados para propietarios, con estimación de coincidencia, vista previa del impacto y confirmación explícita.
- PostgreSQL conserva el origen inactivo, traslada las relaciones dentro de una transacción y aplica RLS, permisos efectivos e índices de cobertura.

**Archivos modificados:**
- `index.html`, `assets/css/app.css`, `assets/js/app.js`, `assets/js/customer360.js` y `package.json`.
- `supabase/migrations/20261001024358_client_360_saved_views_merge.sql` y `supabase/migrations/20261001025917_pipeline_saved_views_user_index.sql`.
- `tests/app-shell.spec.js` y documentación Obsidian.

**Validaciones realizadas:**
- `npm run lint`: correcto.
- Playwright: 10 de 10 pruebas aprobadas; incluye guardado de vistas, Cliente 360°, responsive y unificación completa.
- Migraciones aplicadas a `sc-crm-comercial`; RLS, cuatro políticas, grants, funciones `security invoker`, `search_path` e índices verificados.
- Performance Advisor sin claves foráneas sin índice después de la migración complementaria.
- Revisión visual en 1920 x 953 y 390 x 844 sin desborde horizontal.
- Recarga con configuración real después de aplicar las migraciones: cero errores o advertencias en consola.

**Pendientes detectados:**
- Ejecutar una unificación controlada con datos reales y un propietario autenticado.
- Diseñar etapas configurables y acciones masivas con auditoría.

## 2026-10-01 - Etapas configurables del pipeline

**Cambios realizados:**
- Se agregó un catálogo de etapas por empresa con nombre visible, tipo, probabilidad, color, orden y estado activo.
- El propietario dispone de un editor responsive para crear etapas abiertas, renombrar, ordenar, colorear y activar sin alterar las claves históricas.
- Filtros, formulario de oportunidad, Kanban, indicadores y reportes consumen el catálogo dinámico.
- PostgreSQL protege etapas críticas u ocupadas, valida cada movimiento y siembra el catálogo en nuevas empresas.

**Archivos modificados:**
- `assets/js/app.js`, `assets/js/workspace.js`, `assets/css/app.css` y `tests/app-shell.spec.js`.
- `supabase/migrations/20261001125652_configurable_pipeline_stages.sql` y `supabase/migrations/20261001131727_pipeline_stage_audit.sql`.
- Documentación Obsidian.

**Validaciones realizadas:**
- Migraciones aplicadas a `sc-crm-comercial` como versiones `20261001131105` y `20261001131743`.
- 11 etapas, 65 oportunidades y cero oportunidades sin etapa; RLS activo y cero privilegios para `anon`.
- RPC confirmada como `security invoker` con `search_path` vacío; tres políticas e índices verificados.
- Trigger de auditoría confirmado sobre altas y modificaciones de `pipeline_stages`.
- Playwright: 11 de 11 pruebas aprobadas; incluye creación, renombrado, orden, guardado, propagación y responsive a 390 x 844.
- Inicio real con un usuario comercial: 11 etapas y 65 oportunidades cargadas, cero huérfanas y cero errores o advertencias en consola.

**Pendientes detectados:**
- Ejecutar una personalización controlada con el propietario autenticado y acordar nombres comerciales definitivos.
- Diseñar acciones masivas con vista previa y auditoría.
