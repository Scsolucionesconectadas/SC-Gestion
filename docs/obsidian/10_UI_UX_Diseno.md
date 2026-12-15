# UI UX y Diseño

## 2026-12-14 - Bloque 15

SC Admin separa cuentas y simulación con selector segmentado. La pantalla de ensayo muestra fecha, indicadores con fórmulas, moneda, búsqueda, pendientes y ficha con historial. Se emplean tarjetas de plan con radios nativos y señal de selección, selector de moneda con búsqueda y confirmaciones explícitas. CSS local con consultas de contenedor y movimiento reducido. En móvil, ficha debajo del buscador. Si un filtro excluye a la empresa seleccionada se oculta la acción. Ver [[26_Simulacion_comercial_SC]].

## 2026-12-14 - Bloque 14.5 a 14.7

Notas y archivos muestran el registro de origen, el estado de revisión con texto y la acción disponible. Bandejas separadas por área, doce resultados por página. En identidad, tres interruptores 3B distinguen PDF, portal y Agentes. Los indicadores del CRM se abren con teclado, detallan la fórmula y devuelven el foco al cerrar. Se reutilizan los controles y el CSS existentes. Pruebas de formularios desde 320 px y plan ilustrado en páginas 35 a 40. Ver [[25_Cierre_del_bloque_14]].

## 2026-12-14 - Bloque 14.4

- Accesos desde Seguimientos, Oportunidades, Cliente 360, Presupuestos y Comunicaciones. El diálogo comercial incluye Recorrido, Presupuestos y Equipo y archivos. Los botones de filtro y de ficha indican la selección mediante texto y estado accesible. Escape cierra primero el diálogo nativo.
- `assets/css/sales-history.css` utiliza la paleta activa, movimiento reducido y disposición en una columna para teléfonos. Se revisaron anchos de 320, 390, 768 y 1366 px.
- Confirmación previa con destinatarios, texto, versión y tamaño de los archivos. Los PDF utilizan la marca activa y la moneda. Los campos cortos se distribuyen en tres columnas. Las propuestas aprobadas dejan de mostrar la marca de borrador. Ver [[24_Historial_comercial]].

## 2026-12-14 - Bloque 14.3

- Configuración → Servicio y entregas reúne tres paneles con ejemplos, unidades, alcance y avisos para módulos inactivos. En el ticket se separan Movimientos, Equipo y archivos y Responder al cliente. El destinatario y el texto aparecen antes de confirmar.
- La ficha comparte controles de archivo, menciones por teclado, historial con carga progresiva, estados de lectura y avisos de error. Los partes indican minutos y requisito pendiente con texto. La carga semanal muestra intervalo, referencia y diferencia además de la barra.
- `assets/css/work-records.css` conserva las variables de marca, el foco y la reducción de movimiento. Prueba de anchos 320, 390, 768 y 1366 px. El parte en A4 usa el logo de la empresa, fecha local, minutos y numeración de hojas. Ver [[23_Servicio_y_entregas]].

## 2026-12-14 - Bloque 14.2

- Perfil con empresa debajo. El modo de prueba libera la tarjeta lateral de estado. La grilla sigue siendo opcional. El estado conectado se conserva en servidor.
- 1A aplica relieve a acciones principales. 2C usa búsqueda por nombre o usuario y estados con texto y marca en alta y edición de tareas. 3B aplica texto a las preferencias de notificación. Ver [[22_Colaboracion_y_marca]] para la extensión al resto.
- Fondo diagonal, liso o de dos tonos. El logo y color principal se mantienen. El color secundario afecta a Dos tonos. CSS con movimiento reducido y foco. Sin dependencias adicionales.
- Diálogo de acciones con encabezado visible y un cuerpo que se desplaza. Revisar 320, 390, 768, 841, 955, 960, 1024 y 1366 px. La prueba comprueba que el botón Comentar sea alcanzable y no quede una zona vacía al final.

## 2026-12-14 - Bloque 14.1

Menú con SVG propios en dos capas, dos a seis columnas, búsqueda, favoritos y Mi día. Color original sobre fondo suave y versión oscurecida para botones claros. Las transiciones del icono requieren `prefers-reduced-motion: no-preference`. Formularios y controles de la tienda mantienen selects nativos con mejora progresiva `base-select` y notas desplegables. Se conservan los controles del sistema si el navegador no admite personalizar la lista.

Proyectos ofrece Resumen, Tareas, Seguimiento e Historial. El avance es manual y distinto de las horas aprobadas. Los documentos muestran el logo al generar el archivo y usan el nombre si falta la imagen. Las 26 fichas y las escalas objetivo de tipografías y unidades están en [[21_Revision_de_experiencia]].

## 2026-12-14 - Bloque 14

La franja de prueba incorpora un desplegable nativo con pasos numerados específicos de cada rubro. La guía explica el recorrido inicial y se mantiene separada de la ayuda contextual. Se puede abrir con teclado. La lista usa una cuadrícula adaptable y en celular pasa a una columna.

«Preparar comprobante» se ofrece a quien puede operar en Administración con un cliente habilitado. En el formulario se enfoca el importe vacío. Al cambiar el cliente se reinician el proyecto y la moneda. En móvil se revisa que el formulario y la guía se puedan usar sin desplazamiento horizontal. Sin dependencias nuevas.

## 2026-12-14 - Bloque 13

Reportes separa el análisis operativo de los gráficos comerciales. El selector ofrece solo fuentes permitidas. La comparación muestra cifras además de barras, fechas ausentes y saldos por moneda. El detalle se abre con teclado y pagina de seis en seis. Los propietarios tienen un editor con vista previa y confirmación. Cambiar el umbral invalida la simulación.

Ayuda filtra preguntas por términos frecuentes sin enviar el texto escrito. Indica empresa, fuente y modo. Agenda y Órdenes muestran horario y duración. No se incluyen nombres de pacientes ni títulos de turnos. Los estados vacíos y los errores de datos se distinguen.

`assets/css/insights.css` usa el ancho del contenedor, foco visible y barras con una transición CSS de 200 ms si se admite movimiento. No se agregan dependencias. Comprobar el panel y los gráficos a 320, 390, 768 y 1366 px.

## 2026-12-14 - Empleados, Equipo y portal

El organigrama permite plegar ramas y filtrar por cuenta. La ficha lleva a Equipo para las altas pendientes. El calendario combina mes, área y cobertura. En el legajo, el selector de reemplazo solo aparece en licencias y vacaciones. Los estados usan texto y las acciones de aprobación piden confirmación.

El portal mantiene el buscador y la sección al actualizar el mismo permiso. Al cambiar de cuenta limpia los filtros. La consulta de saldo usa cifras tabulares. Se respeta el movimiento reducido en las transiciones CSS. El historial tiene altura limitada y se abre a pedido. Sin bibliotecas nuevas.

## 2026-12-14 - Márgenes y cobros

El propietario accede desde Ver rentabilidad o Costos y margen. El panel diferencia el margen presupuestado, el porcentaje sobre el emitido neto y el presupuesto restante. La versión comercial solo se muestra con acceso a Presupuestos. El desglose evita consolidar ARS y USD.

`assets/css/financials.css` emplea las variables del tema, cifras tabulares, barras nativas con etiquetas, tarjetas adaptadas al ancho del contenedor y animación de entrada de 200 ms únicamente si se admite movimiento. En móvil, el historial apila importes y acciones. Los estados incluyen texto. Referencia funcional de ingresos y costos en [Odoo Proyectos](https://www.odoo.com/documentation/19.0/applications/services/project/project_management/project_profitability.html).

## 2026-12-14 - Agenda y operación

Calendario semanal con navegación anterior, siguiente y Hoy. Cada fecha comunica selección y cantidad. Los filtros combinan búsqueda, día y profesional. El editor sugiere hasta seis horarios libres en pasos de 15 minutos según la duración. El sistema distingue con texto una ausencia, un bloqueo y la decisión del cliente. La vista móvil apila formulario y agenda. Se comprobaron 320, 390, 768 y 1440 px. En `schedule.css` las transiciones respetan la preferencia de movimiento reducido.

Caja muestra máximo por producto, cantidad elegida y medios del reintegro antes de confirmar. Compras distingue devolución sin facturar de nota de crédito. En Inventario el panel desplegable muestra saldos y responsables por depósito. El resumen de conciliación requiere acceso a las ventas para evitar comparar movimientos incompletos.

## 2026-12-14 - Espacio comercial

El diseño del Pipeline conserva el menú, la ayuda por módulo y la marca de SC. Del boceto toma el selector Tablero / Lista / Pronóstico, la franja de indicadores y las tarjetas con responsable, importe, antigüedad y probabilidad. Las columnas usan las etapas y colores configurados por empresa y muestran el recuento real. El importe se agrupa por moneda. La flecha permite cambiar de etapa por teclado.

En 320 y 390 px las acciones de vista usan iconos con nombre accesible. Filtros agrupa responsable y rubro, dejando a la vista los aplicados. Las columnas tienen desplazamiento propio. Se probaron también 768 y 1440 px. CSS en `assets/css/commercial.css`, iconos Lucide existentes, transiciones breves solo con movimiento permitido. Sin dependencias nuevas.

## 2026-12-14 - Equipo, Aplicaciones y Ayuda

- Equipo separa Crear cuenta de Vincular usuario. Las altas pendientes muestran empleado, usuario, rol, estado textual y acción. Completar alta enfoca el correo y protege los datos que vienen de Empleados. El enlace se ve una vez, se puede copiar o revocar y vence a las 24 horas.
- Diálogo nativo, controles de teclado, avisos en el formulario, botones visibles al desplazarse y dos columnas que se apilan en pantallas pequeñas. Transición CSS de entrada solo cuando se admite movimiento. Activación independiente con validación de repetición y mensajes de estado.
- Aplicaciones sugiere un inicio habilitado por rol sin cambiar la elección personal. La búsqueda ofrece explicaciones de permisos, pausa y plan. La guía identifica empresa, versión y revisión del rubro. Mi día y Ayuda abren resultados en el módulo con seis filas iniciales, expansión y retorno al filtro anterior. Ver [[19_Navegacion_y_modulos]].

## 2026-12-14 - Pantalla inicial por empresa

Al pie de Aplicaciones, **Al entrar a esta empresa** permite elegir una sección habilitada o recuperar la opción predeterminada. El enlace directo prevalece sobre esa elección. El selector y los favoritos vuelven a consultar los destinos habilitados al mostrarse. Las empresas de prueba conservan la selección en el navegador.

El estado de guardado se informa con texto y región de estado. Si otra sesión modifica las preferencias, se recupera la última versión y se explica cómo reintentar. Si la lectura remota falla, el alcance local se informa en el menú. Validado desde 320 px.

## 2026-12-14 - Equipos con dirección compartida

El organigrama muestra una ficha por persona, con puesto, cargo, área, responsables y equipo desplegable. Si dos responsables comparten una persona, plegar uno mantiene visible el reporte a través del otro. Al plegar ambos se oculta. El recuento indirecto deduplica personas. La línea de unión para dos responsables y una ficha depende del espacio disponible. Los nombres se leen también en una columna. Los botones mantienen foco de teclado y estado de expansión.

Al editar, el selector excluye a la persona y sus descendientes. El segundo responsable es opcional. Con edición de empleados aparece el estado textual **Acceso pendiente**, separado de la vinculación con Equipo. El nombre previsto y el rol no crean una invitación. Referencia funcional para ficha y vínculo con el sistema en [Empleados de Odoo](https://www.odoo.com/documentation/20.0/applications/hr/employees/new_employee.html).

## 2026-12-14 - Aplicaciones, recorridos y ayuda

El prototipo conserva el encabezado azul marino, selección de empresa, tres vistas e iconos lineales con acentos por módulo. El detalle usa pestañas subrayadas, un recorrido celeste numerado, ejemplos y ajustes. El ERP incorpora la navegación como diálogo opcional. Los accesos se generan a partir del menú visible. La guía pasa de columnas a lista según el ancho disponible. El centro de ayuda lateral filtra preguntas y devuelve cantidad, fuente y enlace al módulo.

Se aplican CSS nativo, movimiento de 160 a 200 ms, entrada escalonada de pasos, foco visible, Escape y `prefers-reduced-motion`. Se mantienen los iconos existentes. Los favoritos no sincronizan entre navegadores. La muestra pública usa datos ficticios y se reinicia al recargar.

Referencias de diseño aplicadas el 14 de diciembre de 2026

- [Actividades de Odoo](https://www.odoo.com/documentation/20.0/applications/essentials/activities.html) y [dependencias de aplicaciones](https://www.odoo.com/documentation/20.0/applications/general/apps_modules.html) para hacer visible la siguiente acción y explicar dependencias.
- [Favoritos de Linear](https://linear.app/docs/favorites) para separar atajos personales del catálogo.
- [Ayuda de Intercom](https://www.intercom.com/help/en/articles/5241719-let-customers-search-for-articles-in-the-messenger) y [búsqueda de Notion](https://www.notion.com/help/enterprise-search) para mantener el contexto y mostrar la fuente.
- [Movimiento de Carbon](https://www.carbondesignsystem.com/building-blocks/foundations/motion/overview) para transiciones breves y funcionales.

## 2026-12-14 - Comparar tres inicios

[Prototipo de navegación](https://erp.scsolucionesconectadas.com.ar/prototipo.html). Cambiar de empresa, probar Aplicaciones, Mi día y Favoritos y simular activaciones en Tienda. El contenido es ficticio. Se restablece al recargar. Las fichas muestran objetivos de diseño de [[19_Navegacion_y_modulos]]. No modifica el inicio del ERP. La política de la página bloquea las conexiones de datos.

## 2026-12-14 - Tienda operativa y navegación propuesta

Configuración → Rubros y módulos presenta seis tarjetas con nombre, estado escrito, dependencia o sugerencia, casilla y botón Configurar. El resumen queda a la vista en escritorios altos. En móvil la grilla pasa a una columna. Los parámetros se conservan al alternar tarjetas. Compras agrupa conceptos con leyendas numeradas, muestra importes por artículo y explica diferencias antes de habilitar la factura. Se reutilizan Lucide, CSS y lectores de PDF existentes.

[[19_Navegacion_y_modulos]] separa la propuesta de inicio, la revisión visual de cada pantalla y las validaciones para las próximas entregas. La grilla general de aplicaciones, Mi día y Favoritos están en evaluación fuera de producción.

## 2026-12-14 - Punto de venta

La pestaña en Operación combina catálogo filtrable por depósito con carrito y arqueo. El ingreso de un SKU exacto y Enter suma una unidad si existe una sola coincidencia. Una foto JPEG, PNG o WebP se convierte localmente en miniatura JPEG. El catálogo muestra hasta 60 coincidencias y permite acotar por texto. En pantallas estrechas las columnas se apilan y el botón Ver venta muestra el importe y lleva al carrito. Los diálogos nativos mantienen el foco, informan diferencias por texto y reducen movimiento según la preferencia del navegador. Se reutilizan CSS, Lucide y jsPDF del ERP.

## 2026-12-14 - Ajustes y reposición

Operación → Inventario ofrece filtros combinables por texto, depósito, reposición y vencimientos. Los lotes vencidos se identifican por texto y se excluyen del selector de ventas. El conteo inicia con el saldo actual y muestra la diferencia antes de confirmar. El traslado solicita destino y motivo. Solicitar reposición precarga una solicitud de compra con el lote y depósito de origen para revisión manual.

## 2026-12-14 - Compras y proveedores

La vista `purchases` agrupa indicadores, búsqueda por concepto, orden o proveedor, filtros y listas de 12 registros por página. Las ofertas se ordenan por precio. Al completar la recepción desaparece la acción, y la facturación se limita a lo recibido. Las fichas usan diálogos nativos y animación CSS con movimiento reducido. `purchase-pdf.js` reutiliza jsPDF para generar la orden interna.

## 2026-12-14 - Portal de clientes

`portal.html` y `portal.css` presentan un acceso separado, controles etiquetados, navegación con teclado, estados de error y tarjetas por sección. La vista se adapta de dos columnas a una y respeta movimiento reducido. En Cliente 360° el propietario revisa el correo, marca las secciones compartidas y confirma la vigencia o revocación. Se verificó el diseño entre 320 y 1440 px.

## 2026-12-14 - Administración central

En `platform.js`, la búsqueda admite tildes y se combina con plan y estado. Cupo completo y revisión pendiente tienen avisos de texto. Los filtros se adaptan al ancho y el contador anuncia resultados. Cada cuenta carga su historial solo al desplegarlo. Los formularios mantienen su empresa original al filtrar.

## 2026-12-14 - Mesa de ayuda

La vista permite buscar por asunto o cliente, filtrar los tickets y controlar primera respuesta, vencimiento y resolución. La conversación es interna. Pedir información pone el caso en espera y una respuesta del cliente lo devuelve a En curso. Resolver habilita la reapertura. Desde Proyectos → Registrar horas se vincula un ticket del proyecto. Cliente 360° muestra tickets abiertos, horas utilizadas dentro de la bolsa, saldo y excedente. Una nota interna no cuenta como respuesta. El filtro conserva la bandeja elegida y el formulario usa una columna en móvil.

## 2026-12-14 - Administración y abonos

Abonos y renovaciones está sobre Tesorería. El filtro distingue vigencia, pausa, renovación, revisión y finalización. El formulario adapta sus dos columnas a una en móvil y filtra proyectos por cliente. Ver abono muestra el período, importe, horas y comprobantes anteriores. Los borradores no ofrecen envío ni cobro. Después de emitirlos se usa el circuito habitual de cobranza.

## 2026-12-14 - Costos y margen en Proyectos

En la ficha del proyecto el propietario autorizado despliega Costos y margen. Se consulta bajo demanda y se muestra el presupuesto, el costo de partes aprobados, gastos vigentes aunque estén pendientes de pago y el margen estimado. Se indica qué partes necesitan tarifa. El margen queda pendiente ante importes en otra moneda, horas aprobadas sin valorar o falta de presupuesto. El alta confirma la vigencia y advierte que alcanza a toda la empresa. En la demo se usan valores ficticios locales.

## 2026-12-14 - Jornadas y ausencias

Configuración → Empleados permite mantener departamentos y jornadas. El formulario valida el intervalo y ofrece días seleccionables por teclado. El directorio conserva el área libre y propone los departamentos del catálogo. El legajo muestra cambios de asignación. El calendario filtra por mes y área, incluye las ausencias pendientes y aprobadas que se solapan con el período, y abre el legajo desde cada resultado. Los días con registros tienen subrayado y nombre accesible. En móvil los horarios se apilan. Se verificó el ancho de los diálogos a 320, 375, 820 y 1280 px.

## 2026-12-14 - Directorio, catálogos y estados

- Referencia de [Empleados de Odoo 20](https://www.odoo.com/documentation/20.0/applications/hr/employees/new_employee.html). La ficha de SC distingue puesto, cargo interno, título visible, cuenta y permisos. El puesto propone funciones. Los filtros combinan área, puesto, cargo, sucursal, centro de costos y búsqueda. El editor tiene dos columnas en escritorio, una en móvil y acciones visibles al desplazarse.
- Configuración → Empleados permite editar, archivar y reactivar opciones. Las listas distinguen los valores archivados. La foto propia prevalece sobre el avatar vinculado y las iniciales. Se muestra vista previa y mensajes de error de imagen.
- Los partes muestran el estado en texto, las horas por estado y un historial. Tesorería agrupa por proyecto o proveedor. El mes se aplica al flujo realizado y la proyección parte de hoy. Los pendientes se muestran aunque sean de otro mes. Los botones, selectores y diálogos usan controles nativos y CSS del ERP.

## 2026-12-14 - Sesión y recursos humanos

Durante la restauración se presenta un estado de carga accesible con opción de reintento. No se muestra el formulario hasta confirmar que hace falta. Se conserva el módulo y la pestaña permitida.

Empleados muestra árbol plegable por nivel, listado, filtros, ficha lateral y archivo. Al elegir una persona se ven las funciones, su responsable y las personas a cargo. En móvil la ficha pasa debajo y recibe el foco. El formulario usa un diálogo nativo con Cancelar y Escape. El color se acompaña con nombres, números de nivel y estados accesibles. Las transiciones CSS respetan la preferencia de movimiento reducido.

El aviso superior de las empresas de prueba explica dónde se guardan los cambios y ofrece una salida al ERP. Los datos de ejemplo quedan fuera del espacio real.

## Configuración y operación por rubro

`assets/css/operations.css` utiliza la tipografía y colores del ERP, con contraste en tema oscuro y movimiento reducido. La navegación por pestañas acepta flechas, Inicio y Fin. En teléfono las pestañas se distribuyen en filas. El formulario de rubros muestra recomendaciones, dependencias y diferencias antes de confirmar.

Inicio ofrece accesos por actividad. Operación muestra los módulos disponibles por rol. La agenda permite filtrar por fecha y texto y reutilizar nombres de recursos. En los perfiles médicos, la interfaz guía por reserva, confirmación, llegada, espera y finalización. Los estados terminales se muestran sin botones para avanzar. La pantalla de inventario adapta los campos de producto y busca por lote, código o variante.

## Sistema visual

El editor muestra las horas presupuestadas junto al importe de cada etapa. En Proyectos, abrir el nombre del proyecto muestra horas vendidas, trabajadas y restantes. Cada hito indica responsable, fecha, estado y saldo. Los formularios se despliegan por acción. Aceptar requiere confirmación, el exceso se comunica con texto y el guardado devuelve el foco al mensaje de resultado.

En Administración, escritorio y móvil muestran Total, Cobrado y Saldo con la misma regla para habilitar Registrar pago. Cliente 360° usa el mismo cálculo. En Proyectos se abre la ficha desde el nombre; las secciones dependen del permiso del módulo y las tareas enlazan al detalle existente. En Seguridad, el correo muestra estado pendiente, verificado o indisponible con texto accesible.

- Colores SC: azul, cian y grafito con fondos neutros.
- Tipografías: Sora para títulos e Inter para interfaz.
- Iconos: Lucide.
- Cards con radio máximo moderado, tablas en escritorio y listas en móvil.

## Patrones

- Navegación lateral con empresa activa visible.
- Acciones principales por módulo.
- Estados mediante texto y color.
- Modales para altas y cambios breves.
- Feedback por toast.
- Soporte de tema oscuro y `prefers-reduced-motion`.

## Responsive y accesibilidad

- Sidebar desplegable en móvil.
- Sin desborde horizontal a 390 px.
- Botones e inputs con tipos explícitos.
- Landmarks nombrados, labels y navegación por teclado.
- `[hidden]` tiene una regla global para evitar superposición de pantallas.

## Acceso inicial seguro

- Las cuentas con `must_change_password` ven un diálogo bloqueante antes de operar.
- El diálogo no ofrece cancelar y no cierra con el botón superior, el fondo ni `Escape`.
- La nueva contraseña requiere al menos ocho caracteres y no puede coincidir con el usuario.
- Tras actualizar Auth y el perfil, la interfaz se libera sin recargar la página.
- El acceso con MFA separa claramente contraseña y código TOTP; el desafío aparece antes de renderizar datos operativos.
- El Centro de seguridad reúne contraseña, estado MFA y revocación de otras sesiones en secciones responsive, con estados textuales además del color.
- La recuperación informa un resultado genérico para evitar enumeración de usuarios y muestra indisponibilidad real mientras falte la configuración de servidor.

## Navegación y formularios

- En escritorio la barra lateral conserva ancho estable y desplazamiento propio; en móvil funciona como drawer con fondo, cierre explícito, `Escape` y devolución del foco.
- Los formularios usan una grilla de dos columnas en escritorio y una columna en móvil, campos de 44 px y foco visible.
- Los selectores, toggles, previews de foto y acciones mantienen estados hover, focus, disabled, error y carga.
- Los modales entran con movimiento breve y se convierten en panel inferior en teléfonos angostos.

## Equipo

- La vista resume integrantes activos, responsables comerciales y propietarios.
- Cada ficha presenta foto o iniciales, contacto, cargo, rol, estado y edición contextual.
- El propietario edita los perfiles profesionales. Quienes reciben `team.manage` administran membresías y permisos; los demás roles conservan una vista informativa. La base impide que un administrador delegue propiedad o permisos que no posee.

## Espacio de trabajo conectado

- Menú de creación rápida, centro de notificaciones y menú de usuario en la barra superior.
- Configuración separada en Empresa, Roles y permisos, Notificaciones e Integraciones.
- Detalle de tareas con conversación, menciones y seguimiento sin anidar cards decorativas.
- Checklist y subtareas comparten el detalle, muestran progreso y pasan de dos columnas a una en móvil.
- Historial de comunicaciones y compositor de correo con estados de envío visibles.
- Agent Studio usa selector lateral y editor enfocado, con historial de versiones.
- Agent Studio mantiene cabecera y acciones visibles, desplaza solo el editor y no corta los controles en pantallas bajas o móviles.
- El selector de modelo muestra únicamente opciones disponibles para la cuenta de ChatGPT asociada a la empresa activa.
- La barra superior usa una altura compacta de 64 px en escritorio y 56 px en móvil, con búsqueda y acciones que se simplifican por resolución.
- Integraciones permite conectar, reconectar, cambiar, verificar o desconectar ChatGPT sin pedir claves manuales; si falta aprobación del proveedor muestra el requisito real.
- Los botones emplean brillo y presión breves inspirados en patrones públicos de Uiverse, adaptados al sistema SC y desactivados con `prefers-reduced-motion`.
- Campos, integraciones y pestañas suman foco, hover y transiciones sobrias; la barra de pestañas permite desplazamiento táctil horizontal sin scrollbar vertical.
- La escala tipográfica usa Inter para lectura y controles, Sora para jerarquía, tamaños mínimos legibles en tablas y metadatos, y espaciado de letras neutro.
- Tarjetas, paneles y estados activos usan movimiento breve con la misma curva de aceleración; el menú conserva desplazamiento funcional sin una barra lateral visible.
- Lectura y escritura se reflejan por permiso específico; una persona puede consultar un módulo sin recibir acciones de edición.
- La preferencia `in_app` controla también los recordatorios automáticos de tareas vencidas.
- Las rutas inexistentes muestran una página 404 breve, coherente con SC y con retorno directo al acceso principal.

## Presupuestos comerciales

- La vista combina KPIs, filtro por estado, tabla para escritorio y fichas compactas en móvil.
- El constructor de formato amplio separa identificación, alcance, costeo y condiciones; un resumen económico y un control previo acompañan la edición.
- Cada etapa admite conceptos con categoría, descripción, cantidad, unidad, costo y margen. Los totales se actualizan sin recargar la página.
- El selector de tipo conserva el presupuesto detallado y activa una experiencia conceptual con resumen, objetivo, módulos, funcionalidades y control de precios visibles.
- La propuesta conceptual puede usar portada ejecutiva y mostrar importes por concepto, por módulo o únicamente como inversión total.
- En pantallas de hasta 840 px el modal ocupa el viewport, usa una sola columna, conserva las acciones visibles y desplaza únicamente su contenido.
- El PDF oculta costo y margen, respeta el logo sin deformarlo y diferencia borradores antes de la emisión. La composición usa cabecera SC, metadatos, módulos, cierre comercial, pie por página y una marca de agua clara dibujada sobre el contenido.

## Pipeline comercial

- La franja de filtros combina búsqueda, responsable, rubro, seguimiento, probabilidad, moneda, resultado, límite por etapa y ocultamiento de vacías; en notebooks usa varias filas compactas y en móvil una sola columna.
- Una banda de indicadores resume valor abierto, valor ponderado, oportunidades estancadas y propuestas aceptadas listas para convertir.
- El tablero conserva desplazamiento horizontal entre etapas, pero cada lista tiene altura acotada y scroll vertical propio para que una etapa numerosa no extienda el documento.
- Las tarjetas muestran probabilidad, valor y días en etapa; las oportunidades estancadas reciben una señal textual y visual, y los cierres perdidos exigen un motivo.
- El conteo indica resultados filtrados sobre el total y el estado sin coincidencias reemplaza las columnas vacías por un mensaje único.
- La configuración `Comercial y documentos` mantiene secciones sin cards anidadas, acciones fijas y reglas de gobierno visibles.
- El editor de etapas permite renombrar, ajustar probabilidad y color, activar y reordenar con botones de icono. Las etapas críticas muestran su tipo y bloquean la desactivación.
- En escritorio las propiedades se leen en una grilla estable; por debajo de 1100 px se reorganizan y en móvil forman una ficha de una columna útil sin desborde horizontal.
- Los controles conservan foco visible, etiquetas accesibles, estados deshabilitados y soporte de `prefers-reduced-motion`.

## Conversión comercial

- El asistente usa tres pasos visibles: revisión, cliente y proyecto, y confirmación.
- Antes de crear un cliente presenta coincidencias por nombre, email o teléfono y permite vincular una existente.
- La creación de proyecto y las tareas iniciales son decisiones explícitas; aceptar una propuesta por sí solo no genera registros.
- En móvil ocupa el viewport sin desborde horizontal y conserva acciones alcanzables mediante desplazamiento interno.

## Cliente 360°

- La ficha combina identidad, contacto, acciones contextuales, indicadores, actividad cronológica, datos y proyectos sin duplicar información en una tabla de resumen.
- Los estados técnicos se traducen a etiquetas operativas en español y cada evento identifica fecha, tipo, título y resultado.
- En móvil el modal ocupa el viewport, apila acciones e indicadores y conserva una única zona de desplazamiento vertical sin desborde horizontal.
- La consolidación asistida compara señales de nombre, identificación, email, teléfono y localidad, muestra el impacto y exige una confirmación explícita.

## Vistas personales

- El selector de vistas se ubica antes de los indicadores del pipeline y permite guardar, aplicar o eliminar filtros personales.
- La vista predeterminada se aplica una sola vez al abrir una empresa; cualquier cambio manual vuelve a `Vista actual` para evitar una falsa sensación de sincronización.
