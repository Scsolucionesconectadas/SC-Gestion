// Templates are suggestions. Changing them never mutates existing business records.
export const modules = {
  agenda: {title:'Agenda y reservas', icon:'calendar-clock', description:'Reservá un horario por recurso y controlá cruces.'},
  orders: {title:'Órdenes de trabajo', icon:'clipboard-list', description:'Seguí cada pedido desde la recepción hasta la entrega.'},
  stock: {title:'Inventario', icon:'package', description:'Controlá productos por referencia, lote y mínimo.'},
  sales: {title:'Ventas', icon:'shopping-bag', description:'Registrá una venta y descontá unidades del inventario.', requires:'stock'}
};

const profiles = [
  // Key, activity, suggested modules, example service, bookable resource, product detail, shortcut
  ['beauty','Centros de estética','agenda','Limpieza facial','Cabina o profesional','Tratamiento o insumo','clients'],
  ['cosmetics','Venta de productos de estética','stock sales','Asesoría de belleza','Asesor','Marca, tono y presentación','clients'],
  ['wine','Vinotecas','stock sales','Degustación','Mesa o sala','Bodega, cepa y añada','billing'],
  ['services','Gestión PyME y servicios','','Relevamiento inicial','Responsable','Presentación','projects'],
  ['office','Administración y facturación','','Revisión de comprobantes','Responsable','Referencia','billing'],
  ['appointments','Turnos y agenda','agenda','Atención al cliente','Profesional o sala','Insumo','clients'],
  ['health','Área médica y centros de salud','agenda','Turno de atención','Consultorio','Presentación','clients'],
  ['ophthalmology','Oftalmología','agenda','Control oftalmológico','Consultorio o sala de estudios','Insumo','clients'],
  ['practice','Consultorio médico independiente','agenda','Consulta particular','Profesional o consultorio','Insumo','clients'],
  ['dentistry','Odontología','agenda','Turno odontológico','Sillón o consultorio','Insumo','clients'],
  ['physio','Kinesiología y rehabilitación','agenda','Sesión programada','Gabinete','Insumo','clients'],
  ['psychology','Psicología','agenda','Sesión individual','Profesional','Referencia','clients'],
  ['nutrition','Nutrición','agenda','Consulta programada','Profesional','Presentación','clients'],
  ['hotels','Hotelería','agenda orders','Recepción de huéspedes','Sala o responsable','Tipo de insumo','tasks'],
  ['realty','Inmobiliarias','agenda','Visita a propiedad','Agente inmobiliario','Referencia','pipeline'],
  ['materials','Venta de materiales','stock sales orders','Preparar pedido','Vehículo','Medida y presentación','budgets'],
  ['food','Gastronomía','agenda orders stock sales','Reserva de mesa','Mesa','Presentación','billing'],
  ['education','Educación','agenda','Clase de apoyo','Aula','Edición','tasks'],
  ['tires','Gomerías','orders agenda stock sales','Cambio de cubiertas','Puesto','Rodado y medida','budgets'],
  ['survey','Agrimensura','orders agenda','Relevamiento de parcela','Cuadrilla','Equipo','projects'],
  ['logistics','Logística y transporte','orders agenda','Despacho de mercadería','Vehículo','Tipo de carga','tasks'],
  ['workshops','Talleres y servicios técnicos','orders stock agenda','Diagnóstico de equipo','Técnico','Marca y modelo','budgets'],
  ['accounting','Estudios contables','orders','Preparar documentación','Responsable','Referencia','documents'],
  ['construction','Constructoras y obras','orders stock','Inspección de obra','Cuadrilla','Medida','projects'],
  ['automation','Automatización industrial','orders stock','Puesta en marcha','Especialista','Marca y modelo','projects'],
  ['maintenance','Mantenimiento industrial','orders agenda stock','Mantenimiento preventivo','Técnico','Repuesto','tasks'],
  ['wholesale','Distribución mayorista','stock sales orders','Preparar despacho','Vehículo','Unidades por bulto','pipeline'],
  ['agro','Agro y contratistas','orders agenda stock','Trabajo en lote','Maquinaria','Presentación','projects'],
  ['cleaning','Servicios de limpieza','agenda orders stock','Limpieza de oficina','Equipo','Presentación','tasks'],
  ['installers','Instalaciones','orders agenda stock','Instalación a domicilio','Técnico','Modelo','budgets'],
  ['vet','Veterinarias','agenda stock sales','Control veterinario','Consultorio','Presentación','clients'],
  ['gym','Gimnasios','agenda','Entrenamiento personal','Entrenador','Talle','clients'],
  ['equipment','Alquiler de equipos','orders agenda','Retiro de equipo','Equipo','Modelo y serie','budgets'],
  ['legal','Estudios jurídicos','agenda','Reunión de seguimiento','Profesional','Referencia','documents'],
  ['architecture','Arquitectura','agenda orders','Visita de obra','Arquitecto','Material','projects'],
  ['marketing','Agencias de marketing','orders','Entrega de campaña','Equipo','Formato','projects'],
  ['software','Software y tecnología','orders','Implementación de sistema','Responsable','Versión','projects'],
  ['retail','Comercio minorista','stock sales','Retiro en tienda','Mostrador','Talle y color','billing'],
  ['manufacturing','Manufactura','orders stock','Producción de lote','Máquina','Especificación','projects'],
  ['rentals','Alquileres temporarios','agenda orders','Entrega de llaves','Unidad','Tipo de insumo','clients'],
  ['events','Eventos','agenda orders stock','Organización de evento','Salón','Presentación','budgets'],
  ['telecom','Telecomunicaciones','orders agenda stock','Instalación de servicio','Técnico','Modelo y serie','tasks']
];
export const industries = Object.fromEntries(profiles.map(([id,title,options,example,resource,variant,shortcut]) =>
  [id, {id,title,suggested:options.split(' ').filter(Boolean),example,resource,variant,shortcut}]));
export const moduleIds = Object.keys(modules);
export const healthSectors = ['health','ophthalmology','practice','dentistry','physio','psychology','nutrition'];

export function suggestions(sectors) {
  return [...new Set(sectors.flatMap(id => industries[id]?.suggested || []))];
}

export function templateFor(sectors, key) {
  return sectors.map(id => industries[id]).find(row => row?.suggested.includes(key)) ||
    industries[sectors[0]] || industries.services;
}

export function pilotProfile(organization_id) {
  return {organization_id,sectors:[],modules:[],included:moduleIds,revision:0};
}

export function recommend(profile, sectors) {
  const previous = suggestions(profile.sectors);
  const wanted = suggestions(sectors);
  // Preserve explicit extras and exclusions across changes of activity.
  const selected = new Set([...profile.modules.filter(key => !previous.includes(key)),
    ...wanted.filter(key => !previous.includes(key) || profile.modules.includes(key))]);
  if (selected.has('sales')) selected.add('stock');
  return moduleIds.filter(key => selected.has(key) && profile.included.includes(key) &&
    (!modules[key].requires || profile.included.includes(modules[key].requires)));
}

export function allowed(app,key,action='view') {
  const cfg = app.data.industry;
  if (!cfg || !moduleIds.includes(key) || cfg.organization_id!==app.activeOrganization?.id ||
      !cfg.modules.includes(key) || !cfg.included.includes(key) ||
      !app.hasPermission(key+'.view') || !app.hasPermission(key+'.'+action)) return false;
  if(app.mode==='demo'&&app.currentMembership.role!=='owner'){
    const grants=app.currentMembership.permission_overrides||{};
    if(!grants[key+'.view']||!grants[key+'.'+action])return false;
  }
  if (modules[key].requires && !allowed(app,modules[key].requires)) return false;
  return !['agenda','orders'].includes(key) || app.hasPermission('clients.view');
}
