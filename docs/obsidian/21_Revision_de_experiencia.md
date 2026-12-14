# Plan ilustrado de SC Gestión

## 2026-12-14 · Entrega 14.2

La edición `SC-Gestion-Plan-14-2` conserva las 21 páginas de referencia y agrega navegación, edición, conversación con archivos, identidad y secuencia de entregas en las páginas 22 a 26. Las capturas se obtuvieron en el navegador con datos de prueba. Ver [[22_Colaboracion_y_marca]] para criterios y alcance. Los controles elegidos son 3B, 2C y 1A.

## 2026-12-14 · Entrega 14.1

Complementa [[20_Plan_Maestro_SC]], [[19_Navegacion_y_modulos]] y [[05_Pendientes]]. Se entregaron `SC-Gestion-Plan-Ilustrado.html` y `SC-Gestion-Plan-Ilustrado.pdf` como archivos de revisión externos al sitio. La versión interactiva usa datos ficticios, no hace solicitudes al ERP y permite comparar cuatro rubros, probar color y logo y cambiar de sección en el ejemplo de proyecto.

- Páginas 1 a 3. Menú, decisión de navegación y cierre de los bloques anteriores.
- Páginas 4 a 9. Marca, controles, proyecto, ayuda y PDF.
- Páginas 10 a 17. Flujos y criterios de 26 destinos, varios agrupados dentro del mismo módulo.
- Páginas 18 a 21. Siete pilotos, ampliaciones, orden de ejecución y fuentes.

## Qué se hizo y qué se propone

La primera iteración local conserva el acceso directo y agrega un menú a pantalla completa, un icono por módulo, preferencias de este equipo, notas de parámetros, marca y logo en documentos. Proyectos suma resumen, tablero, hitos y horas e historial de registros vigentes. No hay auditoría completa de cambios de estado. La marca al generar un PDF es la actual. Falta preservar el documento emitido si cambian los datos de identidad.

Usar la grilla para descubrir opciones y permitir entrar directamente al trabajo habitual. Comparar grilla, lateral y entrada directa con cuatro roles en el mismo conjunto de datos. Alternar el orden. Medir mediana de tiempo hasta abrir el destino correcto, clics, errores y necesidad de ayuda. Si la grilla demora la operación, conservar el inicio por rol. Probar lector, teclado, móvil, movimiento reducido y revocación. Las animaciones acompañan el foco, sin demorar las operaciones.

## Revisión por destino

Objetivos y pruebas de aceptación. Esta tabla incluye tanto capacidades existentes como ampliaciones pendientes. Consultar la nota 20 para saber qué funciona en local y qué requiere un piloto.

| Destino | Configuración objetivo | Prueba de aceptación |
| --- | --- | --- |
| Oportunidades | Origen, responsable inicial y campos obligatorios | Al dar de alta un contacto repetido se ofrece la coincidencia y la próxima acción queda asignada. |
| Pipeline | Etapas, probabilidad y días sin actividad | Con 60 tarjetas en Contactado la página conserva su altura. Mover con teclado y recuperar filtros. |
| Seguimientos | Canales, prioridades y plazos de aviso | Al reprogramar se conserva el contacto y la fecha anterior queda visible en su historial. |
| Presupuestos | Plantillas por concepto, validez, moneda y topes | Solo una versión puede aceptarse. Repetir la conversión conserva un solo proyecto y cliente. |
| Clientes | Tipos de contacto, etiquetas y datos mínimos | Al fusionar un duplicado se conservan los vínculos y se puede revisar qué se trasladó. |
| Comunicaciones | Remitentes autorizados, firmas y plantillas | Un reintento no duplica el envío. El operador puede distinguir borrador, entrega y error. |
| Proyectos | Etapas, tarifas y responsables de aprobación | Se abre el hito desde la alerta y se ve qué horas explican el desvío, según el permiso. |
| Tareas | Prioridades, estados, recurrencias y avisos | Una subtarea hereda el proyecto y las notificaciones no se duplican al completar o reabrir. |
| Mesa de ayuda | Canales, horarios y plazos de respuesta | Un ticket muestra tiempo restante, responsable y siguiente acción según el calendario laboral. |
| Documentos | Categorías, acceso, vencimientos y conservación | Una versión anterior sigue disponible con permiso. Un acceso revocado deja de abrir el archivo. |
| Agenda y reservas | Duración, jornadas, feriados y tolerancias | Dos personas no reservan el mismo recurso y franja. La reprogramación conserva el historial. |
| Órdenes de trabajo | Tipos, duración, estados y listas de control | El trabajo no pasa a ejecución si la aprobación del cliente es obligatoria y falta. |
| Inventario | Depósito, mínimos y alertas por lote | Un movimiento muestra lote, depósito, unidades y motivo. El mínimo abre la reposición correcta. |
| Ventas | Cantidad, listas de precio y descuentos | El descuento por encima del tope requiere aprobación y mantiene el precio original visible. |
| Punto de venta | Nombre de caja, medios de pago y topes de descuento | Cobro mixto y devolución parcial concilian caja y stock sin duplicar el ticket. |
| Compras | Plazo, cantidad mínima de ofertas y topes por moneda | Recepción parcial y crédito de proveedor conservan la deuda correcta por moneda. |
| Administración | Numeración interna, moneda, vencimientos y plantillas | Un pago parcial genera su recibo y deja visible el saldo de ese comprobante. |
| Tesorería | Cuentas, categorías, medios y autorizaciones | La transferencia entre cuentas no se suma dos veces. El conciliador puede explicar la diferencia. |
| Abonos | Periodicidad, horas incluidas y preaviso | El aviso se activa al umbral. El excedente requiere aprobación antes de generar cargos. |
| Empleados | Puestos, áreas, jornadas y licencias | El organigrama respeta la dirección compartida. Solo personas autorizadas acceden al legajo. |
| Equipo | Roles por empresa y excepciones individuales | Crear la ficha no concede acceso. Invitar y vincular una vez, luego revocar en ambas sesiones. |
| Reportes | Indicadores, períodos, moneda y exportaciones | Cada valor abre sus registros y explica período, unidad y filtro. Monedas separadas. |
| Agentes IA | Modelos autorizados, herramientas y revisión humana | Sin conexión se explica el motivo. Cuando se habilite, revisar los borradores antes de actuar. |
| Portal de clientes | Secciones visibles, vigencia y revocación | Una persona ve únicamente sus registros. Un enlace revocado no abre el archivo. |
| Configuración | Empresa, rubros, idioma y preferencias | Al pausar un módulo se explican dependencias y efecto. Cambiar la marca no afecta otra empresa. |
| SC Admin | Planes, cupos y provisión por rubro | El operador puede revisar cupos, plan y actividad. Ser propietario de una empresa no otorga acceso a SC Admin. |

## Qué falta de los planes anteriores

1. Acceso a origen y destino de Supabase, restauración aislada, dos empresas, dos sesiones, permisos, recuperación de ensayo, segundo factor y entrega de correo. La recuperación personal sigue pospuesta.
2. Bloques 7 a 9. Verificar cambios de plan, visibilidad, pausas y preferencias entre dispositivos. Completar el correo de la alta comercial pendiente solo cuando lo aporte el propietario. Confirmar la aceptación única y la conversión repetida de una propuesta.
3. Bloques 10 y 11. Verificar concurrencia en caja y agenda, devoluciones parciales y saldos por depósito. Implementar jornadas partidas y feriados, cruce con ausencias, aplicación de créditos, aprobaciones de excedentes y comparación con costos planificados.
4. Bloques 12 y 13. Ensayar fotos, reemplazos, invitaciones y portal. Verificar revocación, consultas paginadas, rendimiento y retención. ChatGPT sigue condicionado a habilitación oficial. No integrar historias clínicas ni automatizar acciones con Ayuda.
5. Bloque 14. Repetir siete circuitos con operadores. Resolver el vínculo de orden o turno a comprobante. El concepto clínico queda en pruebas ficticias y requiere una revisión independiente.
6. Bloque 15. Probar contratación, límites, renovación, mora, baja, exportación y métricas. SC controla su servicio. Los abonos de los negocios son operaciones distintas.

## Ampliaciones para validar

- Extender órdenes con partes de trabajo y conformidad. Medir visitas que requieren volver a cargar información.
- Planificar capacidad en Proyectos y Agenda. Identificar horas superpuestas y compromisos sin responsable.
- Probar mantenimiento preventivo por equipo y aviso de renovación en CRM. Abrir alquiler y devolución solo si se confirma demanda.
- En finanzas, normalizar cantidades con código ISO de moneda y dos decimales, horas y porcentajes en vistas, exportaciones y formularios. Mantener separados los acumulados por moneda.

## Referencias de diseño

- [Tablero de proyecto de Odoo 19](https://www.odoo.com/documentation/19.0/applications/services/project/project_management/project_dashboard.html) y [etapas y estados](https://www.odoo.com/documentation/19.0/applications/services/project/tasks/task_stages_statuses.html) para la navegación contextual. [Hitos en Linear](https://linear.app/docs/project-milestones) para el seguimiento.
- [Hojas de trabajo](https://www.odoo.com/documentation/19.0/applications/services/field_service/worksheets.html), [mantenimiento](https://www.odoo.com/documentation/19.0/applications/inventory_and_mrp/maintenance/maintenance_requests.html) y [alquiler](https://www.odoo.com/documentation/19.0/applications/sales/rental/configure_products/product_type.html) como hipótesis de producto.
- [Uiverse](https://uiverse.io/elements), [selectores personalizables en MDN](https://developer.mozilla.org/en-US/docs/Learn_web_development/Extensions/Forms/Customizable_select) y [jsPDF](https://parallax.github.io/jsPDF/docs/module-addImage.html). Se implementaron SVG y CSS propios con el stack actual.
