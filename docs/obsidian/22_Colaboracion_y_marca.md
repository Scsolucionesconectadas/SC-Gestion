# Colaboración, identidad y próximas entregas

Actualización del 14 de diciembre de 2026. Las entregas 14.1 a 14.7 están implementadas en local. Ver [[23_Servicio_y_entregas]], [[24_Historial_comercial]] y [[25_Cierre_del_bloque_14]]. El piloto con usuarios de ensayo y las pruebas remotas siguen en [[05_Pendientes]].

## 14.2 · Local · 14 de diciembre de 2026

Estado del código local. No se modificó el ERP publicado ni se conectó a una cuenta real. Para revisar el avance anterior usar [[20_Plan_Maestro_SC]], [[21_Revision_de_experiencia]] y [[05_Pendientes]]. Las páginas 22 a 26 del plan ilustrado corresponden a esta revisión. Las cinco ampliaciones de la página 19 siguen en cartera.

### Cómo probarlo

1. Abrí la empresa de prueba de Servicios en `/?sandbox=services&view=projects`. Entrá al proyecto y creá una tarea de entrega con fecha y responsable. El vínculo con el proyecto debe quedar seleccionado. Revisá el mismo registro en Tareas.
2. En Abrir tarea, editá el título, descripción, estado, responsable, fecha, prioridad y estimación en minutos. Si hay varias opciones buscá por texto, usá las flechas y confirmá con Enter. Cancelar descarta los cambios del editor. Comprobá que las canceladas sigan disponibles.
3. Abrí Archivos. Subí un PDF o imagen ficticia de hasta 15 MB. Las imágenes se validan como PNG, JPG o WebP y se admite hasta 24 MP. Probá una vista previa y luego desvinculá y volvé a elegir el archivo desde Documentos. No se crea una segunda copia al vincularlo.
4. En una prueba con varios perfiles activos escribí @ y elegí un usuario habilitado. Se admiten hasta 30 destinatarios identificados por comentario. Una persona repetida recibe un único aviso interno en la base. Sin otro integrante la lista debe indicarlo. El modo local guarda el comentario pero no envía notificaciones del servidor ni correos.
5. Abrí Configuración → Empresa. Cambiá el logo, color principal y secundario. Compará fondos Diagonal, Liso y Dos tonos. Guardá, recargá y abrí la vinoteca de prueba. El fondo de una empresa no debe pasar a la otra. Revisá la identidad en la grilla y los PDF con logo. La configuración nueva se aplica a la interfaz interna de cada empresa. Quedan para definir excepciones por página, portal y acceso público.
6. Revisá Configuración → Notificaciones. La preferencia expresa el estado con texto y el control se puede activar con teclado. No implica que el servidor haya enviado un correo.

### Condiciones de uso

- Una tarea puede consultarse desde dos vistas. La autorización se basa en la empresa activa, el módulo y el permiso efectivo. Un comentario no otorga acceso a un documento.
- La biblioteca de Documentos es compartida dentro de la empresa según su permiso. Un archivo adjunto queda accesible a lectores de esa biblioteca. Para archivos por expediente, legajos médicos o laborales y material de clientes se necesita aislamiento adicional. No cargar datos sensibles en los ensayos.
- Los adjuntos locales se guardan en IndexedDB. El JSON de respaldo no incluye los binarios y limpiar los datos del navegador puede perderlos. Un borrador de comentario se conserva en la ficha al guardar un cambio de tarea. No se garantiza al cerrar, recargar o salir del usuario.
- En servidor, la subida al almacenamiento y el alta en PostgreSQL son pasos distintos. La función registra metadatos y relación en una transacción. Al fallar la red, verificar el estado antes de reintentar. Falta conciliar objetos huérfanos, revisar formatos en servidor y ensayar eliminación, límites y reintentos con Storage real en un entorno aislado.
- La preferencia 1A corresponde a relieve corto en acciones principales. 2C combina buscador y estados cortos en creación y edición de tareas. 3B muestra Activado o Desactivado en las preferencias de aviso. Aplicarlos por etapas, con navegación por teclado y movimiento reducido.

## Entregas propuestas

| Orden | Alcance | Parámetros y prueba de salida |
|---|---|---|
| 14.3 local | Mesa de ayuda, órdenes y proyectos | Configuración, plazos, evidencias, notas y partes con PDF. Respuestas por confirmación. Validar archivos privados y portal en ensayo. |
| 14.4 local | Oportunidades, pipeline, seguimientos, presupuestos, clientes y comunicaciones | Historial tras la conversión, vigencia, revisión de anexos y versiones. Verificación local en ARS y USD. Probar permisos y envío real en ensayo autorizado. |
| 14.5 local | Agenda, inventario, ventas, caja y compras | Recursos, capacidad, depósitos, unidades y motivos de devolución. Respaldar entregas por movimiento. Probar dos operadores sin duplicar turnos ni stock. |
| 14.6 local | Administración, tesorería, abonos y personas | Tipos documentales y retención, aprobadores y lectura por expediente. Revisar saldos parciales, comprobantes internos, permisos de legajos y revocación de descargas. Mantener el piloto clínico separado. |
| 14.7 local | Reportes, Equipo, portal, agentes, configuración y SC Admin | Plan, rubro, permisos y ayuda contextual. Ajustes de marca por superficie, auditoría de formularios largos y revisión de tabletas y móviles. Validar que una URL directa no salte permisos y que un usuario de empresa no administre la plataforma. |
| 15 | Oferta SaaS | Prueba, cupos, contratación, renovación, mora, exportación y baja. Separar los planes de SC de los abonos de sus clientes. Simular pagos y reintentos antes de cualquier piloto comercial. |

En cada entrega, identificar quién ve el registro y sus archivos, quién puede descargar y quién puede mencionar. Definir acciones por rol, parámetros editables con ayuda de ejemplo, indicadores con unidad, origen y período, estados vacíos, estados de error y una prueba de acceso revocado. Reutilizar las vistas existentes y crear un módulo adicional solo cuando exista un proceso independiente.

## Ampliaciones y referencias

- Primero, parte de servicio en campo y planificación de capacidad con ausencias. Luego evaluar mantenimiento preventivo, alquiler con devolución y seguimiento de renovaciones. Ver la justificación y las pruebas de demanda en [[21_Revision_de_experiencia]].
- Referencias funcionales de [conversación por registro](https://www.odoo.com/documentation/19.0/applications/productivity/discuss/chatter.html) y [Documentos](https://www.odoo.com/documentation/19.0/applications/productivity/documents.html) de Odoo 19. La interfaz y sus permisos corresponden a SC.
- Referencias visuales de [botones](https://uiverse.io/buttons), [campos](https://uiverse.io/inputs) e [interruptores](https://uiverse.io/switches). La implementación utiliza HTML, CSS y JavaScript del proyecto.
- Ver [patrón de lista con teclado](https://www.w3.org/WAI/ARIA/apg/patterns/listbox/), [buckets de Supabase](https://supabase.com/docs/guides/storage/buckets/fundamentals) y [permisos por fila](https://supabase.com/docs/guides/database/postgres/row-level-security).
