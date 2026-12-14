# Comandos y Runbook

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
