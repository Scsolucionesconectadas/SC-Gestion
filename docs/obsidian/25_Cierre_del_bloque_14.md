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
