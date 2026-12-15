# Errores y Soluciones

## 2026-12-14 - Bloque 14.5 a 14.7

**Síntoma** La conversión comercial contaba interesados sin venta. Además, cerca de medianoche UTC podía fallar la prueba de lotes vencidos.

**Causa** Se usaba el umbral de interés como numerador de cierres y la prueba construía fechas con el día UTC en lugar de la fecha de la caja.

**Solución aplicada** Ganadas sobre el total de cada grupo, con detalle de fichas. Fechas de prueba calculadas con el día de Buenos Aires.

**Cómo evitarlo** Probar interesados sin cierre y operaciones a ambos lados de medianoche. Ver assets/js/app.js, assets/js/commercial-report.js, tests/brand-access.spec.js y tests/sql/point-of-sale.sql.

## 2026-12-14 - Bloque 14.4

**Síntoma**
Cliente 360 podía omitir contactos cuando la propuesta se vinculaba a un cliente existente sin proyecto. Además, el nuevo filtro de presupuestos podía guardarse localmente pero el servidor no admitía su clave.

**Causa**
La oportunidad se buscaba por la ficha de origen o por un proyecto. La lista de campos de `save_pipeline_view` no contemplaba `sales`.

**Solución aplicada**
Recuperar las oportunidades mediante sus propuestas convertidas y validar el nuevo filtro con cinco valores admitidos. Mantener las vistas anteriores.

**Cómo evitarlo**
Probar la conversión sin proyecto y el guardado de vistas en la interfaz y en PostgreSQL.

**Archivos relacionados**
- `assets/js/customer360.js`, `assets/js/sales-history.js`, `tests/sales-history.spec.js`, `tests/sql/sales-history.sql`.

## 2026-12-14 - Bloque 14.2

**Síntoma**
La búsqueda por usuario no encontraba al responsable. La cabecera móvil superó el máximo de 60 px y en anchos de transición el buscador tapaba el título. Se había informado desplazamiento sobrante en formularios.

**Causa comprobada**
El filtro usaba solo el nombre y el selector de empresa agregaba una segunda fila a una cabecera de ancho restringido. Falta identificar cada formulario original que mostraba espacio sobrante.

**Solución aplicada**
Buscar por nombre y usuario. Compactar el perfil, adaptar el buscador al espacio y desplazar solo el cuerpo del diálogo de acciones. Se comprueba la posición del último botón al final del recorrido de Tareas.

**Prevención**
Mantener la altura máxima móvil y medir el desborde en los anchos de transición. Ver `tests/collaboration.spec.js` y `assets/css/collaboration.css`.

## 2026-12-14 - Bloque 14.1

**Síntoma**
Dos recorridos con sesión restaurada no podían abrir Configuración. En celular el botón del menú podía aparecer vacío.

**Causa**
El diálogo inicial bloqueaba el panel de fondo y una regla anterior ocultaba el único icono del botón móvil.

**Solución aplicada**
Se mantuvo el inicio directo salvo elección explícita en este equipo y se restauró el SVG en pantallas angostas.

**Cómo evitarlo**
Verificar el ingreso con preferencias vacías y con enlace directo, además de revisar teclado y móvil.

**Archivos relacionados**
- `assets/js/launcher.js`, `assets/css/workbench.css` y `tests/workbench.spec.js`.

## 2026-12-14 - Bloque 14

**Síntoma**

En la empresa de servicios, el informe de siete días devolvía cero propuestas enviadas después de marcar una como enviada en el editor.

**Causa**

`saveDemoProposal` reconstruía el encabezado sin `sent_at`. El filtro por fecha excluía ese registro.

**Solución aplicada**

La simulación local asigna la fecha al primer envío y la conserva al editar el mismo documento. Una versión nueva recibe su propia fecha. Los documentos antiguos sin fecha no se completan con fechas inventadas.

**Cómo evitarlo**

Ejecutar el piloto de SC desde la creación de la oportunidad y verificar el informe antes de aceptar. Mantener la lógica de fecha alineada con la función SQL de propuestas.

**Archivos relacionados**

`assets/js/quotes.js` y `tests/pilots.spec.js`.

## 2026-12-14 - Bloque 13

**Síntoma**
Al pasar de escritorio a móvil los gráficos de Reportes generaban desplazamiento horizontal. Una empresa de prueba de consultorio sin turnos mostraba un aviso de datos incompletos.

**Causa**
El panel del gráfico conservaba el ancho mínimo del lienzo. Las colecciones de operaciones de prueba se crean al registrar el primer movimiento.

**Solución aplicada**
Permitir que el panel se reduzca y acotar el lienzo. Para la simulación, tratar una colección de operaciones aún sin inicializar como vacía. Si faltan cobros o se recibe una respuesta incompleta del servidor se mantiene el aviso de error.

**Cómo evitarlo**
Probar cambios de ancho con el gráfico ya dibujado, consultorios vacíos y errores de sincronización.

**Archivos relacionados**
`assets/css/insights.css`, `assets/js/insight-data.js`, `tests/insights.spec.js` y `tests/context-help.spec.js`.

## 2026-12-14 - Cobertura simultánea y alta externa

**Síntoma** El calendario solo permitía controlar las fechas del solicitante. La ficha del cliente mostraba un error si todavía no existía una cuenta externa.

**Causa** Faltaba relacionar la ausencia con el reemplazo. La operación de habilitar acceso exigía que el correo ya estuviera confirmado y ocultaba el formulario al fallar.

**Solución aplicada** Validar y bloquear las dos fichas durante la reserva. Mantener el formulario disponible y distinguir la invitación de la habilitación de una cuenta existente.

**Cómo evitarlo** Repetir la prueba con dos sesiones, conflictos en fechas límite y alta por enlace revocado. En pruebas de Storage usar identificadores UUID válidos de versión 4 para ambas organizaciones.

En la demo, `saveDemo()` vuelve a dibujar Configuración. La confirmación de la regla de cobertura quedaba en el panel anterior. Se usa el aviso global de la aplicación y se prueba tanto el mensaje como la exigencia de reemplazo al aprobar.

**Archivos relacionados** `assets/js/people.js`, `assets/js/portal-access.js`, `tests/sql/people.sql` y `tests/sql/client-portal.sql`.

En la regresión de Cliente 360, agregar el historial dejó dos encabezados desplegables y dos acciones de envío. `tests/session-employees.spec.js` ahora abre el portal y habilita la cuenta por nombre accesible. Conserva las comprobaciones de permisos, contenido enviado y revocación. La consulta de consumo de abonos falló una vez en la primera suite y pasó dos repeticiones dirigidas sin tocar Administración.

## 2026-12-14 - Saldos, emisión de abonos y cierre del diálogo

**Síntoma** La suma de documentos incluía presupuestos, recibos y créditos como deuda. Durante las pruebas del bloque 11, un borrador seguía pendiente en la demo tras emitirlo y cerrar Abonos producía una excepción.

**Causa** Solo se evaluaba el estado del documento. El cambio de estado modificaba una copia calculada y el cierre global intentaba ocultar un elemento sin identificador.

**Solución aplicada** Unificar las reglas por tipo en SQL y JavaScript, separar el comprobante original de su resumen y reservar el cierre global para identificadores definidos.

**Cómo evitarlo** Repetir `tests/financials.spec.js`, `tests/contracts.spec.js`, `tests/support.spec.js` y `tests/sql/project-balances.sql`. Ver [[08_Base_de_Datos]].

## 2026-12-14 - Cruces de profesional y saldos parciales

La validación anterior se limitaba al nombre del recurso. Se añadió exclusión por profesional además del control de sala. La prueba comprueba salas distintas, horarios contiguos y un bloqueo por ausencia. La ayuda excluye los bloqueos al contar turnos sin confirmar.

La unicidad de `refund_of` permitía una única devolución. Se controla ahora el saldo de cada línea y medio de cobro con bloqueo del ticket. Una nota de crédito posterior al pago conserva el pago real y distingue el crédito a favor. Las pruebas de SQL y navegador comparan existencias y saldos finales.

## 2026-12-14 - Pipeline extenso y duplicados aparentes

Con muchas oportunidades en una etapa, el tablero alargaba el recorrido y los filtros demoraban el acceso en celular. Se limitó la altura por columna, se compactaron los controles y se añadió una alternativa en lista. Se conserva el texto si cambia la oportunidad durante un cierre.

La comparación de contactos podía confundir datos ausentes con coincidencias. `assets/js/commercial.js` omite claves vacías y fichas ya unificadas. `tests/commercial.spec.js` cubre estos casos, las seis vistas y el manejo de 64 oportunidades.

## 2026-12-14 - Agregar usuario no permitía crear cuentas

**Síntoma**

Al escribir un usuario previsto aparecía un error genérico. Desactivar el acceso en el alta tampoco se respetaba.

**Causa**

El formulario solo vinculaba perfiles existentes y forzaba `new_active`. Una ficha laboral con usuario previsto no crea un perfil de autenticación.

**Solución aplicada**

`assets/js/team-access.js` distingue la vinculación de la invitación y conserva el estado del acceso. Empleados y Equipo validan el mismo formato de usuario. En Empleados se distingue un usuario mal formado de un rol previsto sin seleccionar. Ambos casos se cubren en `tests/shared-management.spec.js`. El alta efectiva se hace al aceptar el enlace.

**Prevención**

Probar la invitación, el enlace revocado, el cambio de ficha, la falta de permisos y la vinculación inactiva con las pruebas de [[06_Comandos_Runbook]].

## 2026-12-14 - Tienda vacía y acciones fuera del módulo

**Síntoma**

En la prueba de ampliación del catálogo faltaban las tarjetas y el resumen. En la conversión todavía se ofrecía crear un proyecto aunque estuviera en pausa.

**Causa**

El renderizador conservaba una referencia a `needsSales` después de generalizar dependencias. La conversión suponía que Proyectos y Tareas siempre estaban disponibles.

**Solución aplicada**

Usar la dependencia del catálogo, comprobar los permisos de alta al abrir y al confirmar, y conservar la conversión del cliente por separado.

**Cómo evitarlo**

Ejecutar las pruebas de rubros, condiciones de venta y conversión con y sin los módulos. Verificar exportación y reactivación tras volver a entrar en la demo.

**Archivos relacionados**

- `assets/js/industry-settings.js`, `assets/js/conversion.js`, `tests/app-shell.spec.js` y `tests/context-help.spec.js`.

## 2026-12-14 - El prototipo no abría desde el enlace compartido

La copia inicial existía en una ruta local de Windows. El ERP no servía una URL para verla. Se añadió `/prototipo.html` en el mismo dominio, con recursos propios y una prueba por HTTP en `tests/prototipo.spec.js`. Comprobar el código HTTP y abrirlo sin sesión después de publicar.

## 2026-12-14 - Historial de planes y accesos de prueba

El primer ensayo de `module_preferences` falló en `plan history`. Al incorporar preferencias al disparador se habían omitido los campos del plan. Se preservaron `plan_code` e `included` junto a la revisión y se añadieron solo las preferencias tipadas. Reproducir `tests/sql/employees-platform.sql` y `tests/sql/module-preferences.sql` tras modificar el disparador.

En la vinoteca, Presupuestos volvía a mostrarse tras refrescar los datos. `quotes.js` concedía visibilidad por el solo hecho de estar en modo demo. Ahora consulta los permisos de la sesión. `tests/module-store.spec.js` cubre el menú y el enlace directo.

## 2026-12-14 - La prueba de Empleados se detuvo al comprobar la sesión

**Síntoma**

Playwright agotó 30 segundos al esperar el catálogo. La traza indicó `ERR_NO_BUFFER_SPACE` al pedir `employee-photos.js` en 127.0.0.1. El módulo principal quedó sin inicializar. Dos repeticiones aisladas pasaron.

**Solución aplicada**

`scripts/serve-tests.py` usa HTTP/1.1 y un tiempo de espera de 10 segundos para reutilizar conexiones durante las pruebas paralelas. Se verificó la descarga de la página y dos módulos por un único socket, las longitudes de respuesta y la denegación de acceso a `/docs/`.

**Cómo evitarlo**

Ante una espera en el inicio, revisar primero descargas fallidas en la traza y repetir la suite completa. No aumentar el plazo de la prueba para ocultar una carga incompleta.

## 2026-12-14 - Alta de empresas fuera de SC

**Síntoma**
La acción de crear empresas podía quedar disponible para propietarios de otros espacios.

**Causa**
El flujo anterior mezclaba la propiedad de una organización con la autorización para operar la plataforma.

**Solución aplicada**
El alta normal y la guiada pasan por la comprobación de operador de SC. La interfaz consulta el resultado del servidor. El cambio está validado localmente y pendiente de publicación.

**Cómo evitarlo**
Probar las dos vías de alta, la actualización directa, la suspensión, la revocación y la reactivación de usuarios con cupo.

**Archivos relacionados**
`20261214043000_sc_central_governance.sql` y `tests/sql/sc-control.sql`.

## 2026-12-14 - Pantalla de ingreso intermitente y regreso a Inicio

**Síntoma**
Al recargar se veía el acceso y se perdía el módulo abierto.

**Causa**
El HTML exponía el formulario antes de consultar la sesión. Los cambios de módulo no actualizaban la dirección.

**Solución aplicada**
Ingreso y panel comienzan ocultos. Se muestra un estado de comprobación hasta resolver la sesión, el segundo factor y el destino permitido. El módulo y la pestaña quedan en los parámetros `view` y `tab`.

**Cómo evitarlo**
`tests/session-employees.spec.js` retiene la resolución de una sesión simulada y registra los fotogramas de ingreso e Inicio durante la restauración. La prueba también cubre desconexión, errores y restricciones.

**Archivos relacionados**
`index.html`, `assets/js/app.js`, `assets/js/workspace.js` y `assets/css/platform.css`.

## 2026-12-14 - Fallos intermitentes de pruebas en paralelo

Las trazas mostraron `ERR_CONNECTION_REFUSED` al cargar módulos locales. El servidor de Python admitía cinco conexiones en espera. `scripts/serve-tests.py` amplía la cola a 128 y sirve archivos de la aplicación por loopback. `playwright.config.js` limita a dos procesos simultáneos.

## 2026-12-13 - Encabezado y controles de la agenda

**Síntoma**
En Operación el encabezado podía quedar fuera de la vista al entrar desde Configuración. Cancelar turno perdía contraste en tema oscuro y el control de fecha podía quedar corto en una notebook.

**Causa**
El cambio de sección conservaba la posición vertical, el botón usaba un fondo nativo y la fecha compartía el ancho disponible con los minutos.

**Solución aplicada**
La entrada a Operación restablece la posición superior. El botón usa un fondo del tema y los minutos pasan a la fila siguiente si falta ancho para la fecha.

**Cómo evitarlo**
Comprobar la navegación con el formulario ya desplazado y revisar 320, 1120 y 1280 px en claro y oscuro. Archivos relacionados en `assets/js/app.js`, `assets/js/operations.js` y `assets/css/operations.css`.

## 2026-12-01 - Conversión de una propuesta con tareas

La prueba con el rol `authenticated` encontró que la conversión no podía bloquear ni actualizar la propuesta después de restringir su edición al constructor. El punto de entrada ahora comprueba permisos y empresa y ejecuta la transacción existente con permisos acotados al procedimiento. La tabla sigue protegida frente a escrituras directas.

La notificación de asignación también fallaba porque `ON CONFLICT (dedupe_key)` no reconocía el índice único parcial. La migración de hitos lo reemplaza por un índice único que admite múltiples valores nulos. La regresión convierte una propuesta, crea una tarea, verifica una notificación y vuelve a convertir sin duplicar el trabajo.

## 2026-12-01 - Saldo pendiente con pagos parciales

Un comprobante de 320.000 ARS seguía mostrando el importe completo en el indicador después de cobrar 160.000 ARS. El tablero y la vista SQL sumaban importes nominales; Cliente 360° también incluía borradores. La revisión local calcula el saldo exigible por comprobante y moneda, y cubre los pagos parciales y el cierre en la suite. Los registros simultáneos se serializan en el comprobante.

## 2026-10-01 - Recuperación nativa apuntaba a correos internos

**Síntoma:** `resetPasswordForEmail` aceptaba la solicitud, pero el enlace se enviaría a direcciones `usuario@crm.sc.local` sin una casilla real.

**Causa:** el login por nombre de usuario se implementó derivando un email técnico para Supabase Auth, separado del correo profesional del perfil.

**Solución aplicada:** reemplazar el envío desde el navegador por `account-recovery`. La Edge Function busca la identidad con privilegios de servidor, genera el enlace sin enviarlo y lo entrega mediante Resend al correo real de `profiles.email`, con respuesta genérica y rate limiting.

**Cómo evitarlo:** distinguir siempre identidad técnica y canal de recuperación; no considerar terminado un flujo de email solo porque el proveedor acepta una dirección sintética.

**Archivos relacionados:** `assets/js/app.js`, `supabase/functions/account-recovery/index.ts`, `supabase/migrations/20261001163024_password_recovery_rate_limit.sql`.

## 2026-09-28 - Migración de vistas

**Síntoma:** PostgreSQL rechazó `create or replace view` por cambio de columnas.

**Causa:** una vista existente no puede cambiar su firma mediante reemplazo directo.

**Solución aplicada:** eliminar y recrear las vistas dentro de la migración.

**Cómo evitarlo:** usar `drop view if exists` cuando cambie nombre, orden o tipo de columnas.

## 2026-09-28 - Login y aplicación apilados

**Síntoma:** la captura completa mostraba login y panel simultáneamente.

**Causa:** reglas de `display` del autor anulaban el atributo `hidden`.

**Solución aplicada:** regla global `[hidden]{display:none!important}` y aserción Playwright.

**Cómo evitarlo:** verificar capturas completas además de visibilidad de componentes aislados.

## 2026-09-28 - GitHub Pages no disponible para repositorio privado

**Síntoma:** la API de Pages respondió `422` al intentar publicar `SC-Gestion`.

**Causa:** el plan actual de la cuenta no permite GitHub Pages desde este repositorio privado.

**Solución aplicada inicialmente:** se mantuvo el repositorio privado y no se expuso el código interno.

**Estado posterior:** se aprobó la publicación del frontend, el repositorio pasó a público y GitHub Pages quedó activo con dominio propio y HTTPS. Los datos continúan protegidos por Auth y RLS.

## 2026-09-28 - Alta pública rechazada para emails internos

**Síntoma:** el endpoint público de registro rechazó las cuentas con dominio `crm.sc.local` e intentó enviar confirmaciones por email.

**Causa:** la confirmación de email está activa y las cuentas internas no utilizan casillas de correo entregables.

**Solución aplicada:** se realizó un aprovisionamiento administrativo transaccional compatible con el esquema Auth instalado, creando también identidades, perfiles y membresías. Una incompatibilidad inicial con la columna generada `auth.identities.email` produjo rollback completo y se corrigió antes del alta definitiva.

**Cómo evitarlo:** usar `scripts/create-users.mjs` con una `service_role` disponible solo en un entorno administrativo, nunca desde el navegador, y validar el esquema Auth antes de cualquier importación excepcional.

## 2026-09-29 - Cancelar no cerraba formularios dinámicos

**Síntoma:** el botón `Cancelar` se veía correctamente, pero no cerraba algunos modales creados después de cargar la página.

**Causa:** los listeners se asignaban solo a los botones existentes durante la inicialización.

**Solución aplicada:** se centralizó el cierre con delegación de eventos desde el contenedor estable de la aplicación y se agregó cobertura E2E.

**Cómo evitarlo:** enlazar por delegación los controles que se generan mediante `innerHTML` o volver a inicializarlos explícitamente.

## 2026-09-29 - Cambio de contraseña ya realizado seguía bloqueando

**Síntoma:** `mbetancourt` había actualizado la contraseña de Auth, pero el portal volvía a mostrar el diálogo obligatorio.

**Causa:** `profiles.must_change_password` seguía en `true`; cambiar Auth y actualizar el perfil son operaciones separadas.

**Solución aplicada:** se corrigió el indicador del perfil y la actualización ahora exige devolver exactamente una fila, evitando mostrar éxito si RLS impide persistir el cambio.

**Cómo evitarlo:** tratar Auth y el indicador del perfil como una operación compuesta y verificar la respuesta de ambas actualizaciones.

## 2026-09-29 - Políticas de lectura duplicadas en plantillas

**Síntoma:** Performance Advisor informó dos políticas permisivas para `SELECT` sobre `email_templates`.

**Causa:** una política `FOR ALL` se superponía con la política específica de lectura.

**Solución aplicada:** reemplazar `FOR ALL` por políticas separadas para `INSERT`, `UPDATE` y `DELETE`, conservando una única política de lectura.

**Cómo evitarlo:** preferir políticas por operación cuando lectura y escritura requieren capacidades diferentes.

**Archivos relacionados:** `supabase/migrations/20260929143500_collaboration_performance.sql`.

## 2026-09-29 - Identificador temporal en comentarios

**Síntoma:** el modo demo necesitaba un ID local, pero el insert remoto podía incluir un valor `undefined`.

**Causa:** se reutilizaba el mismo objeto para estado local y persistencia.

**Solución aplicada:** separar explícitamente el payload remoto y dejar que PostgreSQL genere el UUID.

**Cómo evitarlo:** construir payloads de persistencia sin propiedades auxiliares ni valores indefinidos.

## 2026-09-29 - Avatares huérfanos tras una actualización fallida

**Síntoma:** una imagen podía subirse a Storage y quedar sin referencia si luego fallaba la actualización del perfil o la membresía.

**Causa:** la carga del archivo y la persistencia de datos son operaciones separadas.

**Solución aplicada:** conservar la ruta recién subida, eliminarla ante error y borrar el avatar reemplazado únicamente después de confirmar la actualización.

**Cómo evitarlo:** implementar compensación explícita cuando Storage y base de datos no comparten una transacción.

## 2026-09-29 - Agente mostraba un error genérico non-2xx

**Síntoma:** al buscar oportunidades, la interfaz mostraba `Edge Function returned a non-2xx status code` sin explicar cómo resolverlo.

**Causa:** `OPENAI_API_KEY` no estaba configurada en Supabase Secrets. La función devolvía `503` antes de registrar una fila en `agent_runs` y el cliente descartaba el cuerpo JSON de la respuesta.

**Solución aplicada en esa versión:** la Edge Function devolvió códigos y mensajes públicos seguros y el cliente comenzó a leer el cuerpo de `FunctionsHttpError`. La autenticación por clave quedó reemplazada luego por OAuth de ChatGPT.

**Cómo evitarlo actualmente:** verificar la cuenta ChatGPT, su sesión y catálogo de modelos desde Integraciones; no volver a solicitar claves API manuales para este flujo.

**Archivos relacionados:** `supabase/functions/ai-agent/index.ts`, `assets/js/agents.js`, `assets/js/workspace.js`.

## 2026-09-29 - Agent Studio cortaba las acciones inferiores

**Síntoma:** en pantallas de poca altura, el pie del formulario quedaba debajo del límite visual del modal.

**Causa:** el cuerpo usaba una altura calculada rígida que no coincidía siempre con la altura real de la cabecera.

**Solución aplicada:** el modal ahora es una columna flexible; el layout ocupa el espacio restante, el editor desplaza su contenido y las acciones permanecen visibles en el borde inferior.

**Cómo evitarlo:** usar `flex: 1` y `min-height: 0` para regiones desplazables dentro de diálogos, y probar también resoluciones con poca altura.

## 2026-09-29 - Integración de IA no coincidía con el acceso disponible

**Síntoma:** la interfaz pedía una `OPENAI_API_KEY`, pero SC necesita autorizar una cuenta normal de ChatGPT y usar su plan.

**Causa:** la primera implementación estaba diseñada para la API de plataforma y no para el programa Sign in with ChatGPT.

**Solución aplicada:** se sustituyó por OAuth/OIDC oficial con PKCE, conexión por empresa, tokens cifrados en servidor y ejecución por streaming. La interfaz ya no solicita ni documenta claves API.

**Cómo evitarlo:** confirmar el producto de autenticación y facturación antes de implementar una integración de IA; no confundir una suscripción de ChatGPT con una credencial estándar de API.

**Archivos relacionados:** `supabase/functions/chatgpt-oauth/index.ts`, `supabase/functions/ai-agent/index.ts`, `assets/js/workspace.js`, `assets/js/agents.js`.

## 2026-09-29 - Scrollbar vertical en pestañas de Configuración

**Síntoma:** junto a las pestañas aparecía una barra vertical pequeña aunque el contenido cabía en altura.

**Causa:** `overflow-x: auto` permitía que el navegador resolviera el eje vertical como desplazable alrededor del indicador activo.

**Solución aplicada:** en escritorio se usa `overflow: clip`; en pantallas pequeñas se habilita solo el desplazamiento horizontal y se recorta el eje vertical. El scrollbar del menú lateral también queda oculto sin impedir rueda, teclado o gesto táctil.

**Cómo evitarlo:** declarar ambos ejes en barras de pestañas responsivas y probar su `scrollHeight` en Playwright.

**Archivos relacionados:** `assets/css/app.css`, `tests/app-shell.spec.js`.

## 2026-09-30 - El constructor de presupuestos no abría

**Síntoma:** al pulsar Nuevo presupuesto el modal permanecía oculto y la consola informaba `dayjs is not defined`.

**Causa:** `assets/js/quotes.js` utilizaba fechas y numeración anual mediante Day.js sin importar el módulo.

**Solución aplicada:** importar la misma versión fijada de Day.js usada por la aplicación y agregar el archivo al chequeo de sintaxis y al recorrido E2E.

**Cómo evitarlo:** ejecutar la interacción completa en navegador, capturar `pageerror` y mantener cada módulo ES con dependencias explícitas.

**Archivos relacionados:** `assets/js/quotes.js`, `package.json`, `tests/app-shell.spec.js`.
# Errores y Soluciones

## 2026-10-01 - Desborde horizontal en el editor móvil de etapas

**Síntoma:**
Configuración medía 672 px dentro de un viewport de 390 px aunque las filas visibles parecían ajustadas.

**Causa:**
La regla general de inputs del editor sobrescribía el ancho de 1 px usado para ocultar los checkbox accesibles de los toggles. Cada checkbox invisible crecía al 100% y extendía el documento.

**Solución aplicada:**
Se limitó el estilo de ancho, borde y foco a `input:not([type="checkbox"])`, preservando la implementación del toggle.

**Cómo evitarlo:**
Excluir controles ocultos al crear reglas globales para inputs y mantener una prueba de `scrollWidth` en viewport móvil.

**Archivos relacionados:**
- `assets/css/app.css`
- `tests/app-shell.spec.js`
