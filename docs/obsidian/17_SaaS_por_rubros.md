# SC Gestión por rubro

## 2026-12-14 - Bloque 15

[[26_Simulacion_comercial_SC]] cubre localmente los ensayos de las etapas 7 y 15. Los precios y cupos se ingresan en cada ejemplo. Siguen abiertas la definición comercial, las pruebas de portabilidad y la validación en un entorno de ensayo.

## 2026-12-14 - Bloque 14

Las rutas de ensayo están bajo `/?sandbox=CLAVE`. Cada empresa se inicializa con datos ficticios independientes. Los enlaces existentes siguen siendo válidos.

| Clave | Perfil inicial | Circuito |
| --- | --- | --- |
| `services` | Software y servicios | Gestión comercial de SC hasta el cobro |
| `beauty` | Estética con tienda | Agenda e inventario con caja |
| `cosmetics` | Venta de cosméticos | Presentación y lote, compras y venta |
| `wine` | Vinoteca | Bodega, cepa y añada, compras y reposición |
| `workshops` | Taller | Orden, seguimiento, entrega y cobro |
| `medical` | Consultorio general | Recepción y cobro administrativo |
| `practice` | Oftalmología con consultorio | Estudio y control posterior |

El consultorio general y oftalmología arrancan con Compras desactivada. Los ejercicios sanitarios usan exclusivamente datos ficticios de agenda. La guía describe el perfil inicial. Las preferencias guardadas de un espacio existente se mantienen.

Como referencia de proceso se contrastaron [anticipos de ventas](https://www.odoo.com/documentation/19.0/applications/sales/sales/invoicing/down_payment.html), [caja](https://www.odoo.com/documentation/19.0/applications/sales/point_of_sale/use.html) y [órdenes de reparación](https://www.odoo.com/documentation/master/applications/inventory_and_mrp/repairs/repair_orders.html). Se usaron las páginas oficiales disponibles de Odoo 19 y master porque las rutas solicitadas de 20.0 no se pudieron consultar. No existe una integración nueva con Odoo.

## 2026-12-14 - Catálogo de gestión

El orden de desarrollo se mantiene en [[20_Plan_Maestro_SC]]. El catálogo agrega once opciones de gestión a las seis operativas y mantiene Clientes compartido. Las nuevas altas guiadas para actividades especializadas y las pruebas empiezan con una selección reducida. En una empresa existente el propietario revisa las sugerencias antes de aplicar. SC puede retirar del plan una opción de gestión pausada y volver a ofrecerla sin activarla. Mantener los ensayos de dos empresas, los límites de comercialización y la contratación como pendientes.

## 2026-12-14 - Tienda de módulos operativos

El conjunto del plan sigue compuesto por Agenda, Órdenes, Inventario y Ventas. Punto de venta requiere Inventario y Ventas habilitados, además de su interruptor y permisos. Compras es una opción transversal que permite solicitar servicios sin inventario. Las nuevas altas guiadas la activan cuando el perfil incluye Inventario y habilitan Caja con Ventas. El propietario puede cambiarlo y ver el impacto antes de aplicar. Los perfiles existentes conservan ambos interruptores habilitados inicialmente para mantener el servicio.

Parámetros por empresa para duración de turnos y trabajos, depósito y mínimo inicial, cantidad inicial en ventas, nombre de caja, días de entrega y ofertas mínimas de proveedores activos. Los topes de aprobación por moneda se abren desde Compras o su tarjeta de configuración.

En las tres pruebas locales se quitan las entradas comerciales internas de SC, con Agenda para consultorio, operación de tienda para vinoteca y combinación de ambas para estética con tienda. Se conserva Compras en una prueba anterior con órdenes. Esta presentación local no sustituye el control en servidor de los módulos históricos, pendiente en [[19_Navegacion_y_modulos]].

## 2026-12-14 - Caja en rubros comerciales

Para habilitar Punto de venta se requieren Inventario y Ventas en el plan y en los módulos activos. Sobre esas capacidades, delegar `pos.use` por usuario. La escritura de Ventas habilita operar el turno propio. Gestión de catálogo e historial global, descuentos y devoluciones se delegan por separado. La operación de SC conserva sus módulos elegidos. Únicamente la vinoteca de demostración sin productos ofrece cargar seis ejemplos locales.

Plan del 13 de diciembre de 2026. Complementa [[16_Plan_Operativo_SC]] y [[05_Pendientes]]. Un perfil orienta la operación de la empresa. El rubro de un prospecto sigue siendo un dato comercial independiente.

## Estado del piloto

Lote local del 14 de diciembre. Se avanzó en las etapas 1, 2, 7 y 11 con revisión de partes, alta exclusiva de operadores designados, límites de integrantes, revisión manual de cuentas, gastos y proyección de vencimientos. La suscripción al SaaS todavía no procesa pagos. El próximo paso es ensayar altas y bajas con dos empresas y completar costos históricos.

En todos los rubros se comparte el directorio. Cada empresa administra su estructura desde Configuración → Empleados. Los espacios ficticios de consultorio, estética y vinoteca incluyen ejemplos de puestos y cargos. Cada ficha puede existir sin acceso al ERP, tener su propia foto y vincularse a una cuenta de su empresa. Ver [[10_UI_UX_Diseno]] y [[06_Comandos_Runbook]].

El 14 de diciembre se incorporó el alta guiada de empresas con actividad y módulos sugeridos. Los planes Piloto, Base, Servicios, Comercio e Integral limitan los cuatro complementos por empresa. El alta no activa cobros. SC utiliza el CRM de su propia organización. Las pruebas por rubro se abren como espacios independientes en el navegador.

Recursos humanos es transversal. Una ficha representa una función en la empresa, con área, puesto, descripción y dependencia jerárquica. La estructura se calcula automáticamente sin inferir relaciones a partir de los permisos. Referencia funcional en [Empleados de Odoo 20](https://www.odoo.com/documentation/20.0/es_419/applications/hr/employees/new_employee.html).

El piloto cubre parte de las etapas 3, 4, 5, 8, 9 y 10. Ofrece 42 plantillas que combinan cuatro módulos compartidos. Los perfiles describen un punto de partida. Por ejemplo, hotelería permite reservar una sala por horas pero aún requiere un motor de estadías por noche. El ERP base conserva CRM, proyectos, tareas, presupuestos y administración con sus permisos.

1. Ingresá a la demo como propietario y abrí Configuración → Rubros y módulos. Elegí un perfil principal y hasta tres complementarios. La vista previa enumera las altas y bajas. Podés ajustar la propuesta o elegir Usar sugeridos.
2. Aplicá la configuración. Inicio ofrece accesos según permisos. En Operación se ven los módulos nuevos. En una empresa conectada, delegá las consultas y escrituras en Equipo. La agenda y las órdenes requieren poder ver clientes. Ventas requiere consultar inventario.
3. En oftalmología se puede elegir consulta, control o estudio, reservar una sala, confirmar el turno, registrar la llegada y finalizar. En la demo nueva usá Lucía Peralta como ficha ficticia. Los turnos usan la ficha de Clientes y un recurso por reserva. Probar solo con datos ficticios. Quedan fuera historia clínica, diagnósticos, recetas, coberturas, autorizaciones y datos de estudios.
4. En inventario creá una referencia por código y lote, registrá una entrada, probá la búsqueda y hacé una venta. Las variantes se muestran como texto unificado. En ventas se registra un producto por movimiento. Los importes se separan por moneda. El registro interno no genera comprobante fiscal, cobro ni asiento.
5. Si un recurso o un producto cambia desde otra sesión, usá Actualizar. Los filtros de búsqueda son locales. La baja oculta el módulo, sin borrar registros. Para consultar su historia operativa se debe reactivar. El respaldo del usuario incluye los módulos activos que puede consultar.

## Objetivos y criterios de salida

| Etapa | Entrega | Cómo decidir si avanzar |
| --- | --- | --- |
| 0 | Estabilizar acceso, cobros y recuperación | En un entorno de prueba, recuperar con correo verificado y MFA, restaurar respaldo separado, comprobar cobro parcial, sesión real y aislamiento entre dos empresas. |
| 1 | Proyectos y horas | Aprobar o devolver partes con motivo, autor e historial. Un reintento conserva la entrega y solo un parte aprobado suma costo. |
| 2 | SaaS multiempresa | Separar operador SC y propietario. Invitar por correo, revocar, aislar perfiles y archivos. Probar el alta, baja y exportación completa de dos clientes independientes. |
| 3 | Catálogo y acceso | Separar módulos incluidos, activos y permisos. Aplicar las dependencias también en base de datos. Una baja conserva el historial. |
| 4 | Perfiles combinables | Elegir actividad principal y complementarias. Mostrar cambios antes de confirmar. Conservar ajustes, detectar conflictos y separar la configuración comercial del ERP. |
| 5 | Formularios y procesos | Validar campos específicos y transiciones por versión. Mantener el historial legible si se modifica la plantilla. |
| 6 | Alta guiada | Diagnóstico desde Ventas, marca propia en PDF, moneda, equipo e importación de prueba. Completar la primera acción sin asistencia. |
| 7 | Planes y contratación | Suscripción del cliente a SC, límites, prueba, renovación, cancelación, mora y exportación. Exigir confirmación de todo costo. Un evento repetido no duplica cobros. |
| 8 | Inicio por rol | Mostrar una prioridad y accesos por actividad. Un usuario sin permiso tampoco ve importes restringidos en indicadores, exportaciones ni búsquedas. |
| 9 | Comercio | Inventario por lote, ventas, proveedores, compras, caja y devoluciones. Validar concurrencia, trazabilidad y conciliación por moneda. |
| 10 | Servicios y reservas | Agenda, recursos y órdenes. Cubrir conflictos, cancelación, reprogramación, recordatorios, señas y entrega con responsable. |
| 11 | Rentabilidad | Costos horarios históricos, gastos, margen y proyección de caja a 90 días. Separar moneda y distinguir venta, cobro y saldo. |
| 12 | Servicios recurrentes | Abonos de cada negocio a sus clientes, tickets, portal y horas cubiertas. Probar renovación repetida y acceso limitado al cliente final. |
| 13 | Automatización | Reglas por empresa, reintentos, revisión humana y bitácora. Con correo e IA habilitados, probar borrador y envío autorizado. |
| 14 | Especialización | Validar cada vertical con un negocio piloto antes de ofrecer públicamente funcionalidades específicas. |
| 15 | Operación de SC | Medir activación, retención, ingreso recurrente, cancelación y costo de atención por cuenta. Simular crecimiento, fallos y recuperación. |

## Secuencia de pilotos

Para cada módulo del plan, revisar el recorrido equivalente en la documentación de Odoo 20 y adaptar los conceptos a las empresas de SC. Probar alta, edición, búsqueda, baja o archivo, historial, permisos por empresa, estados finales, campos obligatorios y uso en celular. Registrar las diferencias de alcance y las pruebas pendientes antes de habilitar el módulo para un rubro real.

1. SC y servicios profesionales. Del presupuesto aceptado a la entrega y al saldo.
2. Centros de estética con tienda. Reservar cabina, evitar superposiciones, finalizar el turno, registrar venta y comprobar existencias.
3. Cosmética y vinotecas. Diferenciar presentación, lote o añada. Ver movimientos y alertas de reposición. Después incorporar packs, vencimientos con avisos, promociones, devoluciones y cajas por sucursal.
4. Talleres y mantenimiento. Recibir, ejecutar, preparar y entregar. Incorporar repuestos, costos y aprobación del cliente.
5. Consultorios particulares y oftalmología. Probar el circuito de recepción, ausencias, reprogramación, coordinación de profesional y sala y separación entre recepción, caja y personal médico. Definir requisitos de privacidad antes de evaluar cualquier uso con datos reales.
6. Comercio, hospedaje y reservas. Validar capacidad, variantes, inventario por ubicación y reportes antes de abrir más sectores.
7. Verticales especializadas. Relevar normativa y permisos antes de incorporar historias clínicas, tratamientos sensibles, documentación fiscal, matrículas o integraciones específicas.

## Catálogo inicial

La selección efectiva queda por empresa. Si se combinan varios rubros que usan el mismo módulo, el primero que lo sugiere aporta la plantilla. La agenda adopta opciones administrativas restringidas cuando hay un rubro de salud. Los casos de ejemplo orientan el uso y no implican soporte integral del sector.

| Perfil | Módulos sugeridos | Ejemplo de uso o detalle del producto |
| --- | --- | --- |
| Centros de estética | Agenda y reservas | Limpieza facial |
| Venta de productos de estética | Inventario, Ventas | Marca, tono y presentación |
| Vinotecas | Inventario, Ventas | Bodega, cepa y añada |
| Gestión PyME y servicios | ERP base | Relevamiento inicial |
| Administración y facturación | ERP base | Revisión de comprobantes |
| Turnos y agenda | Agenda y reservas | Atención al cliente |
| Área médica y centros de salud | Agenda y reservas | Turno de atención |
| Oftalmología | Agenda y reservas | Control oftalmológico |
| Consultorio médico independiente | Agenda y reservas | Consulta particular |
| Odontología | Agenda y reservas | Turno odontológico |
| Kinesiología y rehabilitación | Agenda y reservas | Sesión programada |
| Psicología | Agenda y reservas | Sesión individual |
| Nutrición | Agenda y reservas | Consulta programada |
| Hotelería | Agenda y reservas, Órdenes de trabajo | Recepción de huéspedes |
| Inmobiliarias | Agenda y reservas | Visita a propiedad |
| Venta de materiales | Inventario, Ventas, Órdenes de trabajo | Medida y presentación |
| Gastronomía | Agenda y reservas, Órdenes de trabajo, Inventario, Ventas | Presentación |
| Educación | Agenda y reservas | Clase de apoyo |
| Gomerías | Órdenes de trabajo, Agenda y reservas, Inventario, Ventas | Rodado y medida |
| Agrimensura | Órdenes de trabajo, Agenda y reservas | Relevamiento de parcela |
| Logística y transporte | Órdenes de trabajo, Agenda y reservas | Despacho de mercadería |
| Talleres y servicios técnicos | Órdenes de trabajo, Inventario, Agenda y reservas | Marca y modelo |
| Estudios contables | Órdenes de trabajo | Preparar documentación |
| Constructoras y obras | Órdenes de trabajo, Inventario | Medida |
| Automatización industrial | Órdenes de trabajo, Inventario | Marca y modelo |
| Mantenimiento industrial | Órdenes de trabajo, Agenda y reservas, Inventario | Repuesto |
| Distribución mayorista | Inventario, Ventas, Órdenes de trabajo | Unidades por bulto |
| Agro y contratistas | Órdenes de trabajo, Agenda y reservas, Inventario | Presentación |
| Servicios de limpieza | Agenda y reservas, Órdenes de trabajo, Inventario | Presentación |
| Instalaciones | Órdenes de trabajo, Agenda y reservas, Inventario | Modelo |
| Veterinarias | Agenda y reservas, Inventario, Ventas | Presentación |
| Gimnasios | Agenda y reservas | Entrenamiento personal |
| Alquiler de equipos | Órdenes de trabajo, Agenda y reservas | Retiro de equipo |
| Estudios jurídicos | Agenda y reservas | Reunión de seguimiento |
| Arquitectura | Agenda y reservas, Órdenes de trabajo | Visita de obra |
| Agencias de marketing | Órdenes de trabajo | Entrega de campaña |
| Software y tecnología | Órdenes de trabajo | Implementación de sistema |
| Comercio minorista | Inventario, Ventas | Talle y color |
| Manufactura | Órdenes de trabajo, Inventario | Especificación |
| Alquileres temporarios | Agenda y reservas, Órdenes de trabajo | Entrega de llaves |
| Eventos | Agenda y reservas, Órdenes de trabajo, Inventario | Presentación |
| Telecomunicaciones | Órdenes de trabajo, Agenda y reservas, Inventario | Modelo y serie |

## Límites de producto

- La suscripción a SC, los abonos de los clientes del negocio y el registro interno de ventas son circuitos separados. Los precios y cupos comerciales siguen abiertos.
- Cambiar de rubro requiere una vista previa. Las activaciones no envían correos, no contratan servicios y no modifican comprobantes.
- La publicación de cada lote requiere autorización, respaldo, validación de migraciones y un plan de reversión. El piloto local puede probar módulos en paralelo sin abrir el registro público.
