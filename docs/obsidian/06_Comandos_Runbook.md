# Comandos y Runbook

## 2026-12-14 - Bloque 15

Con el ERP local, ejecutar `npx playwright test tests/session-employees.spec.js -g "SC Admin"` y `npm run lint`. En una base desechable con las migraciones del ERP y las extensiones preparadas, ejecutar `psql -X -v ON_ERROR_STOP=1 -f tests/sql/saas-simulation.sql`. La prueba usa fixtures con rollback. No usar una base de clientes. Ver [[26_Simulacion_comercial_SC]].

## 2026-12-14 - Bloque 14.5 a 14.7

Ejecutar `npm run lint` y `npm test` en el repositorio del ERP. Para repetir la revisión focalizada usar `npx playwright test tests/record-notes.spec.js tests/document-review.spec.js tests/brand-access.spec.js tests/client-portal.spec.js tests/session-employees.spec.js`. Usar solo datos de ensayo. En PostgreSQL aislado con Auth y Storage preparados, aplicar las migraciones por orden y ejecutar cada archivo de tests/sql con `psql -X -v ON_ERROR_STOP=1 -f <archivo>`. Ver [[25_Cierre_del_bloque_14]].

## 2026-12-14 - Bloque 14.4

- `npm run lint` y `npm test`. Para repetir solo los recorridos comerciales y la ayuda, `npx playwright test tests/sales-history.spec.js tests/commercial.spec.js tests/context-help.spec.js`.
- `node --test tests/sales-mail.test.mjs` carga la función TypeScript con dependencias simuladas en Node 26. No necesita un proveedor ni credenciales.
- En la base local desechable con migraciones completas, ejecutar `psql -X -v ON_ERROR_STOP=1 -f tests/sql/sales-history.sql` y repetir para `commercial.sql` más los seis guiones de 14.3. Ver [[24_Historial_comercial]].

## 2026-12-14 - Bloque 14.3

- `npm run lint` y `npm test` desde el repositorio. Pruebas de interfaz enfocadas con `npx playwright test tests/work-records.spec.js tests/client-portal.spec.js tests/support.spec.js`.
- En una base desechable ya preparada para las pruebas de Supabase, con las migraciones en orden, usar `psql -X -v ON_ERROR_STOP=1 -f tests/sql/work-records.sql`. Repetir para `support.sql`, `client-portal.sql`, `task-documents.sql`, `project-execution.sql` e `industries.sql` de la misma carpeta. No usar datos de clientes.
- Para la revisión visual con el servidor de pruebas, abrir `/?sandbox=services&view=settings&tab=service` y seguir [[23_Servicio_y_entregas]].

## 2026-12-14 - Bloque 14.2

- `npm run lint` y `npm test` desde la raíz. Para la revisión puntual, `npx playwright test tests/collaboration.spec.js tests/workbench.spec.js`.
- En una base aislada de ensayo con el esquema completo y la migración `20261214233000_task_documents.sql` aplicada, ejecutar `psql -X -v ON_ERROR_STOP=1 -f tests/sql/task-documents.sql` con el destino local ya configurado. El ensayo usa datos ficticios y revierte la transacción. Repetir con `project-execution.sql` e `insights.sql`.
- La prueba local de PostgreSQL usa sustitutos de Auth, Storage y cron. Probar la transferencia real de archivos y los límites del bucket requiere el entorno de ensayo. Ver [[22_Colaboracion_y_marca]].

## 2026-12-14 - Bloque 14.1

- `npx playwright test tests/workbench.spec.js tests/session-employees.spec.js tests/context-help.spec.js` valida acceso al menú, preferencias, cambio de empresa, permiso y tarea vinculada. `npm run lint` y `npm test` cubren la regresión.
- En `/?sandbox=services&view=projects` abrir un proyecto, crear una tarea, completarla, ir a Historial y recargar. Probar Seguimiento y volver a Proyectos. En Configuración → Empresa guardar una imagen ficticia, verificar el menú y cambiar de rubro de prueba. No usar datos reales.

## 2026-12-14 - Bloque 14

Ejecutar `npx playwright test tests/pilots.spec.js` para los recorridos y las pruebas de permisos. Usar `npm test` para la regresión, `npm run lint` y `node --test tests/sc-copy.test.mjs` para las validaciones adicionales.

Para revisar la interfaz iniciar `python scripts/serve-tests.py` y abrir `http://127.0.0.1:4173/?sandbox=services&view=prospects`. Usar una ventana de prueba nueva si se necesitan datos iniciales. Ver claves de los otros rubros en [[17_SaaS_por_rubros]].

## 2026-12-14 - Bloque 13

- `npm run lint`, `node --test tests/sc-copy.test.mjs` y `npx playwright test tests/insights.spec.js tests/context-help.spec.js`. Para el recorrido completo usar `npm test`.
- Solo en una base desechable con las migraciones aplicadas, ejecutar `psql -X -v ON_ERROR_STOP=1 -f tests/sql/insights.sql` con la conexión local seleccionada. Los datos de prueba se revierten al terminar. Verificar el proyecto antes de ejecutar.
- Para revisión manual, ejecutar `python scripts/serve-tests.py` y abrir `http://127.0.0.1:4173/?sandbox=services&view=reports`. Seguir [[19_Navegacion_y_modulos]].

## 2026-12-14 - Personas y portal

- `npm run lint` y `node --test tests/sc-copy.test.mjs`.
- `npx playwright test tests/people.spec.js tests/client-portal.spec.js tests/team-activation.spec.js tests/access-delivery.spec.js` para el flujo dirigido. El transporte usa un proveedor simulado.
- `npm test` para la regresión completa.
- En PostgreSQL desechable con las migraciones aplicadas, ejecutar con `psql -X -v ON_ERROR_STOP=1` cada archivo de `tests/sql/`. En particular, `people.sql` usa permisos del esquema de Storage simulado dentro de la transacción. Reservarlo para el entorno aislado.
- Prueba simultánea en dos conexiones. En una sesión insertar licencia con reemplazo y mantener abierta la transacción. En la otra solicitar licencia para el reemplazo con un día coincidente. Al confirmar la primera, la segunda debe rechazar la cobertura. Ver [[08_Base_de_Datos]].

## 2026-12-14 - Pruebas del bloque 11

- `npx playwright test tests/financials.spec.js tests/project-costs.spec.js tests/contracts.spec.js tests/support.spec.js`. El servidor de pruebas usa el puerto 4173.
- `npm run lint` y `node --test tests/sc-copy.test.mjs`.
- Solo en PostgreSQL desechable con las migraciones aplicadas, ejecutar `psql -X -v ON_ERROR_STOP=1 -f tests/sql/project-balances.sql`. La prueba se revierte al final.
- Para validar concurrencia en una base de ensayo, enviar dos preparaciones con el mismo contrato e inicio y dos pagos con distintos identificadores y la misma referencia al comprobante emitido. Comprobar un período, un pago y el saldo original menos ese pago.

## 2026-12-14 - Pruebas del bloque 10

- `npx playwright test tests/operations-10.spec.js tests/module-store.spec.js tests/client-portal.spec.js tests/purchases.spec.js tests/point-of-sale.spec.js` para agenda, caja, portal y compras.
- En una instancia PostgreSQL 17 desechable con esquema y roles de prueba, ejecutar con `psql -v ON_ERROR_STOP=1` los archivos `industries.sql`, `client-portal.sql`, `point-of-sale.sql` y `purchase-lines.sql` de `tests/sql/`. Los casos usan rollback y no deben dirigirse a producción.
- Verificar la agenda de prueba en `/?sandbox=practice&view=operations` y el punto de venta en `/?sandbox=wine&view=operations&module=pos`. Cambios de ejemplo en el navegador.

## 2026-12-14 - Validar el recorrido comercial

- `npm run lint` y `node --test tests/sc-copy.test.mjs` verifican sintaxis, HTML y control del manifiesto.
- `npx playwright test tests/commercial.spec.js tests/app-shell.spec.js` prueba la demo con datos aislados. Usar la configuración de navegador disponible en el proyecto.
- Con la base desechable ya migrada, ejecutar `psql -v ON_ERROR_STOP=1 -f tests/sql/commercial.sql` contra esa base. La prueba termina con rollback. Aplicar la migración comercial antes de servir la nueva interfaz. El verificador de copia espera al menos 55 migraciones del origen.

## 2026-12-14 - Verificar altas e inicio

- `npx playwright test tests/team-activation.spec.js tests/session-employees.spec.js tests/context-help.spec.js` usa datos de prueba y servicios simulados.
- `npx html-validate activar.html` y `node --test tests/sc-copy.test.mjs`.
- Ejecutar `tests/sql/team-invitations.sql` solo en PostgreSQL aislado con las migraciones aplicadas. Incluye el orden de escritura del servidor de Auth y termina en rollback. La suite de base local omite la programación de cron.

## 2026-12-14 - Pruebas de tienda, aplicaciones y ayuda

- `npm run lint` y `npx --no-install html-validate prototipo.html`.
- `npx playwright test tests/context-help.spec.js tests/prototipo.spec.js tests/module-store.spec.js tests/industries.spec.js tests/session-employees.spec.js tests/app-shell.spec.js`. Usar `npx playwright test` para toda la suite.
- `node --test tests/sc-copy.test.mjs` comprueba la comparación del manifiesto.
- En PostgreSQL desechable con las migraciones y las identidades de prueba, correr `psql -X -v ON_ERROR_STOP=1 -f tests/sql/company-modules.sql` y repetir con `tests/sql/client-portal.sql`. Los archivos contienen sus propios datos ficticios y revierten la transacción. Nunca ejecutar esos datos en producción.
- En la prueba de consultorio cambiar la duración. En vinoteca abrir Gestión, activar CRM y validar dependencias. Marcar Inventario como favorito. Abrir estética y comprobar que ese favorito no se comparte. En Ayuda probar un término sin coincidencias y Escape.

## 2026-12-14 - Pruebas de compras y configuración

Con el entorno de pruebas instalado, ejecutar `npx playwright test tests/module-store.spec.js tests/purchases.spec.js tests/industries.spec.js tests/point-of-sale.spec.js` y `node --test tests/sc-copy.test.mjs`. En una base de prueba aislada con el esquema completo, ejecutar con `psql -X -v ON_ERROR_STOP=1` los archivos `tests/sql/purchase-lines.sql`, `tests/sql/module-preferences.sql`, `tests/sql/purchasing.sql` y `tests/sql/employees-platform.sql`. Crean datos sintéticos con reversión. No ejecutar esas pruebas en producción.

Desde `?sandbox=wine&view=settings&tab=industry` fijar dos ofertas, abrir Operación y cargar el catálogo ficticio de caja. Crear dos proveedores y una orden de dos artículos. Con una oferta no se puede aprobar. Con dos, aprobar una, recibir, devolver una unidad sin facturar e intentar cambiar un precio en la factura. Verificar el bloqueo, corregir y comprobar una sola deuda por el neto. En `?sandbox=practice` comprobar Agenda sin Compras y activarla con el propietario.

## 2026-12-14 - Prueba de caja

- En `?sandbox=wine&view=operations&module=pos` usar Cargar productos de ejemplo cuando el inventario está vacío. Abrir Mostrador con fondo inicial. Buscar VIN-01 y pulsar Enter. Agregar otra referencia, aplicar descuento y repartir el total entre efectivo y tarjeta. Descargar el ticket.
- Abrir Turnos y tickets, desplegar el turno y devolver la venta indicando el motivo. Verificar el saldo de inventario y la ausencia de una segunda devolución. Cerrar el turno con diferencia y verificar la exigencia de una nota.
- Ejecutar `npx playwright test tests/point-of-sale.spec.js` y, solo en una base aislada con migraciones aplicadas, `psql -X -v ON_ERROR_STOP=1 -f tests/sql/point-of-sale.sql`.

## 2026-12-14 - Probar Compras e Inventario

- Abrir `?sandbox=wine&view=operations` en modo de prueba. Crear un producto con lote y mínimo. En Inventario registrar un conteo con motivo y trasladar una parte a otra ubicación. Solicitar reposición para la posición con faltante.
- En `?view=purchases` crear proveedor y solicitud, cotizar, aprobar, descargar el PDF, recibir por remito y registrar el comprobante del proveedor. Completar el pago interno desde Administración → Tesorería. Para una compra sin inventario elegir un servicio.
- El propietario configura topes en Compras y delega los permisos desde el equipo. Sin límite configurado, solo tienen acceso a la aprobación el propietario y quien tenga el permiso explícito. El valor cero reserva la aprobación al propietario para esa moneda.
- Pruebas con `npx playwright test tests/purchases.spec.js tests/inventory-control.spec.js tests/industries.spec.js` y los scripts `tests/sql/purchasing.sql` y `tests/sql/inventory-control.sql` en PostgreSQL descartable. No ejecutar las pruebas de datos en producción.

## 2026-12-14 - Alta y baja de acceso al portal

1. Confirmar la identidad del destinatario y el correo de su ficha. Debe existir una cuenta externa con correo confirmado en Supabase Auth y perfil activo, sin membresías internas ni cambio de contraseña pendiente. No marcar manualmente como verificado un correo sin validar la identidad. No compartir credenciales. El portal no crea usuarios ni envía mensajes.
2. Como propietario de la empresa abrir Clientes → Cliente 360° → Portal del cliente. Confirmar el correo y seleccionar solo las secciones necesarias. Elegir 7, 30 o 90 días y comprobar la fecha resultante.
3. El cliente accede por `/portal.html` con correo y contraseña. Si tiene un segundo factor TOTP, completa la verificación. Compartir la dirección por un canal autorizado. La URL por sí sola no otorga acceso.
4. Revocar desde la misma ficha. Al revocar, las consultas siguientes quedan bloqueadas. El navegador vuelve a consultar al recuperar visibilidad y cada minuto mientras está abierto. Una copia vista o descargada anteriormente no puede retirarse.
5. Validación local con `npx playwright test tests/client-portal.spec.js tests/session-employees.spec.js` y `tests/sql/client-portal.sql` en la base aislada. El ensayo requiere esquemas de Auth con correo confirmado, factores y `auth.jwt()`.

## 2026-12-14 - Validar la migración de Supabase

Ejecutar `scripts/sql/verify-sc-copy.sql` como administrador en el editor SQL del origen y, una vez restaurada la misma versión, en el destino. Es una consulta de lectura para el volumen actual. Compara huellas agregadas de las tablas del ERP, UUID de Auth, metadatos de archivos, políticas, disparadores, Realtime e historial. Usar la misma zona horaria y rol en ambos extremos. Conservar los JSON en un directorio privado fuera del repositorio.

```powershell
node --test tests/sc-copy.test.mjs
node scripts/compare-sc-copy.mjs "$env:USERPROFILE\origen.json" "$env:USERPROFILE\destino.json"
```

Los códigos de salida son 0 para coincidencia, 1 para diferencias y 2 para informe inválido o RLS deshabilitada. Los mínimos corresponden al inventario del 14 de diciembre. Verificar que los informes sean recientes, de proyectos distintos y que el origen esté sin escrituras. Si hubo bajas legítimas, revalidar los mínimos. La prueba no demuestra la integridad binaria de los archivos, la vigencia de contraseñas, el contenido de las funciones ni la configuración de los proveedores. Seguir [[13_Deploy_Infraestructura]].

## 2026-12-14 - Pruebas del lote de personal y gestión interna

1. Ejecutar `npm run lint` y `node --check` sobre `assets/js/people.js`, `assets/js/employee-photos.js`, `assets/js/employees.js`, `assets/js/platform.js` y `assets/js/treasury.js`. Ejecutar `npm run test:e2e -- --workers=2` con Edge instalado.
2. En PostgreSQL 17 descartable con esquemas auxiliares, roles de Supabase y migraciones, ejecutar `psql -X -v ON_ERROR_STOP=1 -f tests/sql/people.sql`. Repetir para `sc-control.sql`, `employees-platform.sql`, `treasury.sql`, `project-execution.sql` e `industries.sql`. Estas pruebas crean usuarios ficticios y revierten la transacción. El ensayo local excluye la programación de notificaciones por cron.
3. Desde el servidor local, abrir `/?sandbox=wine&view=settings&tab=staff`. Agregar cargo y puesto. En `/?sandbox=wine&view=employees` vincular una ficha a una cuenta libre, cargar una foto ficticia y comprobar el organigrama. Archivar una opción y comprobar que se conserva en la ficha y no se ofrece en nuevas altas. Confirmar independencia de `?sandbox=practice`.
4. En la demo general, registrar un parte en Proyectos, devolverlo con motivo, corregirlo y aprobarlo. Revisar el historial y el total. En Administración, registrar un gasto interno, filtrar moneda y proyecto y verificar el cambio al marcar pago. El neto proyectado excluye vencidos y registros sin fecha.
5. El alta de operador requiere autorización independiente. Solo en el entorno aprobado y con los dos UUID confirmados, un administrador puede ejecutar `psql -X -v ON_ERROR_STOP=1 -v sc_id=UUID_EMPRESA_SC -v operator_id=UUID_PROPIETARIO -f scripts/sql/authorize-sc-operator.sql`. Verificar que el operador ve SC Admin y que el propietario de otro espacio carece de ese acceso.

## 2026-12-14 - Verificar sesión y organigrama

- Ejecutar `npm run lint`, `node --check assets/js/employees.js`, `node --check assets/js/platform.js` y `npm run test:e2e -- --workers=2`.
- Para aislar la regresión usar `npm run test:e2e -- tests/session-employees.spec.js`. El servidor de pruebas local se inicia automáticamente en 127.0.0.1:4173.
- En una base descartable con roles y migraciones aplicados, ejecutar `psql -X -v ON_ERROR_STOP=1 -f tests/sql/employees-platform.sql`. Las pruebas requieren permisos para crear usuarios ficticios y terminan con rollback. Repetir con `industries.sql` y `project-execution.sql`.
- Abrir `/?sandbox=wine&view=employees`, cambiar la dependencia de una ficha, recargar y comparar con `/?sandbox=practice&view=employees`. Cada rubro usa su propia clave en el navegador.

## Piloto por rubros

- Ejecutar `npm run lint` y `npm run test:e2e -- --workers=2`. El archivo `tests/industries.spec.js` cubre combinaciones de perfiles, turnos, recepción, filtros, ventas, inventario, órdenes, permisos y reactivación.
- En una base desechable con el esquema aplicado, ejecutar `psql -v ON_ERROR_STOP=1 -f tests/sql/industries.sql`. Crea tres usuarios y dos empresas ficticias dentro de una transacción que se revierte. El usuario de laboratorio debe poder adoptar el rol `authenticated`.
- Para revisar manualmente en la PC, usar `python -m http.server 4173 --bind 127.0.0.1` y abrir `http://127.0.0.1:4173/?view=settings&tab=industry`. Entrar a la demo. Elegir oftalmología y probar recepción con datos ficticios o combinar estética y cosmética para probar una venta. Ver [[17_SaaS_por_rubros]].

La regresión de hitos y horas usa una base de ensayo con las migraciones aplicadas. Ejecutar `psql -v ON_ERROR_STOP=1 -f tests/sql/project-execution.sql` con la conexión local de prueba. Los datos ficticios se crean dentro de una transacción que termina con rollback. Para la interfaz, ejecutar `npm run test:e2e` con Edge instalado.

## Desarrollo

```bash
npm install
npm run serve
```

## Calidad

```bash
npm run check
npm run lint:html
npm run test:e2e
```

## Aprovisionamiento

En PowerShell, cargar variables sin imprimir secretos y ejecutar:

```powershell
npm run users:create
```

## Supabase

```bash
npx supabase functions deploy ai-agent --project-ref rcvzfzuisnactwepvcup
npx supabase functions deploy communications --project-ref rcvzfzuisnactwepvcup
npx supabase functions deploy chatgpt-oauth --project-ref rcvzfzuisnactwepvcup --no-verify-jwt
```

Configurar secrets desde el panel o CLI. Nunca incluir valores en este documento.

Variables de servidor requeridas para ChatGPT: `CHATGPT_CLIENT_ID`, `CHATGPT_REDIRECT_URI`, `CHATGPT_TOKEN_ENCRYPTION_KEY` y `ALLOWED_ORIGINS`. `CHATGPT_CLIENT_SECRET`, `CHATGPT_TOKEN_AUTH_METHOD` y `CHATGPT_AGENT_HOST_ID` dependen del registro aprobado. Correo requiere `RESEND_API_KEY`, `RESEND_FROM` y `RESEND_REPLY_TO`.

Después de una migración o despliegue, ejecutar Security Advisor y Performance Advisor desde Supabase y registrar cualquier excepción aceptada.

El job `sc-overdue-task-notifications` debe figurar activo en `cron.job` con la expresión `15 11 * * *`. La hora corresponde a las 08:15 de Argentina.
