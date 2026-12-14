# Plan operativo de SC Gestión

## 2026-12-14 - Continuidad

Consultar [[20_Plan_Maestro_SC]] para el orden vigente. Se mantiene este documento como historial operativo. Las prioridades comerciales continúan en los bloques 9 y 11. La tienda y la navegación ya tienen una primera entrega.

## 2026-12-14 - Bloque 6 · Compras y tienda de módulos

Órdenes multilínea, cotizaciones, entregas y devoluciones por artículo, precios históricos, conciliación y deuda neta. La tienda ya permite ajustar seis módulos por empresa. El siguiente bloque prioriza el catálogo común de derechos y parámetros de los módulos anteriores, seguido del inicio interactivo y la revisión por proceso. Ver [[19_Navegacion_y_modulos]] para alternativas, fichas, orden y criterios de aceptación. Mantener separados el desarrollo clínico y la migración de infraestructura.

## 2026-12-14 - Bloque 5 · Punto de venta y caja

Turnos por cajero, precios y miniaturas, venta multilínea, descuentos, cobros combinados, ticket interno, devolución total y arqueo con explicación de diferencias. El registro de venta simple sin caja sigue disponible. La caja no genera una segunda entrada en Tesorería. Los cobros y reintegros externos se confirman manualmente. Ver [[06_Comandos_Runbook]].

Siguiente bloque · Compras avanzadas con varias líneas, devoluciones y conciliación entre órdenes, recepción y comprobantes sin duplicar deuda.

## 2026-12-14 - Compras e Inventario

Compras admite un concepto por solicitud y varias ofertas, aprobación con topes, orden PDF, recepciones parciales y comprobantes hasta la cantidad recibida. El pago se registra manualmente en Tesorería. Inventario maneja depósitos por nombre, traslados, conteos con motivo y alertas de vencimiento. En el piloto de SC validar los topes y el circuito de servicios sin stock. En comercio validar el recorrido de reposición por lote. Siguiente bloque propuesto, punto de venta con apertura de caja, venta multilínea, cobros, devolución y cierre.

## 2026-12-14 - SC Admin y portal de consulta

Se designó el primer operador. Se incorporaron filtros de empresas y consulta del historial. El propietario puede conceder acceso de solo lectura por ficha a una cuenta externa confirmada. La siguiente validación requiere una cuenta externa de prueba con autorización. Quedan pendientes el alta por invitación y las respuestas de tickets desde el portal. El siguiente módulo operativo es Compras, comenzando por proveedores, solicitudes y aprobación antes de registrar recepciones.

Actualización del 14 de diciembre de 2026. El ciclo de operación cubre gastos, horas, costos históricos, abonos y mesa de ayuda. Administración prepara a pedido un borrador interno por período. Cliente 360° computa las horas aprobadas contra la bolsa del período emitido y separa los excedentes. Siguen pendientes la comparación con el costo planificado, la validación con usuarios reales y la recuperación de contraseña.

Revisión del 1 de diciembre de 2026. El punto de partida es el recorrido ya disponible en el ERP: oportunidad, presupuesto versionado, aceptación y conversión asistida en cliente, proyecto y tareas. La facturación de este plan es interna y no fiscal.

| Orden y estado | Entrega | Trabajo y criterio de aceptación |
| --- | --- | --- |
| 1. Implementada localmente; aceptación productiva pendiente | Acceso y cobros confiables | El usuario confirma el correo desde Seguridad. Una cuenta de prueba debe recuperar el acceso de punta a punta con un remitente verificado y volver a iniciar sesión con MFA cuando corresponda. En Administración y Cliente 360°, cobrar 160.000 ARS sobre 320.000 ARS deja 160.000 ARS pendientes. Cobrar el resto cierra el comprobante. Dos solicitudes concurrentes no pueden exceder el saldo. |
| 2. Hitos y horas probados localmente | Proyectos y ejecución | La conversión copia las etapas y horas vendidas de la versión aceptada. La ficha permite planificar y aceptar cada entrega, agregar hitos y registrar horas propias por fecha y tarea. El saldo puede ser negativo. Falta el ensayo en staging con una sesión real y datos representativos. |
| 3. Tarifas y margen estimado implementados | Costos y rentabilidad | Se congela el costo del parte aprobado. El propietario ve los gastos y calcula el margen estimado frente al presupuesto en una sola moneda. Falta incorporar el costo planificado de la propuesta y contrastar el resultado con lo facturado y cobrado. |
| 4. Implementada y probada con concurrencia | Abonos y renovaciones | Vincular cliente, servicio, moneda, precio, frecuencia, vigencia, bolsa de horas y responsable. Mostrar los contratos que renuevan y preparar el comprobante del período. Reejecutar una renovación debe conservar un solo comprobante por empresa, contrato y período. |
| 5. Implementada y probada con horas aprobadas | Mesa de ayuda | Abrir tickets con prioridad, responsable, fecha objetivo y conversación. Diferenciar primera respuesta, resolución y espera del cliente. Vincular el trabajo al proyecto y descontar únicamente horas aprobadas de la bolsa. Cliente 360° debe mostrar tickets abiertos, horas cubiertas y excedente pendiente de aprobar. |

## Experiencia de uso

- Agrupar la navegación por Comercial, Operaciones, Finanzas y Empresa. Conservar accesos por rol y sumar favoritos por usuario. Primera prueba: abrir desde móvil el proyecto reciente o la tarea del día.
- Unificar el encabezado de cada módulo. En Proyectos, priorizar próximo hito, responsable, vencimiento y filtros «Mis proyectos», «En riesgo» y «Esta semana». La ficha ya permite abrir el detalle de tareas con teclado.
- En cada entrega, comprobar escritorio, móvil, foco visible, estados vacíos y de error, textos largos y movimiento reducido. Usar transiciones breves donde aclaren un cambio de estado.

## Salida a producción y gestión pendiente

1. Aplicar y probar primero las migraciones y la función en un entorno controlado. Después publicar el portal. Seguir [[13_Deploy_Infraestructura]].
2. Ensayar recuperación con un buzón controlado y registrar el segundo factor de los propietarios. Confirmar la política de contraseñas y documentar el procedimiento de recuperación administrativa para quien haya quedado fuera antes de verificar su correo.
3. Probar aislamiento entre dos empresas y al menos un usuario de cada una, incluidos perfil, proyectos, cobros, PDF y documentos privados. Restaurar una copia de respaldo en un entorno separado.
4. Validar el circuito comercial real: presupuesto conceptual y detallado, PDF, aceptación, conversión y apertura del proyecto por el usuario responsable.
5. Continuar los pendientes independientes de [[05_Pendientes]]: remitente y plantillas de comunicación, conexión autorizada de ChatGPT, acciones masivas con auditoría y configuración del propietario. Priorizar vistas compartidas y automatizaciones según uso del equipo.

## Referencias funcionales

- [Panel de proyectos de Odoo 20](https://www.odoo.com/documentation/20.0/applications/services/project/project_management/project_dashboard.html)
- [Rentabilidad de proyectos](https://www.odoo.com/documentation/20.0/applications/services/project/project_management/project_profitability.html)
- [Suscripciones](https://www.odoo.com/documentation/20.0/applications/sales/subscriptions/configuration/subscription_templates.html)
- [Horas de soporte](https://www.odoo.com/documentation/20.0/applications/services/helpdesk/timesheet_and_invoice/reinvoice_from_project.html)
