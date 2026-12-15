# Simulación comercial de SC Gestión

Entrega local del bloque 15 · 14 de diciembre de 2026. Ver [[20_Plan_Maestro_SC]], [[17_SaaS_por_rubros]] y [[05_Pendientes]].

## Alcance y acceso

Desde SC Admin, abrir **Simulación comercial**. Queda fuera de las empresas de prueba locales abiertas con sandbox. Para usarla hay que entrar en la empresa interna como operador designado de SC. La pestaña **Empresas y planes** sigue administrando las cuentas reales. Los abonos vendidos por las empresas continúan en sus propios módulos.

El simulador lee el padrón de cuentas externas de SC. Cada cuenta tiene un historial de prueba por empresa operadora. Las escrituras se limitan a private.sc_saas_events. El sistema no crea clientes, facturas, accesos, pagos efectivos ni avisos de cobro. No hay tareas programadas ni proveedor de pagos.

## Circuito del operador

1. Elegir la fecha de ensayo y buscar la empresa. Solo pendientes filtra vencimientos de prueba, renovaciones vencidas y mora. Una fecha anterior al último movimiento muestra el corte histórico y bloquea escrituras. Los datos del padrón y la cantidad de usuarios son actuales.
2. Iniciar prueba entre 1 y 90 días. La sugerencia de 14 días es editable. Ingresar importe mensual en ARS o USD y cupo entre 1 y 100.000 que incluya al equipo activo. El plan debe cubrir las operaciones activas. Base cubre gestión, Servicios añade agenda y órdenes, Comercio incluye inventario y ventas e Integral cubre las cuatro operaciones. Las excepciones de módulos de gestión permanecen en la cuenta original.
3. La prueba vencida permite contratar sin débito automático. Contratar, renovar y recuperar requieren confirmar importe y moneda en cada ocasión. Esta confirmación es del operador de ensayo. Sigue pendiente el consentimiento verificable del titular para una contratación real.
4. Avanzar al vencimiento. Renovar por un mes o simular un rechazo y después un reintento. Si la fecha cae en un mes corto, se conserva el día de anclaje en la renovación siguiente. Un pago posterior al vencimiento abre el mes desde la recuperación. El simulador no acumula intereses ni cuotas retroactivas.
5. Registrar atención en minutos y costo horario. La baja inmediata requiere confirmación y deja el historial disponible. Una nueva prueba usa la misma moneda de la cuenta. Una empresa archivada queda en lectura.
6. El historial muestra los 50 últimos eventos hasta la fecha elegida. Exportar ensayo descarga todos los eventos del corte, paginados de 50 en 50, en JSON de una sola empresa. La portabilidad de los datos operativos y sus archivos privados se debe comprobar en un procedimiento independiente.

## Indicadores

- MRR del día suma las cuotas de contratos vigentes en la moneda seleccionada. Los cobros del mes suman las altas de pago, renovaciones y recuperaciones exitosas desde el primer día. Se excluyen rechazos. Un vencimiento sin pago deja de aportar MRR ese día.
- El costo de atención suma los minutos por tarifa horaria, divididos por 60 y redondeados a centavos por evento. Las monedas nunca se suman entre sí.
- Retención divide contratos vigentes al corte que conservan el ciclo de inicio de mes por los contratos vigentes al abrir el mes. Incluye a quienes vencen el día 1 en la base de apertura. Si no hay base, se muestra una raya. Una baja seguida de alta cuenta como otro ciclo.
- Activación calcula cuántas empresas con prueba contrataron en su último ciclo, aunque luego se hayan dado de baja. Bajas cuenta eventos de cierre del mes, incluso de prueba. Los recuentos abarcan ambas monedas.

## Evidencia y límites

- En PostgreSQL 17 aislado se aplicaron 68 migraciones con sustitutos de Auth, Storage y cron. Pasaron 29 archivos SQL. Dos conexiones concurrentes intentaron registrar la misma renovación de 55 USD. Solo una incrementó la revisión y el importe. Un reenvío idéntico con el mismo identificador devuelve la revisión original.
- Se conectó Playwright con PostgreSQL mediante un adaptador de prueba para las tres RPC, con sesión y directorio simulados. Vinoteca del Sur contrató por 35.000 ARS, entró en mora, recuperó el pago y registró 45 minutos a 8.000 ARS por hora. El costo fue 6.000 ARS. Estudio Norte sumó 55 USD por separado. La exportación posterior a la baja devolvió exactamente seis movimientos de la vinoteca.
- El recorrido HTML reúne siete capturas de esa prueba. Revisado en anchos de 320, 390, 768 y 1440 px. El formulario de la aplicación se probó también a 1024 px.
- Pendiente probar en ensayo con Supabase Auth y PostgREST, organizaciones independientes y sesiones revocadas, medir el costo de las consultas con volumen y confirmar la portabilidad completa. El precio, cupo y período de prueba se parametrizan por propuesta y no constituyen un tarifario aprobado. Sin contratación ni publicación real.
