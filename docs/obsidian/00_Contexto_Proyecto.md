# Contexto del Proyecto

## Objetivo

SC Gestión es el portal interno multiempresa de Soluciones Conectadas. Centraliza CRM, clientes, proyectos, tareas, documentos privados, administración no fiscal, reportes y agentes IA.

## Estado actual

Soluciones Conectadas utiliza SC Gestión para su operación comercial y de servicios. Reservar empresas diferentes para demostraciones. El 13 de diciembre se actualizaron las migraciones de cobros, recuperación, ejecución y rubros en Supabase. Ver [[13_Deploy_Infraestructura]] para el estado de la publicación y los servicios pendientes.

El piloto local incorpora [[17_SaaS_por_rubros]] con 42 perfiles combinables, agenda, órdenes, inventario y ventas internas. Configuración → Rubros y módulos permite al propietario revisar cambios antes de activarlos por empresa. Los 4 módulos empiezan apagados. Se mantiene la distinción entre piloto local, ERP publicado y apertura futura de SaaS a terceros.

La versión local lleva las horas presupuestadas a la ficha del proyecto al convertir una propuesta aceptada. Desde esa ficha se planifican y aceptan hitos y se registran partes de trabajo. La validación de esta entrega en el entorno publicado continúa pendiente. Ver [[16_Plan_Operativo_SC]].

El plan de entregas desde el 1 de diciembre está en [[16_Plan_Operativo_SC]]. La copia local incorpora saldos netos por moneda, verificación del correo de recuperación y ficha de proyecto. La publicación y la prueba de correo real siguen pendientes.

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
