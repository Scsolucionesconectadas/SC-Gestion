# SC Gestión · Servicio y entregas

**Bloque 14.3 · 14 de diciembre de 2026 · Validación local**

Este recorrido usa una empresa ficticia. Un técnico vuelve de una instalación, una persona necesita confirmar el avance y el responsable del proyecto revisa la carga del equipo. Cada uno trabaja en su ficha. El portal recibe únicamente las respuestas que se confirman para el cliente.

## 1. Preparar la empresa

En **Configuración → Servicio y entregas**, el propietario define las reglas de la empresa activa. Guardar reglas para un módulo inactivo no lo habilita. Su disponibilidad se administra en **Rubros y módulos**.

| Parámetro | Ejemplo | Aplicación |
| --- | --- | --- |
| Categorías de tickets | Consulta, Incidente, Solicitud | Una por línea, hasta 10 de 50 caracteres cada una. El historial conserva el nombre original. |
| Primera respuesta | 8 h de atención | Objetivo de 1 a 168 h. Se recalcula según los días, la franja horaria de Agenda y la zona de la empresa. |
| Entrega | Parte, archivo y conformidad | Aplica a órdenes abiertas. También se admite parte opcional, obligatorio o con archivo. |
| Guía de visita | Detallá el problema, la solución y lo pendiente | Orienta la redacción del técnico. |
| Carga semanal | 40 h por persona | Referencia común de 1 a 120 h. Se compara con estimaciones de tareas visibles que vencen hoy o en los seis días siguientes. |

## 2. Registrar una visita

1. En **Órdenes de trabajo**, iniciá una orden habilitada. Abrí **Parte y archivos**.
2. Elegí **Parte de servicio**. Registrá el resultado, los minutos reales y, si corresponde, materiales y nombre de quien prestó conformidad. Podés guardar varios partes por orden.
3. Adjuntá una imagen o PDF, guardá el parte y verificá el requisito. Si se exige conformidad, el archivo y el nombre tienen que figurar en el mismo parte. Una foto en una nota interna no alcanza.
4. Usá **Descargar parte en PDF** para obtener el registro de esa visita con la identidad de la empresa. Revisá el cuerpo del parte antes de compartirlo. Cualquier texto o mención que hayas escrito allí quedará impreso.
5. Con la orden lista y los requisitos cumplidos, registrá la entrega. La aprobación previa de la orden sigue siendo independiente.

El nombre consignado es informativo. El PDF es un registro operativo interno, sin firma digital ni valor fiscal. La descarga excluye notas separadas y adjuntos. No envía correos, descuenta stock ni genera facturas.

## 3. Responder al cliente

- **Movimientos** conserva el seguimiento, la asignación y los contactos registrados por el equipo.
- **Equipo y archivos** permite adjuntar evidencia, mencionar a otro integrante y dejar una nota interna.
- **Responder al cliente** permite redactar y revisar el texto. Verificá quién es el cliente y confirmá solo lo que querés mostrar en su portal. Las respuestas anteriores al bloque permanecen internas. La vista externa muestra las últimas 20 respuestas compartidas por ticket, con fecha y texto. El acceso al portal y a Soporte se gestiona por separado.

El reloj de primera respuesta cuenta minutos de atención hasta el primer contacto registrado como respuesta. Ejemplo con atención de lunes a viernes de 9 a 17 h y objetivo de 2 h. Un ticket que entra el viernes a las 16 h consume una hora ese día. Queda una hora el lunes, hasta las 10 h. El cálculo no contempla feriados ni turnos partidos y se actualiza al volver a mostrar la vista. La fecha objetivo de resolución es independiente.

## 4. Planificar el proyecto

En **Proyectos → abrir proyecto → Carga semanal**, compará el subtotal del proyecto con el total de cada responsable. Si la referencia es 40 h y hay 47 h 30 min estimadas, la diferencia es 7 h 30 min. Revisá las tareas sin estimación, responsable o vencimiento antes de redistribuir. La vista usa las tareas abiertas visibles de la empresa, sin descontar licencias ni horas ya trabajadas.

En **Equipo y archivos**, escribí el avance y usá @ para elegir a un integrante. Podés adjuntar un PDF, PNG, JPG o WebP por entrada, hasta 15 MB. El formulario valida imágenes de hasta 24 megapíxeles. El historial carga de a 100 entradas. Cuando hay registros anteriores el resumen de la orden indica que es parcial.

## Verificación previa a publicar

- Repetir en un entorno de ensayo con dos empresas y sesiones separadas. Verificar permisos de lectura, escritura, revocación, destinatarios de menciones y portal con segundo factor.
- Probar una carga y descarga contra Storage real. Verificar los metadatos del propietario, tamaño y tipo del objeto y la conciliación de cargas interrumpidas. La carga de un archivo y el alta de su registro son operaciones separadas.
- Probar una orden con varios partes y dos reglas de entrega. Confirmar que una nota no habilite el cierre y que la vista externa excluya evidencias y conversaciones privadas.
- Pendientes posteriores de este recorrido incluyen capacidad ajustada por ausencias, calendario de feriados y revisión de tipos de archivo del lado del servidor.

## Próxima entrega

El bloque 14.4 cubre oportunidades, pipeline, seguimiento, presupuestos, clientes y comunicaciones. La prioridad es conservar el historial de una oportunidad al convertirla en cliente, identificar la versión enviada y distinguir los anexos compartidos de las notas internas. Validar dos monedas y PDF de dos empresas. Ver [[20_Plan_Maestro_SC]] y [[22_Colaboracion_y_marca]].
