# SC Gestión · Historial comercial y presupuestos

**Bloque 14.4 · 14 de diciembre de 2026 · Implementación local**

## Seguir una venta

1. En **Configuración → Comercial y documentos**, el propietario indica cuántos días antes del vencimiento quiere ver los presupuestos y si permite anexos. La anticipación inicial es de 7 días, configurable de 1 a 60. El cambio afecta a la empresa activa.
2. En **Pipeline** combiná etapa, responsable o moneda con un filtro de presupuestos. Podés guardar esa vista. En **Seguimientos** elegí el mismo criterio para preparar las llamadas.
3. Abrí **Recorrido y archivos** desde la oportunidad o el cliente. En Seguimientos se llama **Historial** y en Presupuestos **Historial y archivos**.
4. En **Equipo y archivos** elegí la ficha de destino. Una consulta general puede quedar en la oportunidad. Si se discute una cifra de una oferta, conviene registrarla en esa versión. Podés mencionar con @ a integrantes habilitados y guardar una imagen o un PDF por nota.
5. Al aceptar una propuesta, elegí **Convertir** para crear un cliente o vincularlo a uno existente. Crear el proyecto es opcional. La pestaña Recorrido reúne los contactos anteriores mediante los vínculos originales, sin copiar notas privadas al nuevo cliente.

## Cómo se cuentan las oportunidades

| Filtro | Regla |
| --- | --- |
| Sin presupuesto | La oportunidad no tiene propuestas visibles. |
| Vencen en el plazo configurado | Hay una última versión aprobada o enviada que vence entre hoy y el último día del plazo, ambos incluidos. |
| Vencido | La versión vigente del código se marcó vencida o ya pasó la fecha de una versión aprobada o enviada. |
| Para convertir | Hay una última versión aceptada sin cliente vinculado. La conversión requiere confirmación. |

Cada filtro cuenta oportunidades, no versiones. Dos códigos distintos de una misma oportunidad pueden hacer que aparezca en más de un filtro. Un presupuesto anterior del mismo código no vuelve a marcar la venta como vencida. La próxima llamada y la fecha de vencimiento del documento son independientes. Al combinar los filtros con una fecha de seguimiento, la lista final puede ser menor que el contador del filtro de presupuesto.

## Qué recibe el cliente

| Acción | Resultado |
| --- | --- |
| Escribir en Equipo y archivos | Una entrada interna vinculada a su registro y protegida por el permiso de ese módulo. |
| Preparar un correo de seguimiento | Inicialmente no hay adjuntos. |
| Marcar Incluir PDF | Se genera la versión aprobada, enviada o aceptada que elegiste. Podés descargarla para revisar su contenido. Las notas comerciales impresas forman parte del PDF. |
| Elegir anexos | Hasta dos PDF del dispositivo si el propietario lo permite. El paquete completo admite 10 MB. Nunca se incorporan archivos del equipo automáticamente. |
| Guardar borrador | Queda relacionado con el presupuesto. No se inicia un envío. |
| Confirmar el envío con PDF | La pantalla permite revisar destinatarios, asunto, mensaje, archivos y tamaños. Volver a editar cancela la preparación. En la prueba local se simula el envío. |

En **Comunicaciones** abrí el código del presupuesto para consultar el recorrido y recuperar los PDF registrados. Revisá el estado del correo antes de reintentar. La aceptación del mensaje por el proveedor no acredita su lectura. El estado comercial del presupuesto se cambia por separado. La vista utiliza los correos disponibles para la sesión, actualmente hasta 250 por empresa en el cliente remoto.

## Verificación previa al piloto

- Reproducir las migraciones en un entorno de ensayo autorizado. El bloque 14.4 depende de la tabla y las políticas de 14.3. Aplicar la migración, desplegar la función de comunicaciones y después publicar la interfaz.
- Comprobar con dos empresas y usuarios separados las lecturas, bajas de permisos, menciones, cierre de sesión, revisiones concurrentes, adjuntos y vistas guardadas.
- Comprobar con Storage real tamaño, tipo, identidad del propietario y descarga de archivos. El alta de un archivo y la inserción del mensaje son pasos separados. Una interrupción puede dejar objetos sin vínculo que requieren conciliación administrativa.
- Acordar un destinatario de prueba antes de cualquier correo real. En esta entrega se usó un proveedor simulado. La verificación de cabecera de PDF es básica. Antes de abrir el servicio a clientes externos, definir la inspección del contenido y la retención de archivos.
- El archivo conservará los bytes preparados en la aplicación. No hay firma digital ni certificación del contenido de la propuesta en el servidor.

## Próxima entrega

El bloque 14.5 cubre Agenda, inventario, ventas, caja y compras. Priorizar reservas simultáneas, movimientos de stock con comprobantes, unidades de medida y depósitos, devoluciones con motivo y conciliación de caja. Ver [[20_Plan_Maestro_SC]] y [[22_Colaboracion_y_marca]].
