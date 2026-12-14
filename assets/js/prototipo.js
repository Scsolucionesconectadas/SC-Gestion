import {workflow,showWorkflow} from './workflow-guide.js?v=20261214k';
const rows=[
  ["crm","Oportunidades","Comercial","inbox","Bandeja de oportunidades","Nueva oportunidad","Hoy,Cartera,Sin asignar","Origen, responsable inicial y campos obligatorios","Ficha lateral, control de duplicados y siguiente acción al guardar","Calificar consulta web"],
  ["pipeline","Pipeline","Comercial","board","Tablero por etapa","Mover oportunidad","Tablero,Lista,Pronóstico","Etapas, probabilidad y días sin actividad","Columnas con altura limitada, mover con teclado, registrar motivo de pérdida y recuperar filtros","Revisar propuesta pendiente"],
  ["follow","Seguimientos","Comercial","clock","Agenda de contactos","Agendar contacto","Vencidos,Hoy,Próximos","Canales, prioridades y plazos de aviso","Reprogramar desde la fila y registrar resultado sin perder el contexto","Retomar conversación"],
  ["quotes","Presupuestos","Comercial","doc","Propuestas por estado","Crear presupuesto","Borradores,Enviados,Aceptados","Plantillas por concepto, validez, moneda y topes","Comparar versiones, revisar costos y abrir el proyecto desde una propuesta aceptada","Revisar cotización"],
  ["clients","Clientes","Comercial","user","Directorio y ficha 360°","Nuevo contacto","Directorio,Actividad,Documentos","Tipos de contacto, etiquetas y datos mínimos","Mostrar próximos pasos, detectar duplicados y vincular proyectos y cobros con permisos","Completar ficha de contacto"],
  ["mail","Comunicaciones","Comercial","mail","Bandeja de mensajes","Redactar borrador","Borradores,Enviados,Incidencias","Remitentes autorizados, firmas y plantillas","Vista previa, historial por contacto y reintentos controlados sin duplicar envíos","Revisar borrador de bienvenida"],
  ["projects","Proyectos","Trabajo","layers","Cartera por avance","Crear proyecto","Cartera,Hitos,Horas","Etapas, tarifas y responsables de aprobación","Mostrar bloqueos, margen previsto y desvíos de horas junto al hito afectado","Aceptar hito de entrega"],
  ["tasks","Tareas","Trabajo","check","Mis tareas de hoy","Crear tarea","Hoy,Tablero,Calendario","Prioridades, estados, recurrencias y avisos","Subtareas, dependencias y delegación con historial de comentarios","Resolver tarea asignada"],
  ["support","Mesa de ayuda","Trabajo","chat","Tickets por vencimiento","Abrir ticket","Cola,Asignados,Resueltos","Canales, horarios y plazos de respuesta","Señalar próximo vencimiento y descontar horas del abono con confirmación","Responder consulta técnica"],
  ["docs","Documentos","Trabajo","folder","Archivos por expediente","Adjuntar archivo","Recientes,Carpetas,Vencimientos","Categorías, acceso, vencimientos y conservación","Previsualizar versiones y avisar faltantes sin exponer archivos restringidos","Validar archivo pendiente"],
  ["agenda","Agenda y reservas","Operación","calendar","Calendario por recurso","Reservar turno","Día,Semana,Lista de espera","Duración, jornadas, feriados y tolerancias","Ver huecos disponibles, confirmar asistencia y reprogramar con control de cruces","Confirmar turno de las 10"],
  ["orders","Órdenes de trabajo","Operación","tools","Tablero de órdenes","Abrir orden","Recepción,En curso,Entrega","Tipos, duración, estados y listas de control","Asignar técnico, registrar materiales y cerrar con evidencia de entrega","Asignar responsable"],
  ["stock","Inventario","Operación","box","Existencias y alertas","Registrar movimiento","Existencias,Reposición,Movimientos","Depósito, mínimos y alertas por lote","Escaneo de códigos, conteo guiado y propuesta de reposición por proveedor","Reponer producto bajo mínimo"],
  ["sales","Ventas","Operación","tag","Pedidos de venta","Nueva venta","Pedidos,Entregas,Historial","Cantidad, listas de precio y descuentos","Reservar existencias, preparar entrega parcial y distinguir venta de cobro","Preparar pedido de retiro"],
  ["pos","Punto de venta","Operación","store","Caja y catálogo táctil","Abrir caja","Caja,Tickets,Arqueo","Nombre de caja, medios de pago y topes de descuento","Accesos táctiles, favoritos y devoluciones parciales con control de caja y stock","Controlar apertura de caja"],
  ["buy","Compras","Operación","cart","Solicitudes y recepciones","Nueva solicitud","Órdenes,Proveedores,Precios","Plazo, cantidad mínima de ofertas y topes por moneda","Comparar por artículo, conciliar diferencias y gestionar notas de crédito por devolución facturada","Comparar ofertas recibidas"],
  ["billing","Administración","Finanzas","doc","Comprobantes por vencer","Crear comprobante","Pendientes,Cobros,Historial","Numeración interna, moneda, vencimientos y plantillas","Vista previa de PDF interno, saldos parciales y trazabilidad hasta el cobro","Revisar comprobante interno"],
  ["cash","Tesorería","Finanzas","wallet","Caja prevista y saldos","Registrar movimiento","Flujo,Por cobrar,Por pagar","Cuentas, categorías, medios y autorizaciones","Calendario de caja por moneda, conciliación y alertas de pagos repetidos","Revisar pago próximo"],
  ["plans","Abonos","Finanzas","cycle","Renovaciones del mes","Crear abono","Renovaciones,Consumos,Historial","Periodicidad, horas incluidas y preaviso","Proyectar renovaciones y mostrar horas consumidas desde cada ticket","Evaluar renovación"],
  ["hr","Empleados","Personas","people","Directorio y organigrama","Crear legajo","Directorio,Estructura,Ausencias","Puestos, áreas, jornadas y licencias","Ficha con foto y usuario, ausencias en calendario y cobertura del equipo","Revisar solicitud de ausencia"],
  ["team","Equipo","Personas","shield","Personas y accesos","Vincular usuario","Integrantes,Roles,Historial","Roles por empresa y excepciones individuales","Previsualizar permisos efectivos y revisar bajas sin eliminar legajos","Verificar permisos de un rol"],
  ["reports","Reportes","Gestión","chart","Indicadores por rol","Guardar vista","Resumen,Tendencias,Detalle","Indicadores, períodos, moneda y exportaciones","Abrir el listado filtrado desde cada cifra y comparar con el período anterior","Investigar desvío mensual"],
  ["agents","Agentes IA","Gestión","star","Asistentes disponibles","Preparar consulta","Agentes,Borradores,Ejecuciones","Modelos autorizados, herramientas y revisión humana","Probar con datos ficticios, mostrar cuenta disponible y revisar fuentes antes de aplicar cambios","Revisar borrador del agente"],
  ["portal","Portal de clientes","Gestión","window","Accesos compartidos","Preparar invitación","Accesos,Secciones,Actividad","Secciones visibles, vigencia y revocación","Vista previa de lo que verá cada cliente y registro de accesos externos","Revisar acceso compartido"],
  ["settings","Configuración","Gestión","sliders","Centro de configuración","Buscar parámetro","Empresa,Módulos,Auditoría","Empresa, rubros, idioma y preferencias","Buscar por nombre de parámetro, restaurar valores y revisar el impacto antes de aplicar","Completar ajustes del rubro"],
  ["admin","SC Admin","Gestión","building","Empresas y planes","Preparar alta","Empresas,Planes,Historial","Planes, cupos y provisión por rubro","Asistente de alta con vista previa del menú y auditoría de cambios, exclusivo del operador de SC","Verificar plan de prueba"]
];
const icons={
  "inbox": "M4 5h16v14H4z M4 12h5l2 3h2l2-3h5",
  "board": "M4 4v16M12 4v10M20 4v13",
  "clock": "M21 12a9 9 0 1 1-18 0a9 9 0 1 1 18 0M12 7v6l4 2",
  "doc": "M6 3h8l4 4v14H6zM10 11h5M10 15h5",
  "user": "M16 8a4 4 0 1 1-8 0a4 4 0 1 1 8 0M4 20q1-6 8-6t8 6",
  "mail": "M3 5h18v14H3zM4 7l8 6 8-6",
  "layers": "M2 8l10-5 10 5-10 5zM3 13l9 5 9-5M5 18l7 4 7-4",
  "check": "M20 12v8H4V4h11M8 11l4 4 9-10",
  "chat": "M3 16V6q0-2 2-2h14q2 0 2 2v10q0 2-2 2h-9l-6 4v-6M8 10h8",
  "folder": "M3 5h7l2 3h9v12H3zM4 12h16",
  "calendar": "M4 6h16v15H4zM8 3v5m8-5v5M5 11h14M9 16h2",
  "tools": "M20 4l-4 4-2-2 3-3a6 6 0 0 0-8 7L3 17l4 4 7-7a6 6 0 0 0 6-10z",
  "box": "M3 7l9-5 9 5v10l-9 5-9-5zM3 7l9 5 9-5M12 12v10M8 5l9 5",
  "tag": "M4 4h9l9 9-9 9-9-9zM9 9h.1",
  "store": "M3 11l3-7h12l3 7-3 3-4-3-4 3-4-3-3 2zM5 14v6h14v-6",
  "cart": "M2 4h3l3 11h11l2-8H6M10 20h.1M18 20h.1",
  "wallet": "M3 6l13-3v4M3 7h18v13H3zM21 12h-5v3h5",
  "cycle": "M3 10a9 9 0 0 1 16-4l2 3M21 4v5h-5M21 14a9 9 0 0 1-16 4l-2-3M3 20v-5h5",
  "people": "M12 8a3 3 0 1 1-6 0a3 3 0 1 1 6 0M2 19q1-5 7-5t7 5M16 5q6 3 0 6m2 3q3 1 4 5",
  "shield": "M12 2l8 4v6q0 6-8 10-8-4-8-10V6zM8 12l3 3 5-6",
  "chart": "M4 20V9m8 11V4m8 16v-6",
  "star": "M12 2l3 7 7 3-7 3-3 7-3-7-7-3 7-3z",
  "window": "M3 4h18v16H3zM4 9h16M9 9v10",
  "sliders": "M3 7h5m5 0h8M3 17h9m5 0h4M8 5h5v4H8zM12 15h5v4h-5z",
  "building": "M5 21V3h14v18M3 21h18M9 8h1m4 0h1m-6 5h1m4 0h1m-4 8v-4h2v4"
};
// Interactive design preview. All data is synthetic and lives only in this document.
const by=id=>rows.find(r=>r[0]===id), $=id=>document.getElementById(id);
const presets={sc:'crm pipeline follow quotes clients mail projects tasks support docs buy billing cash plans hr team reports agents portal settings admin',wine:'pos stock sales buy clients tasks docs billing cash hr team settings',beauty:'agenda pos sales clients stock buy tasks docs billing cash hr team settings',practice:'agenda clients tasks docs billing cash hr team settings'};
const modes={apps:['Aplicaciones','Entrá a un módulo o marcá la estrella para fijarlo.'],today:['Mi día','Empezá por una tarea y abrí su módulo con el contexto a mano.'],pins:['Favoritos','Tus accesos directos y las últimas pantallas que visitaste.'],store:['Tienda de módulos','Probá cómo cambia el menú de esta empresa.']};
const colors=['#006e98','#6451b7','#007b78','#c44d1b','#2554ac','#9f386d'];
const state={};
for(const [k,v] of Object.entries(presets))state[k]={on:v.split(' '),pins:v.split(' ').slice(0,3),recent:[],done:new Set()};
let mode='apps',selected='',section=0;
const co=()=>$('company').value,current=()=>state[co()];
for(const g of new Set(rows.map(r=>r[2])))$('group').add(new Option(g,g));
const icon=r=>{
 const color=colors[rows.indexOf(r)%colors.length];
 return `<span class="icon"><svg aria-hidden="true" viewBox="0 0 24 24"><path fill="none" stroke="${color}" stroke-width="1.8" stroke-linejoin="round" stroke-linecap="round" d="${icons[r[3]]}"/></svg></span>`;
};
const normalize=s=>s.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g,'');
function tile(r){
 const [id,name]=r,pin=current().pins.includes(id);
 return `<div class="tile"><button class="app" data-open="${id}">${icon(r)}${name}</button><button class="pin" data-pin="${id}" aria-label="Favorito · ${name}" aria-pressed="${pin}">${pin?'★':'☆'}</button></div>`;
}
function grid(items){return '<div class="grid">'+items.map(tile).join('')+'</div>'}
function line(r,subtitle,actions,title=r[1]){
 return `<div class="row"><div class="line">${icon(r)}<div><strong>${title}</strong><small>${subtitle}</small></div></div>${actions}</div>`;
}
function detail(r){
 const [id,name,area,,home,cta,views,config,improvement,task]=r;
 const tabs=views.split(',');
 const columns={pipeline:['Contacto','Interés','Propuesta'],agenda:['09:00','10:00','11:00'],orders:['Recibida','En proceso','Lista'],tasks:['Por hacer','En curso','Hecho'],projects:['En revisión','En marcha','Entregado'],buy:['Solicitud','Cotización','Recepción']};
 const samples=co()==='practice'?['Consulta particular','Control programado','Consulta inicial']:['Reserva confirmada',task,'Horario disponible'];
 const body=section===0&&id==='agenda'?'<div class="cols">'+columns.agenda.map((col,i)=>'<div><h3>'+col+'</h3><p>'+samples[i]+'</p><small>'+(co()==='practice'?'Consultorio':'Recurso')+' '+(i+1)+'</small></div>').join('')+'</div>':
 section===0&&columns[id]?'<div class="cols">'+columns[id].map((col,i)=>'<div><h3>'+col+'</h3><p>'+([task,'Revisión del equipo','Confirmación pendiente'][i])+'</p><small>Ejemplo 0'+(i+1)+'</small></div>').join('')+'</div>':
 line(r,area+' · '+tabs[section],'<button data-done="'+id+'">'+(current().done.has(id)?'Reabrir':'Marcar como hecho')+'</button>',section===0?task:tabs[section]+' · ejemplo de consulta');
 return `<button data-back class="link">← Volver a ${modes[mode][0]}</button><article class="box">
 <div class="bar"><div class="line">${icon(r)}<h2>${home}</h2></div><button class="action" data-action>${id==='agenda'?'Nuevo turno':cta}</button></div>
 <div class="tab">${tabs.map((t,i)=>`<button data-tab="${i}" aria-pressed="${section===i}">${t}</button>`).join('')}</div>
 <section id="guide"></section>
 ${body}
 <dl class="facts"><dt>Configuración por empresa</dt><dd>${config}.</dd>
 <dt>Mejora en el prototipo</dt><dd>${improvement}.</dd></dl></article>`;
}
const requires={quotes:'crm',reports:'crm',pos:'sales',sales:'stock',pipeline:'crm',follow:'crm',cash:'billing',plans:'billing',agenda:'clients',portal:'clients'};
function storeRow(r){
 const id=r[0],on=current().on;
 const active=on.includes(id),needed=on.find(k=>requires[k]===id);
 const reason=['settings','team','admin','clients'].includes(id)?'Administración protegida':needed?'Necesario para '+by(needed)[1]:
 requires[id]&&!on.includes(requires[id])?'Primero activá '+by(requires[id])[1]:'';
 return line(r,reason||(presets[co()].split(' ').includes(id)?'Sugerido para este perfil':'Opcional'),
 `<button data-open="${id}">Ver ficha</button><button data-toggle="${id}" aria-pressed="${active}" ${reason?'disabled':''}>${active?'✓ Activo':'Activar'}</button>`);
}
function draw(message=''){
 const s=current(),isStore=mode==='store',mod=by(selected),list=(isStore?rows.filter(r=>r[0]!=='admin'||co()==='sc'):s.on.map(by))
 .filter(r=>(!$('group').value||r[2]===$('group').value)&&normalize(r.join(' ')).includes(normalize($('query').value.trim())));
 $('title').textContent=modes[mode][0];
 $('intro').textContent=mod?$('company').selectedOptions[0].text:modes[mode][1];
 document.querySelectorAll('[data-mode]').forEach(b=>b.setAttribute('aria-pressed',String(b.dataset.mode===mode)));
 document.querySelector('.tools').hidden=!!mod;
 $('notice').textContent=message;
 $('count').textContent=list.length+' '+(list.length===1?'módulo':'módulos');
 let content='';
 if(mod)content=detail(mod);
 else if(!list.length)content='<p class="box">No hay coincidencias. Probá otra búsqueda o elegí todas las áreas.</p>';
 else if(mode==='apps')content=grid(list);
 else if(mode==='store')content=list.map(storeRow).join('');
 else if(mode==='pins'){
   const pins=list.filter(r=>s.pins.includes(r[0])),recent=s.recent.map(by).filter(r=>list.includes(r)&&!pins.includes(r));
   content='<span class="sub">Fijados</span>'+(pins.length?grid(pins):'<p>Marcá una estrella en Aplicaciones para ver el acceso acá.</p>')+'<span class="sub">Últimos accesos</span>'+(recent.length?grid(recent):'<p>Acá aparecerán los módulos que abras y no estén fijados.</p>')+'<button class="link" data-mode="apps">Ver todas las aplicaciones →</button>';
 }else{
   const work=list.filter(r=>!['team','admin','settings'].includes(r[0])).slice(0,6);
   content='<div class="bar"><span class="sub">Agenda de ejemplo · '+work.filter(r=>!s.done.has(r[0])).length+' pendientes</span></div>';
   content+=work.map((r,i)=>line(r,(9+i)+':00 · '+r[1],
     `<button data-done="${r[0]}" aria-pressed="${s.done.has(r[0])}">${s.done.has(r[0])?'✓ Hecho':'Completar'}</button><button data-open="${r[0]}">Abrir →</button>`,r[9])).join('')||'<p>No hay tareas para ese filtro.</p>';
 }
 $('out').innerHTML=content;
 if(mod){
   const sectors={sc:['services'],beauty:['beauty','cosmetics'],wine:['wine'],practice:['practice']}[co()];
   showWorkflow($('guide'),workflow(selected,{sectors}),$('company').selectedOptions[0].text);
 }
}
function reset(){selected='';section=0;$('query').value='';$('group').value='';draw()}
$('company').onchange=reset;$('query').oninput=()=>draw();$('group').onchange=()=>draw();
document.addEventListener('click',e=>{
 const b=e.target.closest('button');if(!b)return;
 const d=b.dataset,s=current();
 let feedback='',focus='';
 if(d.mode){mode=d.mode;reset();window.scrollTo(0,0);return}
 if(d.open){selected=d.open;section=0;if(mode!=='store')s.recent=[selected,...s.recent.filter(k=>k!==selected)].slice(0,8);focus='[data-back]';window.scrollTo(0,0)}
 if('back'in d){focus='[data-open="'+selected+'"]';selected=''}
 if('tab'in d){section=Number(d.tab);focus='[data-tab="'+section+'"]'}
 if('action'in d){
   const r=by(selected);
   $('notice').textContent='Vista previa de «'+b.textContent+'». El formulario usaría estos ajustes de la empresa — '+r[7].toLowerCase()+'. No se guarda ningún registro.';
   $('notice').scrollIntoView({block:'nearest'});return;
 }
 if(d.pin){const k=d.pin;s.pins=s.pins.includes(k)?s.pins.filter(i=>i!==k):[...s.pins,k];focus='[data-pin="'+k+'"]'}
 if(d.done){const k=d.done;if(s.done.has(k))s.done.delete(k);else s.done.add(k);focus='[data-done="'+k+'"]'}
 if(d.toggle){const k=d.toggle;
   s.on=s.on.includes(k)?s.on.filter(i=>i!==k):[...s.on,k];
   feedback=by(k)[1]+(s.on.includes(k)?' se agregó al inicio.':' se quitó del inicio.');focus='[data-toggle="'+k+'"]';
 }
 draw(feedback);if(focus)(document.querySelector(focus)||document.querySelector('nav button')).focus({preventScroll:!('back'in d)});
});
document.addEventListener('keydown',e=>{
 if(e.key==='/'&&!selected&&!e.ctrlKey&&!e.metaKey&&!e.altKey&&!e.target.closest('input,select')){
   e.preventDefault();$('query').focus();
 }
 if(e.key==='Escape'&&selected)document.querySelector('[data-back]').click()});
draw();
