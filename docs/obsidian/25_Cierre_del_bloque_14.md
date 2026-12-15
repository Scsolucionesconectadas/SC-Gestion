# Cierre local del bloque 14

Seguimiento de [[22_Colaboracion_y_marca]], [[23_Servicio_y_entregas]] y [[24_Historial_comercial]]. Las pruebas usan datos inventados y servicios aislados. Ver también [[05_Pendientes]].

## 14.5 · Operación

- Agenda conserva un registro al cambiar fecha, duración, profesional o recurso de una cita. Los bloqueos quedan fuera. Cada cita tiene notas y archivos propios. Un turno por recurso o profesional en esa franja.
- En Inventario y Ventas el botón Notas y archivos identifica el movimiento, lote y unidades enteras. En Compras, Remitos y notas pertenece a la orden. Documentar una entrega no la registra como recibida.
- En Punto de venta el ticket advierte cuando las existencias actuales están en el mínimo o por debajo. Motivos sugeridos editables en las reglas de servicio de cada empresa. Cada turno y ticket tiene una bitácora propia para quien opera esa caja o supervisa con pos.manage.
- La migración 20261214235600_record_notes crea vínculos por empresa y un único registro de origen. Archivo privado en work-evidence bajo empresa/área/registro/nota. La nota no puede cambiar de registro. La lectura requiere conservar acceso a su origen. Las menciones notifican sin copiar contenido y vuelven a consultar el registro. Sin salida al portal.
- La validación usa metadatos del objeto, autor y límite de 15 MB. Falta verificar contenido en servidor, cargas huérfanas y descargas reales en ensayo antes de habilitar documentos sensibles.

## Evidencia de 14.5

- Playwright local con Agenda, inventario, caja, compras y servicio. 12 pruebas correctas. PostgreSQL 17 aislado con las migraciones y sustitutos locales de Auth y Storage. Pasan record-notes, industries, point-of-sale, purchasing, inventory-control y work-records.
- Dos conexiones con operadores distintos en la misma empresa. Misma sala e intervalo, una cita y rechazo 23P01. Dos salidas de 4 sobre 5 unidades, una salida confirmada, una rechazada por saldo insuficiente (23514) y 1 unidad restante.
- Entre las 21 y las 24 h de Buenos Aires el dato vencido de la prueba de caja podía ser de hoy. Se corrigió la fecha de la prueba para usar el día comercial de la empresa.

## 14.6 · Administración, tesorería, abonos y personas

- Administración permite respaldar un comprobante, cada pago parcial y cada gasto por separado. El recibo interno muestra el saldo posterior al pago en su moneda. El abono conserva contrato y notas sin mezclar períodos. En Empleados, el directorio requiere employees.view y Archivos privados requiere además employees.records. Escribir también requiere employees.write.
- En Configuración, las reglas de servicio permiten clasificar los archivos nuevos, sugerir conservación entre 6 y 120 meses o sin plazo y solicitar revisión independiente. El plazo es informativo. No hay purga automática ni bloqueo de pagos. Las notas sin archivo quedan fuera del circuito de revisión.
- Administración y Empleados muestran colas separadas de doce pendientes por página al abrir el panel. En administración aprueban propietarios o quien tenga billing.approve y lectura. En legajos aprueba otro propietario. El autor no revisa su propia carga. Observar o aprobar son decisiones únicas. Autor o propietario con acceso pueden revocar futuras descargas y conservar la decisión. La revocación no alcanza las copias ya descargadas.
- Migración 20261214235700_document_review. El servidor toma la configuración al insertar y serializa decisiones mediante bloqueo de fila. Pruebas de revisor, revocación, aislamiento, PDF interno y saldos parciales en SQL y navegador. Medidas 320, 390, 768 y 1300 px para el formulario de archivo. Piloto clínico fuera del alcance.

## 14.7 · Identidad, permisos y reportes

- En Configuración se puede elegir la identidad de PDF, portal de clientes y Agentes por separado. PDF y Agentes la usan por defecto. El portal requiere activación. La migración 20261214235800_portal_brand devuelve logo PNG y color habilitados al cliente con acceso. Cambiar de cliente limpia la marca anterior.
- Se verifica el acceso a Equipo y Clientes al abrir la vista y al armar el respaldo. Mi perfil sigue disponible. Agentes valida sesión, empresa, plan y permisos antes de solicitar oportunidades o definiciones. Un propietario de empresa no obtiene SC Admin por su rol. Se amplió la ayuda de cada área.
- Reportes abre el detalle de cada indicador, con la empresa y el alcance de los datos. La respuesta es una estimación según etapa desde el 35 % y el interés desde el 50 %, excluyendo pérdidas. Conversión divide ganadas por prospectos del grupo. El resumen del CRM usa todas las fechas cargadas. En línea se consultan las últimas 1.000 interacciones.

## Verificación del conjunto

- Pasaron npm run lint, npm test con 121 pruebas de navegador y los 28 archivos de tests/sql sobre PostgreSQL 17 recién creado con las 67 migraciones y sustitutos de Auth y Storage. Datos de prueba. Se retiró el contenedor temporal.
- Plan ilustrado de 40 páginas con 24 capturas incrustadas. Las páginas 35 a 40 cubren agenda, caja, pagos, revisión, marca e indicadores. Se revisaron impresión, imágenes, navegación y anchos de 320, 390, 768, 1024 y 1440 px.
- Sin publicación ni migración remota. Para habilitar el uso real, repetir en ensayo con dos organizaciones, perfiles y sesiones independientes, cargas privadas, revocación y entrega de correo controlada. Conservar las verificaciones de [[05_Pendientes]].
