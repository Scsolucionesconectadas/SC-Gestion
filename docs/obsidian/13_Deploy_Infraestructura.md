# Deploy e Infraestructura

## 2026-12-14 - Bloque 15

Sin despliegue. Probar primero en ensayo 20261214235900_sc_saas_simulation.sql después del bloque 14. Validar operador de plataforma, propietario común, anónimo, corte histórico, idempotencia y revocación mediante PostgREST. El listado operativo sigue independiente si falta la función de simulación. Ante un problema, volver al frontend anterior y retirar el acceso a las nuevas RPC preservando el historial. Sin configuración de pasarela de pago.

## 2026-12-14 - Bloque 14.5 a 14.7

Estado local. Antes de publicar, preparar respaldo y ensayo, aplicar las tres migraciones de [[08_Base_de_Datos]] posteriores a 14.4 y comprobar dos sesiones con RLS, Storage, marca del portal y revocación antes de distribuir el frontend. Si hay fallos, retirar el frontend nuevo, conservar datos y revisar políticas con la versión del esquema. No eliminar notas ni objetos para revertir una interfaz. Ninguna operación remota en esta entrega.

## 2026-12-14 - Bloque 14.4

- Entrega local, sin cambios de producción. En el entorno autorizado verificar primero la base de 14.3. Aplicar la migración de [[24_Historial_comercial]], actualizar la función `communications` y comprobar el depósito privado antes de habilitar la interfaz.
- Si falla la verificación, detener envíos y volver a la interfaz previa. Conservar la función compatible, las columnas y los archivos ya vinculados hasta reconciliar los mensajes. No borrar objetos ni reenviar la cola automáticamente.

## 2026-12-14 - Bloque 14

Cambio local de interfaz `20261214w`. El bloque 14 no agrega tablas ni requiere nuevas claves. Para ensayar el recorrido conectado primero verificar las migraciones de 12.2 y 13 y la función `company_insight` del servidor. Revisar que los recursos de aplicación, configuración, presupuestos, plataforma y operaciones correspondan a la misma entrega. Ante una regresión de interfaz volver a los recursos del bloque 13 sin borrar registros ni empresas de prueba.

## 2026-12-14 - Bloque 13

Entrega local. Antes de servir los recursos `20261214v`, validar el bloque 12.2 y aplicar `20261214230000_insight_catalog.sql` en ensayo con autorización. Comprobar el esquema privado, el acceso desde PostgREST y la revocación de permisos en otra sesión. El manifiesto completo espera al menos 61 migraciones, 76 tablas, 177 políticas y 74 disparadores. La reproducción local omite la tarea cron.

Para revertir la interfaz, restaurar el paquete web anterior y conservar las tablas privadas de reglas e historial. Si se requiere suspender la RPC, retirar su permiso de ejecución a `authenticated` mediante una migración de contingencia autorizada. No eliminar datos de auditoría. La conexión del ERP y la migración de proyecto son decisiones separadas.

## 2026-12-14 - Bloque 12.2

En el proyecto de origen, aplicar `staff_coverage` y `portal_invitations` en ese orden. Actualizar `activate-team` con verificación por enlace y publicar `send-access` con verificación JWT antes de servir `20261214u`. El manifiesto esperado tiene 60 migraciones, 74 tablas, 177 políticas y 74 disparadores. No cambiar el proyecto, DNS ni las credenciales en esta entrega.

Validar la portada, el portal, la activación sin enlace y la demo. Para probar entregas reales ver [[05_Pendientes]]. Frente a un incidente, suspender los envíos, revocar invitaciones afectadas y conservar el historial. La interfaz anterior no interpreta permisos pendientes. Corregir hacia adelante y preservar los controles de la base.

## 2026-12-14 - Bloque 11

Aplicar `project_balances` en el origen antes de servir `20261214r`. Verificar 58 migraciones, 74 tablas, 177 políticas y 71 disparadores. Comparar los recuentos de pagos, proyectos, comprobantes y contratos antes y después. Comprobar el acceso anónimo protegido y la demo `?sandbox=services&view=projects`. La migración preserva los datos y los permisos de lectura vigentes.

Si hay incidentes, mantener la protección de cobros y las columnas de preferencias. Evitar reactivar la interfaz anterior sin revisar cómo interpreta notas y recibos. Revisar [[08_Base_de_Datos]] y corregir hacia adelante.

## 2026-12-14 - Bloque 10

Aplicar `schedule_approval` y `trade_balances` antes de publicar los recursos `20261214q`. Comprobar permisos de las funciones nuevas, 57 migraciones en el origen, 74 tablas, 177 políticas y 71 disparadores en el manifiesto. Verificar la comparación con `scripts/sql/verify-sc-copy.sql`. Este cambio mantiene el proyecto Supabase en uso y las autorizaciones existentes.

Para retirar la interfaz, preservar las notas y devoluciones ya registradas. La versión anterior de caja y tesorería desconoce los saldos parciales. Suspender la escritura en esos circuitos antes de volver a un cliente antiguo. Priorizar corrección hacia adelante y conciliar el historial antes de reabrirlos.

## 2026-12-14 - Orden de publicación de Equipo

Aplicar `20261214184000_team_invitations.sql` antes de la función `activate-team` y publicar finalmente el sitio con `activar.html`. Comprobar que el origen de CORS, la política de conexión de la página y el proyecto del ERP coinciden. La función se ejecuta antes del login y autentica por invitación. No cambiar la verificación de las otras funciones.

Probar sin efectos mediante el ingreso anónimo, una solicitud vacía y la empresa de prueba. Para revertir, retirar primero el alta del sitio y deshabilitar la función, revisar las invitaciones abiertas y preservar las cuentas ya aceptadas. No eliminar fichas ni el historial.

## 2026-12-14 - Preferencias personales

Aplicar `navigation_preferences` antes de publicar `20261214m`. Revisar un mínimo de 53 migraciones, 72 tablas, 175 políticas y 68 disparadores. Para comprobar la entrega, revisar el resultado de Pages para el SHA publicado y probar el acceso protegido, la selección del inicio y la separación entre empresas de prueba. La versión `20261214l` puede seguir funcionando con esta tabla si hace falta revertir solo la interfaz.

## 2026-12-14 - Personas y dirección compartida

Aplicar `shared_management` antes de servir `20261214l`. Verificar el manifiesto con al menos 52 migraciones, 71 tablas, 174 políticas y 68 disparadores. Verificar que la carga de fichas genera historial y conserva la cantidad de identidades y membresías. No incluir datos reales en el repositorio. Si hubiera incidencias, suspender la edición de Empleados y corregir hacia adelante para conservar las relaciones y las altas pendientes.

## 2026-12-14 - Entrega de tienda de gestión y ayuda

Primero aplicar la migración `company_module_store` en el proyecto que ya sirve el ERP. Después servir `20261214k` y `prototipo.html` con sus recursos versión 2. Verificar el manifiesto mínimo de 51 migraciones, 71 tablas, 174 políticas y 68 disparadores, ausencia de nuevas pausas en las empresas previas y denegación de la función de límites a `anon`. Verificar la portada sin sesión y las tres pruebas locales por rubro. No cambiar DNS, secretos o proyecto de Supabase. Si el control de acceso falla, limitar cambios de catálogo, preservar las pausas y corregir hacia adelante. Evitar volver a un cliente que desconoce esas restricciones.

## 2026-12-14 - Entrega de Compras y tienda

Aplicar `purchase_lines` y `module_preferences` en ese orden antes de servir la interfaz `20261214j` en el proyecto activo. El manifiesto espera como mínimo 50 migraciones, 71 tablas, 170 políticas y 68 disparadores. Comprobar RLS, acceso anónimo denegado, historial, configuración, apertura de empresa y menús locales. Conservar el proyecto activo hasta validar la copia integral. Ante un problema con órdenes de varias líneas pausar nuevas operaciones, preservar los movimientos y corregir hacia adelante. La interfaz anterior solo entiende una línea. Evitar volver a usarla para operar sobre órdenes nuevas.

## 2026-12-14 - Entrega de caja

Aplicar `point_of_sale` antes de la interfaz. El manifiesto completo espera 48 migraciones, 70 tablas, 169 políticas y 66 disparadores. Verificar la lectura restringida y que `anon` no ejecute `pos_step`. Validar la página en vistas de 390 y 1440 px sin generar movimientos reales. Si se retira la interfaz, cerrar los turnos pendientes de forma controlada y conservar tickets, inventario y saldos. No eliminar los vínculos históricos ni cambiar el proyecto de Supabase durante la entrega.

## 2026-12-14 - Actualización de abastecimiento

Antes de publicar la interfaz, aplicar `purchasing` y luego `inventory_control`. Verificar con `scripts/sql/verify-sc-copy.sql` las 47 migraciones, 67 tablas, 166 políticas y 66 disparadores del inventario de referencia. Comprobar que no haya escritura directa en los estados ni acceso anónimo a las operaciones. Ante una incidencia, conservar posiciones y movimientos. Una vez que haya varios depósitos por lote, no restaurar el índice único anterior ni utilizar una interfaz que omita la ubicación.

## 2026-12-14 - Historial y portal de clientes

Publicar las migraciones `sc_account_history` y `client_portal` en ese orden antes del frontend. Comprobar permisos de las funciones y que no se haya otorgado acceso a clientes durante el despliegue. Probar `/portal.html` y el enlace de ingreso desde `/`. En un traslado, ajustar también `connect-src` de `portal.html` al dominio verificado del proyecto de destino y comparar `private.portal_access`. En caso de retirada del portal, revocar primero la ejecución a `authenticated` de las funciones públicas y privadas de consulta y administración del portal, mediante una migración revisada. Conservar las autorizaciones y el historial para su revisión.

## 2026-12-14 - Primer operador de SC Admin

El propietario autorizó la designación en el proyecto activo. Se aplicó la operación de `scripts/sql/authorize-sc-operator.sql` bajo bloqueo, comprobando que había un único propietario activo coincidente y ningún operador previo. Quedó una sola asignación. Se verificó la presencia del perfil de rubro y de la suscripción de la empresa interna. Conservar `private.sc_operators` en la futura copia. No promover cuentas automáticamente al restaurar.

## 2026-12-14 - Publicación del ERP y continuidad del servicio

Se aplicaron en la base activa, en orden, `people_operations`, `operating_expenses`, `project_time_reviews`, `employee_positions_photos`, `staff_planning`, `project_costs`, `service_contracts`, `sc_central_governance` y `support_tickets`. Inventario tras el lote de 43 migraciones, 61 tablas, 158 políticas, cuatro buckets y cuatro objetos. Las tablas públicas tienen RLS. SC Admin requiere la designación explícita del primer operador. Ninguna empresa nueva se puede dar de alta mientras quede vacante.

GitHub Pages confirmó `b2305ca` con Abonos en el dominio del ERP. El segundo lote incluye `11bdfc7` con Mesa de ayuda. Al publicar, comprobar el SHA de `main` frente a `pages/builds/latest` y abrir `?view=billing` y `?view=support`. Si Git elige la cuenta personal, usar la cuenta de la organización solo para ese push. Para revertir la interfaz de soporte, publicar un `git revert 11bdfc7` revisado. Conservar los datos y las migraciones. No editar los permisos desde la interfaz ni volver a una versión que permita altas fuera de SC Admin.

El traslado de proyecto es una operación separada. Se conserva la conexión de producción durante la transición.

## 2026-12-14 - Cambio de proyecto de Supabase solicitado por SC

Producción sigue en `sc-crm-comercial` (São Paulo). SC eligió `SC-Gestion` (Oregón) de su organización como destino. El inicio de sesión en Supabase con GitHub habilita acceso según la membresía. No migra la aplicación ni su base. El conector actual consulta el origen y carece de acceso al destino. La CLI de SC ve el destino y recibe 403 en el origen. Resolver el acceso en el equipo del origen o con soporte. Evitar modificar el destino vacío antes de tener un respaldo recuperable. No enviar credenciales por chat.

### Procedimiento de migración

1. Verificar acceso de administración a ambos proyectos. Revisar la región elegida y la continuidad de los respaldos. Congelar escrituras en la ventana acordada, incluyendo tareas automáticas. Mantener el origen recuperable y tomar un inventario con [[06_Comandos_Runbook]].
2. Seguir la [guía oficial de respaldo y restauración](https://supabase.com/docs/guides/platform/migrating-within-supabase/backup-restore) en un entorno administrativo protegido fuera del repositorio. Conservar roles, esquema, datos e historial `supabase_migrations`. Restringir el acceso al respaldo, que incluye información privada de Auth. Verificar Vault y cifrado antes de copiar. En la revisión inicial no había entradas de Vault. No reutilizar claves de servicio.
3. Restaurar en el destino vacío con transacción y parada ante error. Comprobar `btree_gist` y `pg_cron`, trigger de alta de perfiles en Auth, políticas de Storage y publicación `supabase_realtime` para `industry_profiles`. Recrear la tarea `sc-overdue-task-notifications` una sola vez y mantenerla detenida hasta el corte. No reproducir todas las migraciones sobre una restauración. Contrastar todas las migraciones por nombre y contenido. Varias marcas de tiempo del repositorio difieren de las remotas.
4. Transferir también los archivos con la API oficial de Storage. Preservar rutas, propietarios, privacidad y permisos. Comparar contenido binario y probar lectura autorizada y denegada. La copia de PostgreSQL solo cubre metadatos. Revisar referencias absolutas al dominio anterior. Confirmar la igualdad del inventario antes de aplicar mejoras posteriores.
5. Reconfigurar Auth, URL del sitio, redirecciones, restricciones de alta, proveedor de correo y secretos del destino en su panel privado. Revisar las cuatro funciones `account-recovery`, `ai-agent`, `chatgpt-oauth` y `communications`, respetar `verify_jwt` de `supabase/config.toml` y verificar callbacks. Revisar secretos por nombre y finalidad. Ninguna prueba debe disparar mensajes reales sin autorización.
6. En un entorno de ensayo validar login, renovación, aislamiento, datos históricos, Storage, Realtime y funciones. Hacer el corte con URL y clave publicable **del mismo destino** en `assets/js/config.js`. Programar nueva autenticación en los clientes. Validar antes de habilitar escrituras y cron. No tocar DNS por este cambio.
7. Si falla antes de admitir escrituras, restablecer ambos valores del frontend y la tarea original. Si hubo escrituras, aislar ambos extremos y reconciliar primero los cambios. Conservar la base anterior hasta la aceptación. Las mejoras locales posteriores a `employee_directory` tienen un ciclo de entrega independiente.

## 2026-12-14 - Lote local pendiente de staging

Las cinco migraciones descritas en [[08_Base_de_Datos]] se prueban en orden antes del frontend. Comprobar copia recuperable, permisos de Storage, operador designado en entorno de ensayo, altas por ambas rutas y dos usuarios de empresas distintas. El alta quedará bloqueada si falta autorizar el operador. Probar la renovación de enlaces de fotos, la concurrencia de cupos y Realtime con el servicio real.

El lote no incluye cambios en GitHub Pages, DNS o Cloudflare. Publicar solo los recursos del ERP una vez aprobada la promoción. Excluir experimentos clínicos locales, scripts de administración y respaldos. Si falla la interfaz, recuperar la versión estática anterior conservando las políticas de acceso y las tablas. Validar por separado cualquier reversión de datos o de permisos.

## 2026-12-14 - Directorio y administración

Se aplicaron `sc_platform_plans` y `employee_directory` en Supabase antes de publicar el frontend. Se comprobaron RLS, denegación anónima, ausencia de DELETE para usuarios y protección de la columna de plan. No se activaron permisos globales. La interfaz de SC Admin para el propietario muestra su propia empresa cuando no hay una asignación transversal.

La publicación usa `origin/main` de SC-Gestion y GitHub Pages, con el dominio existente. Validar en HTTPS el ingreso, el aviso de prueba y `/?sandbox=wine&view=employees`. Ante un problema del frontend, revertir el commit de interfaz conservando las tablas y sus registros. Revisar el historial de migraciones antes de cualquier corrección de esquema. El lector clínico local y los datos de pruebas no se despliegan como parte del ERP real.

## 2026-12-13 · Salida de diciembre

Se aplicaron en Supabase las migraciones de saldo, verificación de correo, hitos y horas, y rubros. El historial se contrasta por nombre porque los identificadores de versión remotos difieren de los archivos del repositorio. La función `account-recovery` v3 está activa, con envío pendiente de configurar. Las tablas nuevas tienen RLS, sin SELECT anónimo. Los complementos comienzan desactivados.

Cloudflare gestiona los servidores DNS del dominio principal. El subdominio del ERP responde directamente desde GitHub Pages por HTTPS, con publicación desde `main` en la raíz. Se conserva esa ruta. El panel local de demostración no utiliza credenciales productivas.

## Piloto de rubros

Antes de distribuir el nuevo frontend, respaldar y ensayar `20261214010811_industry_workspaces.sql` con las migraciones anteriores en staging. Validar disponibilidad de `btree_gist`, publicación `supabase_realtime`, alta de empresas, RLS con usuarios de prueba y restauración. Confirmar que los módulos nuevos empiezan apagados. En caso de retroceso, restaurar el frontend anterior y mantener tablas e historial. No borrar las operaciones al desactivar módulos. La publicación del cambio sigue pendiente.

Para desplegar hitos y horas, ensayar primero `20261202005604_project_execution_hours.sql` sobre una copia reciente. Verificar duración del nuevo índice de notificaciones y la migración de proyectos históricos. Aplicar la migración antes de servir el frontend que consulta las nuevas tablas. En staging, ingresar con un responsable, convertir una propuesta, cargar un parte y volver a abrir el proyecto.

## Repositorios

- Portal operativo: `https://github.com/Scsolucionesconectadas/SC-Gestion`, repositorio público.
- Sitio comercial: repositorio separado `Scsolucionesconectadas/Ventas`.
- URL productiva: `https://erp.scsolucionesconectadas.com.ar/`.

## Supabase

- Proyecto: `sc-crm-comercial`.
- Región: `sa-east-1`.
- Edge Functions: `ai-agent` v6 y `communications` con JWT; `chatgpt-oauth` v2 con callback público y autenticación manual para acciones POST; `account-recovery` v1 pública con CORS, respuesta no enumerable y rate limiting.
- Migraciones aplicadas hasta `20261001163306 password_recovery_rate_limit`.
- Bucket privado `profile-avatars`: máximo 2 MB, JPEG/PNG/WebP y acceso controlado por membresías.
- Bucket privado `generated-pdfs`: documentos internos no fiscales accesibles por permisos de facturación y comunicaciones.

## Requisitos antes de producción

Para la entrega de diciembre, comprobar el historial de migraciones (la bitácora de recuperación original tiene distinta marca de tiempo local y remota). Aplicar las dos migraciones nuevas, publicar `account-recovery` con su archivo `verification.ts` y después servir el frontend actualizado. Mantener los envíos desactivados hasta que esté desplegada la comprobación de dirección verificada. Configurar los secretos en Supabase y usar una cuenta controlada para verificar correo, recuperar acceso y comprobar el ingreso. Probar un cobro parcial, su saldo y su cancelación con un segundo cobro en datos de prueba de la empresa.

1. Confirmar el reemplazo de todas las contraseñas temporales por claves fuertes y únicas.
2. Cargar `RECOVERY_HASH_SECRET`, configurar Resend, completar correos profesionales, enrolar MFA y activar protección contra contraseñas filtradas.
3. Ejecutar prueba multi-tenant con usuarios reales.
4. Definir backups, monitoreo y rollback.
5. Configurar un dominio remitente de Resend y validar un envío controlado.
6. Obtener el `client_id` aprobado por OpenAI para Sign in with ChatGPT.
7. Configurar los secretos `CHATGPT_*`, conectar una cuenta desde Integraciones y ejecutar un agente controlado.

## Jobs

- `sc-overdue-task-notifications`: diario a las `11:15 UTC`, equivalente a `08:15` de Argentina; ejecuta una función interna sin acceso para `anon` ni `authenticated`.

## Estado de GitHub Pages

GitHub Pages publica desde `main` y `/`, utiliza `CNAME`, fuerza HTTPS y sirve `erp.scsolucionesconectadas.com.ar`. El frontend y su código son públicos; solo los usuarios autenticados pueden consultar información y toda operación continúa controlada por permisos y RLS.

La aplicación declara una CSP mediante `<meta>`, `noindex` y `robots.txt`. GitHub Pages no permite configurar libremente todas las cabeceras HTTP, por lo que una futura necesidad de cabeceras como `frame-ancestors`, HSTS personalizado o `Permissions-Policy` requerirá Cloudflare o un hosting configurable delante del sitio.
