# Operación de SC Gestión en Oregón

15 de diciembre de 2026

## Alcance del cambio

El ERP publicado usa el proyecto `SC-Gestion` en `us-west-2`. El proyecto anterior `sc-crm-comercial` se conserva en `sa-east-1` como respaldo para una eventual reversión. El dominio sigue siendo `erp.scsolucionesconectadas.com.ar`. El cambio afecta a la URL y la clave publicable en `assets/js/config.js` y a las políticas de conexión en Inicio, Activación, Agentes y Portal. Los archivos de respaldo y las credenciales privadas quedan fuera de Git y de GitHub Pages.

Las pruebas en navegador interceptan la ruta de configuración por su nombre de archivo, con o sin parámetro de versión. Así conservan el aislamiento de los datos simulados al renovar la caché.

## Verificación del corte

- Comprobar el proyecto servido por el dominio y la URL de configuración versionada en las cuatro páginas. Verificar el acceso de un integrante autorizado y el aislamiento entre empresas. Los usuarios vuelven a iniciar sesión tras el cambio.
- Comparar la base restaurada con el respaldo, incluidas las identidades, las políticas de acceso, los disparadores de Auth y los metadatos de Storage. Descargar los archivos con permisos y verificar su contenido.
- Revisar la configuración de recuperación y correo en el proyecto nuevo antes de enviar invitaciones o restablecimientos. La respuesta a OPTIONS solo verifica la ruta y el origen permitido.
- Verificar que el recordatorio diario esté activo exclusivamente en el proyecto productivo.
- Conservar el historial de migraciones copiado de la base. Antes del próximo despliegue de SQL, conciliar las versiones registradas con las de Git. Consultar [[13_Deploy_Infraestructura]].

## Reversión

Antes de la primera escritura nueva, se puede revertir el cambio de conexión completo, comprobar el dominio y volver a activar el recordatorio en el origen tras detener el de Oregón. Si existen escrituras posteriores al corte, pausar la carga de datos y conciliarlas antes de cambiar el destino. Nunca restaurar una copia sobre un proyecto con datos sin comprobar antes qué cambió.
