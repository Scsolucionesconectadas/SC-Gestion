import {openRecord} from './record-dialog.js?v=20261214zc';
import {openSales,alertDays} from './sales-history.js?v=20261214za';
import {prepareSalesMail} from './sales-mail.js?v=20261214za';
import {mountServiceRules} from './service-rules.js?v=20261214zc';
import {setupIdentity,applyBrand,pdfLogo,placeLogo} from './brand.js?v=20261214zd';
import {setupCollaboration,mentionedUsers} from './task-collaboration.js?v=20261214z';
import {viewAllowed} from './module-store.js?v=20261214k';
import {layout,contains} from './commercial.js?v=20261214p';
import {setupTeamAccess} from './team-access.js?v=20261214u';
import { jsPDF } from 'https://cdn.jsdelivr.net/npm/jspdf@4.2.1/+esm';
import { mountIndustrySettings } from './industry-settings.js?v=20261214x';
import {showCollections} from './receipt.js?v=20261214zc';
import {canConfigureStaff,mountStaffSettings} from './people.js?v=20261214u';
import { onboarding,bindOnboarding,sampleLinks } from './platform.js?v=20261214w';
import { modules as industryModules, moduleIds, allowed as industryAllowed } from './industries.js';

const app=window.SC_APP;
const $=id=>document.getElementById(id);
const fallbackPermissions=[
  ['employees.records','Recursos humanos','Administrar legajos, contratos, licencias y asistencia'],
  ['employees.view','Recursos humanos','Consultar empleados y organigrama'],['employees.write','Recursos humanos','Gestionar fichas laborales'],
  ['dashboard.view','General','Ver inicio'],['crm.view','Comercial','Ver oportunidades'],['crm.write','Comercial','Gestionar oportunidades'],
  ['clients.view','Clientes','Ver clientes'],['clients.write','Clientes','Gestionar clientes'],['projects.view','Proyectos','Ver proyectos'],
  ['projects.write','Proyectos','Gestionar proyectos'],['tasks.view','Trabajo','Ver tareas'],['tasks.write','Trabajo','Gestionar tareas'],
  ['tasks.comment','Trabajo','Comentar tareas'],['documents.view','Documentos','Ver documentos'],['documents.write','Documentos','Gestionar documentos'],
  ['billing.view','Administración','Ver administración'],['billing.write','Administración','Gestionar comprobantes'],['billing.approve','Administración','Aprobar comprobantes'],
  ['communications.send','Comunicaciones','Enviar comunicaciones'],['agents.run','IA','Ejecutar agentes'],['agents.manage','IA','Configurar agentes'],
  ['reports.view','Reportes','Ver reportes'],['team.manage','Configuración','Administrar equipo'],['organization.manage','Configuración','Administrar empresa'],['audit.view','Configuración','Ver auditoría']
].map(([code,module,label],position)=>({code,module,label,position}));
const requestedSettingsTab=new URLSearchParams(location.search).get('tab');
let settingsTab=['company','industry','commercial','service','staff','permissions','notifications','integrations'].includes(requestedSettingsTab)?requestedSettingsTab:'company';
let integrationState={chatgpt:null,email:null};
let chatGptCallbackHandled=false;
const COMMERCIAL_DEFAULTS={
  pipeline:{card_limit:25,hide_empty:false,stale_days:30},
  quotes:{document_prefix:'PRE',validity_days:15,tax_percent:0,margin_percent:30,delivery_weeks:4,payment_terms:'50% al inicio y 50% contra entrega'}
};

const esc=value=>app.format.esc(value);
const icon=()=>window.lucide?.createIcons();
const profile=id=>app.data.profiles.find(item=>item.id===id);
const membership=id=>app.data.organizationMemberships.find(item=>item.user_id===id);
const client=id=>app.data.clients.find(item=>item.id===id);
const invoice=id=>app.data.invoices.find(item=>item.id===id);
const task=id=>app.data.tasks.find(item=>item.id===id);
const isAppVisible=()=>!$('appShell')?.hidden;
const permissionCatalog=()=>app.data.permissionCatalog?.length?app.data.permissionCatalog:fallbackPermissions.concat(
  moduleIds.flatMap(key=>['view','write'].map(action=>({code:key+'.'+action,module:industryModules[key].title,
    label:(action==='view'?'Consultar ':'Gestionar ')+industryModules[key].title.toLowerCase()}))));

function showAction(title,eyebrow,html,{wide=false}={}){
  $('actionTitle').textContent=title;
  $('actionEyebrow').textContent=eyebrow;
  $('actionBody').innerHTML=html;
  $('actionModal').querySelector('.modal').classList.toggle('modal-workspace-wide',wide);
  app.openModal('actionModal');
  icon();
}

function closePopovers(except=null){
  ['quickCreateMenu','notificationPanel','userMenu'].forEach(id=>{
    if(id===except)return;
    const panel=$(id);if(panel)panel.hidden=true;
  });
  [['quickCreateBtn','quickCreateMenu'],['notificationBtn','notificationPanel'],['userPill','userMenu']].forEach(([button,panel])=>{
    if(panel!==except)$(button)?.setAttribute('aria-expanded','false');
  });
}

function togglePopover(panelId,buttonId){
  const panel=$(panelId),button=$(buttonId);if(!panel||!button)return;
  const opening=panel.hidden;
  closePopovers(opening?panelId:null);
  panel.hidden=!opening;
  button.setAttribute('aria-expanded',String(opening));
  if(opening)requestAnimationFrame(()=>panel.querySelector('button,input,select,textarea')?.focus());
}

function renderQuickCreate(){
  const options=[
    ['prospect','Oportunidad','users-round','crm.write'],['client','Cliente','building-2','clients.write'],
    ['budget','Presupuesto','file-spreadsheet','quotes.write'],
    ['project','Proyecto','briefcase-business','projects.write'],['task','Tarea','list-plus','tasks.write'],
    ['invoice','Comprobante','receipt-text','billing.write'],['email','Correo','mail-plus','communications.send']
  ].filter(item=>app.hasPermission(item[3]));
  $('quickCreateMenu').innerHTML='<span class="popover-label">CREAR NUEVO</span>'+options.map(item=>'<button type="button" role="menuitem" data-quick-create="'+item[0]+'"><i data-lucide="'+item[2]+'"></i><span><b>'+item[1]+'</b><small>En '+item[3].split('.')[0]+'</small></span></button>').join('');
}

function renderUserMenu(){
  const current=app.currentProfile||{},org=app.activeOrganization||{};
  $('userMenu').innerHTML='<div class="user-menu-head"><span class="avatar">'+esc(app.format.initials(current.full_name||'SC'))+'</span><div><b>'+esc(current.full_name||'Usuario')+'</b><small>'+esc(current.email||'@'+(current.username||'usuario'))+'</small></div></div>'+
    '<span class="popover-label">'+esc(org.name||'Empresa activa')+'</span>'+
    '<button type="button" role="menuitem" data-user-action="profile"><i data-lucide="user-round-cog"></i><span><b>Mi perfil</b><small>Foto y datos personales</small></span></button>'+
    '<button type="button" role="menuitem" data-user-action="security"><i data-lucide="shield-check"></i><span><b>Seguridad</b><small>Contraseña, MFA y sesiones</small></span></button>'+
    '<button type="button" role="menuitem" data-user-action="notifications"><i data-lucide="bell-ring"></i><span><b>Preferencias</b><small>Avisos y resumen</small></span></button>'+
    ((app.hasPermission('team.manage')||app.hasPermission('organization.manage'))?'<button type="button" role="menuitem" data-user-action="settings"><i data-lucide="settings-2"></i><span><b>Configuración</b><small>Empresa y accesos</small></span></button>':'')+
    '<button type="button" role="menuitem" class="menu-danger" data-user-action="logout"><i data-lucide="log-out"></i><span><b>Cerrar sesión</b></span></button>';
}

function renderNotifications(){
  const notifications=app.data.notifications||[];
  const unread=notifications.filter(item=>!item.read_at).length;
  $('notificationBadge').hidden=!unread;
  $('notificationBadge').textContent=unread>99?'99+':String(unread);
  $('notificationList').innerHTML=notifications.length?notifications.map(item=>
    '<button type="button" class="notification-item '+(item.read_at?'':'is-unread')+'" data-notification="'+item.id+'" data-entity="'+esc(item.entity_type||'')+'"><span class="notification-kind status-'+(item.kind==='warning'?'amber':item.kind==='error'?'red':item.kind==='success'?'green':'blue')+'"><i data-lucide="'+(item.kind==='warning'?'triangle-alert':item.kind==='success'?'circle-check':'bell')+'"></i></span><span><b>'+esc(item.title)+'</b><small>'+esc(item.body||'')+'</small><time>'+app.format.fmtDateTime(item.created_at)+'</time></span></button>'
  ).join(''):'<div class="popover-empty"><i data-lucide="bell-off"></i><b>Todo al día</b><span>No hay notificaciones para esta empresa.</span></div>';
}

function renderCommunications(){
  if(!$('emailRows'))return;
  const relations={client:'Cliente',proposal:'Presupuesto',prospect:'Oportunidad',invoice:'Comprobante',general:'General'};
  const relation=row=>{
    if(row.related_type==='proposal'&&app.hasPermission('quotes.view')){
      const quote=app.data.proposals.find(q=>q.id===row.related_id&&q.organization_id===app.activeOrganization?.id);
      if(quote)return (quote.document_code||'Propuesta')+' · v'+(row.quote_version||quote.version||1);
    }
    return relations[row.related_type]||app.format.labelFrom(row.related_type||'general');
  };
  const permitted=app.currentMembership?.active&&app.hasPermission('communications.send');
  const rows=(app.data.emailMessages||[]).filter(row=>permitted&&row.organization_id===app.activeOrganization?.id&&
    (!$('emailState').value||row.status===$('emailState').value)&&contains($('emailQuery').value,row.subject,(row.to_addresses||[]).join(' '),relation(row)));
  $('emailCount').textContent=rows.length+' correos';
  const counts={sent:rows.filter(row=>row.status==='sent').length,queued:rows.filter(row=>row.status==='queued').length,failed:rows.filter(row=>row.status==='failed').length};
  $('communicationKpis').innerHTML=[['Enviados',counts.sent,'send','Aceptados para envío'],['En cola',counts.queued,'clock-3','Pendientes del proveedor'],['Con error',counts.failed,'circle-alert','Requieren revisión']].map(item=>'<article class="kpi"><div class="kpi-top"><span class="kpi-label">'+item[0]+'</span><span class="kpi-icon"><i data-lucide="'+item[2]+'"></i></span></div><strong>'+item[1]+'</strong><small>'+item[3]+'</small></article>').join('');
  const salesLink=row=>row.related_type==='proposal'&&app.hasPermission('quotes.view')&&app.data.proposals.some(q=>q.id===row.related_id&&q.organization_id===app.activeOrganization?.id)
    ?'<button type="button" class="mini-btn" data-sales="proposals" data-record="'+esc(row.related_id)+'">'+esc(relation(row))+' · '+(row.attachment_paths?.length||0)+' PDF</button>':esc(relation(row));
  const rowMarkup=row=>'<tr><td><span class="row-main"><b>'+esc((row.to_addresses||[]).join(', '))+'</b><small>'+esc((row.cc_addresses||[]).join(', '))+'</small></span></td><td>'+esc(row.subject)+'</td><td>'+salesLink(row)+'</td><td><span class="status-pill '+emailStatusClass(row.status)+'">'+esc(emailStatus(row.status))+'</span></td><td>'+app.format.fmtDateTime(row.sent_at||row.scheduled_at||row.created_at)+'</td></tr>';
  $('emailRows').innerHTML=rows.length?rows.map(rowMarkup).join(''):'<tr><td colspan="5"><div class="empty-module"><i data-lucide="mail"></i><strong>Sin comunicaciones para esta selección</strong><span>Revisá los filtros o prepará un correo.</span></div></td></tr>';
  $('mobileEmails').innerHTML=rows.length?rows.map(row=>'<article class="mobile-card"><div class="mobile-card-top"><b>'+esc(row.subject)+'</b><span class="status-pill '+emailStatusClass(row.status)+'">'+esc(emailStatus(row.status))+'</span></div><p>'+esc((row.to_addresses||[]).join(', '))+'</p><small>'+salesLink(row)+' · '+app.format.fmtDateTime(row.sent_at||row.created_at)+'</small></article>').join(''):'<div class="empty-module">Sin comunicaciones todavía.</div>';
}
const emailStatus=status=>({draft:'Borrador',queued:'En cola',sent:'Enviado',failed:'Falló',cancelled:'Cancelado'})[status]||status;
const emailStatusClass=status=>({sent:'status-green',queued:'status-amber',failed:'status-red',draft:'status-gray',cancelled:'status-red'})[status]||'status-gray';

function renderSettings(){
  if(!$('settingsSurface')||app.activeView!=='settings')return;
  for(const tab of ['industry','commercial','service','staff']){
    const allowed=tab==='staff'?canConfigureStaff(app):app.currentMembership?.role==='owner';
    document.querySelector('[data-settings-tab="'+tab+'"]').hidden=!allowed;
    if(settingsTab===tab&&!allowed)settingsTab='company';
  }
  const url=new URL(location.href);
  url.searchParams.set('tab',settingsTab);
  if(url.href!==location.href)history.replaceState(history.state,'',url);
  document.querySelectorAll('[data-settings-tab]').forEach(button=>{
    const active=button.dataset.settingsTab===settingsTab;
    button.setAttribute('role','tab');
    button.setAttribute('aria-controls','settingsSurface');
    button.classList.toggle('active',active);
    button.setAttribute('aria-selected',String(active));
    button.setAttribute('tabindex',active?'0':'-1');
  });
  if(settingsTab==='service')return mountServiceRules(app,$('settingsSurface'),{
    support:viewAllowed(app,'support'),orders:industryAllowed(app,'orders'),projects:viewAllowed(app,'projects')
  });
  if(settingsTab==='industry')return mountIndustrySettings(app,$('settingsSurface'));
  if(settingsTab==='staff'){
    const root=$('settingsSurface');
    if(root.querySelector('.staff-settings dialog[open]')&&root.dataset.staffOrg===app.activeOrganization.id)return;
    return mountStaffSettings(app,root);
  }
  const render={company:companySettings,commercial:commercialSettings,permissions:permissionsSettings,notifications:notificationSettings,integrations:integrationSettings}[settingsTab];
  $('settingsSurface').innerHTML=render();
  bindSettingsForm();
  icon();
}

function companySettings(){
  const org=app.activeOrganization||{};
  return '<div class="settings-layout"><section class="settings-main"><div class="settings-section-head"><span class="settings-icon"><i data-lucide="building-2"></i></span><div><h3>Identidad de la empresa</h3><p>Datos operativos que se usan en documentos y comunicaciones.</p></div></div><form class="action-form settings-form" id="companySettingsForm"><label>Nombre<input name="name" required maxlength="120" value="'+esc(org.name||'')+'"></label><label>Identificador fiscal<input name="tax_identifier" maxlength="40" value="'+esc(org.tax_identifier||'')+'"></label><label>Correo<input name="contact_email" type="email" maxlength="180" value="'+esc(org.contact_email||'')+'"></label><label>Teléfono<input name="phone" maxlength="40" value="'+esc(org.phone||'')+'"></label><label>Moneda<select name="default_currency"><option '+(org.default_currency==='ARS'?'selected':'')+'>ARS</option><option '+(org.default_currency==='USD'?'selected':'')+'>USD</option></select></label><label>Zona horaria<select name="timezone"><option value="America/Argentina/Buenos_Aires">Argentina · Buenos Aires</option></select></label><label>Color de marca<input name="brand_color" type="color" value="'+esc(org.brand_color||'#0360BD')+'"></label><div class="form-actions"><button class="btn btn-primary" type="submit"><i data-lucide="save"></i>Guardar empresa</button></div></form></section><aside class="settings-aside"><span class="eyebrow">EMPRESA ACTIVA</span><h3>'+esc(org.name||'Empresa')+'</h3><p>'+esc(org.slug||'')+'</p><dl><div><dt>Rol actual</dt><dd>'+esc(app.format.roleLabel(app.currentMembership?.role))+'</dd></div><div><dt>Moneda</dt><dd>'+esc(org.default_currency||'ARS')+'</dd></div><div><dt>Estado</dt><dd>Activa</dd></div></dl></aside></div>';
}

function commercialConfiguration(){
  const settings=app.activeOrganization?.settings||{};
  return {
    pipeline:{...COMMERCIAL_DEFAULTS.pipeline,...(settings.pipeline||{})},
    quotes:{...COMMERCIAL_DEFAULTS.quotes,...(settings.quotes||{})}
  };
}

const PIPELINE_STAGE_COLORS={gray:'Gris',blue:'Azul',cyan:'Celeste',amber:'Ámbar',purple:'Violeta',green:'Verde',red:'Rojo'};
const PIPELINE_REQUIRED_KEYS=new Set(['Prospecto','Propuesta enviada','Negociación','Cliente','No interesado']);

function pipelineStageRow(stage,index,total,{isNew=false}={}){
  const required=PIPELINE_REQUIRED_KEYS.has(stage.stage_key),terminal=stage.stage_type!=='open';
  const typeLabel=stage.stage_type==='won'?'Ganada':stage.stage_type==='lost'?'Perdida':required?'Flujo automático':'Abierta';
  const colorOptions=Object.entries(PIPELINE_STAGE_COLORS).map(([value,label])=>'<option value="'+value+'" '+(stage.color===value?'selected':'')+'>'+label+'</option>').join('');
  return '<article class="pipeline-stage-row '+(stage.is_active===false?'is-inactive':'')+'" data-stage-row data-stage-key="'+esc(stage.stage_key)+'" data-stage-id="'+esc(stage.id||'')+'" data-stage-system="'+String(stage.is_system===true)+'" data-stage-new="'+String(isNew)+'" data-color="'+esc(stage.color||'gray')+'">'+
    '<span class="stage-grip" aria-hidden="true"><i data-lucide="grip-vertical"></i></span>'+
    '<label class="stage-name-field"><span>Nombre</span><input data-stage-field="label" maxlength="60" minlength="2" required value="'+esc(stage.label)+'"></label>'+
    '<label><span>Probabilidad</span><span class="stage-number"><input data-stage-field="probability" type="number" min="0" max="100" value="'+Number(stage.probability||0)+'" '+(terminal?'disabled':'')+'><b>%</b></span></label>'+
    '<label class="stage-color-field"><span>Color</span><span><i class="stage-color-dot"></i><select data-stage-field="color">'+colorOptions+'</select></span></label>'+
    '<div class="stage-kind"><span>Tipo</span><b class="status-pill '+(stage.stage_type==='won'?'status-green':stage.stage_type==='lost'?'status-red':'status-blue')+'">'+typeLabel+'</b></div>'+
    '<div class="stage-row-actions"><button type="button" class="icon-btn" data-stage-move="up" title="Subir etapa" aria-label="Subir '+esc(stage.label)+'" '+(index===0?'disabled':'')+'><i data-lucide="arrow-up"></i></button><button type="button" class="icon-btn" data-stage-move="down" title="Bajar etapa" aria-label="Bajar '+esc(stage.label)+'" '+(index===total-1?'disabled':'')+'><i data-lucide="arrow-down"></i></button>'+(isNew?'<button type="button" class="icon-btn danger" data-stage-remove title="Eliminar etapa" aria-label="Eliminar '+esc(stage.label)+'"><i data-lucide="trash-2"></i></button>':'')+'</div>'+
    '<label class="stage-active-toggle" title="'+(required?'Esta etapa participa en un flujo automático':'Mostrar esta etapa en el pipeline')+'"><span>Activa</span><span class="toggle-field"><input data-stage-field="active" type="checkbox" '+(stage.is_active!==false?'checked':'')+' '+(required?'disabled':'')+'><span></span></span></label>'+
    '</article>';
}

function pipelineStageEditor(){
  const stages=app.pipelineStages({includeInactive:true});
  return '<section class="settings-control-section pipeline-stage-editor"><div class="settings-section-head stage-editor-head"><span class="settings-icon"><i data-lucide="git-branch"></i></span><div><h3>Etapas del proceso comercial</h3><p>Personalizá el nombre, el orden, la probabilidad y el color. Las claves internas conservan todo el historial.</p></div><button class="btn btn-secondary" type="button" id="addPipelineStage" '+(stages.length>=20?'disabled':'')+'><i data-lucide="plus"></i>Nueva etapa</button></div><div class="pipeline-stage-labels" aria-hidden="true"><span>Etapa</span><span>Probabilidad</span><span>Color</span><span>Tipo</span><span>Orden</span><span>Visible</span></div><div class="pipeline-stage-list" id="pipelineStageRows">'+stages.map((stage,index)=>pipelineStageRow(stage,index,stages.length)).join('')+'</div><div class="pipeline-stage-footer"><p><i data-lucide="shield-check"></i>Las etapas de conversión, presupuestos y cierre permanecen activas para proteger los flujos automáticos.</p><button class="btn btn-primary" type="button" id="savePipelineStages"><i data-lucide="save"></i>Guardar etapas</button></div></section>';
}

function commercialSettings(){
  const settings=commercialConfiguration(),pipeline=settings.pipeline,quotes=settings.quotes;
  const option=(value,label,current)=>'<option value="'+value+'" '+(String(value)===String(current)?'selected':'')+'>'+label+'</option>';
  return '<form id="commercialSettingsForm" class="settings-control-form">'+pipelineStageEditor()+
    '<section class="settings-control-section"><div class="settings-section-head"><span class="settings-icon"><i data-lucide="columns-3"></i></span><div><h3>Pipeline comercial</h3><p>Controlá cuánto muestra el tablero y cuándo una oportunidad necesita atención.</p></div></div><div class="settings-control-grid"><label>Vista inicial<select name="pipeline_layout">'+option('board','Tablero',layout(pipeline.layout))+option('list','Lista',pipeline.layout)+option('forecast','Pronóstico',pipeline.layout)+'</select><small>La vista personal predeterminada tiene prioridad al entrar.</small></label><label>Tarjetas visibles por etapa<select name="pipeline_card_limit">'+option(10,'10 tarjetas',pipeline.card_limit)+option(25,'25 tarjetas',pipeline.card_limit)+option(50,'50 tarjetas',pipeline.card_limit)+option('all','Sin límite',pipeline.card_limit)+'</select></label><label>Días en la misma etapa<input name="pipeline_stale_days" type="number" min="1" max="365" value="'+esc(pipeline.stale_days)+'" required></label><label class="settings-switch-row full"><span><b>Ocultar etapas vacías</b><small>Usar un tablero más compacto cuando no hay negocios en una etapa.</small></span><span class="toggle-field"><input name="pipeline_hide_empty" type="checkbox" '+(pipeline.hide_empty?'checked':'')+'><span></span></span></label></div></section>'+
    '<section class="settings-control-section"><div class="settings-section-head"><span class="settings-icon"><i data-lucide="file-spreadsheet"></i></span><div><h3>Presupuestos y documentos</h3><p>Los valores iniciales se pueden ajustar al crear un presupuesto.</p></div></div><div class="settings-control-grid"><label>Alertar antes del vencimiento (días)<input type="number" min="1" max="60" name="quote_alert_days" required value="'+alertDays(app.activeOrganization)+'"><small>Se usa en Pipeline, Seguimientos y Presupuestos.</small></label><label class="sales-check"><input type="checkbox" name="quote_annexes" '+(quotes.allow_annexes!==false?'checked':'')+'>Permitir hasta dos anexos PDF en correos de presupuestos</label><label>Prefijo documental<input name="quote_document_prefix" maxlength="10" pattern="[A-Za-z0-9-]{2,10}" value="'+esc(quotes.document_prefix)+'" required></label><label>Vigencia predeterminada<select name="quote_validity_days">'+option(7,'7 días',quotes.validity_days)+option(15,'15 días',quotes.validity_days)+option(30,'30 días',quotes.validity_days)+option(45,'45 días',quotes.validity_days)+'</select></label><label>Impuesto predeterminado %<input name="quote_tax_percent" type="number" min="0" max="100" step="0.01" value="'+esc(quotes.tax_percent)+'" required></label><label>Margen inicial %<input name="quote_margin_percent" type="number" min="0" max="1000" step="0.01" value="'+esc(quotes.margin_percent)+'" required></label><label>Plazo inicial (semanas)<input name="quote_delivery_weeks" type="number" min="1" max="520" value="'+esc(quotes.delivery_weeks)+'" required></label><label class="full">Condición de pago inicial<textarea name="quote_payment_terms" rows="3" maxlength="500" required>'+esc(quotes.payment_terms)+'</textarea></label></div></section>'+
    '<section class="settings-control-section settings-governance"><div class="settings-section-head"><span class="settings-icon"><i data-lucide="shield-check"></i></span><div><h3>Reglas de gobierno</h3><p>Controles permanentes que protegen el proceso comercial.</p></div></div><div class="governance-list"><div><i data-lucide="badge-check"></i><span><b>Aprobación antes de enviar</b><small>Solo propietarios y administradores autorizados pueden aprobar.</small></span><span class="status-pill status-green">Activa</span></div><div><i data-lucide="lock-keyhole"></i><span><b>Documentos cerrados inmutables</b><small>Las correcciones se realizan mediante una nueva versión.</small></span><span class="status-pill status-green">Activa</span></div><div><i data-lucide="calculator"></i><span><b>Totales calculados en servidor</b><small>Costos, descuentos e impuestos no dependen del navegador.</small></span><span class="status-pill status-green">Activa</span></div></div></section>'+
    '<div class="form-actions settings-save-bar"><button class="btn btn-primary" type="submit"><i data-lucide="save"></i>Guardar configuración comercial</button></div></form>';
}

function permissionsSettings(){
  const roles=['owner','admin','commercial','project_manager','accounting','collaborator','viewer'];
  const labels={owner:'Propietario',admin:'Administrador',commercial:'Comercial',project_manager:'Proyectos',accounting:'Administración',collaborator:'Colaborador',viewer:'Lectura'};
  const catalog=permissionCatalog();
  return '<div class="settings-section-head"><span class="settings-icon"><i data-lucide="shield-check"></i></span><div><h3>Matriz de acceso</h3><p>Los permisos personalizados se administran desde cada ficha del equipo.</p></div></div><div class="permission-table-wrap"><table class="permission-table"><thead><tr><th>Permiso</th>'+roles.map(role=>'<th>'+labels[role]+'</th>').join('')+'</tr></thead><tbody>'+catalog.map(permission=>'<tr><td><b>'+esc(permission.label)+'</b><small>'+esc(permission.module)+'</small></td>'+roles.map(role=>'<td><i data-lucide="'+(role==='owner'||app.rolePermissionDefaults.some(item=>item.role===role&&item.permission_code===permission.code&&item.allowed!==false)?'check':'minus')+'"></i></td>').join('')+'</tr>').join('')+'</tbody></table></div>';
}

function notificationSettings(){
  const preferences=app.currentMembership?.notification_preferences||{in_app:true,email:true,daily_digest:false};
  return '<div class="settings-layout"><section class="settings-main"><div class="settings-section-head"><span class="settings-icon"><i data-lucide="bell-ring"></i></span><div><h3>Preferencias personales</h3><p>Elegí cómo enterarte de asignaciones, comentarios y vencimientos.</p></div></div><form id="notificationSettingsForm" class="preference-list">'+preferenceRow('in_app','Dentro del CRM','Avisos en tiempo real y centro de actividad.',preferences.in_app!==false,'monitor-dot')+preferenceRow('email','Correo electrónico','Alertas relevantes en tu email de perfil.',preferences.email!==false,'mail')+preferenceRow('daily_digest','Resumen diario','Una síntesis de tareas y actividad pendiente.',preferences.daily_digest===true,'calendar-range')+'<div class="form-actions"><button class="btn btn-primary" type="submit"><i data-lucide="save"></i>Guardar preferencias</button></div></form></section><aside class="settings-aside"><span class="eyebrow">TRAZABILIDAD</span><h3>Avisos con contexto</h3><p>Cada notificación abre el módulo relacionado y conserva empresa, usuario y momento.</p></aside></div>';
}
function preferenceRow(name,title,copy,checked,iconName){return '<label class="preference-row"><span class="settings-icon"><i data-lucide="'+iconName+'"></i></span><span><b>'+title+'</b><small>'+copy+'</small></span><span class="word-switch"><input type="checkbox" name="'+name+'" '+(checked?'checked':'')+'><span aria-hidden="true"></span></span></label>'}

function integrationSettings(){
  const state=value=>value?.connected===true?'<span class="integration-state is-ok"><i data-lucide="circle-check"></i>Conectada</span>':value?.code==='CHATGPT_PROVIDER_ACCESS_REQUIRED'?'<span class="integration-state is-waiting"><i data-lucide="clock-3"></i>Habilitación pendiente</span>':value?.configured===false||value?.connected===false?'<span class="integration-state is-error"><i data-lucide="circle-alert"></i>Requiere configuración</span>':'<span class="integration-state"><i data-lucide="circle-dashed"></i>Sin verificar</span>';
  const chatgpt=integrationState.chatgpt;
  const chatgptMeta=chatgpt?'<div class="integration-meta"><span><b>Cuenta</b>'+esc(chatgpt.account?.label||'Sin conectar')+'</span><span><b>Sesión</b>'+esc(chatgpt.connected?'Plan de ChatGPT':'No iniciada')+'</span><span><b>Modelos</b>'+esc(String(chatgpt.models?.length||chatgpt.available_models?.length||0))+' disponibles</span></div>':'';
  return '<div class="integration-grid">'+
    '<article class="integration-card"><span class="integration-logo chatgpt-mark"><i data-lucide="sparkles"></i></span><div class="integration-copy"><h3>ChatGPT para agentes</h3><p>Cuenta del plan de ChatGPT asociada a esta empresa mediante inicio de sesión oficial.</p>'+state(chatgpt)+chatgptMeta+'</div><div class="integration-actions"><button class="btn btn-secondary" type="button" data-check-integration="chatgpt" aria-label="Actualizar estado de ChatGPT"><i data-lucide="refresh-cw"></i>Actualizar</button><button class="btn btn-primary" type="button" data-configure-integration="chatgpt"><i data-lucide="'+(chatgpt?.connected?'settings-2':'log-in')+'"></i>'+(chatgpt?.connected?'Administrar':'Conectar')+'</button></div></article>'+
    '<article class="integration-card"><span class="integration-logo"><i data-lucide="mail"></i></span><div class="integration-copy"><h3>Correo transaccional</h3><p>Envíos trazables mediante Resend, con adjuntos privados autorizados.</p>'+(integrationState.email?.configured?'<span class="integration-state is-ok">'+(app.mode==='demo'?'Simulación':'Variables presentes')+'</span>':integrationState.email?.error?'<span class="integration-state is-error">Sin comprobar</span>':state(integrationState.email))+'</div><div class="integration-actions"><button class="btn btn-secondary" type="button" data-check-integration="email" aria-label="Verificar correo"><i data-lucide="refresh-cw"></i>Verificar</button><button class="btn btn-primary" type="button" data-configure-integration="email"><i data-lucide="settings-2"></i>Configurar</button></div></article>'+
    '<article class="integration-card"><span class="integration-logo"><i data-lucide="database"></i></span><div class="integration-copy"><h3>Supabase</h3><p>Autenticación, PostgreSQL, Storage, Realtime y funciones seguras.</p><span class="integration-state is-ok"><i data-lucide="circle-check"></i>Conectada</span></div><div class="integration-actions"><button class="btn btn-secondary" type="button" disabled><i data-lucide="shield-check"></i>Activa</button></div></article>'+
    '</div><p class="section-disclaimer"><i data-lucide="shield-check"></i>Las credenciales privadas viven como secretos del servidor. SC Gestión nunca las muestra ni las guarda en el navegador.</p>';
}

function bindSettingsForm(){
  const companyForm=$('companySettingsForm');
  if(companyForm){
    setupIdentity(companyForm,app.activeOrganization);
    companyForm.addEventListener('submit',saveCompany);
  }
  $('commercialSettingsForm')?.addEventListener('submit',saveCommercialSettings);
  $('notificationSettingsForm')?.addEventListener('submit',saveNotificationPreferences);
  bindPipelineStageEditor();
}

function refreshPipelineStageControls(){
  const rows=[...document.querySelectorAll('[data-stage-row]')];
  rows.forEach((row,index)=>{
    row.querySelector('[data-stage-move="up"]').disabled=index===0;
    row.querySelector('[data-stage-move="down"]').disabled=index===rows.length-1;
  });
}

function bindPipelineStageEditor(){
  const list=$('pipelineStageRows');if(!list)return;
  $('addPipelineStage')?.addEventListener('click',()=>{
    const rows=[...list.querySelectorAll('[data-stage-row]')];
    if(rows.length>=20)return app.notify('El pipeline admite hasta 20 etapas.');
    const stage={id:'',stage_key:'custom-'+crypto.randomUUID(),label:'Nueva etapa',stage_type:'open',probability:50,color:'blue',position:(rows.length+1)*10,is_active:true,is_system:false};
    list.insertAdjacentHTML('beforeend',pipelineStageRow(stage,rows.length,rows.length+1,{isNew:true}));
    refreshPipelineStageControls();icon();
    list.lastElementChild.querySelector('[data-stage-field="label"]').select();
  });
  list.addEventListener('click',event=>{
    const row=event.target.closest('[data-stage-row]');if(!row)return;
    if(event.target.closest('[data-stage-remove]')){row.remove();refreshPipelineStageControls();return}
    const move=event.target.closest('[data-stage-move]')?.dataset.stageMove;
    if(move==='up'&&row.previousElementSibling)row.parentElement.insertBefore(row,row.previousElementSibling);
    if(move==='down'&&row.nextElementSibling)row.parentElement.insertBefore(row.nextElementSibling,row);
    if(move)refreshPipelineStageControls();
  });
  list.addEventListener('change',event=>{
    const row=event.target.closest('[data-stage-row]');if(!row)return;
    if(event.target.dataset.stageField==='active')row.classList.toggle('is-inactive',!event.target.checked);
    if(event.target.dataset.stageField==='color')row.dataset.color=event.target.value;
  });
  $('savePipelineStages')?.addEventListener('click',savePipelineStages);
}

function collectPipelineStages(){
  const rows=[...document.querySelectorAll('[data-stage-row]')];
  const stages=rows.map((row,index)=>({
    key:row.dataset.stageKey,
    label:row.querySelector('[data-stage-field="label"]').value.trim().replace(/\s+/g,' '),
    type:app.stageType(row.dataset.stageKey),
    probability:app.stageType(row.dataset.stageKey)==='won'?100:app.stageType(row.dataset.stageKey)==='lost'?0:Number(row.querySelector('[data-stage-field="probability"]').value),
    color:row.querySelector('[data-stage-field="color"]').value,
    position:(index+1)*10,
    active:row.querySelector('[data-stage-field="active"]').checked
  }));
  if(stages.length<3||stages.length>20)throw new Error('El pipeline debe tener entre 3 y 20 etapas.');
  if(stages.some(stage=>stage.label.length<2))throw new Error('Cada etapa necesita un nombre de al menos 2 caracteres.');
  if(stages.some(stage=>!Number.isFinite(stage.probability)||stage.probability<0||stage.probability>100))throw new Error('Las probabilidades deben estar entre 0 y 100%.');
  const labels=stages.map(stage=>stage.label.toLocaleLowerCase());
  if(new Set(labels).size!==labels.length)throw new Error('No puede haber dos etapas con el mismo nombre.');
  if(!stages.some(stage=>stage.type==='open'&&stage.active))throw new Error('Debe quedar al menos una etapa abierta y activa.');
  return stages;
}

async function savePipelineStages(){
  if(app.currentMembership?.role!=='owner')return app.notify('Solo el propietario puede configurar las etapas.');
  let stages;try{stages=collectPipelineStages()}catch(error){app.notify(error.message);return}
  const button=$('savePipelineStages');button.disabled=true;
  try{
    if(app.mode==='demo'){
      const current=new Map(app.pipelineStages({includeInactive:true}).map(stage=>[stage.stage_key,stage]));
      app.data.pipelineStages=stages.map(stage=>{const saved=current.get(stage.key);return {id:saved?.id||'demo-stage-'+crypto.randomUUID(),organization_id:app.activeOrganization.id,stage_key:stage.key,label:stage.label,stage_type:stage.type,probability:stage.probability,color:stage.color,position:stage.position,is_active:stage.active,is_system:saved?.is_system===true}});
      app.saveDemo();renderSettings();app.notify('Etapas guardadas en la demo');return;
    }
    const {data,error}=await app.supabase.rpc('save_pipeline_stages',{p_organization_id:app.activeOrganization.id,p_stages:stages});
    if(error)throw error;
    app.data.pipelineStages=Array.isArray(data)?data:[];
    await app.reload();app.notify('Pipeline actualizado para la empresa');
  }catch(error){
    app.notify(error.message||'No se pudieron guardar las etapas.');
  }finally{
    if(document.body.contains(button))button.disabled=false;
  }
}

async function saveCompany(event){
  event.preventDefault();if(!app.hasPermission('organization.manage'))return app.notify('Solo un propietario puede editar la empresa.');
  const values=Object.fromEntries(new FormData(event.target));
  const payload={name:values.name.trim(),tax_identifier:values.tax_identifier.trim()||null,contact_email:values.contact_email.trim()||null,phone:values.phone.trim()||null,default_currency:values.default_currency,timezone:values.timezone,brand_color:values.brand_color};
  if(!payload.name)return app.notify('Completá el nombre de la empresa.');
  if(Object.hasOwn(event.target,'draftLogo'))payload.logo_url=event.target.draftLogo;
  const settings=app.activeOrganization.settings||{},look=settings.appearance||{};
  const pdf=values.brandPdf==='on',portal=values.brandPortal==='on',agents=values.brandAgents==='on';
  if(pdf!==(look.pdf!==false)||portal!==(look.portal===true)||agents!==(look.agents!==false)||
    values.surface!==(look.surface||'classic')||values.secondary!==(look.secondary||'#09aaaf')){
    if(!['classic','blend','plain'].includes(values.surface)||!/^#[0-9a-f]{6}$/i.test(values.secondary))return app.notify('Revisá la identidad visual.');
    payload.settings={...settings,appearance:{...look,pdf,portal,agents,surface:values.surface,secondary:values.secondary}};
  }
  const org=app.activeOrganization;
  if(app.mode==='demo'){
    app.data.companyIdentity={...app.data.companyIdentity,...payload,id:org.id};
    delete app.data.companyIdentity.settings;
    if(payload.settings)app.data.organizationSettings=payload.settings;
  }else{
    const {data,error}=await app.supabase.from('organizations').update(payload).eq('id',org.id).select('id').single();
    if(app.activeOrganization!==org)return;
    if(error||!data)return app.notify('No se pudo guardar la empresa. Verificá tus permisos y volvé a intentar.');
  }
  Object.assign(org,payload);
  const option=Array.from($('organizationSelect').options).find(row=>row.value===org.id);
  if(option)option.textContent=org.name;
  if(app.mode==='demo')app.saveDemo();
  applyBrand(org);renderSettings();app.notify('Datos de empresa actualizados');
}

async function saveCommercialSettings(event){
  event.preventDefault();
  if(app.currentMembership?.role!=='owner')return app.notify('Solo el propietario puede cambiar estas reglas.');
  const values=Object.fromEntries(new FormData(event.target));
  const prefix=values.quote_document_prefix.trim().toUpperCase();
  if(!/^[A-Z0-9-]{2,10}$/.test(prefix))return app.notify('El prefijo debe tener entre 2 y 10 letras, números o guiones.');
  const previous=app.activeOrganization?.settings||{};
  const settings={...previous,
    pipeline:{...(previous.pipeline||{}),layout:layout(values.pipeline_layout),card_limit:values.pipeline_card_limit==='all'?'all':Number(values.pipeline_card_limit),hide_empty:values.pipeline_hide_empty==='on',stale_days:Number(values.pipeline_stale_days)},
    quotes:{...(previous.quotes||{}),alert_days:Number(values.quote_alert_days),allow_annexes:values.quote_annexes==='on',document_prefix:prefix,validity_days:Number(values.quote_validity_days),tax_percent:Number(values.quote_tax_percent),margin_percent:Number(values.quote_margin_percent),delivery_weeks:Number(values.quote_delivery_weeks),payment_terms:values.quote_payment_terms.trim()}
  };
  if(app.mode==='demo'){
    app.activeOrganization.settings=settings;app.currentMembership.organizations=app.activeOrganization;app.data.organizationSettings=settings;app.saveDemo();app.applyPipelinePreferences();renderSettings();window.dispatchEvent(new CustomEvent('sc:workspace',{detail:{reason:'organization-settings'}}));app.notify('Configuración comercial guardada en la demo');return;
  }
  const {error}=await app.supabase.from('organizations').update({settings}).eq('id',app.activeOrganization.id);
  if(error)return app.notify(error.message);
  app.activeOrganization.settings=settings;app.currentMembership.organizations=app.activeOrganization;app.applyPipelinePreferences();renderSettings();window.dispatchEvent(new CustomEvent('sc:workspace',{detail:{reason:'organization-settings'}}));app.notify('Configuración comercial actualizada');
}

async function saveNotificationPreferences(event){
  event.preventDefault();const values=new FormData(event.target);
  const preferences={in_app:values.get('in_app')==='on',email:values.get('email')==='on',daily_digest:values.get('daily_digest')==='on'};
  if(app.mode==='demo'){app.currentMembership.notification_preferences=preferences;renderSettings();app.notify('Preferencias guardadas');return}
  const {error}=await app.supabase.rpc('update_my_notification_preferences',{target_organization_id:app.activeOrganization.id,new_preferences:preferences});
  if(error)return app.notify(error.message);
  app.currentMembership.notification_preferences=preferences;app.notify('Preferencias guardadas');
}

function openNewOrganization(){
  const trial=app.mode==='demo';
  if(trial?app.currentMembership?.role!=='owner':!app.canOperatePlatform())return;
  showAction(trial?'Empresas de prueba':'Nueva empresa','ESPACIO MULTIEMPRESA',trial?sampleLinks():onboarding());
  if(!trial)bindOnboarding(app,$('newOrganizationForm'),()=>{
    location.replace(location.pathname+'?view=platform');
  });
}


function openMemberPermissions(userId){
  const member=membership(userId),person=profile(userId);if(!member||!person)return;
  const defaults=new Set(app.rolePermissionDefaults.filter(item=>item.role===member.role&&item.allowed!==false).map(item=>item.permission_code));
  const overrides=member.permission_overrides||{};
  const groups=Object.groupBy?Object.groupBy(permissionCatalog(),item=>item.module):permissionCatalog().reduce((result,item)=>((result[item.module]??=[]).push(item),result),{});
  const fields=Object.entries(groups).map(([module,items])=>'<fieldset class="permission-group"><legend>'+esc(module)+'</legend>'+items.map(item=>{const base=member.role==='owner'||defaults.has(item.code),allowed=Object.prototype.hasOwnProperty.call(overrides,item.code)?overrides[item.code]:base;return '<label class="permission-toggle"><span><b>'+esc(item.label)+'</b><small>'+esc(item.description||item.code)+'</small></span><span class="toggle-field"><input type="checkbox" name="permission" value="'+esc(item.code)+'" data-default="'+String(base)+'" '+(allowed?'checked':'')+' '+(member.role==='owner'?'disabled':'')+'><span></span></span></label>'}).join('')+'</fieldset>').join('');
  showAction('Permisos de '+person.full_name,'CONTROL DE ACCESO','<form id="memberPermissionForm"><div class="permission-member-head"><span class="avatar">'+esc(app.format.initials(person.full_name))+'</span><div><b>'+esc(person.full_name)+'</b><small>'+esc(app.format.roleLabel(member.role))+' · @'+esc(person.username)+'</small></div></div><div class="permission-groups">'+fields+'</div><div class="form-actions"><button type="button" class="btn btn-secondary" data-close="actionModal">Cancelar</button><button class="btn btn-primary" type="submit" '+(member.role==='owner'?'disabled':'')+'>Guardar permisos</button></div></form>',{wide:true});
  const records=$('memberPermissionForm').querySelector('[value="employees.records"]');
  if(records&&app.currentMembership?.role!=='owner'){
    records.disabled=true;
    records.closest('label').querySelector('small').textContent='Solo el propietario puede delegar este permiso.';
  }
  $('memberPermissionForm').onsubmit=event=>saveMemberPermissions(event,person,member);
}
async function saveMemberPermissions(event,person,member){
  event.preventDefault();const overrides={};
  event.target.querySelectorAll('input[name="permission"]').forEach(input=>{const value=input.checked,base=input.dataset.default==='true';if(value!==base)overrides[input.value]=value});
  if(app.mode==='demo'){member.permission_overrides=overrides;app.closeModal('actionModal');app.saveDemo();app.notify('Permisos actualizados');return}
  const {error}=await app.supabase.rpc('upsert_organization_member',{target_organization_id:app.activeOrganization.id,target_username:person.username,new_role:member.role,new_active:member.active!==false,new_permission_overrides:overrides});
  if(error)return app.notify(error.message);
  app.closeModal('actionModal');await app.reload();app.notify('Permisos actualizados');
}

function openTaskDetail(taskId){
  const item=task(taskId),org=app.activeOrganization?.id;
  if(!item||item.organization_id!==org||!viewAllowed(app,'tasks'))return;
  const previous=$('actionBody').querySelector('.task-detail');
  const same=!$('actionModal').hidden&&previous?.dataset.taskId===taskId&&previous.dataset.org===org;
  const draft=same?$('taskCommentForm')?.elements.body.value:'';
  const position=same?$('actionBody').scrollTop:0;
  const comments=app.data.taskComments.filter(comment=>comment.task_id===taskId&&comment.organization_id===org);
  const checklist=Array.isArray(item.checklist)?item.checklist.filter(entry=>entry&&entry.id&&entry.label):[];
  const completedItems=checklist.filter(entry=>entry.done).length;
  const subtasks=app.data.tasks.filter(entry=>entry.parent_task_id===taskId&&entry.organization_id===org);
  const watched=app.data.taskWatchers.some(watcher=>watcher.task_id===taskId&&watcher.user_id===app.currentUser?.id);
  const status={pendiente:'Pendiente',en_progreso:'En progreso',completada:'Completada',cancelada:'Cancelada'}[item.status]||item.status;
  const checklistMarkup='<section class="task-work-section"><div class="task-section-head"><div><span class="eyebrow">CHECKLIST</span><h3>Pasos de la tarea</h3></div><strong>'+completedItems+'/'+checklist.length+'</strong></div><div class="task-progress-track"><i style="width:'+(checklist.length?Math.round(completedItems/checklist.length*100):0)+'%"></i></div><div class="checklist-list">'+(checklist.length?checklist.map(entry=>'<div class="checklist-row '+(entry.done?'is-done':'')+'"><button type="button" data-checklist-toggle="'+item.id+'" data-checklist-item="'+esc(entry.id)+'" aria-label="'+(entry.done?'Marcar pendiente':'Marcar completado')+'"><i data-lucide="'+(entry.done?'circle-check-big':'circle')+'"></i></button><span>'+esc(entry.label)+'</span>'+(app.hasPermission('tasks.write')?'<button type="button" class="checklist-remove" data-checklist-remove="'+item.id+'" data-checklist-item="'+esc(entry.id)+'" aria-label="Eliminar paso"><i data-lucide="x"></i></button>':'')+'</div>').join(''):'<div class="task-empty-inline">Todavía no hay pasos definidos.</div>')+'</div>'+(app.hasPermission('tasks.write')?'<form id="taskChecklistForm" class="task-inline-form"><input name="label" maxlength="180" required placeholder="Agregar un paso concreto"><button class="icon-btn" type="submit" aria-label="Agregar paso"><i data-lucide="plus"></i></button></form>':'')+'</section>';
  const memberOptions=app.data.organizationMemberships.filter(entry=>entry.active!==false).map(entry=>profile(entry.user_id)).filter(Boolean).map(person=>'<option value="'+person.id+'" '+(person.id===item.assigned_to?'selected':'')+'>'+esc(person.full_name)+'</option>').join('');
  const subtasksMarkup='<section class="task-work-section"><div class="task-section-head"><div><span class="eyebrow">SUBTAREAS</span><h3>Trabajo relacionado</h3></div><strong>'+subtasks.filter(entry=>entry.status==='completada').length+'/'+subtasks.length+'</strong></div><div class="subtask-list">'+(subtasks.length?subtasks.map(entry=>'<article class="subtask-row"><button type="button" class="subtask-open" data-task-open="'+entry.id+'"><i data-lucide="'+(entry.status==='completada'?'circle-check-big':'circle-dashed')+'"></i><span><b>'+esc(entry.title)+'</b><small>'+esc(profile(entry.assigned_to)?.full_name||'Sin asignar')+' · '+app.format.fmtDateTime(entry.due_at)+'</small></span></button>'+(app.hasPermission('tasks.write')?'<button type="button" class="mini-btn" data-subtask-toggle="'+entry.id+'" data-parent-task="'+item.id+'">'+(entry.status==='completada'?'Reabrir':'Completar')+'</button>':'')+'</article>').join(''):'<div class="task-empty-inline">Sin subtareas pendientes.</div>')+'</div>'+(app.hasPermission('tasks.write')?'<form id="taskSubtaskForm" class="task-subtask-form"><input name="title" maxlength="180" required placeholder="Nueva subtarea"><select name="assigned_to"><option value="">Sin asignar</option>'+memberOptions+'</select><button class="btn btn-secondary" type="submit"><i data-lucide="corner-down-right"></i>Agregar</button></form>':'')+'</section>';
  const commentsMarkup='<section class="comment-section"><div class="settings-section-head"><span class="settings-icon"><i data-lucide="messages-square"></i></span><div><h3>Conversación</h3><p>'+comments.length+' comentario'+(comments.length===1?'':'s')+'</p></div></div><div class="comment-list">'+(comments.length?comments.map(comment=>'<article class="comment"><span class="avatar">'+esc(app.format.initials(profile(comment.author_id)?.full_name||'Usuario'))+'</span><div><b>'+esc(profile(comment.author_id)?.full_name||'Usuario')+'</b><time>'+app.format.fmtDateTime(comment.created_at)+'</time><p>'+esc(comment.body)+'</p></div></article>').join(''):'<div class="popover-empty"><b>Sin comentarios</b><span>Dejá una actualización para el equipo.</span></div>')+'</div>'+(app.hasPermission('tasks.comment')?'<form id="taskCommentForm" class="comment-form"><textarea name="body" required maxlength="5000" placeholder="Escribí una actualización. Podés mencionar con @usuario."></textarea><button class="btn btn-primary" type="submit"><i data-lucide="send"></i>Comentar</button></form>':'')+'</section>';
  showAction(item.title,'DETALLE DE TAREA','<div class="task-detail"><div class="task-detail-grid"><div><span>Estado</span><b>'+esc(status)+'</b></div><div><span>Responsable</span><b>'+esc(profile(item.assigned_to)?.full_name||'Sin asignar')+'</b></div><div><span>Prioridad</span><b>'+esc(item.priority)+'</b></div><div><span>Vencimiento</span><b>'+app.format.fmtDateTime(item.due_at)+'</b></div></div><p class="task-description">'+esc(item.description||'Sin descripción')+'</p><div class="task-detail-actions"><button type="button" class="btn btn-secondary" data-task-watch="'+item.id+'"><i data-lucide="'+(watched?'eye-off':'eye')+'"></i>'+(watched?'Dejar de seguir':'Seguir tarea')+'</button></div><div class="task-work-grid">'+checklistMarkup+subtasksMarkup+'</div>'+commentsMarkup+'</div>',{wide:true});
  setupCollaboration(app,item,persistTaskPatch);
  if(draft&&$('taskCommentForm'))$('taskCommentForm').elements.body.value=draft;
  if(position)$('actionBody').scrollTop=position;
  $('taskCommentForm')?.addEventListener('submit',event=>saveTaskComment(event,item.id));
  $('taskChecklistForm')?.addEventListener('submit',event=>addChecklistItem(event,item.id));
  $('taskSubtaskForm')?.addEventListener('submit',event=>addSubtask(event,item));
}
async function persistTaskPatch(taskId,patch,parentTaskId=taskId){
  const item=task(taskId),org=app.activeOrganization?.id;
  if(!item||item.organization_id!==org||!viewAllowed(app,'tasks')||!app.hasPermission('tasks.write'))return false;
  const detail=$('actionBody').querySelector('.task-detail');
  if(app.mode==='demo'){
    Object.assign(item,patch,{updated_at:new Date().toISOString()});app.saveDemo();
  }else{
    const {error}=await app.supabase.from('tasks').update(patch).eq('organization_id',org).eq('id',taskId).select('id').single();
    if(error){app.notify('No se pudo guardar la tarea. Revisá los datos y tus permisos.');return false}
    if(app.activeOrganization?.id!==org)return false;
    await app.reload();
  }
  if(detail?.isConnected&&!$('actionModal').hidden&&detail.dataset.taskId===parentTaskId)openTaskDetail(parentTaskId);
  return true;
}
async function addChecklistItem(event,taskId){
  event.preventDefault();const item=task(taskId),label=new FormData(event.target).get('label').trim();if(!item||!label)return;
  const checklist=Array.isArray(item.checklist)?item.checklist.slice():[];
  checklist.push({id:crypto.randomUUID(),label,done:false});
  if(await persistTaskPatch(taskId,{checklist}))app.notify('Paso agregado');
}
async function updateChecklist(taskId,itemId,action){
  const item=task(taskId);if(!item)return;
  const checklist=(Array.isArray(item.checklist)?item.checklist:[]).map(entry=>({...entry}));
  const next=action==='remove'?checklist.filter(entry=>entry.id!==itemId):checklist.map(entry=>entry.id===itemId?{...entry,done:!entry.done}:entry);
  await persistTaskPatch(taskId,{checklist:next});
}
async function addSubtask(event,parent){
  event.preventDefault();const values=new FormData(event.target),title=values.get('title').trim();if(!title)return;
  const payload={organization_id:app.activeOrganization.id,parent_task_id:parent.id,project_id:parent.project_id||null,prospect_id:parent.prospect_id||null,assigned_to:values.get('assigned_to')||null,created_by:app.currentUser.id,title,description:null,priority:parent.priority||'media',status:'pendiente',due_at:parent.due_at||null,checklist:[]};
  if(app.mode==='demo'){app.data.tasks.push({id:crypto.randomUUID(),...payload,created_at:new Date().toISOString(),updated_at:new Date().toISOString()});app.saveDemo();openTaskDetail(parent.id);app.notify('Subtarea creada');return}
  const {error}=await app.supabase.from('tasks').insert(payload);if(error)return app.notify(error.message);
  await app.reload();openTaskDetail(parent.id);app.notify('Subtarea creada');
}
async function toggleSubtask(taskId,parentTaskId){
  const item=task(taskId);if(!item)return;
  const status=item.status==='completada'?'pendiente':'completada';
  await persistTaskPatch(taskId,{status,completed_at:status==='completada'?new Date().toISOString():null},parentTaskId);
}
async function saveTaskComment(event,taskId){
  event.preventDefault();
  const form=event.target,body=form.elements.body.value.trim(),org=app.activeOrganization?.id;
  if(!body||task(taskId)?.organization_id!==org||!app.hasPermission('tasks.comment')||!viewAllowed(app,'tasks'))return;
  const mentions=mentionedUsers(app,body);
  if(mentions.length>30)return app.notify('Mencioná como máximo a 30 personas por comentario.');
  const payload={organization_id:org,task_id:taskId,author_id:app.currentUser.id,body,mentions};
  const button=form.querySelector('[type=submit]');
  if(button.disabled)return;
  button.disabled=true;
  try{
    if(app.mode==='demo'){
      app.data.taskComments.push({...payload,id:crypto.randomUUID(),created_at:new Date().toISOString()});
      app.saveDemo();
    }else{
      const {error}=await app.supabase.from('task_comments').insert(payload);
      if(error)return app.notify('No se pudo publicar. Revisá las menciones y tus permisos.');
      if(app.activeOrganization?.id!==org)return;
      await app.reload();
    }
    if(!form.isConnected||$('actionModal').hidden||app.activeOrganization?.id!==org)return;
    if(form.elements.body.value.trim()===body)form.reset();
    openTaskDetail(taskId);app.notify('Comentario publicado');
  }finally{button.disabled=false}
}
async function toggleTaskWatch(taskId){
  const existing=app.data.taskWatchers.find(item=>item.task_id===taskId&&item.user_id===app.currentUser.id);
  if(app.mode==='demo'){
    if(existing)app.data.taskWatchers=app.data.taskWatchers.filter(item=>item!==existing);else app.data.taskWatchers.push({organization_id:app.activeOrganization.id,task_id:taskId,user_id:app.currentUser.id});
    app.saveDemo();openTaskDetail(taskId);return;
  }
  const query=existing?app.supabase.from('task_watchers').delete().eq('task_id',taskId).eq('user_id',app.currentUser.id):app.supabase.from('task_watchers').insert({organization_id:app.activeOrganization.id,task_id:taskId,user_id:app.currentUser.id});
  const {error}=await query;if(error)return app.notify(error.message);
  await app.reload();openTaskDetail(taskId);
}

function commercialRecipient(kind,id){
  const org=app.activeOrganization?.id;
  const find=rows=>rows.find(row=>row.id===id&&row.organization_id===org);
  if(kind==='client'&&app.hasPermission('clients.view'))return find(app.data.clients);
  if(kind==='prospect'&&app.hasPermission('crm.view'))return find(app.data.prospects);
  if(kind==='proposal'&&app.hasPermission('quotes.view')&&app.hasPermission('crm.view')){
    const quote=find(app.data.proposals);
    const lead=quote&&app.data.prospects.find(row=>row.id===quote.prospect_id&&row.organization_id===org);
    if(lead)return {...lead,quote};
  }
}
function openCommercialMail(kind,id){
  if(!app.hasPermission('communications.send'))return;
  const contact=commercialRecipient(kind,id);
  if(!contact)return app.notify('El registro ya no está disponible en esta empresa.');
  for(const modal of ['client360Modal','detailModal'])if(!$(modal).hidden)app.closeModal(modal);
  openEmailComposer({kind,id});
  const form=$('emailComposerForm'),quote=contact.quote;
  const subject=quote?'Seguimiento de '+(quote.document_code||'presupuesto')+' · v'+quote.version:'Seguimiento de '+contact.business_name;
  form.elements.to.value=contact.email||'';
  form.elements.subject.value=subject.slice(0,240);
  if(quote){
    form.elements.body.value='Hola'+(contact.contact_name?' '+contact.contact_name:'')+',\n\n¿Pudiste revisar la propuesta '+(quote.project_name||quote.title)+'? Quedo a disposición para resolver tus dudas.'+form.elements.body.value;
    form.prepareQuote=prepareSalesMail(app,form,quote);
  }
}
function openEmailComposer({invoiceId=null,attachmentPath=null,kind=null,id=null}={}){
  const inv=invoice(invoiceId),customer=client(inv?.client_id),templates=app.data.emailTemplates||[];
  showAction('Nuevo correo','COMUNICACIÓN TRAZABLE','<form class="action-form" id="emailComposerForm"><label class="full-field">Plantilla<select name="template"><option value="">Sin plantilla</option>'+templates.map(item=>'<option value="'+item.id+'">'+esc(item.name)+'</option>').join('')+'</select></label><label class="full-field">Para<input name="to" type="text" required value="'+esc(customer?.email||'')+'" placeholder="cliente@empresa.com"></label><label class="full-field">Asunto<input name="subject" required maxlength="240" value="'+esc(inv?'Comprobante interno '+inv.internal_number:'')+'"></label><label class="full-field">Mensaje<textarea name="body" rows="8" required placeholder="Escribí el mensaje para el destinatario.">'+esc(inv?'Hola '+(customer?.contact_name||'')+',\n\nAdjuntamos el comprobante interno '+inv.internal_number+'.\n\nSaludos,\n'+(app.activeOrganization?.name||'SC Gestión'):'')+'</textarea></label><input type="hidden" name="invoice_id" value="'+esc(invoiceId||'')+'"><input type="hidden" name="attachment_path" value="'+esc(attachmentPath||'')+'">'+(attachmentPath?'<p class="module-form-note"><i data-lucide="paperclip"></i> Se adjuntará el PDF generado.</p>':'')+'<div class="form-actions"><button type="button" class="btn btn-secondary" data-close="actionModal">Cancelar</button><button class="btn btn-secondary" type="submit" name="intent" value="draft">Guardar borrador</button><button class="btn btn-primary" type="submit" name="intent" value="send"><i data-lucide="send"></i>Enviar ahora</button></div></form>',{wide:true});
  const signature=app.data.industry?.mail_signature;
  if(signature)$('emailComposerForm').elements.body.value+='\n\n'+signature;
  const org=app.activeOrganization.id;
  $('emailComposerForm').onsubmit=event=>saveEmail(event,{org,kind,id});
  $('emailComposerForm').elements.template.onchange=event=>{const template=templates.find(item=>item.id===event.target.value);if(template){event.target.form.elements.subject.value=template.subject;event.target.form.elements.body.value=htmlToText(template.html_body)+(signature?'\n\n'+signature:'')}};
}
const htmlToText=html=>String(html||'').replace(/<br\s*\/?\s*>/gi,'\n').replace(/<[^>]+>/g,'').trim();
const parseEmails=value=>String(value||'').split(/[;,\s]+/).map(item=>item.trim()).filter(Boolean);
async function saveEmail(event,{org,kind,id}){
  event.preventDefault();const values=new FormData(event.target),intent=event.submitter?.value||'draft';
  const form=event.target;
  if(form.dataset.busy||!app.hasPermission('communications.send')||org!==app.activeOrganization.id||
    (kind&&!commercialRecipient(kind,id)))return app.notify('Revisá el acceso y la empresa activa antes de guardar.');
  const recipients=parseEmails(values.get('to'));if(!recipients.length||recipients.some(address=>!/^\S+@\S+\.\S+$/.test(address)))return app.notify('Revisá los destinatarios.');
  const message={organization_id:app.activeOrganization.id,created_by:app.currentUser.id,to_addresses:recipients,cc_addresses:[],subject:values.get('subject').trim(),html_body:esc(values.get('body')).replace(/\n/g,'<br>'),text_body:values.get('body').trim(),attachment_paths:values.get('attachment_path')?[values.get('attachment_path')]:[],related_type:values.get('invoice_id')?'invoice':kind||'general',related_id:values.get('invoice_id')||id||null,status:intent==='send'?'queued':'draft'};
  form.dataset.busy='yes';form.inert=true;
  try{
    if(kind==='proposal'&&(!form.prepareQuote||!await form.prepareQuote(message,intent==='send')))return;
    if(org!==app.activeOrganization?.id||message.created_by!==app.currentUser?.id||!form.isConnected||form.closest('[hidden]'))return;
    if(app.mode==='demo'){message.id??=crypto.randomUUID();message.created_at=new Date().toISOString();if(intent==='send'){message.status='sent';message.sent_at=new Date().toISOString()}app.data.emailMessages.unshift(message);app.closeModal('actionModal');app.saveDemo();app.notify(intent==='send'?'Correo simulado enviado':'Borrador guardado');return}
    const {data:created,error}=await app.supabase.from('email_messages').insert(message).select('*').single();
    if(error)return app.notify('No se pudo guardar el correo. Revisá tus permisos.');
    if(org!==app.activeOrganization?.id||message.created_by!==app.currentUser?.id)return;
    if(intent==='send'){
      const {error:sendError}=await app.supabase.functions.invoke('communications',{body:{action:'send',message_id:created.id}});
      if(sendError){
        if(form.isConnected)app.closeModal('actionModal');
        await app.reload();return app.notify('No pudimos confirmar el envío. Revisá Comunicaciones antes de volver a intentarlo.');
      }
    }
    if(form.isConnected)app.closeModal('actionModal');
    await app.reload();app.notify(intent==='send'?'Correo enviado':'Borrador guardado');
  }catch{app.notify('No pudimos confirmar la operación. Revisá Comunicaciones antes de volver a intentar.')}
  finally{delete form.dataset.busy;form.inert=false}
}

async function invoiceEmail(invoiceId){
  app.notify('Preparando PDF adjunto...');
  const result=await generateInvoicePdf(invoiceId,{download:false});if(!result)return;
  openEmailComposer({invoiceId,attachmentPath:result.storagePath});
}

async function generateInvoicePdf(invoiceId,{download=true}={}){
  const inv=invoice(invoiceId);if(!inv)return null;
  const customer=client(inv.client_id)||{};const org=app.activeOrganization||{};
  const items=app.data.invoiceItems.filter(item=>item.invoice_id===invoiceId);
  const doc=new jsPDF({unit:'mm',format:'a4',compress:true});
  const logo=await pdfLogo(org);
  if(app.activeOrganization?.id!==org.id)return null;
  placeLogo(doc,logo,16,13,34,15);
  doc.setTextColor(31,47,60);doc.setFont('helvetica','bold');doc.setFontSize(15);doc.text(org.name||'Soluciones Conectadas',194,18,{align:'right'});doc.setFont('helvetica','normal');doc.setFontSize(8);doc.setTextColor(94,115,130);doc.text('DOCUMENTO INTERNO NO FISCAL',194,24,{align:'right'});
  doc.setDrawColor(211,224,233);doc.line(16,34,194,34);doc.setTextColor(31,47,60);doc.setFont('helvetica','bold');doc.setFontSize(20);doc.text('Comprobante interno',16,49);doc.setFontSize(10);doc.text(inv.internal_number||'Sin número',16,57);
  doc.setFont('helvetica','normal');doc.setTextColor(94,115,130);doc.text('Fecha',120,46);doc.text('Vencimiento',120,54);doc.text('Estado',120,62);doc.setTextColor(31,47,60);doc.text(app.format.fmtDate(inv.issue_date||inv.created_at),194,46,{align:'right'});doc.text(app.format.fmtDate(inv.due_date),194,54,{align:'right'});doc.text(app.format.labelFrom(inv.status),194,62,{align:'right'});
  doc.setFillColor(245,249,252);doc.roundedRect(16,70,178,30,2,2,'F');doc.setTextColor(94,115,130);doc.setFontSize(8);doc.text('CLIENTE',22,79);doc.setTextColor(31,47,60);doc.setFont('helvetica','bold');doc.setFontSize(11);doc.text(customer.business_name||'Sin cliente asociado',22,87);doc.setFont('helvetica','normal');doc.setFontSize(8);doc.text([customer.tax_identifier,customer.email,customer.phone].filter(Boolean).join(' · ')||'Sin datos adicionales',22,94);
  let y=112;doc.setFont('helvetica','bold');doc.setFontSize(9);doc.text('DETALLE',16,y);y+=8;doc.setFillColor(43,58,70);doc.rect(16,y-5,178,8,'F');doc.setTextColor(255,255,255);doc.text('Concepto',20,y);doc.text('Cantidad',132,y,{align:'right'});doc.text('Precio',160,y,{align:'right'});doc.text('Subtotal',190,y,{align:'right'});y+=8;
  const lines=items.length?items:[{description:inv.description||'Servicios profesionales',quantity:1,unit_price:inv.subtotal||inv.total,subtotal:inv.subtotal||inv.total}];
  lines.forEach((item,index)=>{if(y>245){doc.addPage();y=22}if(index%2===0){doc.setFillColor(248,250,252);doc.rect(16,y-5,178,9,'F')}doc.setTextColor(31,47,60);doc.setFont('helvetica','normal');doc.setFontSize(8);doc.text(String(item.description||'Concepto').slice(0,70),20,y);doc.text(String(item.quantity||1),132,y,{align:'right'});doc.text(app.format.money(item.unit_price||0,inv.currency),160,y,{align:'right'});doc.text(app.format.money(item.subtotal||0,inv.currency),190,y,{align:'right'});y+=10});
  y=Math.max(y+6,175);doc.setDrawColor(211,224,233);doc.line(120,y,194,y);doc.setFontSize(9);doc.setTextColor(94,115,130);doc.text('Subtotal',150,y+9,{align:'right'});doc.text('Impuestos',150,y+17,{align:'right'});doc.setFont('helvetica','bold');doc.setFontSize(13);doc.setTextColor(31,47,60);doc.text('TOTAL',150,y+28,{align:'right'});doc.setFont('helvetica','normal');doc.setFontSize(9);doc.text(app.format.money(inv.subtotal||0,inv.currency),194,y+9,{align:'right'});doc.text(app.format.money(inv.tax_amount||0,inv.currency),194,y+17,{align:'right'});doc.setFont('helvetica','bold');doc.setFontSize(13);doc.text(app.format.money(inv.total||0,inv.currency),194,y+28,{align:'right'});
  doc.setFont('helvetica','bold');doc.setFontSize(42);doc.setTextColor(225,232,237);doc.text('NO FISCAL',105,155,{align:'center',angle:35});doc.setFont('helvetica','normal');doc.setFontSize(7);doc.setTextColor(110,128,141);doc.text('Generado por SC Gestión · Documento interno sin validez fiscal',105,286,{align:'center'});
  const fileName=(inv.internal_number||'comprobante').replace(/[^a-z0-9_-]+/gi,'-')+'.pdf';const blob=doc.output('blob');let storagePath=null;
  if(app.mode==='supabase'){
    storagePath=app.activeOrganization.id+'/invoices/'+inv.id+'/'+Date.now()+'-'+fileName;
    const {error:uploadError}=await app.supabase.storage.from('generated-pdfs').upload(storagePath,blob,{contentType:'application/pdf',upsert:false});if(uploadError){app.notify(uploadError.message);return null}
    const version=app.data.generatedDocuments.filter(item=>item.invoice_id===inv.id).length+1;
    const {error:recordError}=await app.supabase.from('generated_documents').insert({organization_id:app.activeOrganization.id,invoice_id:inv.id,document_type:'invoice_pdf',version,storage_path:storagePath,file_name:fileName,created_by:app.currentUser.id});if(recordError){app.notify(recordError.message);return null}
    await app.reload();
  }else{
    storagePath='demo/'+fileName;app.data.generatedDocuments.push({id:crypto.randomUUID(),organization_id:app.activeOrganization.id,invoice_id:inv.id,document_type:'invoice_pdf',version:1,storage_path:storagePath,file_name:fileName,created_at:new Date().toISOString()});app.saveDemo();
  }
  if(download)doc.save(fileName);
  app.notify(download?'PDF generado':'PDF preparado');return {storagePath,fileName,blob};
}

async function markNotification(id,entity){
  const item=app.data.notifications.find(row=>row.id===id);if(!item)return;
  if(!item.read_at){item.read_at=new Date().toISOString();if(app.mode==='supabase')await app.supabase.from('notifications').update({read_at:item.read_at}).eq('id',id);renderNotifications()}
  closePopovers();
  if(item.organization_id!==app.activeOrganization?.id||item.user_id!==app.currentUser?.id||!item.entity_id)return;
  const target=item.entity_id;
  if(['prospects','clients','proposals'].includes(entity))openSales(app,entity,target,'team');
  if(entity==='task'){
    app.setView('tasks');
    if(app.activeView==='tasks')openTaskDetail(target);
  }
  if(entity==='projects'&&viewAllowed(app,'projects')&&app.data.projects.some(p=>p.id===target&&p.organization_id===item.organization_id)){
    const url=new URL(location.href);
    url.searchParams.set('project',target);url.searchParams.set('section','team');
    history.pushState(history.state,'',url);app.setView('projects');
  }
  if(entity==='support'&&viewAllowed(app,'support')){
    app.setView('support');
    const view=$('supportView'),filter=view.querySelector('[data-filter]');
    if(!filter)return;
    view.querySelector('[data-find]').value='';
    filter.value='all';filter.dispatchEvent(new Event('change'));
    const button=Array.from(view.querySelectorAll('[data-ticket]')).find(b=>b.dataset.ticket===target);
    button?.click();
    if(button)view.querySelector('[data-pane=team]')?.click();
  }
  if(entity?.startsWith('record_')){
    const {openMention}=await import('./record-dialog.js');
    if(item.organization_id===app.activeOrganization?.id)await openMention(app,entity.slice(7),target);
  }
  if(entity==='operations')app.setView('operations',{order:target});
}
async function markAllNotifications(){
  const now=new Date().toISOString();app.data.notifications.forEach(item=>{if(!item.read_at)item.read_at=now});
  if(app.mode==='supabase')await app.supabase.from('notifications').update({read_at:now}).eq('organization_id',app.activeOrganization.id).eq('user_id',app.currentUser.id).is('read_at',null);
  renderNotifications();app.notify('Notificaciones marcadas como leídas');
}

async function integrationError(error){
  try{
    if(error?.context instanceof Response)return await error.context.clone().json();
  }catch{}
  return {message:error?.message||'No se pudo verificar la integración.'};
}

async function checkIntegration(kind,{silent=false}={}){
  if(app.mode==='demo'){
    integrationState[kind]=kind==='chatgpt'?{configured:true,provider_approved:true,oauth_ready:true,connected:true,message:'Cuenta demo conectada.',account:{label:'Maikol Betancourt',email:'maikol@demo.local'},models:[{slug:'gpt-5-mini',display_name:'GPT-5 Mini'},{slug:'gpt-5',display_name:'GPT-5'}],available_models:['gpt-5-mini','gpt-5']}:{configured:true,connected:true};
    renderSettings();return integrationState[kind];
  }
  const functionName=kind==='chatgpt'?'chatgpt-oauth':'communications';
  const action=kind==='chatgpt'?'status':'connection_status';
  const {data,error}=await app.supabase.functions.invoke(functionName,{body:{action,organization_id:app.activeOrganization.id}});
  integrationState[kind]=error?{configured:false,connected:false,...await integrationError(error),error:true}:{...data,connected:data?.connected??data?.configured===true};
  renderSettings();
  if(!silent&&kind==='email')app.notify(error?'No se pudo comprobar la configuración.':data?.configured?'Variables presentes. Envío sin probar.':'Falta la clave de envío o el remitente.');
  else if(!silent)app.notify(integrationState[kind].connected?'Integración disponible':integrationState[kind].message||'La integración requiere configuración');
  return integrationState[kind];
}

async function openIntegrationSetup(kind){
  const status=await checkIntegration(kind,{silent:true});
  if(kind==='chatgpt'){
    const account=status?.account||{};
    const models=(status?.models||[]).map(model=>model.display_name||model.slug).filter(Boolean);
    const providerPending=status?.code==='CHATGPT_PROVIDER_ACCESS_REQUIRED';
    const details=status?.connected?'<div class="integration-detail-grid"><div><span>Cuenta conectada</span><b>'+esc(account.label||account.email||'Cuenta de ChatGPT')+'</b></div><div><span>Email</span><b>'+esc(account.email||'No informado')+'</b></div><div><span>Vencimiento de sesión</span><b>'+esc(status.expires_at?app.format.fmtDateTime(status.expires_at):'Renovación automática')+'</b></div><div><span>Última verificación</span><b>'+esc(status.last_verified_at?app.format.fmtDateTime(status.last_verified_at):'Pendiente')+'</b></div><div class="full"><span>Modelos disponibles para esta cuenta</span><b>'+esc(models.join(', ')||'Actualizar catálogo')+'</b></div></div>':'';
    const actions=status?.connected
      ?'<button type="button" class="btn btn-secondary" data-chatgpt-action="models"><i data-lucide="refresh-cw"></i>Actualizar modelos</button><button type="button" class="btn btn-secondary" data-chatgpt-action="reconnect"><i data-lucide="rotate-cw"></i>Reconectar</button><button type="button" class="btn btn-secondary" data-chatgpt-action="switch"><i data-lucide="users-round"></i>Cambiar cuenta</button><button type="button" class="btn btn-secondary danger-soft" data-chatgpt-action="disconnect"><i data-lucide="unplug"></i>Desconectar</button>'
      :providerPending
        ?'<a class="btn btn-primary" href="https://developers.openai.com/siwc/request-client-id" target="_blank" rel="noopener"><i data-lucide="external-link"></i>Solicitar habilitación</a>'
        :'<button type="button" class="btn btn-primary" data-chatgpt-action="connect"><i data-lucide="log-in"></i>Conectar con ChatGPT</button>';
    showAction('Conectar con ChatGPT','CUENTA DE IA','<div class="integration-setup"><section class="integration-setup-status '+(status?.connected?'is-connected':'is-pending')+'"><i data-lucide="'+(status?.connected?'badge-check':providerPending?'clock-3':'circle-alert')+'"></i><div><b>'+(status?.connected?'Cuenta conectada':providerPending?'Habilitación del proveedor pendiente':'ChatGPT sin conectar')+'</b><p>'+esc(status?.message||'Iniciá sesión con la cuenta de ChatGPT que usará esta empresa.')+'</p></div></section>'+details+'<section class="integration-setup-copy"><h3>Inicio de sesión oficial, sin claves manuales</h3><p>SC usa Authorization Code con PKCE. Los tokens se cifran y permanecen exclusivamente en el servidor; el navegador no guarda cookies, contraseñas ni credenciales de ChatGPT.</p></section><ol class="integration-steps"><li><span>1</span><div><b>Elegí la cuenta</b><p>ChatGPT mostrará su pantalla oficial de acceso y consentimiento.</p></div></li><li><span>2</span><div><b>Asociación por empresa</b><p>La cuenta queda vinculada únicamente a la empresa activa y puede cambiarse cuando sea necesario.</p></div></li><li><span>3</span><div><b>Modelos de la cuenta</b><p>Agent Studio mostrará solo los modelos que esa cuenta tenga disponibles.</p></div></li></ol><div class="integration-setup-actions">'+actions+'</div></div>',{wide:true});
    return;
  }
  const projectRef=app.mode==='supabase'&&(window.SC_CONFIG?.SUPABASE_URL||'').match(/^https:\/\/([a-z0-9]{20})\.supabase\.co\/?$/)?.[1];
  const secretsUrl=projectRef?'https://supabase.com/dashboard/project/'+projectRef+'/functions/secrets':'';
  const required=['RESEND_API_KEY','RESEND_FROM','RESEND_REPLY_TO'];
  const ready=status?.configured&&!status?.error;
  const target=projectRef?`<p>Proyecto de este ERP · <code>${esc(projectRef)}</code></p>
    <p>Si ves una organización vacía, pedí acceso al proyecto existente desde el equipo de Supabase. No crees otro proyecto.</p>`:
    '<p>Para administrar secretos, ingresá al ERP conectado a Supabase.</p>';
  showAction('Configurar Resend','INTEGRACIÓN SEGURA',`<div class="integration-setup">
    <section class="integration-setup-status ${ready?'is-connected':'is-pending'}"><i data-lucide="${ready?'badge-check':'circle-alert'}"></i>
      <div><b>${app.mode==='demo'?'Simulación local':ready?'Variables obligatorias presentes':status?.error?'No se pudo consultar la configuración':'Configuración pendiente'}</b>
      <p>Se comprueba la presencia de la clave y el remitente. La entrega requiere una prueba de envío por separado.</p></div></section>
    <section class="integration-setup-copy"><h3>Destino de los secretos</h3>${target}</section>
    <ol class="integration-steps">
      <li><span>1</span><div><b>Ingresá a Resend</b><p>Usá una clave con permiso de envío y un dominio verificado.</p></div></li>
      <li><span>2</span><div><b>Configurá Supabase Secrets</b><p>${required.map(name=>'<code>'+name+'</code>').join(' ')}</p>
        <p>La dirección de respuesta es opcional. Cargá los valores solo en el panel privado de Supabase.</p></div></li>
      <li><span>3</span><div><b>Volvé a comprobar las variables</b><p>La comprobación no envía correos.</p></div></li>
    </ol><div class="integration-setup-actions">
      <a class="btn btn-secondary" href="https://resend.com/api-keys" target="_blank" rel="noopener">Abrir Resend</a>
      ${secretsUrl?'<a class="btn btn-secondary" href="'+secretsUrl+'" target="_blank" rel="noopener">Abrir secretos</a>':''}
      <button type="button" class="btn btn-secondary" data-copy-integration="email">Copiar variables</button>
      <button type="button" class="btn btn-primary" data-retry-integration="email">Comprobar variables</button>
    </div></div>`,{wide:true});
}

async function chatGptAction(action){
  if(app.mode==='demo'){
    if(action==='disconnect')integrationState.chatgpt={configured:true,provider_approved:true,oauth_ready:true,connected:false,code:'CHATGPT_NOT_CONNECTED',message:'Todavía no hay una cuenta de ChatGPT conectada a esta empresa.'};
    else integrationState.chatgpt={configured:true,provider_approved:true,oauth_ready:true,connected:true,message:'Cuenta demo conectada.',account:{label:'Maikol Betancourt',email:'maikol@demo.local'},models:[{slug:'gpt-5-mini',display_name:'GPT-5 Mini'},{slug:'gpt-5',display_name:'GPT-5'}],available_models:['gpt-5-mini','gpt-5']};
    app.closeModal('actionModal');renderSettings();app.notify(action==='disconnect'?'Cuenta desconectada en la demo':'Cuenta demo actualizada');return;
  }
  if(action==='disconnect'&&!confirm('¿Desconectar la cuenta de ChatGPT de esta empresa? Los agentes dejarán de ejecutarse.'))return;
  const requestAction=['connect','reconnect','switch'].includes(action)?'start':action;
  const body={action:requestAction,organization_id:app.activeOrganization.id,return_to:location.href,switch_account:action==='switch'};
  const {data,error}=await app.supabase.functions.invoke('chatgpt-oauth',{body});
  if(error){const detail=await integrationError(error);app.notify(detail.message||'No se pudo completar la operación con ChatGPT.');return}
  if(data?.authorization_url){location.assign(data.authorization_url);return}
  integrationState.chatgpt=data?.connected===undefined?null:data;
  app.closeModal('actionModal');await checkIntegration('chatgpt',{silent:true});
  app.notify(action==='disconnect'?'Cuenta de ChatGPT desconectada':'Integración de ChatGPT actualizada');
}

async function handleChatGptCallback(){
  if(chatGptCallbackHandled||!app.activeOrganization)return;
  const params=new URLSearchParams(location.search),outcome=params.get('chatgpt');if(!outcome)return;
  chatGptCallbackHandled=true;
  if(outcome==='connected')app.notify('Cuenta de ChatGPT conectada a la empresa activa');
  else app.notify('No se pudo conectar ChatGPT. Revisá la autorización e intentá nuevamente.');
  params.delete('chatgpt');params.delete('reason');
  history.replaceState({},'',location.pathname+(params.toString()?'?'+params:'')+location.hash);
  await checkIntegration('chatgpt',{silent:true});
}

async function retryIntegration(kind){
  await checkIntegration(kind,{silent:true});
  await openIntegrationSetup(kind);
}

function renderAll(){
  if(!isAppVisible())return;
  renderQuickCreate();renderUserMenu();renderNotifications();renderCommunications();renderSettings();icon();handleChatGptCallback();
}

function bind(){
  document.querySelector('.settings-tabs').addEventListener('keydown',event=>{
    const tabs=[...event.currentTarget.querySelectorAll('button:not([hidden])')],index=tabs.indexOf(event.target);
    const next={ArrowRight:index+1,ArrowLeft:index-1,Home:0,End:tabs.length-1}[event.key];
    if(index<0||next===undefined)return;
    event.preventDefault();
    const button=tabs[(next+tabs.length)%tabs.length];
    button.click();button.focus();
  });
  $('quickCreateBtn')?.addEventListener('click',event=>{event.stopPropagation();togglePopover('quickCreateMenu','quickCreateBtn')});
  $('notificationBtn')?.addEventListener('click',event=>{event.stopPropagation();togglePopover('notificationPanel','notificationBtn')});
  $('userPill')?.addEventListener('click',event=>{event.stopPropagation();togglePopover('userMenu','userPill')});
  $('markNotificationsRead')?.addEventListener('click',markAllNotifications);
  $('composeEmailBtn')?.addEventListener('click',()=>openEmailComposer());
  $('emailQuery').oninput=$('emailState').onchange=renderCommunications;
  document.addEventListener('click',event=>{
    const target=event.target.closest('[data-mail-kind]');
    if(target)openCommercialMail(target.dataset.mailKind,target.dataset.mailId);
  });
  setupTeamAccess(app);
  $('newOrganizationBtn')?.addEventListener('click',openNewOrganization);
  document.addEventListener('click',event=>{
    if(!event.target.closest('.popover-wrap'))closePopovers();
    const quick=event.target.closest('[data-quick-create]');if(quick){closePopovers();const type=quick.dataset.quickCreate;if(type==='prospect')$('newProspectBtn').click();else if(type==='budget')window.dispatchEvent(new CustomEvent('sc:quote:new'));else if(type==='email')openEmailComposer();else app.openAction(type);return}
    const userAction=event.target.closest('[data-user-action]')?.dataset.userAction;if(userAction){closePopovers();if(userAction==='profile')app.openAction('profile');if(userAction==='security')app.openSecurityCenter();if(userAction==='notifications'){settingsTab='notifications';app.setView('settings')}if(userAction==='settings')app.setView('settings');if(userAction==='logout')$('logoutBtn').click();return}
    const sales=event.target.closest('[data-sales]');
    if(sales){openSales(app,sales.dataset.sales,sales.dataset.record);return}
    const notification=event.target.closest('[data-notification]');if(notification){markNotification(notification.dataset.notification,notification.dataset.entity);return}
    const taskButton=event.target.closest('[data-task-open]');if(taskButton){openTaskDetail(taskButton.dataset.taskOpen);return}
    const watch=event.target.closest('[data-task-watch]');if(watch){toggleTaskWatch(watch.dataset.taskWatch);return}
    const checklistToggle=event.target.closest('[data-checklist-toggle]');if(checklistToggle){updateChecklist(checklistToggle.dataset.checklistToggle,checklistToggle.dataset.checklistItem,'toggle');return}
    const checklistRemove=event.target.closest('[data-checklist-remove]');if(checklistRemove){updateChecklist(checklistRemove.dataset.checklistRemove,checklistRemove.dataset.checklistItem,'remove');return}
    const subtaskToggle=event.target.closest('[data-subtask-toggle]');if(subtaskToggle){toggleSubtask(subtaskToggle.dataset.subtaskToggle,subtaskToggle.dataset.parentTask);return}
    const archive=event.target.closest('[data-invoice-log]');
    if(archive){
      const row=invoice(archive.dataset.invoiceLog);
      if(row)openRecord(app,archive,'invoice',row,row.internal_number);
      return;
    }
    const history=event.target.closest('[data-history-invoice]');
    if(history){showCollections(app,history.dataset.historyInvoice,showAction,jsPDF);return}
    const pdf=event.target.closest('[data-invoice-pdf]');if(pdf){generateInvoicePdf(pdf.dataset.invoicePdf);return}
    const email=event.target.closest('[data-invoice-email]');if(email){invoiceEmail(email.dataset.invoiceEmail);return}
    const permissions=event.target.closest('[data-member-permissions]');if(permissions){openMemberPermissions(permissions.dataset.memberPermissions);return}
    const tab=event.target.closest('[data-settings-tab]');if(tab){settingsTab=tab.dataset.settingsTab;renderSettings();return}
    const integration=event.target.closest('[data-check-integration]');if(integration){checkIntegration(integration.dataset.checkIntegration);return}
    const configureIntegration=event.target.closest('[data-configure-integration]');if(configureIntegration){openIntegrationSetup(configureIntegration.dataset.configureIntegration);return}
    const retry=event.target.closest('[data-retry-integration]');if(retry){retryIntegration(retry.dataset.retryIntegration);return}
    const chatgptAction=event.target.closest('[data-chatgpt-action]');if(chatgptAction){chatGptAction(chatgptAction.dataset.chatgptAction);return}
    const copyVariables=event.target.closest('[data-copy-integration]');if(copyVariables){const names=['RESEND_API_KEY','RESEND_FROM','RESEND_REPLY_TO'];navigator.clipboard.writeText(names.map(name=>name+'=').join('\n')).then(()=>app.notify('Variables copiadas'));return}
  });
  document.addEventListener('keydown',event=>{if(event.key==='Escape')closePopovers()});
  window.addEventListener('sc:workspace',renderAll);
}

bind();
renderAll();
