# Contexto del Proyecto

## Objetivo

SC Gestión es el portal interno multiempresa de Soluciones Conectadas. Centraliza CRM, clientes, proyectos, tareas, documentos privados, administración no fiscal, reportes y agentes IA.

## Estado actual

- 2026-12-14 · [[26_Simulacion_comercial_SC]] está disponible localmente en SC Admin. Pruebas por empresa, contratación y renovación simuladas, cupos, mora, baja, historial e indicadores separados por moneda. Sin cargos reales. Antes de publicar, completar [[05_Pendientes]].

- 2026-12-14 · Bloque 14 completo en desarrollo local. [[25_Cierre_del_bloque_14]] resume operación, comprobantes, legajos, revisión de archivos, permisos por empresa, marca por canal y trazabilidad de indicadores. Próximo paso de validación en [[05_Pendientes]]. Sin despliegue.

- 2026-12-14 · Bloque 14.4 local. [[24_Historial_comercial]] reúne contactos, versiones, CRM, archivos privados, correos y filtros comerciales. Verificaciones locales con dos marcas y monedas. Pendientes Storage, permisos en sesiones reales y entrega de correo en ensayo.

- 2026-12-14 · Bloque 14.3 local. [[23_Servicio_y_entregas]] reúne reglas por empresa, notas privadas y archivos en proyectos, órdenes y tickets, carga semanal, parte en PDF y publicación de respuestas en el portal por confirmación. Pendientes la migración remota y el ensayo de dos empresas. Siguiente bloque 14.4, comercial.

Entrega local 14.2. [[22_Colaboracion_y_marca]] describe edición y archivos en Tareas y Proyectos, menciones, selector de empresa bajo el perfil, preferencias visuales y próximos módulos. Sigue pendiente la validación con Storage y cuentas de ensayo antes de publicar.

- 14.1 en local. Menú personal opcional, marca por empresa en la web y PDF, notas en la tienda y páginas de proyecto. [[21_Revision_de_experiencia]] reúne la revisión ilustrada y las pruebas de aceptación de los 26 destinos. Continúan los pilotos de [[20_Plan_Maestro_SC]] antes del bloque 15.
- 2026-12-14 · Bloque 14 en local. Siete empresas de prueba con guías por actividad. Desde una ficha de proyecto, turno finalizado u orden entregada se puede preparar un comprobante interno. El piloto local de SC cubre oportunidad, presupuesto, conversión y cobros. Ver [[19_Navegacion_y_modulos]] para recorridos y [[20_Plan_Maestro_SC]] para el ensayo multiempresa pendiente.
- 2026-12-14 · Bloque 13 implementado en local. Ayuda y Reportes comparten nueve consultas autorizadas. Los propietarios pueden simular y guardar una regla visual por empresa e informe. Faltan el piloto en PostgREST y la publicación. Continuar con [[20_Plan_Maestro_SC]], [[05_Pendientes]] y [[13_Deploy_Infraestructura]].
- 2026-12-14 · Bloque 12.2. El propietario puede exigir reemplazo al aprobar ausencias y gestionar invitaciones desde Equipo o Clientes. El portal filtra registros y muestra el saldo interno por documento. La activación externa nunca crea una membresía. El piloto con correo y cuentas reales queda en [[05_Pendientes]].

- 2026-12-14 · Bloque 11. Ver rentabilidad compara la versión aceptada, tarifas, horas y gastos con la facturación interna. Administración incorpora recibos por cobro, alertas de renovación y consumo por abono. Ejemplo aislado en `?sandbox=services&view=projects`. Ver [[19_Navegacion_y_modulos]] y [[20_Plan_Maestro_SC]].
- 2026-12-14 · Bloque 10. Agenda y bloqueos por profesional o recurso, órdenes con aprobación opcional en el portal, responsables de depósito, devoluciones parciales y notas de crédito internas para compras. Revisar [[20_Plan_Maestro_SC]], [[08_Base_de_Datos]] y [[13_Deploy_Infraestructura]] antes del piloto con dos empresas.
- 2026-12-14 · El bloque 9 integra las seis vistas comerciales. Pipeline guarda filtros y formato por persona y empresa, con pronóstico por moneda. Seguimientos guarda el resultado y la agenda juntos. Presupuestos compara versiones y prepara correo vinculado. Ver [[19_Navegacion_y_modulos]] y [[20_Plan_Maestro_SC]] para el piloto y el bloque 10.
- 2026-12-14 · 8.2.2 agrega sugerencias de inicio, explicaciones de acceso y consultas con resultados por empresa. Equipo permite completar la ficha prevista mediante invitación de un uso o vincular una cuenta existente. El alta comercial sigue pendiente del correo que cargará el propietario. Ver [[09_API_y_Webhooks]] y [[20_Plan_Maestro_SC]].

- 2026-12-14 · Personas admite dirección compartida, guardado de un usuario y rol previstos sin acceso, e historial de ambos cambios. La propiedad de la empresa y SC Admin siguen separados. Ver [[20_Plan_Maestro_SC]], [[08_Base_de_Datos]] y [[05_Pendientes]].

**Bloques 7 y 8, primera entrega.** El orden vigente se consulta en [[20_Plan_Maestro_SC]]. La tienda incluye seis opciones operativas, once de gestión y Clientes compartido. Aplicaciones, Mi día y Favoritos conviven con la navegación lateral. Cómo funciona muestra recorridos por rubro y Ayuda permite consultar cantidades de registros autorizados. El bloque 8.2.1 agrega preferencias de inicio y favoritos por usuario y empresa. La asistencia conversacional queda pendiente. Ver [[19_Navegacion_y_modulos]].

**14 de diciembre de 2026**. Empleados incluye vínculos con usuarios, fotos privadas, departamentos, jornadas, historial y ausencias. Proyectos permite revisar horas y estimar márgenes con tarifas históricas. Compras integra proveedores, aprobación por monto, recepciones y cuentas por pagar con Tesorería. Inventario incluye posiciones por depósito, alertas de lotes, conteos, traslados y reposición. Punto de venta integra turnos de caja, catálogo con fotos, cobros combinados, tickets internos y devoluciones completas en empresas con Inventario y Ventas. Administración incluye abonos y renovaciones. Mesa de ayuda vincula tickets, proyectos y horas de abono en Cliente 360°. El portal de clientes permite compartir secciones de consulta desde Cliente 360° con cuentas externas confirmadas. Ver [[06_Comandos_Runbook]]. SC Admin cuenta con un operador designado en la empresa de origen para altas, planes, cupos y suspensiones. El traslado a SC-Gestion queda pendiente de acceso administrativo al origen para obtener un respaldo completo y transferir Storage. La recuperación de contraseña sigue pospuesta. Ver [[06_Comandos_Runbook]], [[13_Deploy_Infraestructura]] y [[16_Plan_Operativo_SC]].

Soluciones Conectadas utiliza SC Gestión para su operación comercial y de servicios. Reservar empresas diferentes para demostraciones. El 13 de diciembre se actualizaron las migraciones de cobros, recuperación, ejecución y rubros en Supabase. Ver [[13_Deploy_Infraestructura]] para el estado de la publicación y los servicios pendientes.

El ERP incluye [[17_SaaS_por_rubros]] con 42 perfiles combinables, agenda, órdenes, inventario y ventas internas. Los cuatro módulos empiezan apagados. Desde Configuración → Rubros y módulos el propietario revisa los cambios por empresa. Las pruebas de consultorio, estética y vinoteca usan espacios locales separados.

La ficha de proyecto recibe las horas presupuestadas al convertir una propuesta aceptada. Permite planificar y aceptar hitos y registrar partes de trabajo. Falta verificar un proyecto histórico en un entorno de prueba conectado. Ver [[16_Plan_Operativo_SC]].

El 14 de diciembre se incorporaron Empleados y el organigrama por empresa, la restauración del módulo al recargar, el alta guiada y SC Admin. Equipo sigue a cargo de accesos y permisos. Ver [[08_Base_de_Datos]], [[10_UI_UX_Diseno]] y [[13_Deploy_Infraestructura]]. El envío de recuperación sigue pendiente de configuración.

- Esquema multiempresa aplicado al proyecto Supabase `sc-crm-comercial`.
- Frontend y demo local implementados.
- RLS, roles, permisos granulares por empresa, Storage privado y auditoría implementados.
- Empresa y tres usuarios iniciales aprovisionados y validados contra Auth y RLS; `mbetancourt` y `orojas` completaron el cambio inicial, mientras `areyes` todavía lo mantiene pendiente.
- Perfiles profesionales, fotos privadas y administración del equipo por el propietario implementados.
- Sidebar responsive, formularios y modales actualizados y cubiertos por Playwright.
- Colaboración de tareas con checklist, subtareas, comentarios y seguidores; notificaciones, comunicaciones por email, PDF internos y preferencias personales implementados.
- Avisos diarios de tareas vencidas programados a las 08:15 de Argentina mediante `pg_cron`.
- Agent Studio implementado con borradores, versiones publicadas y modelos de la cuenta de ChatGPT conectada por empresa.
- Flujo OAuth de ChatGPT preparado con PKCE, tokens cifrados en servidor, renovación, cambio de cuenta y desconexión. La solicitud comercial fue recibida por OpenAI y la prueba real espera su habilitación y `client_id`.
- CRM provisorio migrado desde Google Sheets: 65 oportunidades y 65 interacciones vinculadas, sin duplicados ni relaciones huérfanas.
- Constructor de presupuestos detallados y propuestas conceptuales implementado con alcance, módulos, conceptos, costos internos, márgenes, impuestos, aprobación, versiones y PDF para clientes.
- Las propuestas conceptuales admiten portada, resumen ejecutivo, objetivo, tres niveles de presentación de precios y PDF SC con metadatos, inversión, próximos pasos, pie estable y marca de agua.
- Los importes se recalculan en PostgreSQL y los presupuestos cerrados solo pueden continuar mediante una nueva versión.
- Pipeline comercial con búsqueda, filtros por responsable, rubro, seguimiento, probabilidad, moneda y resultado; valor abierto y ponderado, antigüedad por etapa, historial, motivo de pérdida obligatorio y scroll interno para volúmenes altos.
- Conversión asistida de propuestas aceptadas a cliente, proyecto y tareas iniciales, con revisión de posibles duplicados y confirmación humana.
- Cliente 360° implementado con actividad relacionada, proyectos, tareas, documentos, comprobantes, cobros y comunicaciones en una ficha responsive.
- Pipeline con vistas personales por usuario y empresa, incluida una vista predeterminada opcional.
- Etapas del pipeline configurables por empresa: el propietario puede renombrar, ordenar, colorear, ajustar probabilidades y sumar etapas abiertas sin romper historial ni automatizaciones.
- Centro de seguridad de cuenta con contraseña reforzada, enrolamiento y desafío MFA TOTP, cierre de otras sesiones y recuperación preparada mediante una Edge Function pública con respuesta no enumerable y límite de frecuencia.
- Unificación asistida de clientes disponible para propietarios: conserva el registro origen inactivo, traslada relaciones operativas y deja trazabilidad.
- El propietario configura por empresa la densidad del pipeline y los valores iniciales de presupuestos: prefijo, vigencia, impuestos, margen, plazo y condición de pago.
- Frontend publicado en GitHub Pages con dominio `https://erp.scsolucionesconectadas.com.ar/`, HTTPS obligatorio y frontend público protegido por Auth y RLS.

## Stack técnico

- Frontend: HTML, CSS y JavaScript ES modules.
- Backend: Supabase Auth, Edge Functions y Realtime.
- Base de datos: PostgreSQL con RLS.
- Archivos: Supabase Storage privado.
- IA: plan de ChatGPT mediante OAuth oficial y Responses API desde Edge Functions.
- Calidad: Playwright y HTML Validate.

## Cómo ejecutar

```bash
npm install
npm run serve
```

## Pendientes importantes

- [ ] Confirmar que `areyes` reemplazó su contraseña temporal.
- [ ] Validar separación con dos empresas y usuarios reales.
- [ ] Cargar `RECOVERY_HASH_SECRET`, configurar Resend y reemplazar los correos internos de los perfiles para habilitar la recuperación productiva.
- [ ] Configurar y verificar Resend con un dominio remitente validado.
- [ ] Esperar la respuesta de OpenAI a la solicitud de Sign in with ChatGPT prevista para el cuarto trimestre; luego cargar el `client_id`, los secretos y ejecutar una prueba controlada.
- [ ] Activar protección contra contraseñas filtradas y enrolar MFA en las cuentas propietarias.
- [ ] Completar datos identificatorios de SC cuando existan formalmente.
- [ ] Validar el primer presupuesto o propuesta conceptual real y ejecutar una conversión controlada con un usuario autenticado.

## Notas relacionadas

- [[01_Arquitectura]]
- [[02_Decisiones_Tecnicas]]
- [[05_Pendientes]]
- [[13_Deploy_Infraestructura]]
