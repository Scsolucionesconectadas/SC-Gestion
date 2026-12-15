# SC Gestión · Plan maestro

**Corte del 14 de diciembre de 2026.** Esta nota ordena la próxima entrega. Los números de bloque identifican entregas de desarrollo. Las etapas 0 a 15 del plan SaaS identifican objetivos de producto y pueden abarcar varias entregas. Para retomar, leer esta nota junto a [[00_Contexto_Proyecto]] y [[05_Pendientes]].

## Qué se puede probar

- Bloque 15 en local. [[26_Simulacion_comercial_SC]] describe el ensayo de SC Admin, los indicadores y los límites del historial exportado. Se verificaron pagos simulados, mora, concurrencia y recuperación. Siguiente hito de validación conjunta en ensayo.
- Bloque 14 completo en local. [[24_Historial_comercial]] cubre la entrega 14.4. [[25_Cierre_del_bloque_14]] documenta las entregas 14.5 a 14.7 y las páginas 35 a 40 del plan ilustrado. Próximo paso de validación en ensayo con dos empresas y sesiones independientes. Publicación pendiente.

- Entrega 14.3. [[23_Servicio_y_entregas]] documenta la configuración por empresa, el recorrido de un parte hasta la entrega, archivos y notas privadas, respuesta en portal y carga de los próximos siete días. Páginas 27 a 30 del plan ilustrado.

- Entrega 14.2. [[22_Colaboracion_y_marca]] incluye el recorrido de tareas y archivos, tres controles elegidos, identidad por empresa y la secuencia propuesta hasta el bloque 15. El plan interactivo y el PDF de revisión tienen 26 páginas. El código y las pruebas son locales.

- Revisión 14.1. [[21_Revision_de_experiencia]] cubre navegación, marca, PDF, Proyectos y la lista de pruebas de 26 destinos. La grilla inicial es opcional. Los escenarios locales no sustituyen los pilotos de aceptación.
- Bloque 14 en local. Abrir `/?sandbox=services&view=prospects` para el recorrido de SC. Las otras seis rutas se detallan en [[17_SaaS_por_rubros]]. Los enlaces de producción de esta lista pueden corresponder a una entrega anterior.
- [Aplicaciones, Mi día y Favoritos](https://erp.scsolucionesconectadas.com.ar/prototipo.html). Cuatro perfiles y 26 fichas. El prototipo usa ejemplos, mantiene los cambios hasta recargar y no envía datos. Permite abrir propuestas de módulos fuera del perfil en la tienda.
- [Consultorio](https://erp.scsolucionesconectadas.com.ar/?sandbox=practice&view=operations), [vinoteca](https://erp.scsolucionesconectadas.com.ar/?sandbox=wine&view=operations) y [estética con tienda](https://erp.scsolucionesconectadas.com.ar/?sandbox=beauty&view=operations). Empresas de prueba independientes en el navegador. Usar datos ficticios.
- [Tienda de prueba](https://erp.scsolucionesconectadas.com.ar/?sandbox=wine&view=settings&tab=industry). Cambiar un módulo en Gestión, revisar el impacto, aplicar y recargar. Verificar acceso, parámetros y recuperación de los datos de ejemplo.
- La operación de Soluciones Conectadas permanece separada. SC administra cuentas desde su empresa de origen y usa su propio CRM. Una empresa cliente conserva sus permisos y registros.

## Estado de las entregas

| Entrega | Alcance implementado | Evidencia que falta |
| --- | --- | --- |
| Base y bloques 1 a 6 | CRM, conversión, presupuestos, proyectos, horas, costos, administración interna, abonos, soporte, RR. HH., portal, rubros, inventario, ventas, caja y compras por línea. | Probar con dos organizaciones separadas, sesiones y roles reales en un entorno de ensayo. Revisar [[16_Plan_Operativo_SC]] y [[17_SaaS_por_rubros]]. |
| 7 · Tienda y accesos | Seis opciones operativas y once de gestión, más Clientes compartido. Recomendaciones según actividad, preferencias de empresa, pausas, límites de SC, validación de dependencias e historial. | Revisar con propietarios la selección inicial, el cambio de plan y las restricciones en datos, archivos, exportaciones y sesiones simultáneas. |
| 12.1 · Personas, adelantado por SC | Catálogo laboral, doble dependencia, historial y acceso previsto sin crear credenciales. Una ficha por empleado y dos responsables con el mismo nivel de autoridad. | Verificar alta por correo confirmado y vinculación posterior con una identidad de prueba. La ficha no invita ni reserva el usuario. |
| 8 · Primera entrega de navegación y ayuda | Menú opcional de aplicaciones, búsqueda, favoritos del navegador por usuario y empresa, Mi día, recorridos por módulo y consultas de lectura con fuente. La barra lateral sigue disponible. | Probar encontrabilidad con usuarios y medir tiempo hasta la primera acción. |
| 8.2.1 · Preferencias | Favoritos e inicio por persona y empresa, verificación de acceso, detección de cambios concurrentes y prioridad de los enlaces directos. | Confirmar con dos dispositivos reales y cambios de rol. |

La disponibilidad en la web se verifica contra el último commit publicado en Pages y las migraciones del proyecto activo. Para el procedimiento y las limitaciones ver [[13_Deploy_Infraestructura]]. Los archivos del prototipo y las pruebas aisladas no demuestran que una empresa real haya sido migrada o validada.

## Decisiones comunes a todos los módulos

1. SC define el plan y las excepciones de acceso. El propietario de cada empresa decide qué activar dentro de ese límite. El rol y los permisos de la persona acotan las acciones. El rubro recomienda y aporta lenguaje y valores iniciales. Cambiar el rubro requiere revisar los cambios antes de guardar.
2. Pausar conserva el historial. Para retirar una opción de gestión del plan, la empresa debe pausarla. Al volver a incluirla se mantiene en pausa hasta que el propietario la active. Las empresas existentes conservan inicialmente sus módulos. No se generan cobros.
3. Cada módulo nuevo necesita configuración de empresa, acción principal, búsqueda, estados vacíos y de error, pasos con resultado esperado, permisos de lectura y escritura, acceso directo, prueba de pausa y comprobación móvil. Una guía explica el proceso. Solo los registros de negocio acreditan que un paso ocurrió.
4. Unificar los accesos que trabajan sobre las mismas entidades. CRM, Pipeline y Seguimientos comparten oportunidades. Administración agrupa comprobantes, Tesorería y Abonos. Una ficha del prototipo no equivale a una licencia.
5. Los cambios de datos, las comunicaciones, la IA y las publicaciones deben conservar el alcance de autorización. Los datos del negocio de SC se mantienen fuera de las empresas de prueba.

## Próximas entregas y cómo aceptarlas

| Prioridad | Trabajo | Criterio de aceptación |
| --- | --- | --- |
| Transversal · antes del piloto externo | Restauración aislada de archivos y base, verificación de aislamiento, MFA, correo y recuperación con una cuenta de prueba autorizada. Mantener pospuesta la recuperación personal. | Probar dos empresas, invitación y revocación, cambio de rol con sesión abierta, exportación y restauración sin pérdida. Completar el acceso administrativo antes de cambiar de proyecto. |
| 8.2.2 · Inicio y ayuda · implementado, piloto pendiente | Inicio sugerido por rol, enlaces a resultados, guías con versión y revisión por empresa, avisos por permiso, plan o pausa. | Comprobar con dos sesiones reales que la persona llega al registro, vuelve sin perder filtros y pierde el acceso si cambia su rol. |
| 9 · Comercial · implementado, piloto pendiente | Seis vistas con filtros, búsqueda por responsable, Pipeline en tablero, lista y pronóstico, agenda con registro de resultado, revisión de coincidencias, comparación de versiones, PDF con marca y correo relacionado. | Probar en dos empresas desde una consulta hasta una propuesta conceptual y otra detallada. Aceptar, vincular o crear cliente y optar por un proyecto. Repetir sin duplicar. Verificar el adjunto y la entrega del correo en un ensayo autorizado. |
| 10 · Operación · implementado, piloto pendiente | 10.1 y 10.2. Semana, horarios de la empresa, turnos y bloqueos por profesional o recurso. 10.3. Órdenes con aprobación del cliente. 10.4 a 10.6. Notas internas por compras facturadas, devolución parcial por ticket, responsables de depósito y conciliación. | Probar en dos terminales de ensayo. Contrastar saldos por línea y medio de cobro. Verificar una decisión en el portal y revocar su permiso. Revisar [[19_Navegacion_y_modulos]] y [[05_Pendientes]]. |
| 11 · Proyectos y administración · implementado, piloto pendiente | 11.1 a 11.4. Versión aceptada, tarifas, horas, costos netos, márgenes y cobros por moneda. 11.5 y 11.6. Recibos por pago, deduplicación, abonos y bolsas de horas con avisos configurables. | Verificados el reintento y la concurrencia de cobro y renovación en PostgreSQL temporal, recibo y saldo en la demo. Continuar el piloto multiempresa según [[05_Pendientes]] y [[19_Navegacion_y_modulos]]. |
| 12.2 · Personas y portal · implementado, piloto pendiente | 12.2.1 a 12.2.3. Filtro por vinculación, organigrama plegable y reemplazos con regla por empresa. 12.2.4 a 12.2.7. Correo confirmado por el propietario, alta externa independiente, secciones, búsqueda, saldo por comprobante e historial de autorizaciones. | Pruebas locales de aislamiento de fotos y documentos, superposición concurrente, vencimiento y revocación. Falta entrega real y piloto en dos empresas. Ver [[05_Pendientes]], [[03_Bitacora_Desarrollo]] y [[19_Navegacion_y_modulos]]. |
| 13 · Ayuda, reportes y automatización · implementado en local | Nueve consultas autorizadas y paginadas, comparación por períodos, saldo por moneda y acceso a las fuentes. Historial propio y reglas de presentación por empresa con vista previa y confirmación. | Piloto con permisos cambiantes en dos empresas y datos de ensayo. Medir latencia y uso del historial. El modelo conversacional y las acciones externas siguen fuera de este bloque. |
| 14 · Pilotos por rubro · siete recorridos locales | SC, estética con tienda, cosmética, vinoteca, taller, consultorio general y oftalmología. Guías, comprobantes desde el contexto de trabajo y pruebas de extremo a extremo. Resultados en [[19_Navegacion_y_modulos]]. | Falta validar en ensayo con dos empresas y dos sesiones, repetir con operadores y medir tiempos de uso reales. No se habilita historia clínica ni lectura de fotos. |
| 14.1 · Experiencia por módulo · primera entrega local | Grilla opcional, marca por empresa, logo en PDF, notas en la tienda, tareas vinculadas y vistas de proyecto. | Contrastar accesos directos y grilla por rol. Completar las pruebas y los ajustes por área de [[21_Revision_de_experiencia]]. |
| 15 · SaaS comercial | Simulación local de prueba, cupos, contratación, renovación, mora, baja, atención y métricas. Ver [[26_Simulacion_comercial_SC]]. | Validar con sesiones de ensayo. La confirmación simulada y la exportación de eventos no cubren consentimiento de contratación real ni portabilidad completa. |

## Centro de ayuda

**Bloque 13 en local.** La búsqueda reconoce términos cotidianos en el navegador. La cuenta conectada consulta al servidor por clave. Consulta tareas propias, seguimientos propios vencidos o para hoy, propuestas enviadas, clientes activos, saldos internos, lotes al mínimo, turnos por confirmar y órdenes listas. La aplicación de prueba usa datos ficticios locales. Mi día conserva los atajos de la vista cargada.

**Siguiente validación.** Contrastar los siete ejercicios de [[19_Navegacion_y_modulos]] con datos de ensayo en PostgREST. Priorizar SC con un propietario y un segundo perfil. Verificar saldo parcial, propuesta por fecha y acceso tras revocar un permiso en otra sesión. Conservar la medición de uso humano separada de los tiempos automáticos. Repetir el bloque 15 con dos operadores y probar revocación y devolución de datos antes de cualquier cobro.

**Asistente conversacional pendiente.** Confirmar primero la disponibilidad de la integración oficial para la empresa. Resolver la identidad desde la sesión, elegir una consulta permitida y limitada, verificar el acceso en el servidor en cada petición y devolver una respuesta con fuente, período y alcance. Evitar SQL arbitrario, documentos privados y datos clínicos. Ante una solicitud ambigua, pedir precisión. Una escritura o un envío requiere un circuito de autorización separado.

## Trazabilidad y mantenimiento

- Las etapas iniciales 0 a 2 de [[17_SaaS_por_rubros]] se revisan en los controles transversales, 11 y 12. Las etapas 3 a 6 corresponden a catálogo, rubros, formularios y alta. Continúan en 7 y 8.2. Las etapas 7 y 15 de contratación y métricas siguen en 15. Las etapas 8 a 14 se distribuyen entre navegación, pilotos y operación de los bloques 8 a 14.
- [[19_Navegacion_y_modulos]] conserva las 26 fichas con los objetivos visuales y funcionales. [[10_UI_UX_Diseno]] mantiene los patrones compartidos. [[05_Pendientes]] recoge incidencias concretas. [[03_Bitacora_Desarrollo]] registra las pruebas y entregas.
- Al cerrar un bloque, registrar en esta nota qué cambió, la evidencia, las limitaciones, el próximo criterio de aceptación y la fecha. Marcar o reabrir las tareas respectivas en Pendientes y enlazar las pruebas en la bitácora. Conservar los planes originales para consultar el motivo de cada decisión.
