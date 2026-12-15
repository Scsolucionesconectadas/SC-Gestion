# Arquitectura

## 2026-12-14 - Bloque 15

SC Admin mantiene el padrón operativo en platform.js. La pestaña de simulación carga los cortes bajo demanda desde saas-simulation.js. saas-views.js calcula la presentación sobre el padrón externo. PostgreSQL comprueba el operador, registra decisiones y devuelve cortes por fecha y páginas de movimientos. La simulación no escribe en la cuenta real. Ver [[26_Simulacion_comercial_SC]].

## 2026-12-14 - Bloque 14.1

`app.js` inicializa `project-space.js` y aplica `brand.js` en los eventos de espacio. La entrada `view=projects` admite `project` y `section`. Cambiar de sección conserva navegación de navegador. La lectura valida la empresa activa y el acceso antes de construir cada vista. El seguimiento reutiliza el componente de hitos y horas. El historial se deriva de los registros visibles. La grilla de `launcher.js` reutiliza los destinos permitidos y `module-sign.js` dibuja símbolos locales.

## 2026-12-14 - Bloque 14

El catálogo `sandboxes` de `assets/js/platform.js` identifica el espacio de prueba y su guía. `app.js` valida la clave antes de iniciar la simulación. Cada recorrido usa su propio sufijo de almacenamiento, empresa ficticia y catálogo laboral. Se conservan los identificadores anteriores, incluido `practice` para oftalmología. Los nuevos son `medical`, `cosmetics` y `workshops`.

Los accesos desde Operación y Proyectos llaman a `prepareInvoice`. Se reutilizan el formulario de Administración y el guardado existente. La empresa, el cliente, el permiso y el proyecto se verifican al preparar y al guardar. La interfaz conectada conserva las políticas del servidor como límite de acceso.

## 2026-12-14 - Bloque 13

`context-help.js` gestiona la sesión del panel de Ayuda y del informe. `insights.js` muestra resultados, historial y reglas. `insight-data.js` limita las claves según la empresa, el módulo y el permiso. En modo conectado delega el cálculo en `company_insight`. Se cancela la consulta al cerrar, cambiar de vista o sincronizar y se comprueba de nuevo el contexto antes de dibujar. Una respuesta inválida muestra un error. Solo las empresas de prueba calculan sobre colecciones locales y guardan metadatos en el navegador.

## 2026-12-14 - Invitaciones del bloque 12

Equipo y Clientes comparten el transporte de correo y la página de activación. Cada circuito tiene su propio registro privado, prueba y disparador de aceptación. El servidor determina la dirección a partir del registro. Para el portal también genera el enlace, que solo recibe el destinatario. Una identidad confirmada sin membresías accede a proyecciones acotadas mediante RPC. Los legajos y archivos de Storage quedan fuera de ese circuito. Ver [[08_Base_de_Datos]] y [[09_API_y_Webhooks]].

## 2026-12-14 - Catálogo, accesos y orientación

`module-store.js` agrupa vistas y parámetros, `industry-settings.js` prepara los cambios de la empresa y `platform.js` administra excepciones. Las restricciones se comprueban también en PostgreSQL. `launcher.js` toma destinos del menú y de los accesos operativos disponibles. `context-help.js` conserva solo la referencia a las listas autorizadas de la operación abierta. `workflow-guide.js` comparte recorridos sin acceso a la sesión ni a la red. Ver [[20_Plan_Maestro_SC]].

## 2026-12-14 - Portal externo

`portal.html` y `assets/js/portal.js` forman una entrada de consulta independiente. Usan la configuración pública de Supabase y una sesión propia en memoria. No cargan el cliente interno del ERP. El propietario configura el acceso en Cliente 360° mediante `assets/js/portal-access.js`. Las consultas devuelven proyecciones explícitas por ficha, con límite de 30 filas por sección. Ver [[08_Base_de_Datos]] y [[09_API_y_Webhooks]].

## 2026-12-14 - Separación de empresa, equipo y operación

- `platform.js` obtiene las cuentas desde `sc_accounts`. La organización de origen del operador se valida en PostgreSQL. El nombre comercial, el rol local o el enlace de la vista por sí solos no habilitan SC Admin.
- `employees.js` presenta el directorio y el organigrama. `people.js` gestiona el catálogo desde Configuración y solicita el legajo solo al abrirlo. `employee-photos.js` prepara miniaturas y usa Storage privado. El vínculo con el usuario es opcional y las credenciales y permisos se administran por separado.
- `project-execution.js` registra y revisa partes mediante una transición por versión. `treasury.js` reutiliza los saldos de Administración y calcula cobros, egresos y vencimientos de la empresa en centavos por moneda. Los espacios de demostración guardan datos ficticios por rubro en el navegador.

## Sesión, empleados y empresas

`app.js` comprueba sesión, segundo factor y membresía antes de revelar la vista solicitada. `workspace.js` conserva la pestaña de configuración. Al cambiar de empresa se reconstruye el espacio. `employees.js` carga fichas por organización al entrar al módulo y arma el árbol por responsable directo. Descarta resultados tardíos al navegar o salir.

`platform.js` ofrece alta guiada, resumen comercial y gestión de planes. Las pruebas `?sandbox=practice`, `beauty` y `wine` no inicializan el cliente de Supabase. Usan claves locales distintas y datos ficticios.

## Operación por rubro

`industries.js` define las plantillas y dependencias. `industry-settings.js` gestiona el borrador del propietario. `app.js` carga el perfil junto con la membresía y limpia el área operativa al cambiar de sesión o empresa. `operations.js` genera accesos de Inicio y formularios de Operación. `operation-data.js` separa la demo local de las lecturas por empresa y escrituras en Supabase. Los módulos del ERP anterior conservan sus permisos. Ver [[17_SaaS_por_rubros]] y [[08_Base_de_Datos]].

## Capas

1. `index.html` y `assets/`: aplicación estática autenticada.
2. Supabase Auth: sesión y usuario.
3. `organizations` + `memberships`: tenant y rol efectivo.
4. PostgreSQL: datos operativos con `organization_id` obligatorio.
5. Storage privado: documentos bajo la ruta `{organization_id}/archivo`.
6. Edge Function `chatgpt-oauth`: OAuth/OIDC con PKCE, validación de identidad y administración de la cuenta ChatGPT por empresa.
7. Tablas privadas `chatgpt_connections` y `chatgpt_oauth_transactions`: tokens cifrados y transacciones de un solo uso, accesibles solo por `service_role`.
8. Edge Function `ai-agent`: ejecución de versiones publicadas con el token OAuth de la empresa, streaming y almacenamiento desactivado.
9. Edge Function `communications`: entrega autenticada de emails mediante Resend.
10. Storage privado `profile-avatars`: fotos bajo la ruta `{user_id}/archivo` con acceso entre miembros y administración autorizada.
11. Storage privado `generated-pdfs`: comprobantes internos no fiscales versionados por empresa.
12. Presupuestos comerciales: `proposals` como cabecera, `proposal_sections` y `proposal_items` para costeo por etapas, y `proposal_versions` para snapshots auditables.
13. Conversión comercial: `assets/js/conversion.js` conduce la revisión y `convert_accepted_proposal` ejecuta atómicamente la creación o vinculación de cliente, proyecto y tareas.
14. Relación con clientes: `assets/js/customer360.js` compone la ficha transversal, administra vistas personales y solicita a `merge_clients` la consolidación transaccional de duplicados.
15. Catálogo comercial: `pipeline_stages` define por empresa las etiquetas visibles, el orden, probabilidad, color y tipo de cada etapa; `prospects.status` conserva la clave técnica estable.
16. Seguridad de cuenta: Supabase Auth administra contraseña, sesiones y TOTP; la Edge Function pública `account-recovery` genera el enlace con privilegios de servidor y lo entrega al correo profesional mediante Resend.

## Módulos

Oportunidades, interacciones, reuniones, presupuestos comerciales, clientes, proyectos, tareas colaborativas con checklist y subtareas, documentos, comprobantes internos, pagos, comunicaciones, notificaciones, reportes, equipo, configuración y agentes IA.

## Límite de confianza

La interfaz oculta acciones según el rol, pero la seguridad real se aplica con grants y RLS. Nunca se confía en un filtro del navegador como control de autorización.

La edición del equipo usa `public.update_team_member`: valida que quien llama sea propietario activo, actualiza perfil y membresía en una operación y evita dejar a la empresa sin propietario.

Los permisos efectivos combinan los valores predeterminados de `role_permission_defaults` con `memberships.permission_overrides`. Las RPC administrativas vuelven a validar la sesión y la capacidad solicitada dentro de PostgreSQL. El frontend replica esas decisiones para mostrar una interfaz coherente, pero no es el límite de seguridad.

El navegador solo puede leer presupuestos según `quotes.view`. La RPC `save_commercial_proposal` concentra la escritura: valida `quotes.write` o `quotes.approve`, recalcula costos y totales, reemplaza etapas y conceptos en una transacción, registra la versión y aplica el avance comercial. Un documento aceptado, rechazado o vencido queda inmutable; cualquier corrección requiere una nueva versión.

La aceptación de una propuesta no convierte automáticamente la oportunidad. El asistente exige confirmación, muestra coincidencias de clientes por nombre, email o teléfono y llama a `convert_accepted_proposal`. La función usa los permisos efectivos, comprueba que la propuesta esté aceptada, conserva idempotencia y vincula los registros de origen dentro de una única transacción.

Las vistas del pipeline se aíslan por `organization_id` y `user_id` mediante RLS. La unificación de clientes solo puede ejecutarla un propietario con permisos efectivos sobre cada módulo afectado. `merge_clients` usa `security invoker`, bloquea ambos registros, exige que estén activos y en la misma empresa, mueve sus relaciones y conserva el origen como registro inactivo enlazado al cliente definitivo.

La configuración de etapas usa `save_pipeline_stages` con `security invoker`, permisos de propietario y RLS. Las claves técnicas no se renombran: solo cambia la etiqueta visible. Las etapas requeridas por altas, presupuestos, negociación, conversión y cierre no pueden desactivarse; tampoco se permite desactivar una etapa que todavía contiene oportunidades. El trigger de `prospects` valida que cada transición apunte a una etapa activa de la misma empresa y `audit_pipeline_stages` registra cambios en la bitácora existente.

El callback OAuth es público porque el proveedor debe abrirlo sin JWT de Supabase. Su confianza se basa en `state` hasheado y de un solo uso, PKCE, `nonce`, firma OIDC, emisor y audiencia. Las acciones iniciadas desde el portal sí exigen sesión y `agents.manage`.

`account-recovery` también es pública porque se invoca antes de iniciar sesión. La recuperación por usuario responde de forma genérica y limita solicitudes por hashes. En la revisión de diciembre la función exige coincidencia del correo actual con el verificado para la misma identidad. El enrolamiento usa acciones autenticadas y un código temporal; editar el correo de contacto por sí solo no autoriza el envío de enlaces.

Una sesión con un factor TOTP verificado no accede a la aplicación hasta subir de `aal1` a `aal2`. El navegador muestra el desafío antes de cargar datos operativos. El Centro de seguridad permite enrolar o retirar el factor, cambiar la contraseña confirmando la actual y revocar las demás sesiones.
