# SC Gestión · Navegación y mejoras por módulo

## 2026-12-14 - Bloque 14.2

El tablero y cada proyecto abren la misma ficha. El selector de empresa se trasladó al perfil. Ver [[22_Colaboracion_y_marca]] antes de extender las acciones de archivo, conversación y enlace a otros registros.

## 2026-12-14 - Bloque 14.1

[[21_Revision_de_experiencia]] consolida las 26 fichas, pruebas de aceptación y referencias. La grilla puede abrirse primero en este navegador o con el icono de cuadrícula. La barra lateral y el acceso directo al destino siguen disponibles. La primera implementación incluye las secciones de Proyectos, marca y notas de la tienda. Los demás cambios de las fichas son objetivos para validar.

## 2026-12-14 - Bloque 14

Los tiempos son duraciones de una ejecución automatizada en Edge con datos ficticios. Incluyen carga, navegación y verificaciones. No representan el tiempo de un operador. Para repetir, usar `npx playwright test tests/pilots.spec.js` y el perfil de [[17_SaaS_por_rubros]].

| Empresa de prueba | Fuente y acción | Resultado comprobado | Duración |
| --- | --- | --- | --- |
| Servicios SC | Crear una oportunidad y un presupuesto de ARS 100.000. Aprobar, simular envío, aceptar y convertir. Preparar el comprobante desde Proyectos. | Una propuesta en siete días, un cliente, un proyecto con tres tareas. Pagos de ARS 40.000 y 60.000 dejan el documento en cero. Reportes vuelve al saldo previo de ARS 320.000. | 20,6 s |
| Estética | Agendar, confirmar y finalizar el servicio. Ingresar tres unidades y vender una en caja. | Ticket, cierre de caja y dos unidades en el lote tras recargar. | 6,9 s |
| Cosmética | Cargar marca, tono y presentación. Cotizar, recibir tres unidades, registrar deuda y cobrar una venta. | Factura del proveedor en Tesorería, venta registrada y mínimo de dos unidades en Ayuda. | 8,8 s |
| Vinoteca | Cargar bodega, cepa y añada. Comprar y recibir tres unidades. Cobrar una venta y cerrar caja. | La consulta de reposición identifica el lote con dos unidades. | 10,0 s |
| Taller | Crear orden, iniciar, marcar lista, consultar Ayuda, entregar y cobrar. | Una orden lista antes de entregar. El comprobante de ARS 10.000 queda sin saldo. | 5,2 s |
| Consultorio | Reservar, confirmar, registrar llegada, finalizar y cobrar. Abrir el espacio de oftalmología. | El turno y el comprobante permanecen en su empresa. La consulta de Ayuda omite título y nombre. | 7,4 s |
| Oftalmología | Finalizar un estudio y reservar un control. | Al recargar, el estudio sigue finalizado y el control queda pendiente. | 4,3 s |

Para el ensayo en servidor falta cronometrar el trabajo de operadores, contrastar roles en sesiones simultáneas y probar volúmenes reales con registros de ensayo. La prueba de estética cubre la venta del producto. La prestación y el producto no se consolidan en un único ticket.

## 2026-12-14 - Bloque 13

1. Desde Servicios de prueba, abrir Reportes → Saldos por cobrar. Verificar los dos comprobantes, el saldo parcial y el enlace al documento en Administración.
2. Elegir Clientes activos, comparar 7, 30 y 90 días y revisar el detalle. Se agrupan registros por su fecha de referencia y estado actual. Los períodos anteriores no reconstruyen el estado histórico.
3. Como propietario entrar por Configuración → Rubros y módulos → Gestión → Reportes comerciales → Configurar → Reglas de informes. Simular un mínimo, cambiarlo, volver a simular y confirmar. Revisar Mi actividad, recargar y probar la desactivación. La regla solo se evalúa al consultar el informe con el período elegido.
4. En Ayuda escribir «qué clientes tienen pagos pendientes» o «turnos por confirmar». Probar con permisos revocados, otros rubros y otra empresa. El enlace de fuente abre el módulo. La ficha individual depende de que el registro esté disponible en la vista del usuario.

## 2026-12-14 - Bloque 12.2

1. En [Empleados de prueba](https://erp.scsolucionesconectadas.com.ar/?sandbox=wine&view=employees) usar el filtro de cuenta o desplegar un equipo. Abrir Legajo y asistencia, registrar una licencia con reemplazo y consultar el calendario por área. El propietario decide en Configuración → Empleados si el reemplazo es obligatorio al aprobar.
2. En Equipo revisar las altas previstas y el historial. Comprobar el correo y rol antes de generar el enlace. Elegir entrega privada o envío por correo. La cuenta se crea cuando la persona activa su acceso.
3. En Clientes abrir la ficha y Portal del cliente. Elegir secciones y vigencia. Habilitar una identidad externa confirmada o invitar a una nueva. Consultar el historial y revocar desde la misma ficha. [Portal](https://erp.scsolucionesconectadas.com.ar/portal.html) permite filtrar por cuenta, sección, título, número y estado. Solo Órdenes permite tomar decisiones.

## 2026-12-14 - Bloque 11

1. En Configuración → Rubros y módulos → Gestión, configurar Proyectos, Administración y Mesa de ayuda. Los valores iniciales son 30 % de margen, 7 días de aviso y 80 % de consumo. Solo informan.
2. En [Servicios de prueba](https://erp.scsolucionesconectadas.com.ar/?sandbox=services&view=projects), elegir Ver rentabilidad. Al inicio hay 900.000 de presupuesto, 600.000 de costo previsto, 220.000 de horas y 50.000 de gasto neto. El margen previsto es 33,33 %. Sobre 570.000 emitidos y 270.000 registrados, el margen a la fecha es 52,63 %. Es un indicador operativo sujeto a costos futuros.
3. En Administración → Ver cobros, consultar el saldo después de cada registro y descargar el recibo. El documento INT-014 comienza con 250.000 cobrados y 200.000 por cobrar.
4. En Abonos → Ver abono, revisar el saldo del período y sus 5 de 6 horas aprobadas. Las horas excedentes quedan para revisión. No se cobran automáticamente.

## 2026-12-14 - Bloque 10. Circuitos operativos

1. En Configuración → Rubros y módulos → Agenda, establecer duración, días, hora de apertura y cierre y catálogos por nombre separados por comas. Las listas vacías conservan entrada libre. Se admiten semanas de lunes a viernes, lunes a sábado o todos los días, con una franja común. Los bloqueos manuales pueden durar entre 5 y 720 minutos.
2. En Operación → Agenda, elegir cliente, profesional y sala. Reservar, reprogramar o cancelar. Una vez confirmado se puede marcar inasistencia. Un bloqueo ocupa solo el recurso o profesional elegido. Para cambiarlo, liberarlo desde su fila. Usar datos administrativos.
3. En Órdenes elegir aprobación por trabajo u obligatoria en configuración. En Clientes, el propietario concede expresamente permiso para decidir órdenes a una identidad externa verificada. Abrir `portal.html`, revisar y decidir. Si se rechaza, cancelar y preparar otra orden. En demo se puede ensayar el estado pendiente. La decisión requiere el portal conectado.
4. En Inventario revisar Depósitos y responsables. En Caja abrir Historial, ticket de venta y Devolver venta. Ajustar cantidades, verificar medios, registrar el motivo y confirmar. El reintegro monetario se hace fuera de SC. Referencia de interacción en [Odoo, devoluciones en punto de venta](https://www.odoo.com/documentation/19.0/applications/sales/point_of_sale/use.html).
5. En Compras, abrir una orden recibida y el comprobante del proveedor. Devolver con nota de crédito descuenta unidades y reduce la deuda. Si la factura ya se pagó, Tesorería muestra crédito a favor. Es un registro interno, sin emisión fiscal ni transferencia de dinero.

## 2026-12-14 - Bloque 9. Recorrido comercial

1. Buscar en Oportunidades por negocio, contacto o responsable. Revisar coincidencias por nombre, correo o teléfono antes de crear.
2. En Pipeline, filtrar y guardar una vista personal. En Configuración → Comercial y documentos se elige el formato inicial, límite de tarjetas, columnas vacías y días de demora. Pronóstico pondera oportunidades abiertas por probabilidad, separado por moneda y etapa. No representa ventas cobradas ni un período contable.
3. En Seguimientos elegir responsable y plazo. Agendar, reprogramar o registrar un resultado y cerrar la próxima acción. La oportunidad sigue abierta mientras no cambie su etapa.
4. En Presupuestos comparar versiones de la misma serie, descargar el PDF y preparar un correo de seguimiento aparte. Comunicaciones permite buscar por código y estado. La marca de SC se aplica a su propia empresa. Las demás usan su identidad e iniciales.
5. Convertir una propuesta aceptada de forma explícita, revisar coincidencias y elegir si se crea un proyecto. Consultar historial y contacto en Clientes. El cierre perdido requiere un motivo, con referencia al [flujo de pérdida de Odoo 20](https://www.odoo.com/documentation/20.0/applications/sales/crm/pipeline/lost_opportunities.html).

## 2026-12-14 - Recorridos 8.2.2

Aplicaciones sugiere Pipeline al rol comercial, Proyectos al responsable de proyectos, Administración al rol contable, Tareas a colaboradores e Inicio a propietarios, administradores y lectores. Solo muestra opciones disponibles. Se mantiene la elección manual.

Los enlaces de ayuda guardan únicamente una clave conocida en `consulta`. Tareas, clientes, seguimientos, propuestas, inventario, turnos y órdenes se vuelven a calcular con datos autorizados de la empresa activa. Las consultas operativas usan el módulo abierto. Cada indicador muestra los registros cargados que justifican la cantidad, sin sustituir los filtros del módulo. Al cambiar de empresa o perder permisos se retiran los resultados. La guía de cada módulo identifica versión y revisión de la configuración de empresa.

Propuesta del 14 de diciembre de 2026 para el ERP multiempresa. La referencia de la captura de Odoo es la grilla de aplicaciones. SC conserva identidad, permisos, rutas y flujos propios.

## Qué hay hoy y qué se propone

El corte vigente está en [[20_Plan_Maestro_SC]]. La tienda combina seis opciones de Operación y once de Gestión. El menú de Aplicaciones ofrece tres vistas, guías de trabajo y consultas predefinidas. El usuario puede elegir su pantalla de entrada y sincronizar los favoritos de su empresa. Se conservan localmente en el entorno de prueba. El [prototipo interactivo](https://erp.scsolucionesconectadas.com.ar/prototipo.html) permite explorar las 26 fichas con ejemplos. La matriz de mejoras que sigue es una propuesta para cada destino. Algunas vistas comparten datos y licencia, por ejemplo Oportunidades y Pipeline.

## Tres maneras de entrar

| Inicio | Primera pantalla y recorrido | Para quién | Riesgo y medida |
|---|---|---|---|
| Aplicaciones | Grilla con iconos, búsqueda por acción, filtro por área y estrella. Compras → Recepciones → Registrar remito. | Empresas nuevas y usuarios que rotan de función. | Demasiados iconos. Mostrar solo lo habilitado y agrupar vistas relacionadas. |
| Mi día | Cola que abre el registro y su siguiente acción. Seguimiento vencido → Registrar contacto → Agendar próximo paso. | SC, coordinadores, recepción y responsables. | Alertas excesivas. Priorizar por fecha y responsable, separar vencidos y permitir posponer. |
| Favoritos | Accesos fijados y últimos módulos autorizados. Caja → Continuar turno. | Puestos repetitivos o uso en teléfono. | Accesos vencidos. Revalidar al cambiar de empresa, plan o rol. |

**Recomendación**. Ofrecer las tres entradas con un selector personal por empresa. En SC iniciar en Mi día con oportunidades sin próximo paso, propuestas por vencer, horas por aprobar y cobros pendientes según permisos. El botón Aplicaciones siempre abre la grilla. Al ingresar con enlace directo o recargar, conservar la pantalla solicitada si continúa autorizada. No imponer un nuevo inicio a quien ya eligió el suyo.

### Perfiles de ejemplo

| Empresa | Entrada sugerida | Accesos destacados | Comprobación |
|---|---|---|---|
| Soluciones Conectadas | Mi día | CRM, presupuestos, proyectos, tareas, soporte y administración | Una propuesta aceptada abre su proyecto sin duplicar el cliente. SC Admin queda reservado al operador designado. |
| Consultorio | Agenda del día | Agenda, contactos, tareas y administración autorizada | No aparece Caja ni Compras de inicio. La agenda no almacena historia clínica. |
| Estética con tienda | Agenda por profesional | Agenda, clientes, productos, ventas y caja | Una cita se puede completar sin venta. Si hay cobro se descuenta el producto una sola vez. |
| Vinoteca | Favoritos de mostrador | Punto de venta, inventario, compras y ventas | Con caja abierta volver al turno, alertar sobre faltantes y evitar doble registro. |

Los perfiles ilustran prioridades, no límites rígidos. En una empresa de varios rubros, sumar sugerencias sin perder las elecciones explícitas. El prototipo permite simular los cambios sin guardar datos ni enviar solicitudes. La tienda ampliada y los tres inicios se evalúan antes de reemplazar la navegación publicada.

## Reglas comunes de diseño

- **Barra superior**. Selector de empresa visible, lanzador de aplicaciones, buscador de registros y acciones, una acción principal según contexto, notificaciones y perfil. En móvil pasar acciones secundarias a un menú y conservar título y empresa legibles.
- **Dentro de cada módulo**. Mostrar el nombre, las vistas útiles, filtros y la acción principal en una sola cabecera. Recordar búsqueda, página, vista y posición al abrir una ficha y volver. Mantener los enlaces actuales. En pantallas amplias usar ficha lateral para consultas breves y página propia para formularios largos.
- **Datos**. Indicadores que abren la lista que los compone, filtros removibles, tablas con encabezado fijo, paginación y fila compacta opcional. En teléfono priorizar nombre, situación y siguiente paso. No depender de arrastrar tarjetas, del color ni del puntero.
- **Identidad**. Azul profundo para navegación, superficies claras, tipografía del ERP, iconos propios por área y un solo color de acción. Usar contraste también en tema oscuro, etiquetas completas, ayudas junto al campo y estados vacío, cargando, guardando, error con reintento y guardado.
- **Interacción**. Transiciones CSS de 140 a 200 ms para foco, panel lateral y cambio de vista. Mostrar un único resultado por acción. Ofrecer deshacer solo en cambios reversibles, confirmar operaciones que afecten stock, dinero o permisos y respetar movimiento reducido.

## Tienda y configuración de cada módulo

1. SC Admin fija el catálogo que incluye el plan. El rubro recomienda un conjunto inicial. El propietario revisa dependencias, activa o pausa dentro del plan y ajusta parámetros. El rol de cada integrante limita la consulta y las acciones.
2. Mostrar por separado el estado de contratación, la recomendación, la activación y las restricciones. Indicar por qué una acción está bloqueada. Permitir ver cómo quedará el menú para un rol antes de guardar.
3. Validar la misma decisión en la aplicación y en el servidor, incluida la entrada por URL, los reportes, la búsqueda, la exportación y las acciones rápidas. Una tarjeta oculta no protege los datos.
4. Antes de pausar mostrar impacto, dependencias y operaciones abiertas. Conservar historial y configuración. Al reactivar, recuperar registros y accesos permitidos sin crear duplicados. Aplicar cambios con control de revisión y registrar autor, fecha y empresa.
5. Exigir para cada módulo un apartado en Configuración, valores iniciales, validación, ayuda, efecto sobre los formularios y permisos para editar. Diferenciar preferencias personales de políticas de empresa y de límites del plan.
6. Reutilizar el catálogo tanto en pruebas como en empresas conectadas. Mantener las pruebas locales aisladas y con datos ficticios. Validar con dos empresas de staging antes de dar por comprobada la paridad.

## Fichas de entrada propuestas

Las fichas combinan capacidades actuales y ampliaciones. Se describen como objetivo de diseño para cada pantalla.

### Comercial

| Destino | Primera vista y pestañas | Acción principal | Parámetros | Mejora funcional y visual |
|---|---|---|---|---|
| Oportunidades | Bandeja de oportunidades · Hoy, Cartera, Sin asignar | Nueva oportunidad | Origen, responsable inicial y campos obligatorios | Ficha lateral, control de duplicados y siguiente acción al guardar |
| Pipeline | Tablero por etapa · Tablero, Lista, Pronóstico | Mover oportunidad | Etapas, probabilidad y días sin actividad | Columnas con altura limitada, mover con teclado, registrar motivo de pérdida y recuperar filtros |
| Seguimientos | Agenda de contactos · Vencidos, Hoy, Próximos | Agendar contacto | Canales, prioridades y plazos de aviso | Reprogramar desde la fila y registrar resultado sin perder el contexto |
| Presupuestos | Propuestas por estado · Borradores, Enviados, Aceptados | Crear presupuesto | Plantillas por concepto, validez, moneda y topes | Comparar versiones, revisar costos y abrir el proyecto desde una propuesta aceptada |
| Clientes | Directorio y ficha 360° · Directorio, Actividad, Documentos | Nuevo contacto | Tipos de contacto, etiquetas y datos mínimos | Mostrar próximos pasos, detectar duplicados y vincular proyectos y cobros con permisos |
| Comunicaciones | Bandeja de mensajes · Borradores, Enviados, Incidencias | Redactar borrador | Remitentes autorizados, firmas y plantillas | Vista previa, historial por contacto y reintentos controlados sin duplicar envíos |

### Trabajo

| Destino | Primera vista y pestañas | Acción principal | Parámetros | Mejora funcional y visual |
|---|---|---|---|---|
| Proyectos | Cartera por avance · Cartera, Hitos, Horas | Crear proyecto | Etapas, tarifas y responsables de aprobación | Mostrar bloqueos, margen previsto y desvíos de horas junto al hito afectado |
| Tareas | Mis tareas de hoy · Hoy, Tablero, Calendario | Crear tarea | Prioridades, estados, recurrencias y avisos | Subtareas, dependencias y delegación con historial de comentarios |
| Mesa de ayuda | Tickets por vencimiento · Cola, Asignados, Resueltos | Abrir ticket | Canales, horarios y plazos de respuesta | Señalar próximo vencimiento y descontar horas del abono con confirmación |
| Documentos | Archivos por expediente · Recientes, Carpetas, Vencimientos | Adjuntar archivo | Categorías, acceso, vencimientos y conservación | Previsualizar versiones y avisar faltantes sin exponer archivos restringidos |

### Operación

| Destino | Primera vista y pestañas | Acción principal | Parámetros | Mejora funcional y visual |
|---|---|---|---|---|
| Agenda y reservas | Calendario por recurso · Día, Semana, Lista de espera | Reservar turno | Duración, jornadas, feriados y tolerancias | Ver huecos disponibles, confirmar asistencia y reprogramar con control de cruces |
| Órdenes de trabajo | Tablero de órdenes · Recepción, En curso, Entrega | Abrir orden | Tipos, duración, estados y listas de control | Asignar técnico, registrar materiales y cerrar con evidencia de entrega |
| Inventario | Existencias y alertas · Existencias, Reposición, Movimientos | Registrar movimiento | Depósito, mínimos y alertas por lote | Escaneo de códigos, conteo guiado y propuesta de reposición por proveedor |
| Ventas | Pedidos de venta · Pedidos, Entregas, Historial | Nueva venta | Cantidad, listas de precio y descuentos | Reservar existencias, preparar entrega parcial y distinguir venta de cobro |
| Punto de venta | Caja y catálogo táctil · Caja, Tickets, Arqueo | Abrir caja | Nombre de caja, medios de pago y topes de descuento | Accesos táctiles, favoritos y devoluciones parciales con control de caja y stock |
| Compras | Solicitudes y recepciones · Órdenes, Proveedores, Precios | Nueva solicitud | Plazo, cantidad mínima de ofertas y topes por moneda | Comparar por artículo, conciliar diferencias y gestionar notas de crédito por devolución facturada |

### Finanzas

| Destino | Primera vista y pestañas | Acción principal | Parámetros | Mejora funcional y visual |
|---|---|---|---|---|
| Administración | Comprobantes por vencer · Pendientes, Cobros, Historial | Crear comprobante | Numeración interna, moneda, vencimientos y plantillas | Vista previa de PDF interno, saldos parciales y trazabilidad hasta el cobro |
| Tesorería | Caja prevista y saldos · Flujo, Por cobrar, Por pagar | Registrar movimiento | Cuentas, categorías, medios y autorizaciones | Calendario de caja por moneda, conciliación y alertas de pagos repetidos |
| Abonos | Renovaciones del mes · Renovaciones, Consumos, Historial | Crear abono | Periodicidad, horas incluidas y preaviso | Proyectar renovaciones y mostrar horas consumidas desde cada ticket |

### Personas

| Destino | Primera vista y pestañas | Acción principal | Parámetros | Mejora funcional y visual |
|---|---|---|---|---|
| Empleados | Directorio y organigrama · Directorio, Estructura, Ausencias | Crear legajo | Puestos, áreas, jornadas y licencias | Ficha con foto y usuario, ausencias en calendario y cobertura del equipo |
| Equipo | Personas y accesos · Integrantes, Roles, Historial | Vincular usuario | Roles por empresa y excepciones individuales | Previsualizar permisos efectivos y revisar bajas sin eliminar legajos |

### Gestión

| Destino | Primera vista y pestañas | Acción principal | Parámetros | Mejora funcional y visual |
|---|---|---|---|---|
| Reportes | Indicadores por rol · Resumen, Tendencias, Detalle | Guardar vista | Indicadores, períodos, moneda y exportaciones | Abrir el listado filtrado desde cada cifra y comparar con el período anterior |
| Agentes IA | Asistentes disponibles · Agentes, Borradores, Ejecuciones | Preparar consulta | Modelos autorizados, herramientas y revisión humana | Probar con datos ficticios, mostrar cuenta disponible y revisar fuentes antes de aplicar cambios |
| Portal de clientes | Accesos compartidos · Accesos, Secciones, Actividad | Preparar invitación | Secciones visibles, vigencia y revocación | Vista previa de lo que verá cada cliente y registro de accesos externos |
| Configuración | Centro de configuración · Empresa, Módulos, Auditoría | Buscar parámetro | Empresa, rubros, idioma y preferencias | Buscar por nombre de parámetro, restaurar valores y revisar el impacto antes de aplicar |
| SC Admin | Empresas y planes · Empresas, Planes, Historial | Preparar alta | Planes, cupos y provisión por rubro | Asistente de alta con vista previa del menú y auditoría de cambios, exclusivo del operador de SC |

## Plan de entrega y validación

| Orden | Trabajo | Cómo comprobarlo |
|---|---|---|
| 1 | Catálogo único de módulos, configuración por empresa y permisos efectivos para funciones anteriores al sistema de rubros | Cambiar plan y rol en dos empresas. El menú, las rutas y los datos coinciden. Una caja abierta impide desactivar Ventas. Reactivar conserva la actividad. |
| 2 | Lanzador, Mi día y favoritos con preferencia de inicio, accesos recientes y enlaces compartibles | Desde Inicio se llega a la acción frecuente en dos pasos. Volver recupera los filtros. Recargar mantiene contexto sin mostrar otra empresa. |
| 3 | Recorrido comercial de SC, desde la oportunidad hasta el proyecto | Probar con más de 60 contactos en una columna. Mover con teclado, aceptar una propuesta y abrir el proyecto una sola vez. |
| 4 | Rediseño operativo por rubro, agenda, órdenes, inventario, caja y compras | Probar simultaneidad de turnos, venta del último artículo, devoluciones parciales y recepción con diferencias. No duplicar cobros ni stock. |
| 5 | Administración, tesorería, contratos, personal y soporte | Desde una cifra volver a sus movimientos. Revisar monedas, saldos, horas y ausencias con roles diferentes. |
| 6 | Portal, comunicaciones, agentes, reportes y acceso central | Revisar revocaciones, auditoría, privacidad de archivos y confirmación humana antes de operaciones externas. |

**Validación transversal**. Probar a 320, 390, 768, 1366 y 1920 px, teclado completo, zoom al 200 %, modo oscuro y movimiento reducido. Comprobar estados vacíos, reintentos de red y acciones simultáneas. Medir tiempo y cantidad de pasos para encontrar un registro, crear una operación y retomar un pendiente antes y después de cada rediseño.

**Candidatos posteriores**. Evaluar un calendario compartido que reúna citas, entregas y vencimientos, reglas de automatización con vista previa e historial y un centro de aprobaciones que reutilice las autorizaciones actuales. La historia clínica y el reconocimiento de documentos siguen como iniciativa separada con datos ficticios, revisión humana obligatoria y controles específicos antes de manejar información real.
