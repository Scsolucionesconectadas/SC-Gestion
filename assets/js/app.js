import {commercialReport} from './commercial-report.js';
import {reviewQueue} from './review-queue.js';
import {filterSales} from './sales-history.js?v=20261214za';
import {layout,pipelineScreen,quickFilter,contains,duplicateIds,matches} from './commercial.js?v=20261214p';
import { createClient } from 'https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2.117.2/+esm';
import Chart from 'https://cdn.jsdelivr.net/npm/chart.js@4.5.1/auto/+esm';
import Sortable from 'https://cdn.jsdelivr.net/npm/sortablejs@1.15.7/+esm';
import dayjs from 'https://cdn.jsdelivr.net/npm/dayjs@1.11.23/+esm';
import { mountExecution, readExecution, seedDemoStages } from './project-execution.js?v=20261214r';
import { setupProjectSpace } from './project-space.js?v=20261214z';
import { applyBrand } from './brand.js?v=20261214zd';
import {cents,invoiceBalances,normalizeReference} from './financials.js?v=20261214r';
import { pilotProfile } from './industries.js';
import {taskControls} from './task-controls.js?v=20261214y';
import {openDemoFile} from './task-files.js?v=20261214z';
import {baseApps,dataModules,moduleAvailable,viewAllowed,initialPauses} from './module-store.js?v=20261214k';
import { availableModules, clearOperations, renderIndustryHome, renderOperations } from './operations.js?v=20261214zb';
import {setupHelp} from './context-help.js?v=20261214zd';
import { backupOperations } from './operation-data.js?v=20261214q';
import { renderPlatform, renderPriorities, sampleWorkspace, sandboxes, showPilot } from './platform.js?v=20261214w';
import { showEmployees, clearEmployees, canReadEmployees, readEmployees } from './employees.js?v=20261214zc';
import { staffRows } from './people.js?v=20261214u';
import { renderTreasury } from './treasury.js?v=20261214zc';
import { renderContracts, clearContracts } from './contracts.js?v=20261214zc';
import { renderSupport, clearSupport, canSupport } from './support.js?v=20261214z';
import { renderPurchases, clearPurchases, purchaseBackup } from './purchases.js?v=20261214zb';

const cfg = window.SC_CONFIG || {};
const initialAuthHash = new URLSearchParams(location.hash.replace(/^#/,''));
const trialKey=new URLSearchParams(location.search).get('sandbox');
const sandbox=Object.hasOwn(sandboxes,trialKey||'')?trialKey:null;
const configured = !sandbox && Boolean(cfg.SUPABASE_URL && cfg.SUPABASE_PUBLISHABLE_KEY);
const supabase = configured
  ? createClient(cfg.SUPABASE_URL, cfg.SUPABASE_PUBLISHABLE_KEY, {
      auth: { persistSession: true, autoRefreshToken: true, detectSessionInUrl: true }
    })
  : null;

const DEFAULT_PIPELINE_STAGES = [
  ['Prospecto','Prospecto','open',10,'gray'],['Visitado','Visitado','open',15,'blue'],
  ['Contactado','Contactado','open',25,'cyan'],['Respondió','Respondió','open',35,'purple'],
  ['Interesado','Interesado','open',50,'amber'],['Reunión pendiente','Reunión pendiente','open',60,'amber'],
  ['Reunión realizada','Reunión realizada','open',70,'green'],['Propuesta enviada','Propuesta enviada','open',75,'purple'],
  ['Negociación','Negociación','open',85,'amber'],['Cliente','Cliente','won',100,'green'],
  ['No interesado','No interesado','lost',0,'red']
].map(([stage_key,label,stage_type,probability,color],index)=>({
  id:'demo-stage-'+index,organization_id:'demo-sc',stage_key,label,stage_type,probability,color,
  position:(index+1)*10,is_active:true,is_system:true
}));
const INTERACTION_TYPES = ['WhatsApp','Llamada','Visita','Email','Reunión','Videollamada','Nota'];
const VIEW_META = {
  dashboard:['Inicio','OPERACIÓN CONECTADA'],
  operations:['Operación','ACTIVIDAD DE LA EMPRESA'],
  prospects:['Oportunidades','BASE COMERCIAL'],
  pipeline:['Pipeline','OPORTUNIDADES'],
  budgets:['Presupuestos','PROPUESTAS COMERCIALES'],
  clients:['Clientes','RELACIONES'],
  projects:['Proyectos','ENTREGAS'],
  followups:['Seguimientos','AGENDA COMERCIAL'],
  tasks:['Tareas','ORGANIZACIÓN'],
  support:['Mesa de ayuda','ATENCIÓN AL CLIENTE'],
  purchases:['Compras','ABASTECIMIENTO'],
  documents:['Documentos','TRAZABILIDAD'],
  billing:['Administración','CONTROL INTERNO'],
  communications:['Comunicaciones','MENSAJERÍA TRAZABLE'],
  reports:['Reportes','ANÁLISIS'],
  team:['Equipo','ACCESOS'],
  employees:['Empleados','RECURSOS HUMANOS'],
  platform:['SC Admin','EMPRESAS Y PLANES'],
  settings:['Configuración','GOBIERNO DEL ESPACIO']
};
const DEMO_KEY = 'sc_crm_demo_v2'+(sandbox?'_'+sandbox:'');
const THEME_KEY = 'sc_crm_theme';
const ORG_KEY = 'sc_gestion_active_organization';
const ROLE_LABELS = {
  owner:'Propietario',admin:'Administrador',commercial:'Comercial',
  project_manager:'Responsable de proyectos',accounting:'Administración',
  collaborator:'Colaborador',viewer:'Solo lectura'
};
const FINANCE_ROLES = new Set(['owner','admin','accounting']);
const WRITE_ROLES = new Set(['owner','admin','commercial','project_manager','accounting','collaborator']);
const TEAM_MANAGER_ROLES = new Set(['owner']);
const requestedView = new URLSearchParams(location.search).get('view');
const initialView = Object.hasOwn(VIEW_META,requestedView||'') ? requestedView : sandbox?'operations':'dashboard';
let platformAccounts=[];

let mode = configured ? 'supabase' : 'demo';
let currentUser = null;
let currentProfile = null;
let memberships = [];
let organizations = [];
let currentMembership = null;
let activeOrganization = null;
let activeView = 'dashboard';
let realtimeChannel = null;
let reloadTimer = null;
let charts = [];
let rolePermissionDefaults = [];
let passwordRecoveryMode = initialAuthHash.get('type') === 'recovery';
let pendingMfaUser = null;
let pendingMfaFactor = null;
const avatarUrls = new Map();
let data = {
  profiles: [],
  pipelineStages: [],
  prospects: [],
  prospectStageHistory: [],
  pipelineSavedViews: [],
  interactions: [],
  tasks: [],
  meetings: [],
  proposals: [],
  proposalSections: [],
  proposalItems: [],
  proposalVersions: [],
  clients: [],
  projects: [],
  documents: [],
  invoices: [],
  invoiceItems: [],
  payments: [],
  taskComments: [],
  taskWatchers: [],
  notifications: [],
  emailMessages: [],
  emailTemplates: [],
  generatedDocuments: [],
  agentDefinitions: [],
  permissionCatalog: [],
  organizationMemberships: []
};

const $ = (id) => document.getElementById(id);
const esc = (value='') => String(value ?? '').replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const uuid = () => crypto.randomUUID?.() || (Date.now().toString(36) + Math.random().toString(36).slice(2));
const isoDate = () => dayjs().format('YYYY-MM-DD');
const fmtDate = (value) => value ? dayjs(value).format('DD/MM/YYYY') : 'Sin fecha';
const fmtDateTime = (value) => value ? dayjs(value).format('DD/MM/YYYY HH:mm') : '—';
const daysFromToday = (value) => value ? dayjs(value).startOf('day').diff(dayjs().startOf('day'),'day') : 9999;
const initials = (name='') => name.trim().split(/\s+/).slice(0,2).map(x=>x[0]||'').join('').toUpperCase() || 'SC';
const profileById = (id) => data.profiles.find(p => p.id === id);
const ownerName = (id) => profileById(id)?.full_name || 'Sin asignar';
const ownerShort = (id) => ownerName(id).split(' ')[0];
function pipelineStages({includeInactive=false,source=data.pipelineStages}={}){
  const stages=source?.length?source:DEFAULT_PIPELINE_STAGES;
  return stages.filter(stage=>includeInactive||stage.is_active!==false).slice().sort((a,b)=>Number(a.position)-Number(b.position)||a.label.localeCompare(b.label));
}
function stageByKey(key,source=data.pipelineStages){
  return pipelineStages({includeInactive:true,source}).find(stage=>stage.stage_key===key)
    ||DEFAULT_PIPELINE_STAGES.find(stage=>stage.stage_key===key);
}
const stageLabel = status => stageByKey(status)?.label||status||'Sin etapa';
const stageType = status => stageByKey(status)?.stage_type||(['Cliente'].includes(status)?'won':['No interesado'].includes(status)?'lost':'open');
const stageProbability = (status,source=data.pipelineStages) => Number(stageByKey(status,source)?.probability??10);
const isReply = p => stageType(p.status)!=='lost'&&stageProbability(p.status)>=35;
const isOpportunity = p => stageType(p.status)!=='lost'&&stageProbability(p.status)>=50;
const activeProspect = p => stageType(p.status)==='open';
const activeOrganizationId = () => activeOrganization?.id || null;
const stageDays = (prospect) => Math.max(0,dayjs().startOf('day').diff(dayjs(prospect.stage_entered_at||prospect.updated_at||prospect.created_at).startOf('day'),'day'));
const roleLabel = (role) => ROLE_LABELS[role] || 'Sin rol';
function pipelinePreferences(){
  const settings=activeOrganization?.settings?.pipeline||{};
  const cardLimit=['10','25','50','all'].includes(String(settings.card_limit))?String(settings.card_limit):'25';
  const staleDays=Math.max(1,Math.min(365,Number(settings.stale_days)||30));
  return {layout:layout(settings.layout),cardLimit,hideEmpty:settings.hide_empty===true,staleDays};
}
function hasPermission(code){
  const key=code?.split('.')[0];
  if(Object.hasOwn(baseApps,key)){
    if(mode==='supabase'&&data.industry?.organization_id!==activeOrganization?.id)return false;
    if(!moduleAvailable(data.industry,key))return false;
  }
  if(code?.startsWith('purchases.')||code?.startsWith('pos.')){
    const cfg=data.industry;
    if(!cfg||cfg.organization_id!==activeOrganization?.id||cfg[code.split('.')[0]+'_enabled']===false)return false;
  }
  if(currentMembership?.role==='owner')return true;
  const overrides=currentMembership?.permission_overrides||{};
  if(Object.prototype.hasOwnProperty.call(overrides,code))return overrides[code]===true;
  if(mode==='demo')return WRITE_ROLES.has(currentMembership?.role);
  return rolePermissionDefaults.some(item=>item.role===currentMembership?.role&&item.permission_code===code&&item.allowed!==false);
}
const canWrite = () => mode==='demo'?WRITE_ROLES.has(currentMembership?.role):['crm.write','clients.write','projects.write','tasks.write','documents.write'].some(hasPermission);
const canViewFinance = () => hasPermission('billing.view')&&(mode!=='demo'||FINANCE_ROLES.has(currentMembership?.role));
const canManageFinance = () => hasPermission('billing.write')&&(mode!=='demo'||FINANCE_ROLES.has(currentMembership?.role));
const canManageTeam = () => hasPermission('team.manage');
const canEditTeamProfiles = () => currentMembership?.role==='owner';
const activeMemberIds = () => new Set(data.organizationMemberships.filter(m=>m.active!==false).map(m=>m.user_id));
const projectById = (id) => data.projects.find(project => project.id === id);
const clientById = (id) => data.clients.find(client => client.id === id);
const invoiceById = (id) => data.invoices.find(invoice => invoice.id === id);
const labelFrom = (value='') => String(value).replaceAll('_',' ').replace(/(^|\s)\S/g, letter => letter.toUpperCase());
const PROJECT_STATUS_LABELS = {
  planned:'Planificado',in_progress:'En curso',waiting:'En espera',review:'En revisión',
  completed:'Completado',cancelled:'Cancelado'
};
const DOCUMENT_STATUS_LABELS = {
  draft:'Borrador',pending_review:'En revisión',approved:'Aprobado',expired:'Vencido',archived:'Archivado'
};
const INVOICE_STATUS_LABELS = {
  draft:'Borrador',pending_approval:'Pendiente de aprobación',issued:'Emitido',
  partially_paid:'Pago parcial',paid:'Pagado',overdue:'Vencido',cancelled:'Cancelado'
};
const DOCUMENT_CATEGORY_LABELS = {
  general:'General',contract:'Contrato',proposal:'Propuesta',invoice:'Comprobante',
  receipt:'Recibo',technical:'Técnico',legal:'Legal'
};

function businessStatusClass(status){
  if(['active','completed','approved','paid'].includes(status)) return 'status-green';
  if(['in_progress','issued','partially_paid','pending_review','review'].includes(status)) return 'status-blue';
  if(['planned','waiting','draft','pending_approval'].includes(status)) return 'status-amber';
  if(['cancelled','expired','overdue','inactive'].includes(status)) return 'status-red';
  return 'status-gray';
}
function businessPill(status,labels={}){
  return '<span class="status-pill '+businessStatusClass(status)+'">'+esc(labels[status]||labelFrom(status))+'</span>';
}

function lucideRefresh(){ if(window.lucide) window.lucide.createIcons(); }
function notify(message){
  const t=$('toast'); t.textContent=message; t.hidden=false;
  clearTimeout(window.__scToast); window.__scToast=setTimeout(()=>t.hidden=true,2200);
}
function emitWorkspace(type){
  for(const dialog of document.querySelectorAll('dialog.record-dialog[open]')){
    if(!dialog.stillAllowed?.())dialog.close();
  }
  window.dispatchEvent(new CustomEvent('sc:workspace',{detail:{type}}));
}
function statusClass(status){
  const color=stageByKey(status)?.color;
  return ['gray','blue','cyan','amber','purple','green','red'].includes(color)?'status-'+color:'status-gray';
}
function statusPill(status){ return '<span class="status-pill '+statusClass(status)+'">'+esc(stageLabel(status))+'</span>'; }
function emptyState(text, icon='inbox'){
  return '<div class="empty-state"><i data-lucide="'+icon+'"></i><div>'+esc(text)+'</div></div>';
}
function dateLabel(date){
  const d=daysFromToday(date);
  if(!date) return 'Sin fecha';
  if(d<0) return 'Vencido · '+fmtDate(date);
  if(d===0) return 'Hoy';
  if(d===1) return 'Mañana';
  return fmtDate(date);
}
function setSync(label,sub,ok=true){
  $('syncLabel').closest('.sync-card').hidden=mode==='demo';
  $('organizationSelect').title=mode==='demo'?'Empresa de prueba · Datos en este navegador':'Empresa activa';
  $('syncLabel').textContent=label;
  $('syncSub').textContent=sub;
  const dot=document.querySelector('.sync-orbit span');
  if(dot) dot.style.background=ok?'var(--sc-cyan)':'var(--red)';
}
function openModal(id){
  $(id).hidden=false;
  $(id).querySelector('.modal')?.scrollTo(0,0);
  if(id==='actionModal')$('actionBody').scrollTop=0;
  lucideRefresh();
}
function requiresPasswordChange(){
  return mode==='supabase' && (Boolean(currentProfile?.must_change_password)||passwordRecoveryMode);
}
function closeModal(id){
  if(id==='actionModal' && requiresPasswordChange()){
    notify('Primero tenés que cambiar la contraseña inicial.');
    return false;
  }
  $(id).hidden=true;
  return true;
}
function ownerOptions(selected=''){
  const memberIds=activeMemberIds();
  return data.profiles.filter(p=>p.active!==false&&memberIds.has(p.id)).map(p=>'<option value="'+p.id+'" '+(p.id===selected?'selected':'')+'>'+esc(p.full_name)+'</option>').join('');
}

function profileAvatarUrl(profile){
  if(!profile?.avatar_url)return '';
  if(/^data:image\//.test(profile.avatar_url)||/^https?:\/\//.test(profile.avatar_url))return profile.avatar_url;
  return avatarUrls.get(profile.id)||'';
}
function avatarMarkup(profile,className=''){
  const name=profile?.full_name||'Usuario',url=profileAvatarUrl(profile);
  return '<span class="avatar '+className+'">'+(url?'<img src="'+esc(url)+'" alt="">':esc(initials(name)))+'</span>';
}
async function hydrateAvatarUrls(profiles=data.profiles){
  avatarUrls.clear();
  if(mode!=='supabase'||!supabase)return;
  const withAvatar=profiles.filter(profile=>profile.avatar_url&&!/^https?:\/\//.test(profile.avatar_url));
  await Promise.all(withAvatar.map(async profile=>{
    const {data:signed,error}=await supabase.storage.from('profile-avatars').createSignedUrl(profile.avatar_url,3600);
    if(!error&&signed?.signedUrl)avatarUrls.set(profile.id,signed.signedUrl);
  }));
}

async function init(){
  bindStaticEvents();
  setSidebar(false);
  if(localStorage.getItem(THEME_KEY)==='dark') document.body.classList.add('dark');

  if(sandbox)return enterDemo();
  if(!configured){
    showAuth();
    $('setupBox').hidden=false;
    $('authMessage').textContent='Conectá Supabase para habilitar los usuarios reales.';
    $('loginButton').disabled=true;
    lucideRefresh();
    return;
  }

  supabase.auth.onAuthStateChange((event,session)=>{
    setTimeout(async()=>{
      if(event==='SIGNED_OUT'){
        currentUser=null; currentProfile=null; pendingMfaUser=null; pendingMfaFactor=null; teardownRealtime(); showAuth();
        return;
      }
      if(event==='PASSWORD_RECOVERY'&&session?.user){
        passwordRecoveryMode=true;
        if(currentUser?.id===session.user.id){
          openAction('changePassword');
          notify('Definí una contraseña nueva para recuperar tu cuenta.');
        }else await continueAuthentication(session.user);
      }
    },0);
  });

  const { data: sessionData, error } = await supabase.auth.getSession();
  if(error)throw error;
  if(sessionData.session){
    await continueAuthentication(sessionData.session.user);
  } else {
    showAuth();
  }
  lucideRefresh();
}

function endBoot(){
  $('sessionBoot').hidden=true;
  document.body.classList.remove('session-loading');
}
function showAuth(){
  for(const dialog of document.querySelectorAll('.record-dialog'))dialog.remove();
  $('billingReview').replaceChildren();
  help.clear();
  endBoot();
  clearContracts();
  clearSupport();
  clearPurchases();
  $('expenseEditor').close();
  $('expenseEditor').replaceChildren();
  $('treasury').replaceChildren();
  clearTimeout(reloadTimer);
  clearEmployees();
  platformAccounts=[];
  $('platformView').replaceChildren();
  activeView='dashboard';
  clearOperations();
  $('authShell').hidden=false;
  $('appShell').hidden=true;
  $('loginPassword').value='';
  $('authMessage').classList.remove('is-success');
  $('loginForm').hidden=false;
  $('mfaChallengePanel').hidden=true;
  $('authEyebrow').textContent='ACCESO INTERNO · SC GESTIÓN';
  $('authTitle').textContent='Una operación clara para cada empresa.';
  $('authCopy').textContent='Oportunidades, proyectos, tareas, documentos y administración en un entorno protegido.';
  $('mfaChallengeMessage').textContent='';
  pendingMfaUser=null;
  pendingMfaFactor=null;
}
async function authenticationAssurance(){
  if(mode!=='supabase'||!supabase)return {currentLevel:'aal1',nextLevel:'aal1'};
  const {data:assurance,error}=await supabase.auth.mfa.getAuthenticatorAssuranceLevel();
  if(error)throw error;
  return assurance;
}
async function continueAuthentication(user){
  try{
    const assurance=await authenticationAssurance();
    if(assurance.currentLevel==='aal1'&&assurance.nextLevel==='aal2'){
      await showMfaChallenge(user);
      return;
    }
    await enterAuthenticated(user);
  }catch(error){
    showAuth();
    $('authMessage').textContent='No pudimos validar la seguridad de la sesión. Intentá nuevamente.';
  }
}
async function showMfaChallenge(user){
  const {data:factors,error}=await supabase.auth.mfa.listFactors();
  if(error)throw error;
  const factor=(factors?.totp||[]).find(item=>item.status==='verified');
  if(!factor){
    throw new Error('No hay un segundo factor disponible para completar la validación.');
  }
  pendingMfaUser=user;
  pendingMfaFactor=factor;
  $('authShell').hidden=false;
  $('appShell').hidden=true;
  $('loginForm').hidden=true;
  $('mfaChallengePanel').hidden=false;
  endBoot();
  $('authEyebrow').textContent='SEGUNDO FACTOR · SC GESTIÓN';
  $('authTitle').textContent='Confirmemos que sos vos.';
  $('authCopy').textContent='Esta cuenta protege el acceso con un código temporal además de la contraseña.';
  $('mfaChallengeCode').value='';
  $('mfaChallengeMessage').textContent='';
  lucideRefresh();
  requestAnimationFrame(()=>$('mfaChallengeCode').focus());
}
async function verifyMfaChallenge(event){
  event.preventDefault();
  const code=$('mfaChallengeCode').value.trim();
  if(!pendingMfaFactor||!/^[0-9]{6}$/.test(code)){
    $('mfaChallengeMessage').textContent='Ingresá el código de seis dígitos.';
    return;
  }
  const button=$('mfaChallengeButton');
  button.disabled=true;button.querySelector('span').textContent='Verificando...';
  const challenge=await supabase.auth.mfa.challenge({factorId:pendingMfaFactor.id});
  if(challenge.error){
    $('mfaChallengeMessage').textContent='No pudimos iniciar la verificación. Intentá nuevamente.';
  }else{
    const verification=await supabase.auth.mfa.verify({factorId:pendingMfaFactor.id,challengeId:challenge.data.id,code});
    if(verification.error)$('mfaChallengeMessage').textContent='El código no es válido o ya venció.';
    else{
      const user=pendingMfaUser;
      pendingMfaUser=null;pendingMfaFactor=null;
      await enterAuthenticated(user);
    }
  }
  button.disabled=false;button.querySelector('span').textContent='Verificar acceso';
}
async function enterAuthenticated(user){
  currentUser=user;
  mode='supabase';
  const { data: profile, error } = await supabase.from('profiles').select('*').eq('id',user.id).single();
  if(currentUser!==user)return;
  if(error || !profile?.active){
    $('authMessage').textContent='Tu usuario no tiene acceso activo al CRM.';
    await supabase.auth.signOut();
    return;
  }
  currentProfile=profile;
  const { data: membershipRows, error: membershipError } = await supabase
    .from('memberships')
    .select('id,organization_id,role,active,permission_overrides,notification_preferences,organizations(id,name,slug,logo_url,tax_identifier,default_currency,status,contact_email,phone,timezone,brand_color,settings)')
    .eq('user_id', user.id)
    .eq('active', true);
  if(currentUser!==user)return;
  memberships=(membershipRows||[]).filter(row=>row.active&&row.organizations?.status==='active');
  if(membershipError || !memberships.length){
    $('authMessage').textContent='Tu usuario no está asignado a una empresa activa.';
    await supabase.auth.signOut();
    return;
  }
  organizations=memberships.map(row=>row.organizations);
  const storedOrganization=localStorage.getItem(ORG_KEY);
  currentMembership=memberships.find(row=>row.organization_id===storedOrganization)||memberships[0];
  activeOrganization=currentMembership.organizations;
  localStorage.setItem(ORG_KEY,activeOrganization.id);
  document.body.classList.add('session-loading');
  $('sessionBoot').hidden=false;
  $('authShell').hidden=true;
  $('appShell').hidden=false;
  renderOrganizationSwitcher();
  applyUserIdentity();
  setSync('Conectado','Supabase · tiempo real');
  await Promise.all([loadRemoteData(),refreshPlatform(),help.loadPreferences()]);
  if(currentUser!==user)return;
  setupRealtime();
  setView((requestedView||requiresPasswordChange())?initialView:help.startingView(initialView));
  endBoot();
  if(!requiresPasswordChange()&&!requestedView&&performance.getEntriesByType('navigation')[0]?.type==='navigate')help.startGrid();
  if (currentProfile?.must_change_password) {
    setTimeout(() => {
      openAction('changePassword');
      notify('Por seguridad, cambiá la contraseña inicial.');
    }, 250);
  }
}
function enterDemo(){
  mode='demo';
  currentProfile={id:'demo-maikol',username:'mbetancourt',full_name:'Maikol Betancourt',email:'mbetancourt@sc.demo',phone:'3442000000',job_title:'Dirección y automatización',bio:'Coordina proyectos, procesos y soluciones conectadas.',role:'admin',active:true};
  currentUser={id:'demo-maikol'};
  activeOrganization={id:'demo-sc',name:'Soluciones Conectadas',slug:'soluciones-conectadas',default_currency:'ARS',status:'active',contact_email:'contacto.solucionesconectadas@gmail.com',phone:'03442 47-2233'};
  if(sandbox){
    activeOrganization={id:'demo-'+sandbox,name:sandboxes[sandbox].name,slug:'demo-'+sandbox,default_currency:'ARS',status:'active'};
    currentProfile={id:'trial-user',username:'prueba',full_name:'Alex Demo',role:'admin',active:true};
    currentUser={id:currentProfile.id};
    $('trialBanner').hidden=false;
    showPilot($('trialBanner'),sandbox);
    document.querySelector('.agent-link').hidden=true;
  }
  organizations=[activeOrganization];
  currentMembership={organization_id:activeOrganization.id,user_id:currentUser.id,role:'owner',active:true,permission_overrides:{},notification_preferences:{in_app:true,email:true,daily_digest:false},organizations:activeOrganization};
  memberships=[currentMembership];
  data=loadDemoData();
  pausedDemoRows.clear();
  syncDemoModules();
  activeOrganization.settings=data.organizationSettings||{};
  if(data.companyIdentity?.id===activeOrganization.id){
    const {name,brand_color,logo_url,default_currency,contact_email,tax_identifier,phone,timezone}=data.companyIdentity;
    Object.assign(activeOrganization,{name,brand_color,logo_url,default_currency,contact_email,tax_identifier,phone,timezone});
  }
  currentProfile=profileById(currentUser.id)||currentProfile;
  $('authShell').hidden=true;
  $('appShell').hidden=false;
  renderOrganizationSwitcher();
  applyUserIdentity();
  help.loadPreferences();
  setSync('Demo local','Sin conexión a Supabase');
  renderAll();
  setView((requestedView||requiresPasswordChange())?initialView:help.startingView(initialView));
  endBoot();
  if(!requestedView&&!requiresPasswordChange()&&performance.getEntriesByType('navigation')[0]?.type==='navigate')help.startGrid();
}
function applyUserIdentity(){
  const n=currentProfile?.full_name || 'Usuario';
  $('userName').textContent=n.split(' ')[0];
  $('userRole').textContent=roleLabel(currentMembership?.role);
  const avatarUrl=profileAvatarUrl(currentProfile);
  $('userAvatar').innerHTML=avatarUrl?'<img src="'+esc(avatarUrl)+'" alt="">':esc(initials(n));
  const hour=new Date().getHours();
  const greeting=hour<12?'Buenos días':hour<19?'Buenas tardes':'Buenas noches';
  $('heroGreeting').textContent=greeting+', '+n.split(' ')[0]+'.';
}

function renderOrganizationSwitcher(){
  const select=$('organizationSelect');
  select.innerHTML=memberships.map(item=>'<option value="'+item.organization_id+'">'+esc(item.organizations?.name||'Empresa')+'</option>').join('');
  if(CSS.supports('appearance','base-select')){
    const button=document.createElement('button');button.type='button';
    button.append(document.createElement('selectedcontent'));select.prepend(button);
  }
  select.value=activeOrganization?.id||'';
  document.querySelectorAll('[data-role-scope="finance"]').forEach(element=>element.hidden=!canViewFinance());
  const actionPermissions={newProspectBtn:'crm.write',quickInteractionBtn:'crm.write',newTaskBtn:'tasks.write',newClientBtn:'clients.write',newProjectBtn:'projects.write',newDocumentBtn:'documents.write'};
  Object.entries(actionPermissions).forEach(([id,permission])=>{const element=$(id);if(element)element.hidden=!hasPermission(permission)});
  if($('newInvoiceBtn'))$('newInvoiceBtn').hidden=!canManageFinance();
  if($('composeEmailBtn'))$('composeEmailBtn').hidden=!hasPermission('communications.send');
  if($('addMemberBtn'))$('addMemberBtn').hidden=!hasPermission('team.manage');
  renderPlatformAccess();
  document.querySelector('[data-view="employees"]').hidden=!canReadEmployees(window.SC_APP)||requiresPasswordChange();
  document.querySelector('[data-view="support"]').hidden=!canSupport(window.SC_APP)||requiresPasswordChange();
  document.querySelector('[data-view="purchases"]').hidden=!hasPermission('purchases.view')||requiresPasswordChange();
  document.querySelectorAll('[data-view="settings"]').forEach(element=>element.hidden=!(hasPermission('organization.manage')||hasPermission('team.manage')));
}

async function switchOrganization(organizationId){
  const membership=memberships.find(item=>item.organization_id===organizationId);
  if(!membership||membership.active===false)return;
  localStorage.setItem(ORG_KEY,organizationId);
  teardownRealtime();
  location.replace(location.pathname);
}

function canOperatePlatform(){
  return mode==='supabase'&&currentUser&&currentProfile?.active&&!requiresPasswordChange()&&
    currentMembership?.role==='owner'&&currentMembership.active&&activeOrganization?.status==='active'&&
    platformAccounts.some(row=>row.internal===true&&row.id===activeOrganization.id);
}
function renderPlatformAccess(){
  const allowed=Boolean(canOperatePlatform());
  document.querySelector('[data-view="platform"]').hidden=!allowed;
  const button=$('newOrganizationBtn');
  button.hidden=!allowed&&!(mode==='demo'&&currentMembership?.role==='owner');
  if(mode==='demo')button.textContent='Probar rubros';
  if(!allowed)$('platformView').replaceChildren();
}
function showPlatform(){
  if(!canOperatePlatform())return;
  renderPlatform(window.SC_APP,platformAccounts,refreshPlatform);
}
async function refreshPlatform(){
  const org=activeOrganization, user=currentUser;
  if(!supabase||currentMembership?.role!=='owner'||requiresPasswordChange())return;
  let rows=[];
  try{
    const {data:accounts,error}=await supabase.rpc('sc_accounts');
    if(error)throw error;
    if(Array.isArray(accounts)&&accounts.some(row=>row.internal===true&&row.id===org.id))rows=accounts;
  }catch{notify('No se pudo actualizar la lista de empresas.')}
  if(org!==activeOrganization||user!==currentUser)return;
  platformAccounts=rows;
  renderPlatformAccess();
  if(activeView==='platform')setView('platform');
}

async function login(event){
  event.preventDefault();
  if(!configured) return;
  const username=$('loginUser').value.trim().toLowerCase();
  const password=$('loginPassword').value;
  const email=username+'@'+(cfg.AUTH_DOMAIN||'crm.sc.local');
  $('authMessage').textContent='';
  $('authMessage').classList.remove('is-success');
  $('loginButton').disabled=true;
  $('loginButton').querySelector('span').textContent='Ingresando...';

  const { data: auth, error } = await supabase.auth.signInWithPassword({email,password});
  $('loginButton').disabled=false;
  $('loginButton').querySelector('span').textContent='Ingresar';

  if(error){
    $('authMessage').textContent='Usuario o contraseña incorrectos.';
    return;
  }
  await continueAuthentication(auth.user);
}
async function logout(){
  help.clear();
  if(sandbox)return location.replace('./');
  if(mode==='supabase' && supabase) await supabase.auth.signOut({scope:'local'});
  else showAuth();
}

async function requestPasswordRecovery(){
  if(!configured||!supabase)return notify('La recuperación requiere Supabase conectado.');
  const username=$('loginUser').value.trim().toLowerCase();
  if(!/^[a-z0-9._-]{2,80}$/.test(username)){
    $('authMessage').textContent='Ingresá primero tu nombre de usuario.';
    $('loginUser').focus();
    return;
  }
  const button=$('forgotPasswordBtn');
  button.disabled=true;button.textContent='Solicitando enlace...';
  const {data,error}=await supabase.functions.invoke('account-recovery',{body:{username}});
  button.disabled=false;button.textContent='¿Olvidaste tu contraseña?';
  $('authMessage').classList.toggle('is-success',!error);
  $('authMessage').textContent=error?'La recuperación todavía no está disponible. Contactá a un administrador.':data?.message||'Si el usuario existe, recibirá un enlace para definir una contraseña nueva.';
}

async function loadBillingRows(table, organizationId){
  const rows=[];
  let cursor=null;
  for(;;){
    let query=supabase.from(table).select('*').eq('organization_id',organizationId).order('id').limit(500);
    if(cursor)query=query.gt('id',cursor);
    const result=await query;
    if(result.error)return result;
    if(!result.data.length)return {data:rows,error:null};
    rows.push(...result.data);
    cursor=result.data[result.data.length-1].id;
    if(result.data.length<500)return {data:rows,error:null};
  }
}

async function loadRemoteData(){
  const organizationId=activeOrganizationId();
  const viewer=currentUser?.id;
  if(!organizationId)return;
  setSync('Sincronizando','PostgreSQL');
  help.sync(false);
  const [profileQuery,membersQuery]=await Promise.all([
    supabase.from('industry_profiles').select('*').eq('organization_id',organizationId).maybeSingle(),
    supabase.from('memberships')
    .select('user_id,role,active,permission_overrides,notification_preferences')
    .eq('organization_id',organizationId)
  ]);
  const permissionDefaultsQuery=await supabase.from('role_permission_defaults').select('role,permission_code,allowed');
  if(viewer!==currentUser?.id||organizationId!==activeOrganizationId()||mode!=='supabase')return;
  if(!permissionDefaultsQuery.error)rolePermissionDefaults=permissionDefaultsQuery.data||[];
  data.industry=membersQuery.data?.some(member=>member.user_id===viewer && member.active)
    ? profileQuery.data : null;
  const profileIds=(membersQuery.data||[]).map(item=>item.user_id);
  const queries = await Promise.all([
    supabase.from('permission_catalog').select('*').order('position'),
    profileIds.length?supabase.from('profiles').select('*').in('id',profileIds).order('full_name'):Promise.resolve({data:[],error:null}),
    supabase.from('pipeline_stages').select('*').eq('organization_id',organizationId).order('position'),
    supabase.from('prospects').select('*').eq('organization_id',organizationId).order('updated_at',{ascending:false}),
    supabase.from('prospect_stage_history').select('*').eq('organization_id',organizationId).order('changed_at',{ascending:false}).limit(2000),
    supabase.from('pipeline_saved_views').select('*').eq('organization_id',organizationId).eq('user_id',currentUser.id).order('updated_at',{ascending:false}),
    supabase.from('interactions').select('*').eq('organization_id',organizationId).order('happened_at',{ascending:false}).limit(1000),
    supabase.from('tasks').select('*').eq('organization_id',organizationId).order('created_at',{ascending:false}),
    supabase.from('meetings').select('*').eq('organization_id',organizationId).order('starts_at',{ascending:true}),
    supabase.from('proposals').select('*').eq('organization_id',organizationId).order('created_at',{ascending:false}),
    hasPermission('quotes.view')?supabase.from('proposal_sections').select('*').eq('organization_id',organizationId).order('position'):Promise.resolve({data:[],error:null}),
    hasPermission('quotes.view')?supabase.from('proposal_items').select('*').eq('organization_id',organizationId).order('position'):Promise.resolve({data:[],error:null}),
    hasPermission('quotes.view')?supabase.from('proposal_versions').select('*').eq('organization_id',organizationId).order('version',{ascending:false}):Promise.resolve({data:[],error:null}),
    supabase.from('clients').select('*').eq('organization_id',organizationId).order('business_name'),
    supabase.from('projects').select('*').eq('organization_id',organizationId).order('updated_at',{ascending:false}),
    supabase.from('documents').select('*').eq('organization_id',organizationId).order('updated_at',{ascending:false}),
    canViewFinance()?loadBillingRows('invoices',organizationId):Promise.resolve({data:[],error:null}),
    canViewFinance()?supabase.from('invoice_items').select('*').eq('organization_id',organizationId).order('position'):Promise.resolve({data:[],error:null}),
    canViewFinance()?loadBillingRows('payments',organizationId):Promise.resolve({data:[],error:null}),
    hasPermission('tasks.view')?supabase.from('task_comments').select('*').eq('organization_id',organizationId).order('created_at'):Promise.resolve({data:[],error:null}),
    hasPermission('tasks.view')?supabase.from('task_watchers').select('*').eq('organization_id',organizationId):Promise.resolve({data:[],error:null}),
    supabase.from('notifications').select('*').eq('organization_id',organizationId).eq('user_id',currentUser.id).order('created_at',{ascending:false}).limit(100),
    hasPermission('communications.send')?supabase.from('email_messages').select('*').eq('organization_id',organizationId).order('created_at',{ascending:false}).limit(250):Promise.resolve({data:[],error:null}),
    hasPermission('communications.send')?supabase.from('email_templates').select('*').eq('organization_id',organizationId).eq('active',true).order('name'):Promise.resolve({data:[],error:null}),
    canViewFinance()?supabase.from('generated_documents').select('*').eq('organization_id',organizationId).order('created_at',{ascending:false}):Promise.resolve({data:[],error:null}),
    hasPermission('agents.run')?supabase.from('agent_definitions').select('*').eq('organization_id',organizationId).order('name'):Promise.resolve({data:[],error:null}),
    canViewFinance()?loadBillingRows('operating_expenses',organizationId):Promise.resolve({data:[],error:null}),
    canViewFinance()?loadBillingRows('service_contracts',organizationId):Promise.resolve({data:[],error:null}),
    canViewFinance()?loadBillingRows('service_periods',organizationId):Promise.resolve({data:[],error:null}),
    canSupport(window.SC_APP)?loadBillingRows('support_tickets',organizationId):Promise.resolve({data:[],error:null}),
    canSupport(window.SC_APP)?loadBillingRows('support_messages',organizationId):Promise.resolve({data:[],error:null}),
    canSupport(window.SC_APP)&&canViewFinance()&&hasPermission('projects.view')?loadBillingRows('support_usage',organizationId):Promise.resolve({data:[],error:null})
  ]);
  const names=['permissionCatalog','profiles','pipelineStages','prospects','prospectStageHistory','pipelineSavedViews','interactions','tasks','meetings','proposals','proposalSections','proposalItems','proposalVersions','clients','projects','documents','invoices','invoiceItems','payments','taskComments','taskWatchers','notifications','emailMessages','emailTemplates','generatedDocuments','agentDefinitions'];
  names.push('expenses','contracts','servicePeriods','tickets','supportMessages','supportUsage');
  let failed=Boolean(membersQuery.error||permissionDefaultsQuery.error);
  if(viewer!==currentUser?.id||organizationId!==activeOrganizationId()||mode!=='supabase')return;
  failed=failed||Boolean(profileQuery.error);
  data.collectionsUnavailable=['invoices','payments'].some(name=>queries[names.indexOf(name)].error);
  data.cashUnavailable=data.collectionsUnavailable||Boolean(queries[names.indexOf('expenses')].error);
  data.contractsUnavailable=['contracts','servicePeriods','invoices'].some(name=>queries[names.indexOf(name)].error);
  data.supportUnavailable=['tickets','supportMessages','supportUsage'].some(name=>queries[names.indexOf(name)].error);
  queries.forEach((q,i)=>{
    if(q.error){data[names[i]]=[];console.error(names[i],q.error);failed=true;return}
    data[names[i]]=q.data||[];
  });
  data.organizationMemberships=membersQuery.data||[];
  const refreshedMembership=data.organizationMemberships.find(item=>item.user_id===currentUser?.id);
  if(!membersQuery.error&&!refreshedMembership?.active){
    teardownRealtime();
    currentProfile=null;currentUser=null;currentMembership=null;
    showAuth();
    $('authMessage').textContent='El acceso a esta empresa cambió. Volvé a ingresar para elegir un espacio activo.';
    return;
  }
  if(refreshedMembership)currentMembership={...currentMembership,...refreshedMembership};
  const refreshedProfile=profileById(currentProfile?.id);
  if(refreshedProfile)currentProfile=refreshedProfile;
  await hydrateAvatarUrls();
  applyUserIdentity();
  renderOrganizationSwitcher();
  setSync(failed?'Con advertencias':'Conectado',failed?'Revisar consola':'Supabase · tiempo real',!failed);
  help.sync(!failed);
  renderAll();
}
function setupRealtime(){
  teardownRealtime();
  const organizationId=activeOrganizationId();
  if(!organizationId)return;
  realtimeChannel=supabase.channel('sc-gestion-'+organizationId);
  realtimeChannel.on('postgres_changes',{event:'UPDATE',schema:'public',table:'industry_profiles',filter:'organization_id=eq.'+organizationId},scheduleReload);
  ['pipeline_stages','prospects','prospect_stage_history','pipeline_saved_views','interactions','tasks','task_comments','notifications','meetings','proposals','proposal_sections','proposal_items','proposal_versions','clients','projects','documents','invoices','invoice_items','payments','email_messages','generated_documents','agent_definitions'].forEach(table=>{
    realtimeChannel.on('postgres_changes',{event:'*',schema:'public',table,filter:'organization_id=eq.'+organizationId},scheduleReload);
  });
  realtimeChannel.subscribe();
}
function teardownRealtime(){
  if(realtimeChannel && supabase){ supabase.removeChannel(realtimeChannel); realtimeChannel=null; }
}
function scheduleReload(){
  clearTimeout(reloadTimer);
  reloadTimer=setTimeout(()=>loadRemoteData(),450);
}

function loadDemoData(){
  const saved=localStorage.getItem(DEMO_KEY);
  if(saved){
    try{
      return normalizeDemoData({clients:[],projects:[],documents:[],invoices:[],payments:[],organizationMemberships:[],...JSON.parse(saved)});
    }catch{}
  }
  if(sandbox)return normalizeDemoData(sampleWorkspace(sandbox,currentProfile));
  const p1='demo-maikol',p2='demo-alexis',p3='demo-oriana';
  const profiles=[
    {id:p1,username:'mbetancourt',full_name:'Maikol Betancourt',email:'mbetancourt@sc.demo',phone:'3442000000',job_title:'Dirección y automatización',bio:'Coordina proyectos, procesos y soluciones conectadas.',role:'admin',active:true},
    {id:p2,username:'areyes',full_name:'Alexis Reyes',email:'areyes@sc.demo',phone:'',job_title:'Desarrollo comercial',bio:'Seguimiento de oportunidades y relaciones comerciales.',role:'commercial',active:true},
    {id:p3,username:'orojas',full_name:'Oriana Rojas',email:'orojas@sc.demo',phone:'',job_title:'Desarrollo comercial',bio:'Organización de clientes, agenda y próximos pasos.',role:'commercial',active:true}
  ];
  const prospects=[
    {id:uuid(),business_name:'Distribuidora Norte · Demo',sector:'Mayorista distribuidor',city:'Cdelu',contact_name:'Marina',job_title:'Dueña',phone:'3442000001',email:'',need_interest:'Integrar pedidos, stock, entregas y reportes.',brand:'SC',status:'Reunión pendiente',next_action:'Coordinar reunión',next_followup:isoDate(),notes:'Respondió con interés.',owner_id:p1,created_at:new Date().toISOString(),updated_at:new Date().toISOString()},
    {id:uuid(),business_name:'Estudio Delta · Demo',sector:'Arquitectura',city:'Cdelu',contact_name:'Juan',job_title:'Arquitecto',phone:'3442000002',email:'',need_interest:'Gestión de proyectos y documentación.',brand:'SC',status:'Contactado',next_action:'WhatsApp',next_followup:dayjs().add(2,'day').format('YYYY-MM-DD'),notes:'Primer contacto enviado.',owner_id:p2,created_at:new Date().toISOString(),updated_at:new Date().toISOString()},
    {id:uuid(),business_name:'Clínica Centro · Demo',sector:'Salud',city:'Cdelu',contact_name:'Ana',job_title:'Administración',phone:'3442000003',email:'',need_interest:'Turnos, recordatorios y reportería.',brand:'SC y Click',status:'Interesado',next_action:'Preparar demo',next_followup:dayjs().add(1,'day').format('YYYY-MM-DD'),notes:'Pidió ver una demo.',owner_id:p3,created_at:new Date().toISOString(),updated_at:new Date().toISOString()},
    {id:uuid(),business_name:'Taller Ruta · Demo',sector:'Automotor',city:'Cdelu',contact_name:'Pablo',job_title:'Dueño',phone:'3442000004',email:'',need_interest:'Órdenes de trabajo e historial de vehículos.',brand:'SC',status:'Propuesta enviada',next_action:'Esperar respuesta',next_followup:dayjs().add(4,'day').format('YYYY-MM-DD'),notes:'Propuesta enviada.',owner_id:p1,created_at:new Date().toISOString(),updated_at:new Date().toISOString()}
  ];
  const interactions=prospects.map((p,i)=>({id:uuid(),prospect_id:p.id,user_id:p.owner_id,type:'WhatsApp',result:i===0?'Respondió y pidió reunión':'Primer contacto enviado',next_step:p.next_action,next_date:p.next_followup,notes:'',happened_at:dayjs().subtract(i,'hour').toISOString(),created_at:new Date().toISOString()}));
  const tasks=[
    {id:uuid(),prospect_id:prospects[0].id,assigned_to:p1,created_by:p1,title:'Preparar preguntas para reunión',description:'Revisar proceso actual y sistemas.',priority:'alta',status:'pendiente',due_at:dayjs().add(1,'day').hour(9).toISOString(),created_at:new Date().toISOString()},
    {id:uuid(),prospect_id:prospects[2].id,assigned_to:p3,created_by:p3,title:'Armar demo de turnos',description:'Adaptar ejemplos al centro.',priority:'media',status:'en_progreso',due_at:dayjs().add(2,'day').toISOString(),created_at:new Date().toISOString()}
  ];
  const meetings=[{id:uuid(),prospect_id:prospects[0].id,owner_id:p1,starts_at:dayjs().add(1,'day').hour(10).minute(0).toISOString(),duration_minutes:30,modality:'Presencial',location:'Concepción del Uruguay',agenda:'Relevamiento inicial',result:null,next_step:null,status:'programada'}];
  const demoProposalId=uuid(),demoSectionId=uuid();
  const proposals=[{id:demoProposalId,prospect_id:prospects[3].id,created_by:p1,title:'Sistema de órdenes de trabajo',project_name:'Digitalización del taller',document_code:'PRE-2026-0001',version:1,proposal_type:'detailed',pricing_display:'itemized',cover_enabled:false,cover_subtitle:'',executive_summary:'',objective:'',amount:450000,subtotal_cost:300000,subtotal_sale:450000,tax_percent:0,tax_amount:0,discount_percent:0,currency:'ARS',status:'enviada',issue_date:isoDate(),sent_at:new Date().toISOString(),valid_until:dayjs().add(15,'day').format('YYYY-MM-DD'),delivery_weeks:5,payment_terms:'50% al inicio y 50% contra entrega',scope:'Órdenes de trabajo, clientes, vehículos y seguimiento de servicios.',exclusions:'Servicios de terceros y equipamiento no especificado.',notes:'Propuesta demostrativa.'}];
  const proposalSections=[{id:demoSectionId,proposal_id:demoProposalId,title:'Implementación inicial',description:'Relevamiento, configuración y puesta en marcha.',position:0}];
  const proposalItems=[
    {id:uuid(),proposal_id:demoProposalId,section_id:demoSectionId,category:'Análisis / relevamiento',description:'Relevamiento y diseño funcional',quantity:20,unit:'hora',unit_cost:8000,margin_percent:50,unit_price:12000,subtotal_cost:160000,subtotal_sale:240000,position:0},
    {id:uuid(),proposal_id:demoProposalId,section_id:demoSectionId,category:'Implementación',description:'Configuración, pruebas y capacitación',quantity:14,unit:'hora',unit_cost:10000,margin_percent:50,unit_price:15000,subtotal_cost:140000,subtotal_sale:210000,position:1}
  ];
  const proposalVersions=[{id:uuid(),proposal_id:demoProposalId,version:1,snapshot:{},created_by:p1,created_at:new Date().toISOString()}];
  const clients=[
    {id:'demo-client',organization_id:'demo-sc',business_name:'Distribuidora Norte · Demo',contact_name:'Marina',email:'marina@demo.local',phone:'3442000001',city:'Cdelu',status:'active',updated_at:new Date().toISOString()},
    {id:'demo-person',organization_id:'demo-sc',business_name:'Lucía Peralta · Demo',contact_name:'Lucía',status:'active',updated_at:new Date().toISOString()}
  ];
  const projects=[{id:'demo-project',organization_id:'demo-sc',client_id:'demo-client',name:'Portal de pedidos conectado',description:'Centralización de pedidos, stock y entregas.',status:'in_progress',priority:'high',owner_id:p1,start_date:isoDate(),due_date:dayjs().add(30,'day').format('YYYY-MM-DD'),budget:850000,currency:'ARS',progress:42,updated_at:new Date().toISOString()}];
  tasks[0].project_id='demo-project';
  const documents=[{id:'demo-document',organization_id:'demo-sc',project_id:'demo-project',title:'Alcance funcional v1.pdf',category:'proposal',status:'approved',storage_path:null,expires_at:null,updated_at:new Date().toISOString()}];
  const invoices=[{id:'demo-invoice',organization_id:'demo-sc',client_id:'demo-client',project_id:'demo-project',document_type:'invoice',internal_number:'INT-0001',currency:'ARS',total:320000,status:'issued',due_date:dayjs().add(10,'day').format('YYYY-MM-DD'),is_fiscal:false,created_at:new Date().toISOString()}];
  const payments=[];
  const organizationMemberships=profiles.map((profile,index)=>({user_id:profile.id,role:index===0?'owner':'commercial',active:true}));
  const demo=normalizeDemoData({profiles,prospects,interactions,tasks,meetings,proposals,proposalSections,proposalItems,proposalVersions,clients,projects,documents,invoices,payments,organizationMemberships});
  localStorage.setItem(DEMO_KEY,JSON.stringify(demo));
  return demo;
}
function normalizeDemoData(demo){
  demo.industry ||= pilotProfile(activeOrganization.id);
  demo.industry.paused_modules??=sandbox?initialPauses(demo):[];
  if(sandbox)demo.industry.purchases_enabled??=!['practice','medical'].includes(sandbox)||Boolean(demo.purchase_orders?.length);
  demo.profiles=(demo.profiles||[]).map(profile=>({email:'',phone:'',job_title:'',bio:'',avatar_url:null,...profile}));
  ['pipelineStages','prospects','prospectStageHistory','pipelineSavedViews','interactions','tasks','meetings','proposals','proposalSections','proposalItems','proposalVersions','clients','projects','documents','invoices','invoiceItems','payments','taskComments','taskWatchers','notifications','emailMessages','emailTemplates','generatedDocuments','agentDefinitions'].forEach(key=>{
    demo[key]=(demo[key]||[]).map(item=>({...item,organization_id:item.organization_id||activeOrganization.id}));
  });
  if(!demo.pipelineStages.length){
    demo.pipelineStages=DEFAULT_PIPELINE_STAGES.map(stage=>({...stage,organization_id:activeOrganization.id}));
  }
  demo.projectMilestones ||= [];
  demo.projectTimeEntries ||= [];
  for (const quote of demo.proposals) seedDemoStages(demo,quote);
  demo.prospects=demo.prospects.map(prospect=>{
    const proposal=demo.proposals.find(item=>item.prospect_id===prospect.id&&Number(item.amount)>0);
    return {
      estimated_value:proposal?.amount??null,currency:proposal?.currency||'ARS',
      probability:stageProbability(prospect.status,demo.pipelineStages),lost_reason:null,
      stage_entered_at:prospect.updated_at||prospect.created_at||new Date().toISOString(),
      ...prospect
    };
  });
  if(!demo.prospectStageHistory.length){
    demo.prospectStageHistory=demo.prospects.map(prospect=>({
      id:uuid(),organization_id:prospect.organization_id,prospect_id:prospect.id,
      from_status:null,to_status:prospect.status,reason:prospect.lost_reason||null,
      changed_by:null,changed_at:prospect.created_at||new Date().toISOString()
    }));
  }
  if(!(demo.organizationMemberships||[]).length){
    demo.organizationMemberships=(demo.profiles||[]).map((profile,index)=>({user_id:profile.id,role:index===0?'owner':'commercial',active:true}));
  }
  return demo;
}
// Pausing a sample removes its rows from projections without erasing saved examples.
const pausedDemoRows=new Map();
function syncDemoModules(){
  for(const [key,names] of Object.entries(dataModules)){
    for(const name of names){
      if(!moduleAvailable(data.industry,key)){
        if(!pausedDemoRows.has(name))pausedDemoRows.set(name,data[name]||[]);
        data[name]=[];
      }else if(pausedDemoRows.has(name)){
        data[name]=pausedDemoRows.get(name);
        pausedDemoRows.delete(name);
      }
    }
  }
}
function saveDemo(){
  localStorage.setItem(DEMO_KEY,JSON.stringify({...data,...Object.fromEntries(pausedDemoRows)}));
  syncDemoModules();
  renderAll();
}

function isMobileSidebar(){
  return window.matchMedia('(max-width: 840px)').matches;
}
function setSidebar(open,{restoreFocus=false}={}){
  const sidebar=$('sidebar'),appShell=$('appShell'),menuBtn=$('menuBtn');
  if(!sidebar||!appShell||!menuBtn)return;
  const mobile=isMobileSidebar(),expanded=mobile&&Boolean(open);
  sidebar.classList.toggle('open',expanded);
  appShell.classList.toggle('sidebar-open',expanded);
  document.body.classList.toggle('sidebar-open',expanded);
  menuBtn.setAttribute('aria-expanded',String(expanded));
  sidebar.toggleAttribute('inert',mobile&&!expanded);
  if(mobile)sidebar.setAttribute('aria-hidden',String(!expanded));
  else sidebar.removeAttribute('aria-hidden');
  if(expanded)requestAnimationFrame(()=>$('sidebarCloseBtn')?.focus());
  else if(restoreFocus&&mobile)menuBtn.focus();
}

function canEnterDirectory(view){
  if(view!=='clients'&&view!=='team')return true;
  return Boolean(currentProfile?.active&&currentMembership?.active&&!requiresPasswordChange()&&
    hasPermission(view==='clients'?'clients.view':'team.manage'));
}
function setView(view,options){
  if(!canEnterDirectory(view))view='dashboard';
  if(!viewAllowed(window.SC_APP,view))view=sandbox?'operations':'dashboard';
  if(!Object.hasOwn(VIEW_META,view))view='dashboard';
  if(view==='support'&&(!canSupport(window.SC_APP)||requiresPasswordChange()))view='dashboard';
  if(view!=='support')clearSupport();
  if(view==='purchases'&&(!hasPermission('purchases.view')||requiresPasswordChange()))view='dashboard';
  if(view!=='purchases')clearPurchases();
  if(view==='employees'&&(!canReadEmployees(window.SC_APP)||requiresPasswordChange()))view='dashboard';
  if(view==='platform'&&!canOperatePlatform())view='dashboard';
  if(view!=='employees')clearEmployees();
  if(view==='operations'&&(!availableModules(window.SC_APP).length||requiresPasswordChange()))view='dashboard';
  if(view==='billing'&&!canViewFinance()){
    notify('Tu rol no tiene acceso a administración.');
    view='dashboard';
  }
  const required={budgets:'quotes.view',communications:'communications.send',settings:'team.manage'}[view];
  if(required&&!hasPermission(required)&&!(view==='settings'&&hasPermission('organization.manage'))){notify('Tu rol no tiene acceso a este módulo.');view='dashboard'}
  activeView=view;
  const url=new URL(location.href);
  if(view==='dashboard'&&!sandbox&&help.startingView('dashboard')==='dashboard')url.searchParams.delete('view');
  else url.searchParams.set('view',view);
  if(view!=='settings')url.searchParams.delete('tab');
  if(view!=='projects'){url.searchParams.delete('project');url.searchParams.delete('section')}
  if(view!=='operations'&&url.searchParams.get('module')==='pos')url.searchParams.delete('module');
  if(url.href!==location.href)history.replaceState(history.state,'',url);
  document.querySelectorAll('.view').forEach(v=>v.classList.remove('active'));
  document.querySelectorAll('.nav button').forEach(b=>b.classList.toggle('active',b.dataset.view===view));
  $(view+'View').classList.add('active');
  if(view==='operations')window.scrollTo({top:0,behavior:'instant'});
  $('viewTitle').textContent=VIEW_META[view][0];
  $('contextLabel').textContent=VIEW_META[view][1];
  setSidebar(false);
  if(view==='reports') renderReports();
  if(view==='employees')showEmployees(window.SC_APP);
  if(view==='support')renderSupport(window.SC_APP);
  if(view==='purchases')renderPurchases(window.SC_APP,options);
  if(view==='platform')showPlatform();
  if(view==='operations')renderOperations(window.SC_APP,true,'',undefined,options?.order);
  if(view==='pipeline') setTimeout(enableKanban,0);
  emitWorkspace('view');
  lucideRefresh();
}

function renderAll(){
  for(const app of Object.values(baseApps)){
    for(const view of app.views){
      const nav=document.querySelector('.nav [data-view="'+view+'"]');
      if(nav)nav.hidden=!viewAllowed(window.SC_APP,view)||
        (['employees','support'].includes(view)&&requiresPasswordChange())||
        (view==='billing'&&!canViewFinance());
    }
  }
  for(const view of ['clients','team'])document.querySelector('.nav [data-view="'+view+'"]').hidden=!canEnterDirectory(view);
  if(!canEnterDirectory(activeView)||!viewAllowed(window.SC_APP,activeView))setView('dashboard');
  const commercial=hasPermission('crm.view');
  document.querySelector('.global-search').hidden=!commercial;
  document.querySelector('.agent-link').hidden=Boolean(sandbox)||!(hasPermission('agents.run')||hasPermission('agents.manage'));
  $('dashboardView').classList.toggle('without-crm',!commercial);
  $('heroText').textContent=commercial?'Estas son las oportunidades que requieren atención comercial.':'Entrá a los módulos activos de tu empresa.';
  if(mode==='demo')renderOrganizationSwitcher();
  document.querySelector('[data-view="purchases"]').hidden=!hasPermission('purchases.view')||requiresPasswordChange();
  renderPriorities(window.SC_APP,activeOrganization?.slug==='soluciones-conectadas');
  if(activeView==='purchases'&&(!hasPermission('purchases.view')||requiresPasswordChange()))setView('dashboard');
  if(activeView==='employees'&&!canReadEmployees(window.SC_APP))setView('dashboard');
  if(activeView==='support'){
    if(canSupport(window.SC_APP)&&!requiresPasswordChange())renderSupport(window.SC_APP);
    else setView('dashboard');
  }
  if(activeView==='employees'&&!hasPermission('employees.records')&&$('employeesView').querySelector('[data-file]'))showEmployees(window.SC_APP);
  if(activeView==='platform'&&!canOperatePlatform())setView('dashboard');
  renderIndustryHome(window.SC_APP);
  if(activeView==='operations')renderOperations(window.SC_APP);
  renderOwnerControls();
  renderFilters();
  renderDashboard();
  renderProspects();
  renderPipeline();
  renderFollowups();
  renderTasks();
  renderClients();
  renderProjects();
  renderDocuments();
  renderBilling();
  renderTeam();
  if(activeView==='reports') renderReports();
  document.querySelectorAll('button:not([type])').forEach(button=>button.type='button');
  lucideRefresh();
  emitWorkspace('data');
}

function renderOwnerControls(){
  $('owner').innerHTML=ownerOptions(currentProfile?.id || '');
}
function renderFilters(){
  const scope=[mode,currentUser?.id,activeOrganizationId()].join('/');
  if($('dealScope').dataset.tenant!==scope){
    $('dealScope').dataset.tenant=scope;
    delete $('followSales').dataset.filter;delete $('pipelineSales').dataset.filter;
    for(const id of ['prospectSearch','statusFilter','ownerFilter','sectorFilter','clientSearch','followSearch','followDate','followOwner','budgetQuery','budgetType','budgetFilter','budgetStatusFilter','emailQuery','emailState'])$(id).value='';
    $('clientStatusFilter').value='active';$('dealScope').dataset.scope=$('clientScope').dataset.scope='all';
    $('pipelineLimitFilter').dataset.organization='';
  }
  const sf=$('statusFilter'),of=$('ownerFilter'),rf=$('sectorFilter');
  const keep=[sf.value,of.value,rf.value];
  const stages=pipelineStages();
  sf.innerHTML='<option value="">Todos los estados</option>'+stages.map(stage=>'<option value="'+esc(stage.stage_key)+'">'+esc(stage.label)+'</option>').join('');
  of.innerHTML='<option value="">Todos los responsables</option>'+data.profiles.filter(p=>p.active!==false).map(p=>'<option value="'+p.id+'">'+esc(p.full_name)+'</option>').join('');
  const sectors=[...new Set(data.prospects.map(p=>p.sector).filter(Boolean))].sort();
  rf.innerHTML='<option value="">Todos los rubros</option>'+sectors.map(s=>'<option>'+esc(s)+'</option>').join('');
  sf.value=keep[0];of.value=keep[1];rf.value=keep[2];
  const previous=$('followOwner').value;
  $('followOwner').innerHTML=of.innerHTML+'<option value="unassigned">Sin responsable</option>';
  $('followOwner').value=previous||'';
  const keepStatus=$('status').value;
  $('status').innerHTML=stages.map(stage=>'<option value="'+esc(stage.stage_key)+'">'+esc(stage.label)+'</option>').join('');
  if(!$('prospectModal').hidden&&stages.some(stage=>stage.stage_key===keepStatus))$('status').value=keepStatus;
  renderPipelineFilterOptions(sectors);
}
function renderPipelineFilterOptions(sectors=[]){
  const ownerFilter=$('pipelineOwnerFilter'),sectorFilter=$('pipelineSectorFilter');
  if(!ownerFilter||!sectorFilter)return;
  const organizationId=activeOrganizationId()||'demo';
  const previousOwner=ownerFilter.value,previousSector=sectorFilter.value;
  ownerFilter.innerHTML='<option value="">Todos los responsables</option><option value="unassigned">Sin responsable</option>'+data.profiles.filter(person=>person.active!==false).map(person=>'<option value="'+person.id+'">'+esc(person.full_name)+'</option>').join('');
  sectorFilter.innerHTML='<option value="">Todos los rubros</option>'+sectors.map(sector=>'<option>'+esc(sector)+'</option>').join('');
  ownerFilter.value=previousOwner;sectorFilter.value=previousSector;
  const search=$('pipelineSearch'),limit=$('pipelineLimitFilter'),hideEmpty=$('pipelineHideEmpty');
  if(limit.dataset.organization!==organizationId){
    const preferences=pipelinePreferences();
    search.value='';ownerFilter.value='';sectorFilter.value='';$('pipelineFollowupFilter').value='';
    $('pipelineProbabilityFilter').value='';$('pipelineCurrencyFilter').value='';$('pipelineOutcomeFilter').value='active';
    limit.value=preferences.cardLimit;hideEmpty.checked=preferences.hideEmpty;
    $('pipelineModes').dataset.mode=preferences.layout;
    $('pipelineExtra').hidden=true;$('morePipeline').setAttribute('aria-expanded','false');
    limit.dataset.organization=organizationId;
  }
}
function renderDashboard(){
  const p=data.prospects;
  const meetingsUpcoming=data.meetings.filter(m=>m.status==='programada' && dayjs(m.starts_at).isAfter(dayjs().subtract(1,'hour'))).length;
  const kpis=[
    ['Prospectos',p.length,'users-round','Total en la base'],
    ['Con respuesta',p.filter(isReply).length,'message-circle-reply','Conversaciones abiertas'],
    ['Interesados+',p.filter(isOpportunity).length,'sparkles','Oportunidades activas'],
    ['Reuniones',meetingsUpcoming,'calendar-check-2','Próximas programadas'],
    ['Propuestas',data.proposals.filter(x=>x.status==='enviada').length,'file-check-2','Esperando decisión']
  ];
  if(!hasPermission('quotes.view'))kpis.pop();
  $('kpiGrid').innerHTML=kpis.map(k=>'<article class="kpi"><div class="kpi-top"><span class="kpi-label">'+k[0]+'</span><span class="kpi-icon"><i data-lucide="'+k[2]+'"></i></span></div><strong>'+k[1]+'</strong><small>'+k[3]+'</small></article>').join('');

  const priority=p.filter(x=>x.next_followup && activeProspect(x)).sort((a,b)=>a.next_followup.localeCompare(b.next_followup)).slice(0,7);
  $('priorityList').innerHTML=priority.length?priority.map(x=>{
    const d=daysFromToday(x.next_followup);
    const cls=d<0?'status-red':d===0?'status-amber':'status-blue';
    return '<button class="action-item" data-open="'+x.id+'"><span class="item-title"><span class="mini-icon"><i data-lucide="building-2"></i></span><span><b>'+esc(x.business_name)+'</b><small>'+esc(x.next_action||x.status)+' · '+esc(ownerShort(x.owner_id))+'</small></span></span><span class="date-pill '+cls+'">'+dateLabel(x.next_followup)+'</span></button>';
  }).join(''):emptyState('No hay seguimientos pendientes.','calendar-check');

  const groups=pipelineStages({includeInactive:true}).map(stage=>[stage.label,p.filter(x=>x.status===stage.stage_key).length]).filter(x=>x[1]>0);
  $('funnelList').innerHTML=groups.length?groups.map(x=>'<div class="funnel-item"><span>'+esc(x[0])+'</span><b>'+x[1]+'</b></div>').join(''):emptyState('Sin datos.','chart-no-axes-column');

  const recent=data.interactions.slice().sort((a,b)=>(b.happened_at||'').localeCompare(a.happened_at||'')).slice(0,7);
  $('recentList').innerHTML=recent.length?recent.map(i=>{
    const p=data.prospects.find(x=>x.id===i.prospect_id);
    return '<button class="activity-item" data-open="'+(p?.id||'')+'"><span class="item-title"><span class="mini-icon"><i data-lucide="'+interactionIcon(i.type)+'"></i></span><span><b>'+esc(p?.business_name||'Prospecto')+'</b><small>'+esc(i.type)+' · '+esc(i.result||i.notes||'Interacción registrada')+'</small></span></span><span class="date-pill status-gray">'+fmtDate(i.happened_at)+'</span></button>';
  }).join(''):emptyState('Todavía no hay actividad.','history');

  const max=Math.max(1,...data.profiles.map(o=>p.filter(x=>x.owner_id===o.id).length));
  $('ownerList').innerHTML=data.profiles.filter(o=>o.active!==false).map(o=>{
    const n=p.filter(x=>x.owner_id===o.id).length;
    return '<div class="owner-item"><span class="item-title"><span class="avatar">'+initials(o.full_name)+'</span><span><b>'+esc(o.full_name)+'</b><small>'+esc(o.role==='admin'?'Administrador':'Comercial')+'</small></span></span><span class="owner-bar"><i style="width:'+(n/max*100)+'%"></i></span><b>'+n+'</b></div>';
  }).join('');
}
function interactionIcon(type){
  return ({WhatsApp:'message-circle',Llamada:'phone',Visita:'map-pin',Email:'mail',Reunión:'users',Videollamada:'video',Nota:'sticky-note'})[type]||'activity';
}
function matchesProspect(p,query){
  return contains(query,p.business_name,p.contact_name,p.sector,p.city,p.phone,p.email,p.need_interest,p.next_action,ownerName(p.owner_id),profileById(p.owner_id)?.username);
}
function companyProspects(){
  return hasPermission('crm.view')?data.prospects.filter(p=>p.organization_id===activeOrganizationId()):[];
}
function filteredProspects(){
  const q=$('prospectSearch').value,sf=$('statusFilter').value,of=$('ownerFilter').value,rf=$('sectorFilter').value;
  const all=companyProspects(),duplicates=duplicateIds(all);
  const rows=all.filter(p=>matchesProspect(p,q)&&(!sf||p.status===sf)&&(!of||p.owner_id===of)&&(!rf||p.sector===rf));
  return quickFilter('dealScope',rows,[
    ['all','Todas'],['mine','Mis oportunidades',p=>p.owner_id===currentUser?.id],
    ['late','Vencidas',p=>activeProspect(p)&&daysFromToday(p.next_followup)<0],
    ['missing','Sin próximo paso',p=>activeProspect(p)&&(!p.next_followup||!p.next_action)],
    ['duplicates','Posibles duplicados',p=>duplicates.has(p.id)]
  ]);
}
function renderProspects(){
  const list=filteredProspects();
  $('prospectRows').innerHTML=list.length?list.map(p=>'<tr><td><span class="row-main"><b>'+esc(p.business_name)+'</b><small>'+esc(p.contact_name||p.city||'')+'</small></span></td><td>'+esc(p.sector||'—')+'</td><td>'+esc(ownerShort(p.owner_id))+'</td><td>'+statusPill(p.status)+'</td><td>'+esc(p.next_action||'—')+'</td><td>'+fmtDate(p.next_followup)+'</td><td><div class="row-actions"><button class="mini-btn" data-open="'+p.id+'">Ver</button>'+(hasPermission('crm.write')?'<button class="mini-btn" data-edit="'+p.id+'">Editar</button>':'')+'</div></td></tr>').join(''):'<tr><td colspan="7">'+emptyState('No hay resultados para esos filtros.','search-x')+'</td></tr>';
  $('mobileProspects').innerHTML=list.length?list.map(p=>'<article class="mobile-card" data-open="'+p.id+'"><div class="mobile-card-top"><b>'+esc(p.business_name)+'</b>'+statusPill(p.status)+'</div><p>'+esc(p.sector||'Sin rubro')+' · '+esc(ownerShort(p.owner_id))+'</p><small>'+esc(p.next_action||'Sin próxima acción')+' · '+fmtDate(p.next_followup)+'</small></article>').join(''):emptyState('No hay resultados.','search-x');
}
function renderPipeline(){
  const outcome=$('pipelineOutcomeFilter').value;
  const catalog=pipelineStages();
  const stages=catalog.filter(stage=>outcome==='all'||(outcome==='active'?stage.stage_type==='open':stage.stage_type===outcome)).map(stage=>stage.stage_key);
  const query=$('pipelineSearch').value.toLowerCase().trim(),owner=$('pipelineOwnerFilter').value,sector=$('pipelineSectorFilter').value,followup=$('pipelineFollowupFilter').value;
  const probability=$('pipelineProbabilityFilter').value,currency=$('pipelineCurrencyFilter').value;
  const preferences=pipelinePreferences(),hideEmpty=$('pipelineHideEmpty').checked;
  const limitValue=$('pipelineLimitFilter').value,limit=limitValue==='all'?Number.POSITIVE_INFINITY:Number(limitValue||preferences.cardLimit);
  const stageProspects=companyProspects().filter(item=>stages.includes(item.status));
  const baseDeals=stageProspects.filter(item=>{
    const ownerMatches=!owner||(owner==='unassigned'?!item.owner_id:item.owner_id===owner);
    const days=daysFromToday(item.next_followup);
    const staleBase=item.updated_at||item.created_at;
    const followupMatches=!followup
      ||(followup==='overdue'&&item.next_followup&&days<0)
      ||(followup==='next7'&&item.next_followup&&days>=0&&days<=7)
      ||(followup==='no_date'&&!item.next_followup)
      ||(followup==='stale'&&staleBase&&stageDays(item)>=preferences.staleDays);
    const chance=Number(item.probability??stageProbability(item.status));
    const probabilityMatches=!probability||(probability==='high'&&chance>=70)||(probability==='medium'&&chance>=40&&chance<70)||(probability==='low'&&chance<40);
    const currencyMatches=!currency||(currency==='no_value'?item.estimated_value==null:item.currency===currency&&item.estimated_value!=null);
    return matchesProspect(item,query)&&ownerMatches&&(!sector||item.sector===sector)&&followupMatches&&probabilityMatches&&currencyMatches;
  });
  const filtered=filterSales(window.SC_APP,$('pipelineSales'),baseDeals,daysFromToday,renderPipeline);
  const visibleStages=hideEmpty?stages.filter(status=>filtered.some(item=>item.status===status)):stages;
  $('pipelineResultCount').textContent=filtered.length+' de '+stageProspects.length+' oportunidades';
  $('pipelineClearFilters').disabled=(!$('pipelineSales').dataset.filter||$('pipelineSales').dataset.filter==='all')&&!query&&!owner&&!sector&&!followup&&!probability&&!currency&&outcome==='active'&&limitValue===preferences.cardLimit&&hideEmpty===preferences.hideEmpty;
  renderPipelineInsights(filtered,preferences);
  filtered.sort((a,b)=>(a.next_followup||'9999').localeCompare(b.next_followup||'9999')||a.business_name.localeCompare(b.business_name));
  const screen=pipelineScreen(window.SC_APP,filtered,catalog,{dateLabel,ownerName,stageDays,daysFromToday});
  const board=$('kanban');
  board.querySelectorAll('.kanban-list').forEach(list=>list.__sortable?.destroy());
  board.replaceChildren();
  if(screen.mode==='board'){
    board.innerHTML=filtered.length&&visibleStages.length?visibleStages.map(status=>{
      const items=filtered.filter(item=>item.status===status);
      const remaining=items.length-limit;
      const more=remaining>0?`<button class="kanban-more" type="button" data-expand-stage="${esc(status)}">Ver ${remaining} más</button>`:'';
      return `<section class="kanban-col" data-tone="${esc(stageByKey(status)?.color)}" data-status="${esc(status)}">
        <div class="kanban-head"><b>${esc(stageLabel(status))}</b><span class="count-pill">${items.length}</span></div>
        <div class="kanban-list" data-status="${esc(status)}">${items.length?items.slice(0,limit).map(screen.card).join(''):'<div class="empty-state">Vacío</div>'}</div>${more}</section>`;
    }).join(''):'<div class="pipeline-empty">No hay oportunidades que coincidan con los filtros.</div>';
    if(activeView==='pipeline')setTimeout(enableKanban,0);
  }
  lucideRefresh();
}
function renderPipelineInsights(items,preferences){
  const active=items.filter(activeProspect),stale=active.filter(item=>stageDays(item)>=preferences.staleDays);
  const visibleIds=new Set(items.map(p=>p.id));
  const accepted=hasPermission('quotes.view')?data.proposals.filter(item=>item.organization_id===activeOrganizationId()&&visibleIds.has(item.prospect_id)&&item.status==='aceptada'&&!item.converted_client_id).length:'—';
  const grouped=(weighted=false)=>Object.entries(active.reduce((totals,item)=>{
    if(item.estimated_value==null)return totals;
    const currency=item.currency||'ARS',factor=weighted?Number(item.probability??stageProbability(item.status))/100:1;
    totals[currency]=(totals[currency]||0)+Number(item.estimated_value)*factor;
    return totals;
  },{})).map(([currency,total])=>money(total,currency)).join(' · ')||'Sin valores';
  $('pipelineInsights').innerHTML=[
    ['Valor abierto',grouped(false),'wallet-cards','Importe estimado activo'],
    ['Valor ponderado',grouped(true),'chart-no-axes-combined','Importe por probabilidad'],
    ['Etapa demorada',stale.length,'clock-alert',preferences.staleDays+' días o más'],
    ['Listas para convertir',accepted,'badge-check','Propuestas aceptadas']
  ].map(([label,value,icon,caption])=>'<article><span><i data-lucide="'+icon+'"></i></span><div><small>'+label+'</small><strong>'+esc(value)+'</strong><em>'+caption+'</em></div></article>').join('');
}
function clearPipelineFilters(){
  delete $('pipelineSales').dataset.filter;
  const preferences=pipelinePreferences();
  $('pipelineSearch').value='';$('pipelineOwnerFilter').value='';$('pipelineSectorFilter').value='';$('pipelineFollowupFilter').value='';
  $('pipelineProbabilityFilter').value='';$('pipelineCurrencyFilter').value='';$('pipelineOutcomeFilter').value='active';
  $('pipelineLimitFilter').value=preferences.cardLimit;$('pipelineHideEmpty').checked=preferences.hideEmpty;
  $('pipelineModes').dispatchEvent(new Event('change'));
  renderPipeline();
}
function getPipelineFilters(){
  return {
    search:$('pipelineSearch').value.trim(),owner:$('pipelineOwnerFilter').value,sector:$('pipelineSectorFilter').value,
    sales:$('pipelineSales').dataset.filter||'all',followup:$('pipelineFollowupFilter').value,probability:$('pipelineProbabilityFilter').value,currency:$('pipelineCurrencyFilter').value,
    layout:layout($('pipelineModes').dataset.mode),outcome:$('pipelineOutcomeFilter').value,limit:$('pipelineLimitFilter').value,hide_empty:$('pipelineHideEmpty').checked
  };
}
function applyPipelineFilters(filters={}){
  const setValue=(id,value,fallback='')=>{
    const control=$(id),candidate=String(value??fallback);
    control.value=[...control.options].some(option=>option.value===candidate)?candidate:fallback;
  };
  $('pipelineModes').dataset.mode=layout(filters.layout||pipelinePreferences().layout);
  $('pipelineSearch').value=String(filters.search||'').slice(0,160);
  setValue('pipelineOwnerFilter',filters.owner);
  setValue('pipelineSectorFilter',filters.sector);
  $('pipelineSales').dataset.filter=filters.sales||'all';
  setValue('pipelineFollowupFilter',filters.followup);
  setValue('pipelineProbabilityFilter',filters.probability);
  setValue('pipelineCurrencyFilter',filters.currency);
  setValue('pipelineOutcomeFilter',filters.outcome,'active');
  setValue('pipelineLimitFilter',filters.limit,pipelinePreferences().cardLimit);
  $('pipelineHideEmpty').checked=filters.hide_empty===true;
  renderPipeline();
}
function applyPipelinePreferences(){
  const preferences=pipelinePreferences();
  $('pipelineModes').dataset.mode=preferences.layout;
  $('pipelineLimitFilter').value=preferences.cardLimit;$('pipelineHideEmpty').checked=preferences.hideEmpty;
  renderPipeline();
}
function enableKanban(){
  if(!hasPermission('crm.write'))return;
  document.querySelectorAll('.kanban-list').forEach(list=>{
    if(list.__sortable) return;
    list.__sortable=new Sortable(list,{
      group:'crm-pipeline',filter:'button.deal-move',preventOnFilter:false,animation:matchMedia('(prefers-reduced-motion: reduce)').matches?0:180,ghostClass:'sortable-ghost',chosenClass:'sortable-chosen',
      onAdd:async evt=>{
        const id=evt.item.dataset.id,status=evt.to.dataset.status;
        if(stageType(status)==='won'){
          renderPipeline();notify('Convertí una propuesta aceptada para crear el cliente y conservar la trazabilidad.');return;
        }
        if(stageType(status)==='lost'){
          renderPipeline();openLostReason(id,status);return;
        }
        await updateProspectStatus(id,status);
      }
    });
  });
}
function renderFollowups(){
  const groups=[
    ['overdue','Vencidos',p=>daysFromToday(p.next_followup)<0],
    ['today','Hoy',p=>daysFromToday(p.next_followup)===0],
    ['week','Próximos 7 días',p=>{const d=daysFromToday(p.next_followup);return d>0&&d<=7}],
    ['later','Más adelante',p=>p.next_followup&&daysFromToday(p.next_followup)>7],
    ['none','Sin fecha',p=>!p.next_followup]
  ];
  const who=$('followOwner').value,period=$('followDate').value,canEdit=hasPermission('crm.write');
  const all=companyProspects().filter(p=>activeProspect(p)&&matchesProspect(p,$('followSearch').value)&&
    (!who||(who==='unassigned'?!p.owner_id:who===p.owner_id))).sort((a,b)=>(a.next_followup||'').localeCompare(b.next_followup||''));
  const focused=filterSales(window.SC_APP,$('followSales'),all,daysFromToday,renderFollowups);
  let count=0;
  $('followupGroups').innerHTML=groups.filter(([id])=>!period||id===period).map(([id,name,test])=>{
    const rows=focused.filter(test);count+=rows.length;
    if(!rows.length)return '';
    return `<article class="followup-card" data-bucket="${id}"><h3>${name} · ${rows.length}</h3><div class="follow-queue">${rows.map(p=>`
      <div><button type="button" data-open="${esc(p.id)}" class="deal-name">${esc(p.business_name)}</button>
      <small>${esc(ownerName(p.owner_id))} · ${fmtDate(p.next_followup)}</small>
      <p>${esc(p.next_action||'Definir próxima acción')}</p>
      <button type="button" class="mini-btn" data-sales="prospects" data-record="${esc(p.id)}">Historial</button>
      ${canEdit?`<button type="button" class="mini-btn" data-next="${esc(p.id)}">${p.next_followup?'Reprogramar':'Agendar'}</button>
      <button type="button" class="mini-btn" data-action="interaction" data-prospect="${esc(p.id)}">Registrar resultado</button>`:''}</div>`).join('')}</div></article>`;
  }).join('')||emptyState('No hay seguimientos con estos filtros.','calendar-check');
  $('followCount').textContent=count+' seguimientos';
}
function renderTasks(){
  const groups=[
    ['Pendientes','pendiente'],
    ['En progreso','en_progreso'],
    ['Completadas','completada']
  ];
  const visible=data.tasks.filter(t=>t.organization_id===activeOrganizationId());
  if(visible.some(t=>t.status==='cancelada'))groups.push(['Canceladas','cancelada']);
  const projects=viewAllowed(window.SC_APP,'projects')?new Map(data.projects.filter(row=>row.organization_id===activeOrganizationId()).map(row=>[row.id,row.name])):new Map();
  $('taskBoard').innerHTML=groups.map(([label,status])=>{
    const tasks=visible.filter(t=>t.status===status).sort((a,b)=>(a.due_at||'9999').localeCompare(b.due_at||'9999'));
    return '<section class="task-col"><h3>'+label+' · '+tasks.length+'</h3>'+(tasks.length?tasks.map(t=>{
      const p=viewAllowed(window.SC_APP,'prospects')&&data.prospects.find(x=>x.organization_id===activeOrganizationId()&&x.id===t.prospect_id);
      const projectName=projects.get(t.project_id);
      return '<article class="task-card" data-task="'+t.id+'">'+(projectName?'<small class="task-project">'+esc(projectName)+'</small>':'')+'<b>'+esc(t.title)+'</b><p>'+esc(t.description||p?.business_name||'')+'</p><div class="task-meta"><span class="priority-pill '+(t.priority==='urgente'||t.priority==='alta'?'status-red':'status-gray')+'">'+esc(t.priority)+'</span><span>'+fmtDateTime(t.due_at)+'</span></div><div class="row-actions task-card-actions"><button class="mini-btn" data-task-open="'+t.id+'"><i data-lucide="message-square-text"></i>Abrir tarea</button>'+(hasPermission('tasks.write')?'<button class="mini-btn" data-task-toggle="'+t.id+'">'+(status==='completada'?'Reabrir':'Completar')+'</button>':'')+'</div></article>';
    }).join(''):emptyState('Sin tareas.','check-check'))+'</section>';
  }).join('');
}
function renderClients(){
  const visibleClients=hasPermission('clients.view')?data.clients.filter(client=>client.organization_id===activeOrganizationId()&&!client.merged_into_id):[];
  const query=$('clientSearch').value.toLowerCase().trim(),status=$('clientStatusFilter').value;
  const duplicates=duplicateIds(visibleClients);
  const found=visibleClients.filter(c=>contains(query,c.business_name,c.contact_name,c.email,c.phone,c.city,c.tax_identifier)&&
    (status==='all'||c.status===status)).sort((a,b)=>a.business_name.localeCompare(b.business_name));
  const rows=quickFilter('clientScope',found,[
    ['all','Todos'],['contact','Sin correo ni teléfono',p=>!p.email&&!p.phone],
    ['converted','Desde CRM',p=>p.source_prospect_id||p.source_proposal_id],
    ['duplicates','Posibles duplicados',p=>duplicates.has(p.id)]
  ]);
  const activeIds=new Set(rows.filter(client=>client.status==='active').map(client=>client.id));
  const activeProjects=data.projects.filter(project=>activeIds.has(project.client_id)&&!['completed','cancelled'].includes(project.status));
  const pendingTasks=data.tasks.filter(task=>activeProjects.some(project=>project.id===task.project_id)&&task.status!=='completada');
  const openInvoices=invoiceBalances(data.invoices,data.payments).filter(invoice=>activeIds.has(invoice.client_id)&&invoice.balance>0);
  $('clientInsights').innerHTML=[
    ['Clientes activos',activeIds.size,'building-2'],['Proyectos en curso',activeProjects.length,'briefcase-business'],
    ['Tareas abiertas',pendingTasks.length,'list-checks'],['Comprobantes abiertos',openInvoices.length,'receipt-text']
  ].map(([label,value,icon])=>'<article><i data-lucide="'+icon+'"></i><span><small>'+label+'</small><strong>'+value+'</strong></span></article>').join('');
  $('clientRows').innerHTML=rows.length?rows.map(client=>
    '<tr><td><span class="row-main"><b>'+esc(client.business_name)+'</b><small>'+esc(client.tax_identifier||'Sin identificación fiscal')+'</small></span></td>'+
    '<td>'+esc(client.contact_name||'—')+'<small class="cell-sub">'+esc(client.email||client.phone||'Sin datos')+'</small></td>'+
    '<td>'+esc(client.city||'—')+'</td><td>'+businessPill(client.status,{active:'Activo',inactive:'Inactivo'})+'</td>'+
    '<td>'+fmtDate(client.updated_at||client.created_at)+'</td><td><button class="mini-btn" data-client-open="'+client.id+'"><i data-lucide="contact-round"></i>Ficha 360°</button></td></tr>'
  ).join(''):'<tr><td colspan="6">'+emptyState('No hay clientes para estos filtros.','building-2')+'</td></tr>';
  $('mobileClients').innerHTML=rows.length?rows.map(client=>
    '<article class="mobile-card"><div class="mobile-card-top"><b>'+esc(client.business_name)+'</b>'+businessPill(client.status,{active:'Activo',inactive:'Inactivo'})+'</div><p>'+esc(client.contact_name||'Sin contacto')+' · '+esc(client.city||'Sin localidad')+'</p><small>'+esc(client.email||client.phone||'Sin datos de contacto')+'</small><button class="mini-btn" data-client-open="'+client.id+'"><i data-lucide="contact-round"></i>Ficha 360°</button></article>'
  ).join(''):emptyState('No hay clientes para estos filtros.','building-2');
}
function openProjectFile(id,financial=false){
  if(!hasPermission('projects.view') || requiresPasswordChange())return;
  const project=projectById(id);
  if(!project || project.organization_id!==activeOrganizationId())return;
  const sections=[];
  const list=(title,items,empty)=>{
    const content=items.length ? '<ul>'+items.map(item=>'<li>'+item+'</li>').join('')+'</ul>' : '<p>'+empty+'</p>';
    sections.push('<section><h3>'+title+'</h3>'+content+'</section>');
  };
  if(hasPermission('tasks.view')){
    const tasks=data.tasks.filter(item=>item.project_id===id).sort((a,b)=>(a.due_at||'9999').localeCompare(b.due_at||'9999'));
    list('Tareas pendientes',tasks.filter(item=>!['completada','cancelada'].includes(item.status)).map(item=>
      '<button type="button" class="project-file-link" data-task-open="'+esc(item.id)+'">'+esc(item.title)+'</button> '+
      '<small>'+esc(item.due_at?fmtDate(item.due_at):'Sin vencimiento')+'</small>'),'Sin tareas pendientes.');
  }
  if(hasPermission('quotes.view')){
    list('Presupuesto de origen',data.proposals.filter(item=>item.converted_project_id===id).map(item=>
      '<b>'+esc(item.document_code||item.title)+'</b> · '+money(item.amount,item.currency)),'Sin propuesta vinculada.');
  }
  if(hasPermission('documents.view')){
    list('Documentos',data.documents.filter(item=>item.project_id===id).map(item=>item.storage_path
      ? '<button type="button" class="project-file-link" data-document-open="'+esc(item.id)+'">'+esc(item.title)+'</button>'
      : esc(item.title)),'Sin documentos vinculados.');
  }
  if(canViewFinance()&&!data.collectionsUnavailable){
    const invoices=invoiceBalances(data.invoices.filter(item=>item.project_id===id),data.payments);
    list('Comprobantes y cobros',invoices.map(item=>'<b>'+esc(item.internal_number)+'</b> · '+invoiceAmounts(item)+invoiceActions(item)),'Sin comprobantes vinculados.');
    if(project.status!=='cancelled'&&canPrepareInvoice(project.client_id)){
      sections.push('<button class="btn btn-secondary" type="button" data-project-invoice>Preparar comprobante</button>');
    }
  }
  $('actionTitle').textContent=project.name;
  $('actionEyebrow').textContent='FICHA DE PROYECTO';
  $('actionBody').innerHTML='<div class="project-file"><p>'+esc(project.description||'')+'</p><dl>'+
    '<div><dt>Responsable</dt><dd>'+esc(ownerName(project.owner_id))+'</dd></div>'+
    '<div><dt>Entrega</dt><dd>'+esc(project.due_date?fmtDate(project.due_date):'Sin fecha')+'</dd></div></dl>'+
    '<section id="projectExecution"></section>'+sections.join('')+'</div>';
  mountExecution($('projectExecution'),window.SC_APP,project,ownerOptions,isoDate,financial);
  const invoice=$('actionBody').querySelector('[data-project-invoice]');
  if(invoice)invoice.onclick=()=>prepareInvoice(project.client_id,project.id);
  $('actionModal').querySelector('.modal').classList.toggle('modal-workspace-wide',financial);
  const close=$('actionModal').querySelector('[data-close="actionModal"]');
  close.hidden=false;
  openModal('actionModal');
  close.focus();
}

function renderProjects(){
  const rows=data.projects.slice().sort((a,b)=>(a.due_date||'9999').localeCompare(b.due_date||'9999'));
  $('projectGrid').innerHTML=rows.length?rows.map(project=>{
    const client=clientById(project.client_id);
    const progress=Math.max(0,Math.min(100,Number(project.progress)||0));
    return '<article class="project-card"><div class="project-card-head"><span class="mini-icon"><i data-lucide="briefcase-business"></i></span>'+businessPill(project.status,PROJECT_STATUS_LABELS)+'</div>'+
      '<h3><button type="button" class="project-file-link" data-project-open="'+esc(project.id)+'">'+esc(project.name)+'</button></h3><p>'+esc(project.description||'Sin descripción')+'</p>'+
      '<div class="project-meta"><span><i data-lucide="building-2"></i>'+esc(client?.business_name||'Proyecto interno')+'</span><span><i data-lucide="user-round"></i>'+esc(ownerName(project.owner_id))+'</span><span><i data-lucide="calendar"></i>'+fmtDate(project.due_date)+'</span></div>'+
      '<div class="progress-copy"><span>Avance</span><b>'+progress+'%</b></div><div class="progress-track"><i style="width:'+progress+'%"></i></div>'+
      '<button type="button" class="btn btn-primary project-enter" data-enter-project="'+esc(project.id)+'">Abrir proyecto<i data-lucide="arrow-right"></i></button>'+
      '<div class="fin-actions">'+
      (currentMembership?.role==='owner'&&canViewFinance()?'<button class="mini-btn" data-performance-open="'+esc(project.id)+'"><i data-lucide="chart-no-axes-combined"></i>Ver rentabilidad</button>':'')+
      (hasPermission('projects.write')?'<button class="mini-btn project-progress-btn" data-project-progress="'+project.id+'"><i data-lucide="gauge"></i>Actualizar avance</button>':'')+'</div></article>';
  }).join(''):emptyState('Todavía no hay proyectos para esta empresa.','briefcase-business');
}
function renderDocuments(){
  const rows=data.documents.slice().sort((a,b)=>(b.updated_at||b.created_at||'').localeCompare(a.updated_at||a.created_at||''));
  $('documentRows').innerHTML=rows.length?rows.map(document=>{
    const project=projectById(document.project_id);
    return '<tr><td><span class="row-main"><b>'+esc(document.title)+'</b><small>'+esc(document.mime_type||'Documento interno')+'</small></span></td>'+
      '<td>'+esc(DOCUMENT_CATEGORY_LABELS[document.category]||labelFrom(document.category))+'</td><td>'+esc(project?.name||'—')+'</td>'+
      '<td>'+businessPill(document.status,DOCUMENT_STATUS_LABELS)+'</td><td>'+fmtDate(document.expires_at)+'</td>'+
      '<td>'+(document.storage_path?'<button class="mini-btn" data-document-open="'+document.id+'"><i data-lucide="external-link"></i>Ver</button>':'<span class="cell-sub">Sin archivo</span>')+'</td></tr>';
  }).join(''):'<tr><td colspan="6">'+emptyState('Todavía no hay documentos privados.','files')+'</td></tr>';
  $('mobileDocuments').innerHTML=rows.length?rows.map(document=>
    '<article class="mobile-card"><div class="mobile-card-top"><b>'+esc(document.title)+'</b>'+businessPill(document.status,DOCUMENT_STATUS_LABELS)+'</div><p>'+esc(DOCUMENT_CATEGORY_LABELS[document.category]||labelFrom(document.category))+' · '+esc(projectById(document.project_id)?.name||'Sin proyecto')+'</p>'+(document.storage_path?'<button class="mini-btn" data-document-open="'+document.id+'">Abrir archivo</button>':'<small>Sin archivo asociado</small>')+'</article>'
  ).join(''):emptyState('Todavía no hay documentos privados.','files');
}
function totalsByCurrency(rows,field='total'){
  return rows.reduce((totals,row)=>{
    const currency=row.currency||'ARS';
    totals[currency]=(totals[currency]||0)+Number(row[field]||0);
    return totals;
  },{});
}
function formatCurrencyTotals(totals){
  const entries=Object.entries(totals);
  return entries.length?entries.map(([currency,total])=>money(total,currency)).join(' + '):money(0,activeOrganization?.default_currency||'ARS');
}

function invoiceAmounts(invoice){
  return '<span class="row-main invoice-amounts"><b>Total ' + money(invoice.total, invoice.currency) + '</b>' +
    '<small>Cobrado ' + money(invoice.collected, invoice.currency) + '</small>' +
    '<small>Saldo ' + money(invoice.balance, invoice.currency) + '</small></span>';
}

function invoiceActions(invoice){
  const actions = [];
  actions.push('<button type="button" class="mini-btn" data-invoice-log="'+esc(invoice.id)+'">Notas y archivos</button>');
  if(invoice.collected>0)actions.push('<button type="button" class="mini-btn" data-history-invoice="'+esc(invoice.id)+'">Ver cobros</button>');
  if(canManageFinance()) actions.push('<button class="mini-btn" data-invoice-pdf="'+invoice.id+'"><i data-lucide="file-down"></i>PDF</button>');
  if(hasPermission('communications.send')&&invoice.status!=='draft') actions.push('<button class="mini-btn" data-invoice-email="'+invoice.id+'"><i data-lucide="send"></i>Enviar</button>');
  if(canManageFinance() && invoice.balance > 0) actions.push('<button class="mini-btn" data-payment="'+invoice.id+'">Registrar pago</button>');
  return '<div class="row-actions">' + actions.join('') + '</div>';
}

function renderBilling(){
  $('billingReview').replaceChildren();
  if(!canViewFinance()){
    clearContracts();
    for(const id of ['treasury','billingKpis','invoiceRows','mobileInvoices'])$(id).replaceChildren();
    $('expenseEditor').close();
    return;
  }
  if(data.collectionsUnavailable){
    clearContracts();
    for(const id of ['treasury','invoiceRows','mobileInvoices'])$(id).replaceChildren();
    $('billingKpis').innerHTML='<p role="alert">Faltan comprobantes o pagos. Actualizá antes de registrar un cobro.</p>';
    return;
  }
  const rows=invoiceBalances(data.invoices, data.payments).sort((a,b)=>(b.created_at||'').localeCompare(a.created_at||''));
  reviewQueue(window.SC_APP,$('billingReview'),false);
  renderTreasury(window.SC_APP,canManageFinance(),rows);
  renderContracts(window.SC_APP,canManageFinance());
  const issued=rows.filter(invoice=>invoice.netIssued!==0);
  const paid=data.payments;
  const metrics=[
    ['Emitido neto',formatCurrencyTotals(totalsByCurrency(issued,'netIssued')),'receipt-text','Histórico por moneda · Incluye notas de débito y crédito'],
    ['Pendiente',formatCurrencyTotals(totalsByCurrency(issued,'balance')),'clock-3','Saldo por cobrar hoy · Todas las fechas'],
    ['Cobrado',formatCurrencyTotals(totalsByCurrency(paid,'amount')),'circle-dollar-sign','Pagos registrados · Histórico por moneda']
  ];
  $('billingKpis').innerHTML=metrics.map(metric=>'<article class="kpi"><div class="kpi-top"><span class="kpi-label">'+metric[0]+'</span><span class="kpi-icon"><i data-lucide="'+metric[2]+'"></i></span></div><strong class="money-kpi">'+esc(metric[1])+'</strong><small>'+metric[3]+'</small></article>').join('');
  $('invoiceRows').innerHTML=rows.length?rows.map(invoice=>{
    return '<tr data-invoice-source="'+esc(invoice.id)+'"><td><span class="row-main"><b>'+esc(invoice.internal_number)+'</b><small>'+esc(invoice.is_fiscal?'Fiscal':'Interno no fiscal')+'</small></span></td>'+
      '<td>'+esc(clientById(invoice.client_id)?.business_name||'—')+'</td><td>'+esc(labelFrom(invoice.document_type))+'</td><td>'+invoiceAmounts(invoice)+'</td>'+
      '<td>'+businessPill(invoice.status,INVOICE_STATUS_LABELS)+'</td><td>'+fmtDate(invoice.due_date)+'</td><td>'+
      invoiceActions(invoice)+'</td></tr>';
  }).join(''):'<tr><td colspan="7">'+emptyState('Todavía no hay comprobantes internos.','receipt-text')+'</td></tr>';
  $('mobileInvoices').innerHTML=rows.length?rows.map(invoice=>
    '<article class="mobile-card" data-invoice-source="'+esc(invoice.id)+'"><div class="mobile-card-top"><b>'+esc(invoice.internal_number)+'</b>'+businessPill(invoice.status,INVOICE_STATUS_LABELS)+'</div><p>'+esc(clientById(invoice.client_id)?.business_name||'Sin cliente')+'</p>'+invoiceAmounts(invoice)+invoiceActions(invoice)+'</article>'
  ).join(''):emptyState('Todavía no hay comprobantes internos.','receipt-text');
}
function renderTeam(){
  if(!canEnterDirectory('team')){
    $('teamOverview').replaceChildren();$('teamGrid').replaceChildren();return;
  }
  const rows=data.organizationMemberships.map(membership=>({membership,profile:profileById(membership.user_id)}));
  const active=rows.filter(row=>row.membership.active!==false).length;
  const owners=rows.filter(row=>row.membership.active!==false&&row.membership.role==='owner').length;
  $('teamOverview').innerHTML=[
    ['Miembros',rows.length,'users-round'],
    ['Activos',active,'user-check'],
    ['Propietarios',owners,'shield-check']
  ].map(item=>'<article><span class="team-overview-icon"><i data-lucide="'+item[2]+'"></i></span><div><strong>'+item[1]+'</strong><small>'+item[0]+'</small></div></article>').join('');
  $('teamGrid').innerHTML=rows.length?rows.map(({membership,profile})=>
    '<article class="team-card '+(membership.active?'':'is-inactive')+'">'+avatarMarkup(profile,'team-avatar')+'<div class="team-card-copy"><h3>'+esc(profile?.full_name||'Usuario')+'</h3><p>'+esc(profile?.job_title||profile?.username||'Sin cargo definido')+'</p><a href="mailto:'+esc(profile?.email||'')+'">'+esc(profile?.email||'Sin correo de contacto')+'</a><span class="role-chip">'+esc(roleLabel(membership.role))+'</span></div><div class="team-card-actions"><span class="status-pill '+(membership.active?'status-green':'status-red')+'">'+(membership.active?'Activo':'Inactivo')+'</span>'+((canEditTeamProfiles()||canManageTeam())?'<div class="team-action-stack">'+(canEditTeamProfiles()?'<button type="button" class="mini-btn team-edit-btn" data-team-edit="'+membership.user_id+'" aria-label="Editar perfil de '+esc(profile?.full_name||'usuario')+'"><i data-lucide="user-round-cog"></i></button>':'')+(canManageTeam()?'<button type="button" class="mini-btn team-edit-btn" data-member-permissions="'+membership.user_id+'" aria-label="Editar permisos de '+esc(profile?.full_name||'usuario')+'"><i data-lucide="key-round"></i></button>':'')+'</div>':'')+'</div></article>'
  ).join(''):emptyState('Todavía no hay miembros en esta empresa.','users');
}
function renderReports(){
  charts.forEach(c=>c.destroy());charts=[];
  $('commercialReports').hidden=!viewAllowed(window.SC_APP,'reports')||!viewAllowed(window.SC_APP,'prospects');
  if($('commercialReports').hidden){
    $('reportSource').replaceChildren();$('reportKpis').replaceChildren();$('sectorReportRows').replaceChildren();
    return;
  }
  const p=companyProspects();
  commercialReport(window.SC_APP,p,{isReply,isOpportunity,stageLabel,isWon:x=>stageType(x.status)==='won',
    isLate:x=>x.next_followup&&daysFromToday(x.next_followup)<0&&activeProspect(x)});

  const sectors=[...new Set(p.map(x=>x.sector||'Sin rubro'))].sort();
  $('sectorReportRows').innerHTML=sectors.length?sectors.map(s=>{
    const a=p.filter(x=>(x.sector||'Sin rubro')===s),r=a.filter(isReply).length,o=a.filter(isOpportunity).length,c=a.filter(x=>stageType(x.status)==='won').length;
    return '<tr><td>'+esc(s)+'</td><td>'+a.length+'</td><td>'+r+'</td><td>'+o+'</td><td>'+c+'</td><td>'+(a.length?Math.round(c/a.length*100):0)+'%</td></tr>';
  }).join(''):'<tr><td colspan="6">Sin datos.</td></tr>';

  const reportStages=pipelineStages({includeInactive:true}),statusCounts=reportStages.map(stage=>p.filter(x=>x.status===stage.stage_key).length);
  const sc=getComputedStyle(document.documentElement).getPropertyValue('--company').trim()||'#0360BD';
  const cyan=getComputedStyle(document.documentElement).getPropertyValue('--sc-cyan').trim()||'#31A5D6';
  charts.push(new Chart($('pipelineChart'),{type:'bar',data:{labels:reportStages.map(stage=>stage.label),datasets:[{data:statusCounts,backgroundColor:sc,borderRadius:6}]},options:{responsive:true,maintainAspectRatio:false,plugins:{legend:{display:false}},scales:{x:{grid:{display:false},ticks:{font:{size:12},color:getComputedStyle(document.body).getPropertyValue('--muted')}},y:{beginAtZero:true,ticks:{precision:0},grid:{color:'rgba(120,140,155,.12)'}}}}}));
  const ranking=sectors.map(s=>p.filter(x=>(x.sector||'Sin rubro')===s&&isOpportunity(x)).length);
  const top=sectors.map((name,i)=>({name,value:ranking[i]})).sort((a,b)=>b.value-a.value).slice(0,data.industry?.report_limit??10);
  const others=ranking.reduce((sum,n)=>sum+n,0)-top.reduce((sum,x)=>sum+x.value,0);
  if(others>0)top.push({name:'Otros rubros',value:others});
  charts.push(new Chart($('sectorChart'),{type:'doughnut',data:{labels:top.map(x=>x.name),datasets:[{data:top.map(x=>x.value),backgroundColor:top.map((_,i)=>i%2?cyan:sc),borderWidth:0}]},options:{responsive:true,maintainAspectRatio:false,cutout:'68%',plugins:{legend:{position:'bottom',labels:{boxWidth:10,font:{size:12},color:getComputedStyle(document.body).getPropertyValue('--muted')}}}}}));
  lucideRefresh();
}

function showSimilar(){
  const box=$('similarDeals');
  const person={id:$('prospectId').value,business_name:$('businessName').value,email:$('email').value,phone:$('phone').value};
  const possible=matches(person,companyProspects());
  const clients=hasPermission('clients.view')?matches(person,data.clients.filter(x=>x.organization_id===activeOrganizationId())):[];
  const suggestions=[...possible.map(m=>({...m,kind:'Oportunidad'})),...clients.map(m=>({...m,kind:'Cliente'}))];
  box.hidden=!suggestions.length;
  box.replaceChildren();
  if(!suggestions.length)return;
  const title=document.createElement('b');title.textContent='Revisá las coincidencias antes de guardar · '+suggestions.length;box.append(title);
  for(const {item,kind,reasons} of suggestions.slice(0,4)){
    const row=document.createElement('span');
    row.textContent=kind+' · '+item.business_name+' · '+reasons.join(', ');box.append(row);
  }
}
function resetProspectForm(){
  $('similarDeals').hidden=true;$('similarDeals').replaceChildren();
  $('prospectForm').reset();$('prospectId').value='';$('city').value=data.industry?.contact_city||'Cdelu';$('brand').value='SC';$('status').value=pipelineStages().find(s=>s.stage_type==='open')?.stage_key||'Prospecto';$('prospectCurrency').value=activeOrganization?.default_currency||'ARS';$('probability').value=stageProbability($('status').value);$('owner').value=currentProfile?.id||'';$('prospectModalTitle').textContent='Nuevo prospecto';syncLostReasonField();
}
function syncLostReasonField(){
  const closed=stageType($('status').value)==='lost',field=$('lostReasonField');
  field.hidden=!closed;$('lostReason').required=closed;
}
function editProspect(id){
  const p=data.prospects.find(x=>x.id===id);if(!p)return;
  resetProspectForm();
  $('prospectId').value=p.id;$('businessName').value=p.business_name||'';$('sector').value=p.sector||'';$('city').value=p.city||'';$('contactName').value=p.contact_name||'';$('jobTitle').value=p.job_title||'';$('phone').value=p.phone||'';$('email').value=p.email||'';$('owner').value=p.owner_id||'';$('brand').value=p.brand||'SC';$('status').value=p.status||'Prospecto';$('estimatedValue').value=p.estimated_value??'';$('prospectCurrency').value=p.currency||'ARS';$('probability').value=p.probability??stageProbability(p.status);$('lostReason').value=p.lost_reason||'';$('nextAction').value=p.next_action||'';$('nextFollowup').value=p.next_followup||'';$('needInterest').value=p.need_interest||'';$('notes').value=p.notes||'';$('prospectModalTitle').textContent='Editar prospecto';syncLostReasonField();showSimilar();openModal('prospectModal');
}
async function submitProspect(event){
  event.preventDefault();
  if(!ensureWriteAccess('crm.write'))return;
  const id=$('prospectId').value;
  const existing=companyProspects().find(item=>item.id===id);
  if((id&&!existing)||!$('businessName').value.trim())return notify('Revisá el negocio y la empresa activa.');
  if($('status').value!==existing?.status&&(stageType($('status').value)==='won'||stageType(existing?.status)==='won'))
    return notify('La etapa Cliente se gestiona desde la conversión de una propuesta aceptada.');
  const payload={
    organization_id:activeOrganizationId(),
    business_name:$('businessName').value.trim(),
    sector:$('sector').value.trim()||null,
    city:$('city').value.trim()||null,
    contact_name:$('contactName').value.trim()||null,
    job_title:$('jobTitle').value.trim()||null,
    phone:$('phone').value.trim()||null,
    email:$('email').value.trim()||null,
    owner_id:$('owner').value||null,
    brand:$('brand').value,
    status:$('status').value,
    estimated_value:$('estimatedValue').value===''?null:Number($('estimatedValue').value),
    currency:$('prospectCurrency').value,
    probability:Math.max(0,Math.min(100,Number($('probability').value||0))),
    lost_reason:stageType($('status').value)==='lost'?$('lostReason').value.trim():null,
    next_action:$('nextAction').value.trim()||null,
    next_followup:$('nextFollowup').value||null,
    need_interest:$('needInterest').value.trim()||null,
    notes:$('notes').value.trim()||null
  };
  if(mode==='supabase'){
    let res;
    if(id) res=await supabase.from('prospects').update(payload).eq('id',id).eq('organization_id',activeOrganizationId()).select().single();
    else res=await supabase.from('prospects').insert({...payload,created_by:currentProfile.id,source:'CRM'}).select().single();
    if(res.error){ notify('No se pudo guardar: '+res.error.message); return; }
    await loadRemoteData();
  }else{
    if(id){
      const i=data.prospects.findIndex(x=>x.id===id),previous=data.prospects[i],now=new Date().toISOString();
      data.prospects[i]={...previous,...payload,stage_entered_at:previous.status===payload.status?previous.stage_entered_at:now,updated_at:now};
      if(previous.status!==payload.status)data.prospectStageHistory.unshift({id:uuid(),organization_id:activeOrganizationId(),prospect_id:id,from_status:previous.status,to_status:payload.status,reason:payload.lost_reason,changed_by:currentProfile.id,changed_at:now});
    }else{
      const now=new Date().toISOString(),p={id:uuid(),...payload,created_by:currentProfile.id,stage_entered_at:now,created_at:now,updated_at:now};
      data.prospects.unshift(p);
      data.prospectStageHistory.unshift({id:uuid(),organization_id:activeOrganizationId(),prospect_id:p.id,from_status:null,to_status:p.status,reason:p.lost_reason,changed_by:currentProfile.id,changed_at:now});
      data.interactions.unshift({id:uuid(),prospect_id:p.id,user_id:currentProfile.id,type:'Nota',result:'Prospecto creado en CRM',happened_at:new Date().toISOString(),created_at:new Date().toISOString()});
    }
    saveDemo();
  }
  closeModal('prospectModal');notify(id?'Prospecto actualizado':'Prospecto creado');
}

function openDetail(id){
  if(!hasPermission('crm.view')||requiresPasswordChange())return;
  const p=data.prospects.find(x=>x.id===id);if(!p)return;
  $('detailTitle').textContent=p.business_name;
  $('detailSubtitle').textContent=(p.sector||'Sin rubro')+' · '+(p.city||'Sin localidad')+' · '+ownerName(p.owner_id);
  const phone=(p.phone||'').replace(/\D/g,'').replace(/^0+/,'');
  const wa=phone?'https://wa.me/'+(phone.startsWith('54')?phone:'54'+phone):'';
  const inter=data.interactions.filter(x=>x.prospect_id===id).sort((a,b)=>(b.happened_at||'').localeCompare(a.happened_at||''));
  const meetings=data.meetings.filter(x=>x.prospect_id===id).sort((a,b)=>(a.starts_at||'').localeCompare(b.starts_at||''));
  const tasks=data.tasks.filter(x=>x.prospect_id===id && x.status!=='cancelada').sort((a,b)=>(a.due_at||'9999').localeCompare(b.due_at||'9999'));
  const proposals=data.proposals.filter(x=>x.prospect_id===id).sort((a,b)=>(b.created_at||'').localeCompare(a.created_at||''));
  const movements=data.prospectStageHistory.filter(x=>x.prospect_id===id).sort((a,b)=>(b.changed_at||'').localeCompare(a.changed_at||''));
  const convertible=proposals.find(item=>item.status==='aceptada'&&!item.converted_client_id);

  const fields=[
    ['Estado',p.status],['Responsable',ownerName(p.owner_id)],['Contacto',p.contact_name||'—'],['Cargo',p.job_title||'—'],
    ['Teléfono',p.phone||'—'],['Email',p.email||'—'],['Valor estimado',p.estimated_value==null?'Sin valor':money(p.estimated_value,p.currency||'ARS')],['Probabilidad',(p.probability??stageProbability(p.status))+'%'],
    ['Tiempo en etapa',stageDays(p)+' días'],['Próxima acción',p.next_action||'—'],['Seguimiento',fmtDate(p.next_followup)]
  ];
  $('detailBody').innerHTML=
    '<div class="quick-actions">'+
      '<button type="button" class="btn btn-secondary" data-sales="prospects" data-record="'+esc(id)+'"><i data-lucide="messages-square"></i>Recorrido y archivos</button>'+
      (wa?'<a class="btn btn-primary" target="_blank" rel="noopener" href="'+wa+'" style="text-decoration:none"><i data-lucide="message-circle"></i>WhatsApp</a>':'')+
      (hasPermission('communications.send')?'<button class="btn btn-secondary" data-mail-kind="prospect" data-mail-id="'+esc(id)+'"><i data-lucide="mail"></i>Correo</button>':'')+
      (hasPermission('crm.write')?'<button class="btn btn-secondary" data-action="interaction" data-prospect="'+id+'"><i data-lucide="history"></i>Interacción</button>'+
      '<button class="btn btn-secondary" data-action="meeting" data-prospect="'+id+'"><i data-lucide="calendar-plus"></i>Reunión</button>'+
      (hasPermission('tasks.write')?'<button class="btn btn-secondary" data-action="task" data-prospect="'+id+'"><i data-lucide="list-plus"></i>Tarea</button>':'')+
      (hasPermission('quotes.write')&&hasPermission('quotes.view')?'<button class="btn btn-secondary" data-action="proposal" data-prospect="'+id+'"><i data-lucide="file-plus-2"></i>Propuesta</button>':'')+
      (convertible&&hasPermission('clients.write')&&hasPermission('quotes.view')?'<button class="btn btn-primary" data-convert="'+convertible.id+'"><i data-lucide="badge-check"></i>Convertir</button>':'')+
      '<button class="btn btn-secondary" data-edit="'+id+'"><i data-lucide="pencil"></i>Editar</button>':'')+
    '</div>'+
    '<div class="detail-layout">'+
      '<div>'+
        '<div class="detail-card" style="margin-bottom:12px"><h3>Información comercial</h3><div class="detail-grid">'+fields.map(([k,v])=>'<div class="detail-field"><span>'+k+'</span><b>'+esc(v)+'</b></div>').join('')+'</div></div>'+
        '<div class="detail-card" style="margin-bottom:12px"><h3>Necesidad / interés</h3><p style="font-size:11px;line-height:1.6;color:var(--muted);margin:0">'+esc(p.need_interest||'Sin información')+'</p></div>'+
        (p.lost_reason?'<div class="detail-card detail-alert" style="margin-bottom:12px"><h3>Motivo de cierre</h3><p>'+esc(p.lost_reason)+'</p></div>':'')+
        '<div class="detail-card"><h3>Historial</h3><div class="timeline">'+(inter.length?inter.map(i=>'<div class="timeline-item"><b>'+fmtDateTime(i.happened_at)+' · '+esc(i.type)+'</b><p>'+esc(i.result||i.notes||'Interacción registrada')+(i.next_step?' · Próximo: '+esc(i.next_step):'')+'</p></div>').join(''):emptyState('Sin interacciones.','history'))+'</div></div>'+
      '</div>'+
      '<div>'+
        '<div class="detail-card" style="margin-bottom:12px"><h3>Reuniones</h3>'+(meetings.length?meetings.map(m=>'<div class="action-item"><span class="item-title"><span class="mini-icon"><i data-lucide="calendar"></i></span><span><b>'+fmtDateTime(m.starts_at)+'</b><small>'+esc(m.modality)+' · '+esc(m.status)+'</small></span></span></div>').join(''):emptyState('Sin reuniones.','calendar'))+'</div>'+
        '<div class="detail-card" style="margin-bottom:12px"><h3>Tareas</h3>'+(tasks.length?tasks.slice(0,5).map(t=>'<div class="action-item"><span><b style="font-size:10px">'+esc(t.title)+'</b><small style="display:block;color:var(--muted);font-size:9px">'+esc(t.status)+' · '+fmtDateTime(t.due_at)+'</small></span></div>').join(''):emptyState('Sin tareas.','list-checks'))+'</div>'+
        '<div class="detail-card" style="margin-bottom:12px"><h3>Recorrido comercial</h3><div class="timeline">'+(movements.length?movements.map(move=>'<div class="timeline-item"><b>'+fmtDateTime(move.changed_at)+' · '+esc(move.to_status)+'</b><p>'+(move.from_status?'Desde '+esc(move.from_status):'Inicio del seguimiento')+(move.reason?' · '+esc(move.reason):'')+'</p></div>').join(''):emptyState('Sin cambios de etapa.','git-commit-horizontal'))+'</div></div>'+
        '<div class="detail-card"><h3>Propuestas</h3>'+(proposals.length?proposals.map(x=>'<div class="action-item"><span><b style="font-size:10px">'+esc(x.title)+'</b><small style="display:block;color:var(--muted);font-size:9px">'+esc(x.status)+' · '+money(x.amount,x.currency)+'</small></span>'+(x.status==='aceptada'&&!x.converted_client_id?'<button class="mini-btn" data-convert="'+x.id+'">Convertir</button>':x.converted_client_id?'<span class="status-pill status-green">Convertida</span>':'')+'</div>').join(''):emptyState('Sin propuestas.','file-text'))+'</div>'+
      '</div>'+
    '</div>';
  openModal('detailModal');lucideRefresh();
}
function money(amount,currency='ARS'){
  if(amount==null||amount==='') return 'Sin monto';
  try{return new Intl.NumberFormat('es-AR',{style:'currency',currency}).format(amount)}catch{return currency+' '+amount}
}

function teamRoleOptions(selected){
  return Object.entries(ROLE_LABELS).map(([value,label])=>'<option value="'+value+'" '+(value===selected?'selected':'')+'>'+esc(label)+'</option>').join('');
}
function profileFormMarkup(profile,membership=null,teamMode=false){
  const name=profile?.full_name||'',avatarUrl=profileAvatarUrl(profile);
  return '<form class="action-form profile-form" id="actionForm">'+
    '<div class="profile-form-lead"><span class="profile-photo-preview" id="profilePhotoPreview">'+(avatarUrl?'<img src="'+esc(avatarUrl)+'" alt="">':esc(initials(name)))+'</span><div><strong>'+esc(name||'Perfil de usuario')+'</strong><small>'+esc(profile?.username?'@'+profile.username:'Identidad del equipo')+'</small><label class="avatar-upload"><i data-lucide="camera"></i><span>Cambiar foto</span><input name="avatar" type="file" accept="image/jpeg,image/png,image/webp"></label><small>JPG, PNG o WebP. Máximo 2 MB.</small></div></div>'+
    '<label>Nombre completo<input name="full_name" value="'+esc(name)+'" maxlength="120" autocomplete="name" required></label>'+
    '<label>Correo electrónico<input name="email" type="email" value="'+esc(profile?.email||'')+'" maxlength="180" autocomplete="email"><small>Para usarlo en la recuperación, verificá el correo desde Seguridad.</small></label>'+
    '<label>Teléfono<input name="phone" type="tel" value="'+esc(profile?.phone||'')+'" maxlength="40" autocomplete="tel"></label>'+
    '<label>Cargo o función<input name="job_title" value="'+esc(profile?.job_title||'')+'" maxlength="100"></label>'+
    '<label class="full-field">Presentación breve<textarea name="bio" rows="3" maxlength="600" placeholder="Responsabilidades, especialidad o foco dentro del equipo.">'+esc(profile?.bio||'')+'</textarea></label>'+
    (teamMode?'<label>Rol en esta empresa<select name="role">'+teamRoleOptions(membership?.role)+'</select></label><label class="member-status-control">Acceso a la empresa<span class="toggle-field"><input name="active" type="checkbox" '+(membership?.active!==false?'checked':'')+'><span aria-hidden="true"></span><b>'+((membership?.active!==false)?'Activo':'Inactivo')+'</b></span></label>':'')+
    '<div class="form-actions profile-form-actions">'+(!teamMode?'<button type="button" class="btn btn-secondary" data-action="changePassword"><i data-lucide="key-round"></i>Cambiar contraseña</button>':'')+'<span class="form-actions-spacer"></span><button type="button" class="btn btn-secondary" data-close="actionModal">Cancelar</button><button class="btn btn-primary" type="submit"><i data-lucide="save"></i>Guardar</button></div>'+
  '</form>';
}
function bindAvatarPreview(){
  const input=$('actionBody').querySelector('input[name="avatar"]'),preview=$('profilePhotoPreview');
  const active=$('actionBody').querySelector('input[name="active"]');
  if(active)active.addEventListener('change',()=>{const label=active.closest('.toggle-field')?.querySelector('b');if(label)label.textContent=active.checked?'Activo':'Inactivo'});
  if(!input||!preview)return;
  let objectUrl='';
  input.addEventListener('change',()=>{
    if(objectUrl)URL.revokeObjectURL(objectUrl);
    const file=input.files?.[0];
    if(!file)return;
    objectUrl=URL.createObjectURL(file);
    preview.innerHTML='<img src="'+esc(objectUrl)+'" alt="Vista previa de la foto">';
  });
}

function canPrepareInvoice(clientId){
  return currentMembership?.active&&currentMembership.user_id===currentUser?.id&&
    currentMembership.organization_id===activeOrganizationId()&&currentProfile?.active!==false&&
    !requiresPasswordChange()&&canViewFinance()&&canManageFinance()&&!data.collectionsUnavailable&&
    hasPermission('clients.view')&&data.clients.some(c=>c.id===clientId&&c.organization_id===activeOrganizationId()&&c.status==='active'&&!c.merged_into_id);
}
function invoiceProjectAllowed(id,clientId){
  const project=projectById(id);
  return hasPermission('projects.view')&&project?.organization_id===activeOrganizationId()&&
    project.client_id===clientId&&project.status!=='cancelled';
}
function prepareInvoice(clientId,projectId=null){
  if(!canPrepareInvoice(clientId))return notify('Revisá el cliente y los permisos de Administración.');
  if(projectId&&!invoiceProjectAllowed(projectId,clientId))return notify('Revisá el proyecto y su cliente.');
  openAction('invoice');
  const fields=$('actionForm').elements;
  fields.client_id.value=clientId;
  fields.client_id.onchange();
  if(projectId){
    fields.project_id.value=projectId;
    fields.project_id.onchange();
  }
  fields.total.focus();
}
function openAction(type,prospectId=null){
  if(type!=='changePassword' && requiresPasswordChange()){
    openAction('changePassword');
    notify('Primero tenés que cambiar la contraseña inicial.');
    return;
  }
  if(type==='teamMember'&&!canEditTeamProfiles()){notify('Solo el propietario puede editar perfiles del equipo.');return}
  const actionPermissions={interaction:'crm.write',meeting:'crm.write',proposal:'quotes.write',task:'tasks.write',client:'clients.write',project:'projects.write',projectProgress:'projects.write',document:'documents.write',invoice:'billing.write',payment:'billing.write'};
  if(actionPermissions[type]&&!ensureWriteAccess(actionPermissions[type]))return;
  const p=prospectId?data.prospects.find(x=>x.id===prospectId):null;
  if(type==='proposal'){
    closeModal('detailModal');
    window.dispatchEvent(new CustomEvent('sc:quote:new',{detail:{prospectId}}));
    return;
  }
  const titles={
    interaction:'Registrar interacción',meeting:'Programar reunión',task:'Nueva tarea',proposal:'Nueva propuesta',
    client:'Nuevo cliente',project:'Nuevo proyecto',projectProgress:'Actualizar proyecto',document:'Subir documento',
    invoice:'Nuevo comprobante interno',payment:'Registrar pago',profile:'Mi perfil',teamMember:'Editar miembro',changePassword:'Cambiar contraseña'
  };
  $('actionTitle').textContent=titles[type]||'Acción';
  $('actionEyebrow').textContent=p?esc(p.business_name).toUpperCase():'SC CRM';

  if(type==='interaction'){
    $('actionBody').innerHTML='<form class="action-form" id="actionForm"><label>Prospecto<select name="prospect_id" '+(p?'disabled':'')+'>'+prospectSelect(prospectId)+'</select></label><label>Tipo<select name="type">'+INTERACTION_TYPES.map(t=>'<option>'+t+'</option>').join('')+'</select></label><label>Resultado / nota<textarea name="result" maxlength="4000" rows="3" required></textarea></label><label>Fecha y hora<input name="happened_at" type="datetime-local" value="'+dayjs().format('YYYY-MM-DDTHH:mm')+'" required></label><label>Próximo paso<input name="next_step" maxlength="500"></label><label>Próxima fecha<input name="next_date" type="date"></label><label class="deal-finish full-field"><input type="checkbox" name="finish"> Dar por terminado el seguimiento actual</label><div class="form-actions"><button type="button" class="btn btn-secondary" data-close="actionModal">Cancelar</button><button class="btn btn-primary">Registrar</button></div></form>';
    const fields=$('actionForm').elements;
    fields.finish.onchange=()=>{fields.next_step.disabled=fields.next_date.disabled=fields.finish.checked};
    $('actionForm').onsubmit=e=>submitInteraction(e,prospectId);
  }
  if(type==='meeting'){
    $('actionBody').innerHTML='<form class="action-form" id="actionForm"><label>Prospecto<select name="prospect_id" '+(p?'disabled':'')+'>'+prospectSelect(prospectId)+'</select></label><label>Fecha y hora<input name="starts_at" type="datetime-local" required></label><label>Duración (min)<input name="duration_minutes" type="number" min="10" max="480" value="30"></label><label>Modalidad<select name="modality"><option>Presencial</option><option>Videollamada</option><option>Llamada</option></select></label><label>Lugar / enlace<input name="location"></label><label>Objetivo<textarea name="agenda" rows="3"></textarea></label><div class="form-actions"><button type="button" class="btn btn-secondary" data-close="actionModal">Cancelar</button><button class="btn btn-primary">Programar</button></div></form>';
    $('actionForm').elements.duration_minutes.value=data.industry?.meeting_minutes??30;
    $('actionForm').onsubmit=e=>submitMeeting(e,prospectId);
  }
  if(type==='task'){
    $('actionBody').innerHTML='<form class="action-form" id="actionForm"><label>Prospecto<select name="prospect_id"><option value="">Sin prospecto</option>'+prospectSelect(prospectId,true)+'</select></label><label>Título<input name="title" required></label><label>Descripción<textarea name="description" rows="3"></textarea></label><label>Asignar a<select name="assigned_to">'+ownerOptions(currentProfile?.id)+'</select></label><label>Prioridad<select name="priority"><option>baja</option><option selected>media</option><option>alta</option><option>urgente</option></select></label><label>Vencimiento<input name="due_at" type="datetime-local"></label><div class="form-actions"><button type="button" class="btn btn-secondary" data-close="actionModal">Cancelar</button><button class="btn btn-primary">Crear tarea</button></div></form>';
    if(prospectId) $('actionForm').elements.prospect_id.value=prospectId;
    if(hasPermission('projects.view')&&viewAllowed(window.SC_APP,'projects')){
      const available=data.projects.filter(row=>row.organization_id===activeOrganizationId()&&row.status!=='cancelled');
      const picker=document.createElement('label');
      picker.textContent='Proyecto';
      const select=document.createElement('select');
      select.name='project_id';
      select.add(new Option('Sin proyecto',''));
      for(const row of available)select.add(new Option(row.name,row.id));
      picker.append(select);
      $('actionForm').prepend(picker);
    }
    $('actionForm').elements.priority.value=data.industry?.task_priority||'media';
    taskControls($('actionForm'),data.profiles);
    $('actionForm').onsubmit=e=>submitTask(e);
  }
  if(type==='client'){
    $('actionBody').innerHTML='<form class="action-form" id="actionForm"><label>Razón comercial / nombre<input name="business_name" required maxlength="160"></label><label>CUIT o identificación opcional<input name="tax_identifier" maxlength="40"></label><label>Persona de contacto<input name="contact_name" maxlength="120"></label><label>Email<input name="email" type="email" maxlength="180"></label><label>Teléfono<input name="phone" inputmode="tel" maxlength="40"></label><label>Localidad<input name="city" maxlength="100"></label><label>Dirección<input name="address" maxlength="220"></label><label>Estado<select name="status"><option value="active">Activo</option><option value="inactive">Inactivo</option></select></label><label>Notas<textarea name="notes" rows="3" maxlength="2000"></textarea></label><div class="form-actions"><button type="button" class="btn btn-secondary" data-close="actionModal">Cancelar</button><button class="btn btn-primary">Guardar cliente</button></div></form>';
    $('actionForm').elements.city.value=data.industry?.contact_city||'';
    $('actionForm').onsubmit=submitClient;
  }
  if(type==='project'){
    $('actionBody').innerHTML='<form class="action-form" id="actionForm"><label>Proyecto<input name="name" required maxlength="180"></label><label>Cliente<select name="client_id"><option value="">Proyecto interno</option>'+clientOptions()+'</select></label><label>Descripción<textarea name="description" rows="3" maxlength="3000"></textarea></label><label>Responsable<select name="owner_id"><option value="">Sin asignar</option>'+ownerOptions(currentProfile?.id)+'</select></label><label>Estado<select name="status"><option value="planned">Planificado</option><option value="in_progress">En curso</option><option value="waiting">En espera</option><option value="review">En revisión</option><option value="completed">Completado</option></select></label><label>Prioridad<select name="priority"><option value="low">Baja</option><option value="medium" selected>Media</option><option value="high">Alta</option><option value="urgent">Urgente</option></select></label><label>Inicio<input name="start_date" type="date" value="'+isoDate()+'"></label><label>Fecha objetivo<input name="due_date" type="date"></label><label>Presupuesto estimado<input name="budget" type="number" min="0" step="0.01"></label><label>Moneda<select name="currency"><option>ARS</option><option>USD</option></select></label><div class="form-actions"><button type="button" class="btn btn-secondary" data-close="actionModal">Cancelar</button><button class="btn btn-primary">Crear proyecto</button></div></form>';
    $('actionForm').elements.priority.value=data.industry?.project_priority||'medium';
    $('actionForm').onsubmit=submitProject;
  }
  if(type==='projectProgress'){
    const project=projectById(prospectId);
    if(!project)return;
    $('actionEyebrow').textContent=project.name.toUpperCase();
    $('actionBody').innerHTML='<form class="action-form" id="actionForm"><label>Estado<select name="status">'+Object.entries(PROJECT_STATUS_LABELS).map(([value,label])=>'<option value="'+value+'" '+(project.status===value?'selected':'')+'>'+label+'</option>').join('')+'</select></label><label>Avance (%)<input name="progress" type="number" min="0" max="100" value="'+Number(project.progress||0)+'" required></label><div class="form-actions"><button type="button" class="btn btn-secondary" data-close="actionModal">Cancelar</button><button class="btn btn-primary">Actualizar</button></div></form>';
    $('actionForm').onsubmit=e=>submitProjectProgress(e,project.id);
  }
  if(type==='document'){
    $('actionBody').innerHTML='<form class="action-form" id="actionForm"><label>Título<input name="title" required maxlength="180"></label><label>Categoría<select name="category">'+Object.entries(DOCUMENT_CATEGORY_LABELS).map(([value,label])=>'<option value="'+value+'">'+label+'</option>').join('')+'</select></label><label>Cliente<select name="client_id"><option value="">Sin cliente</option>'+clientOptions()+'</select></label><label>Proyecto<select name="project_id"><option value="">Sin proyecto</option>'+projectOptions()+'</select></label><label>Estado<select name="status"><option value="draft">Borrador</option><option value="pending_review">En revisión</option><option value="approved">Aprobado</option></select></label><label>Vencimiento<input name="expires_at" type="date"></label><label class="file-label">Archivo<input name="file" type="file" accept=".pdf,.png,.jpg,.jpeg,.webp,.csv" '+(mode==='supabase'?'required':'')+'><small>PDF, PNG, JPG, WebP o CSV. Máximo 15 MB.</small></label><div class="form-actions"><button type="button" class="btn btn-secondary" data-close="actionModal">Cancelar</button><button class="btn btn-primary">Guardar documento</button></div></form>';
    $('actionForm').elements.category.value=data.industry?.document_category||'general';
    $('actionForm').onsubmit=submitDocument;
  }
  if(type==='invoice'){
    const org=activeOrganizationId(),actor=currentUser.id;
    $('actionModal').querySelector('.modal').classList.remove('modal-workspace-wide');
    const number='INT-'+dayjs().format('YYYYMM')+'-'+String(data.invoices.length+1).padStart(4,'0');
    $('actionBody').innerHTML='<form class="action-form" id="actionForm"><label>Número interno<input name="internal_number" value="'+number+'" required maxlength="60"></label><label>Cliente<select name="client_id" required><option value="">Seleccionar</option>'+clientOptions()+'</select></label><label>Proyecto<select name="project_id"><option value="">Sin proyecto</option>'+projectOptions()+'</select></label><label>Tipo<select name="document_type"><option value="quote">Presupuesto</option><option value="invoice">Comprobante</option><option value="receipt">Recibo</option><option value="credit_note">Nota de crédito</option><option value="debit_note">Nota de débito</option></select></label><label>Descripción<textarea name="description" rows="3" maxlength="2000"></textarea></label><label>Importe total<input name="total" type="number" min="0" step="0.01" required></label><label>Moneda<select name="currency"><option>ARS</option><option>USD</option></select></label><label>Estado<select name="status"><option value="draft">Borrador</option><option value="pending_approval">Pendiente de aprobación</option><option value="issued">Emitido</option></select></label><label>Fecha de emisión<input name="issue_date" type="date" value="'+isoDate()+'"></label><label>Vencimiento<input name="due_date" type="date"></label><label>Notas<textarea name="notes" rows="2" maxlength="2000"></textarea></label><p class="form-hint">Documento interno no fiscal. No reemplaza comprobantes emitidos ante ARCA.</p><div class="form-actions"><button type="button" class="btn btn-secondary" data-close="actionModal">Cancelar</button><button class="btn btn-primary">Guardar comprobante</button></div></form>';
    if(data.industry?.payment_days!=null)$('actionForm').elements.due_date.value=dayjs(isoDate()).add(data.industry.payment_days,'day').format('YYYY-MM-DD');
    const form=$('actionForm'),fields=form.elements;
    fields.project_id.onchange=()=>{fields.currency.value=projectById(fields.project_id.value)?.currency||activeOrganization.default_currency||'ARS'};
    fields.client_id.onchange=()=>{
      fields.project_id.innerHTML='<option value="">Sin proyecto</option>'+data.projects
        .filter(project=>hasPermission('projects.view')&&project.organization_id===activeOrganizationId()&&project.client_id===fields.client_id.value&&project.status!=='cancelled')
        .map(project=>'<option value="'+esc(project.id)+'">'+esc(project.name)+'</option>').join('');
      fields.project_id.onchange();
    };
    fields.client_id.onchange();
    fields.document_type.value='invoice';
    form.onsubmit=e=>submitInvoice(e,org,actor);
  }
  if(type==='payment'){
    const invoice=invoiceById(prospectId);
    if(!invoice||invoice.organization_id!==activeOrganizationId()||data.collectionsUnavailable)return;
    const [{balance}] = invoiceBalances([invoice], data.payments);
    if(!balance) return notify('El comprobante no tiene saldo por cobrar.');
    $('actionEyebrow').textContent=invoice.internal_number;
    $('actionBody').innerHTML='<form class="action-form" id="actionForm"><div class="payment-summary"><span>Saldo pendiente</span><strong>'+money(balance,invoice.currency)+'</strong></div><label>Importe<input name="amount" type="number" min="0.01" max="'+balance+'" step="0.01" value="'+balance+'" required></label><label>Medio<select name="method"><option value="transfer">Transferencia</option><option value="cash">Efectivo</option><option value="card">Tarjeta</option><option value="other">Otro</option></select></label><label>Referencia<input name="reference" maxlength="120"></label><label>Fecha y hora<input name="paid_at" type="datetime-local" value="'+dayjs().format('YYYY-MM-DDTHH:mm')+'" required></label><label>Notas<textarea name="notes" rows="2" maxlength="1000"></textarea></label><div class="form-actions"><button type="button" class="btn btn-secondary" data-close="actionModal">Cancelar</button><button class="btn btn-primary">Registrar pago</button></div></form>';
    const form=$('actionForm'),output=document.createElement('output');
    output.className='fin-preview';
    const refresh=()=>{
      const due=cents(balance)-cents(form.elements.amount.value);
      output.textContent=due<0?'El importe supera el saldo.':'Saldo después del cobro · '+money(due/100,invoice.currency);
    };
    form.querySelector('.payment-summary').after(output);
    form.elements.amount.addEventListener('input',refresh);
    refresh();
    const paymentId=uuid();
    $('actionForm').onsubmit=e=>submitPayment(e,invoice.id,paymentId);
  }
  if(type==='profile'){
    const profile=profileById(currentProfile?.id)||currentProfile;
    $('actionEyebrow').textContent='IDENTIDAD PROFESIONAL';
    $('actionBody').innerHTML=profileFormMarkup(profile);
    $('actionForm').onsubmit=e=>submitProfile(e,profile.id);
    bindAvatarPreview();
  }
  if(type==='teamMember'){
    const profile=profileById(prospectId),membership=data.organizationMemberships.find(item=>item.user_id===prospectId);
    if(!profile||!membership){notify('No se encontró el miembro del equipo.');return}
    $('actionEyebrow').textContent='GESTIÓN DEL EQUIPO';
    $('actionBody').innerHTML=profileFormMarkup(profile,membership,true);
    $('actionForm').onsubmit=e=>submitTeamMember(e,profile,membership);
    bindAvatarPreview();
  }
  if(type==='changePassword'){
    const required=requiresPasswordChange();
    const closeButton=$('actionModal').querySelector('[data-close="actionModal"]');
    closeButton.hidden=required;
    $('actionTitle').textContent=required?'Protegé tu cuenta':'Cambiar contraseña';
    $('actionBody').innerHTML='<form class="action-form" id="actionForm">'+(required?'':'<label>Contraseña actual<input name="currentPassword" type="password" autocomplete="current-password" required></label>')+'<label>Nueva contraseña<input name="password" type="password" minlength="12" autocomplete="new-password" required></label><label>Repetir contraseña<input name="password2" type="password" minlength="12" autocomplete="new-password" required></label><p class="form-hint">Usá 12 caracteres o más, con mayúscula, minúscula y número. No reutilices el nombre de usuario.</p><div class="form-actions">'+(required?'':'<button type="button" class="btn btn-secondary" data-close="actionModal">Cancelar</button>')+'<button class="btn btn-primary">Cambiar contraseña</button></div></form>';
    $('actionForm').onsubmit=submitPassword;
  }
  $('actionBody').querySelectorAll('form button:not([type])').forEach(button=>button.type='submit');
  openModal('actionModal');lucideRefresh();
}
function prospectSelect(selected='',includeBlank=false){
  return (includeBlank?'':'')+data.prospects.filter(activeProspect).sort((a,b)=>a.business_name.localeCompare(b.business_name)).map(x=>'<option value="'+x.id+'" '+(x.id===selected?'selected':'')+'>'+esc(x.business_name)+'</option>').join('');
}
function clientOptions(selected=''){
  return data.clients.filter(client=>client.status!=='inactive').map(client=>'<option value="'+client.id+'" '+(client.id===selected?'selected':'')+'>'+esc(client.business_name)+'</option>').join('');
}
function projectOptions(selected=''){
  return data.projects.filter(project=>!['completed','cancelled'].includes(project.status)).map(project=>'<option value="'+project.id+'" '+(project.id===selected?'selected':'')+'>'+esc(project.name)+'</option>').join('');
}
function ensureWriteAccess(permission=null){
  const allowed=permission?hasPermission(permission):canWrite();
  if(!allowed)notify('Tu rol tiene acceso de solo lectura.');
  return allowed;
}
async function submitClient(e){
  e.preventDefault();
  if(!ensureWriteAccess('clients.write'))return;
  const f=new FormData(e.target);
  const payload={
    organization_id:activeOrganizationId(),business_name:f.get('business_name').trim(),
    tax_identifier:f.get('tax_identifier').trim()||null,contact_name:f.get('contact_name').trim()||null,
    email:f.get('email').trim()||null,phone:f.get('phone').trim()||null,address:f.get('address').trim()||null,
    city:f.get('city').trim()||null,status:f.get('status'),notes:f.get('notes').trim()||null,created_by:currentProfile.id
  };
  if(mode==='supabase'){
    const {error}=await supabase.from('clients').insert(payload);
    if(error){notify('No se pudo guardar: '+error.message);return}
    await loadRemoteData();
  }else{
    data.clients.unshift({id:uuid(),...payload,created_at:new Date().toISOString(),updated_at:new Date().toISOString()});saveDemo();
  }
  closeModal('actionModal');notify('Cliente guardado');
}
async function submitProject(e){
  e.preventDefault();
  if(!ensureWriteAccess('projects.write'))return;
  const f=new FormData(e.target);
  const payload={
    organization_id:activeOrganizationId(),client_id:f.get('client_id')||null,name:f.get('name').trim(),
    description:f.get('description').trim()||null,status:f.get('status'),priority:f.get('priority'),
    owner_id:f.get('owner_id')||null,start_date:f.get('start_date')||null,due_date:f.get('due_date')||null,
    budget:f.get('budget')?Number(f.get('budget')):null,currency:f.get('currency'),progress:0,created_by:currentProfile.id
  };
  if(mode==='supabase'){
    const {error}=await supabase.from('projects').insert(payload);
    if(error){notify('No se pudo guardar: '+error.message);return}
    await loadRemoteData();
  }else{
    data.projects.unshift({id:uuid(),...payload,created_at:new Date().toISOString(),updated_at:new Date().toISOString()});saveDemo();
  }
  closeModal('actionModal');notify('Proyecto creado');
}
async function submitProjectProgress(e,projectId){
  e.preventDefault();
  if(!ensureWriteAccess('projects.write'))return;
  const f=new FormData(e.target),progress=Math.max(0,Math.min(100,Number(f.get('progress'))));
  const status=progress===100?'completed':f.get('status');
  const patch={status,progress};
  if(mode==='supabase'){
    const {error}=await supabase.from('projects').update(patch).eq('id',projectId).eq('organization_id',activeOrganizationId());
    if(error){notify('No se pudo actualizar: '+error.message);return}
    await loadRemoteData();
  }else{
    Object.assign(projectById(projectId),patch,{updated_at:new Date().toISOString()});saveDemo();
  }
  closeModal('actionModal');notify('Avance actualizado');
}
function safeFileName(name='documento'){
  return name.normalize('NFD').replace(/[\u0300-\u036f]/g,'').replace(/[^a-zA-Z0-9._-]+/g,'-').replace(/^-+|-+$/g,'').slice(-120)||'documento';
}
async function submitDocument(e){
  e.preventDefault();
  if(!ensureWriteAccess('documents.write'))return;
  const f=new FormData(e.target),file=f.get('file');
  if(file?.size>15728640){notify('El archivo supera el máximo de 15 MB.');return}
  let storagePath=null;
  if(mode==='supabase'&&file?.size){
    storagePath=activeOrganizationId()+'/'+uuid()+'-'+safeFileName(file.name);
    const upload=await supabase.storage.from('organization-documents').upload(storagePath,file,{contentType:file.type,upsert:false});
    if(upload.error){notify('No se pudo subir: '+upload.error.message);return}
  }
  const payload={
    organization_id:activeOrganizationId(),client_id:f.get('client_id')||null,project_id:f.get('project_id')||null,
    title:f.get('title').trim(),category:f.get('category'),status:f.get('status'),storage_path:storagePath,
    mime_type:file?.size?file.type||null:null,size_bytes:file?.size||null,expires_at:f.get('expires_at')||null,created_by:currentProfile.id
  };
  if(mode==='supabase'){
    const {error}=await supabase.from('documents').insert(payload);
    if(error){
      if(storagePath)await supabase.storage.from('organization-documents').remove([storagePath]);
      notify('No se pudo registrar: '+error.message);return;
    }
    await loadRemoteData();
  }else{
    data.documents.unshift({id:uuid(),...payload,created_at:new Date().toISOString(),updated_at:new Date().toISOString()});saveDemo();
  }
  closeModal('actionModal');notify('Documento guardado');
}
async function openDocument(documentId){
  if(!viewAllowed(window.SC_APP,'documents'))return;
  const document=data.documents.find(item=>item.id===documentId&&item.organization_id===activeOrganizationId());
  if(mode==='demo'&&document?.storage_path?.startsWith('demo-task:')){
    try{if(await openDemoFile(activeOrganizationId(),document))return}catch{}
    notify('Archivo de prueba no disponible en este navegador.');return;
  }
  if(!document?.storage_path){notify('Este registro no tiene un archivo asociado.');return}
  if(mode!=='supabase'){notify('Archivo simulado: disponible al conectar Supabase.');return}
  const {data:signed,error}=await supabase.storage.from('organization-documents').createSignedUrl(document.storage_path,300);
  if(error||!signed?.signedUrl){notify('No se pudo abrir el archivo.');return}
  window.open(signed.signedUrl,'_blank','noopener,noreferrer');
}
async function submitInvoice(e,org,actor){
  e.preventDefault();
  const form=e.target,button=form.querySelector('.btn-primary');
  if(button.disabled)return;
  const f=new FormData(form),total=Number(f.get('total')||0);
  if(org!==activeOrganizationId()||actor!==currentUser?.id||!canPrepareInvoice(f.get('client_id'))||
    (f.get('project_id')&&!invoiceProjectAllowed(f.get('project_id'),f.get('client_id')))){
    return notify('Revisá el acceso, el cliente y el proyecto antes de guardar.');
  }
  const payload={
    organization_id:activeOrganizationId(),client_id:f.get('client_id')||null,project_id:f.get('project_id')||null,
    document_type:f.get('document_type'),internal_number:f.get('internal_number').trim(),description:f.get('description').trim()||null,
    currency:f.get('currency'),subtotal:total,tax_amount:0,total,status:f.get('status'),issue_date:f.get('issue_date')||null,
    due_date:f.get('due_date')||null,is_fiscal:false,notes:f.get('notes').trim()||null,created_by:currentProfile.id
  };
  if(!payload.internal_number||data.invoices.some(i=>i.organization_id===org&&i.internal_number===payload.internal_number)){
    return notify('Ingresá un número interno disponible.');
  }
  button.disabled=true;
  try{
    if(mode==='supabase'){
      const {error}=await supabase.from('invoices').insert(payload);
      if(error){notify('No se pudo guardar el comprobante. Revisá el número, el cliente y los permisos.');return}
      if(org!==activeOrganizationId()||actor!==currentUser?.id)return;
      await loadRemoteData();
    }else{
      data.invoices.unshift({id:uuid(),...payload,created_at:new Date().toISOString(),updated_at:new Date().toISOString()});saveDemo();
    }
    if(form.isConnected&&org===activeOrganizationId()&&actor===currentUser?.id){
      closeModal('actionModal');notify('Comprobante interno guardado');
    }
  }catch{
    notify('No se pudo confirmar el guardado. Revisá Administración antes de reintentar.');
  }finally{button.disabled=false}
}
async function submitPayment(e,invoiceId,paymentId){
  e.preventDefault();
  if(!ensureWriteAccess('billing.write'))return;
  const invoice=invoiceById(invoiceId),f=new FormData(e.target),amount=Number(f.get('amount')||0);
  const button=e.target.querySelector('.btn-primary');
  if(button.disabled || !invoice||data.collectionsUnavailable||invoice.organization_id!==activeOrganizationId())return;
  const reference=normalizeReference(f.get('reference'));
  if(reference&&data.payments.some(p=>p.organization_id===invoice.organization_id&&p.invoice_id===invoice.id&&normalizeReference(p.reference)===reference)){
    return notify('Esta referencia ya figura en los cobros del comprobante.');
  }
  const [{balance}] = invoiceBalances([invoice], data.payments);
  if(!Number.isFinite(amount) || amount<=0 || amount>balance)return notify('Revisá el importe y el saldo actual.');
  const payload={
    id:paymentId,organization_id:activeOrganizationId(),invoice_id:invoiceId,amount,currency:invoice.currency,
    paid_at:new Date(f.get('paid_at')).toISOString(),method:f.get('method'),reference:f.get('reference').trim()||null,
    notes:f.get('notes').trim()||null,created_by:currentProfile.id
  };
  button.disabled=true;
  try{
    if(mode==='supabase'){
      const {error}=await supabase.rpc('register_invoice_payment',{
        p_id:paymentId,p_organization_id:payload.organization_id,p_invoice_id:invoiceId,p_amount:amount,
        p_paid_at:payload.paid_at,p_method:payload.method,p_reference:payload.reference,p_notes:payload.notes
      });
      if(error){
        if(error.code==='PGRST202')return notify('El servidor todavía no tiene habilitado el registro actualizado de cobros.');
        if(error.code==='23505'||error.code==='23514') await loadRemoteData();
        if(error.code==='23505')return notify('El pago o su referencia ya se registraron. Revisá el historial.');
        return notify(error.code==='23514'?'Revisá el saldo actualizado del comprobante.':'No se pudo confirmar el pago. Podés reintentar.');
      }
      await loadRemoteData();
    }else{
      data.payments.unshift({...payload,created_at:new Date().toISOString()});
      invoice.status=amount===balance?'paid':'partially_paid';
      saveDemo();
    }
    closeModal('actionModal');notify('Pago registrado');
  }catch{
    notify('No se pudo confirmar el pago. Podés reintentar.');
  }finally{
    button.disabled=false;
  }
}
async function submitInteraction(e,fixedId){
  e.preventDefault();
  if(!ensureWriteAccess('crm.write'))return;
  const form=e.target,f=new FormData(form),prospectId=fixedId||f.get('prospect_id');
  const p=companyProspects().find(item=>item.id===prospectId),org=activeOrganizationId();
  if(!p||form.dataset.busy)return;
  const finish=f.has('finish'),nextDate=f.get('next_date')||null,step=f.get('next_step')?.trim()||null;
  const result=f.get('result')?.trim(),happened=new Date(f.get('happened_at'));
  if(!result||!Number.isFinite(happened.getTime()))return notify('Revisá el resultado y la fecha.');
  const channel=f.get('type');
  form.dataset.busy='true';
  try{
    if(mode==='supabase'){
      const {error}=await supabase.rpc('record_crm_activity',{org,lead:prospectId,channel,outcome:result,
        occurred:happened.toISOString(),next_action_text:step,due:nextDate,finish});
      if(error)return notify('No se pudo guardar la actividad. Revisá los datos y tus permisos.');
      if(org!==activeOrganizationId())return;
      await loadRemoteData();
    }else{
      data.interactions.unshift({id:uuid(),organization_id:org,prospect_id:p.id,user_id:currentProfile.id,
        type:channel,result,next_step:step,next_date:nextDate,happened_at:happened.toISOString(),created_at:new Date().toISOString()});
      if(finish||nextDate||step){
        p.next_followup=finish?null:nextDate||p.next_followup;
        p.next_action=finish?null:step||p.next_action;
        p.updated_at=new Date().toISOString();
      }
      saveDemo();
    }
    if(form.isConnected&&org===activeOrganizationId()){
      closeModal('actionModal');closeModal('detailModal');notify('Interacción registrada');
    }
  }finally{delete form.dataset.busy}
}
async function submitMeeting(e,fixedId){
  e.preventDefault();if(!ensureWriteAccess('crm.write'))return;const f=new FormData(e.target);const prospectId=fixedId||f.get('prospect_id');
  const payload={organization_id:activeOrganizationId(),prospect_id:prospectId,owner_id:currentProfile.id,starts_at:new Date(f.get('starts_at')).toISOString(),duration_minutes:Number(f.get('duration_minutes')||30),modality:f.get('modality'),location:f.get('location')||null,agenda:f.get('agenda')||null,status:'programada'};
  if(mode==='supabase'){
    const {error}=await supabase.from('meetings').insert(payload);if(error){notify(error.message);return}
    await supabase.from('prospects').update({status:'Reunión pendiente',next_action:'Realizar reunión',next_followup:dayjs(payload.starts_at).format('YYYY-MM-DD')}).eq('id',prospectId).eq('organization_id',activeOrganizationId());
    await loadRemoteData();
  }else{
    data.meetings.push({id:uuid(),...payload,created_at:new Date().toISOString()});const p=data.prospects.find(x=>x.id===prospectId);p.status='Reunión pendiente';p.next_action='Realizar reunión';p.next_followup=dayjs(payload.starts_at).format('YYYY-MM-DD');saveDemo();
  }
  closeModal('actionModal');closeModal('detailModal');notify('Reunión programada');
}
async function submitTask(e){
  e.preventDefault();if(!ensureWriteAccess('tasks.write'))return;const f=new FormData(e.target);
  const project=projectById(f.get('project_id'));
  if(f.get('project_id')&&(!hasPermission('projects.view')||!viewAllowed(window.SC_APP,'projects')||
      project?.organization_id!==activeOrganizationId()||project.status==='cancelled')){
    notify('Revisá el proyecto y los permisos de la empresa activa.');return;
  }
  const due=f.get('due_at');
  const payload={organization_id:activeOrganizationId(),prospect_id:f.get('prospect_id')||null,assigned_to:f.get('assigned_to')||null,created_by:currentProfile.id,title:f.get('title'),description:f.get('description')||null,priority:f.get('priority'),status:'pendiente',due_at:due?new Date(due).toISOString():null};
  if(project)payload.project_id=project.id;
  if(mode==='supabase'){const {error}=await supabase.from('tasks').insert(payload);if(error){notify('No se pudo crear la tarea. Revisá el proyecto y los permisos.');return}await loadRemoteData()}
  else{data.tasks.unshift({id:uuid(),...payload,created_at:new Date().toISOString()});saveDemo()}
  closeModal('actionModal');notify('Tarea creada');
}
async function prepareAvatar(file,userId,currentValue=''){
  if(!file?.size)return {value:currentValue||null,uploadedPath:null};
  const allowed=new Set(['image/jpeg','image/png','image/webp']);
  if(!allowed.has(file.type))throw new Error('La foto debe ser JPG, PNG o WebP.');
  if(file.size>2*1024*1024)throw new Error('La foto no puede superar los 2 MB.');
  if(mode==='demo'){
    const value=await new Promise((resolve,reject)=>{const reader=new FileReader();reader.onload=()=>resolve(reader.result);reader.onerror=()=>reject(new Error('No se pudo leer la imagen.'));reader.readAsDataURL(file)});
    return {value,uploadedPath:null};
  }
  const extension={
    'image/jpeg':'jpg','image/png':'png','image/webp':'webp'
  }[file.type];
  const path=userId+'/'+uuid()+'.'+extension;
  const {error}=await supabase.storage.from('profile-avatars').upload(path,file,{cacheControl:'3600',upsert:false});
  if(error)throw error;
  return {value:path,uploadedPath:path};
}
async function removeAvatarPath(path){
  if(mode!=='supabase'||!path||path.startsWith('data:')||/^https?:/i.test(path))return;
  const {error}=await supabase.storage.from('profile-avatars').remove([path]);
  if(error)console.error('avatar cleanup',error);
}
function profilePayload(form){
  const values=new FormData(form);
  return {
    values,
    profile:{
      full_name:values.get('full_name').trim(),email:values.get('email').trim()||null,
      phone:values.get('phone').trim()||null,job_title:values.get('job_title').trim()||null,
      bio:values.get('bio').trim()||null
    }
  };
}
async function submitProfile(event,userId){
  event.preventDefault();
  const {values,profile}=profilePayload(event.target),existing=profileById(userId)||currentProfile;
  const previousAvatar=existing?.avatar_url||null;
  let preparedAvatar={value:previousAvatar,uploadedPath:null},persisted=false;
  try{
    preparedAvatar=await prepareAvatar(values.get('avatar'),userId,previousAvatar);
    profile.avatar_url=preparedAvatar.value;
    if(mode==='supabase'){
      const {data:updated,error}=await supabase.from('profiles').update(profile).eq('id',userId).select('*').single();
      if(error||!updated)throw error||new Error('No se pudo confirmar la actualización del perfil.');
      persisted=true;
      if(preparedAvatar.uploadedPath&&previousAvatar!==preparedAvatar.uploadedPath)await removeAvatarPath(previousAvatar);
      currentProfile=updated;
      await loadRemoteData();
    }else{
      Object.assign(existing,profile);currentProfile=existing;saveDemo();applyUserIdentity();
    }
    closeModal('actionModal');notify('Perfil actualizado');
  }catch(error){
    if(preparedAvatar.uploadedPath&&!persisted)await removeAvatarPath(preparedAvatar.uploadedPath);
    notify(error?.message||'No se pudo actualizar el perfil.');
  }
}
async function submitTeamMember(event,existing,membership){
  event.preventDefault();
  const {values,profile}=profilePayload(event.target);
  const previousAvatar=existing.avatar_url||null;
  let preparedAvatar={value:previousAvatar,uploadedPath:null},persisted=false;
  try{
    preparedAvatar=await prepareAvatar(values.get('avatar'),existing.id,previousAvatar);
    profile.avatar_url=preparedAvatar.value;
    const role=values.get('role'),active=values.get('active')==='on';
    if(mode==='supabase'){
      const {error}=await supabase.rpc('update_team_member',{
        target_organization_id:activeOrganizationId(),target_user_id:existing.id,
        new_full_name:profile.full_name,new_email:profile.email,new_phone:profile.phone,
        new_job_title:profile.job_title,new_bio:profile.bio,new_avatar_url:profile.avatar_url,
        new_role:role,new_active:active
      });
      if(error)throw error;
      persisted=true;
      if(preparedAvatar.uploadedPath&&previousAvatar!==preparedAvatar.uploadedPath)await removeAvatarPath(previousAvatar);
      await loadRemoteData();
    }else{
      Object.assign(existing,profile);Object.assign(membership,{role,active});
      if(existing.id===currentProfile?.id)currentProfile=existing;
      saveDemo();applyUserIdentity();
    }
    closeModal('actionModal');notify('Miembro del equipo actualizado');
  }catch(error){
    if(preparedAvatar.uploadedPath&&!persisted)await removeAvatarPath(preparedAvatar.uploadedPath);
    notify(error?.message==='sc_seat_limit'?'Se alcanzó el cupo de usuarios. Pedí una ampliación a SC.':'No se pudo actualizar el equipo. Revisá los datos y permisos.');
  }
}
async function getSecurityState(){
  if(mode!=='supabase'||!supabase)return {demo:true,factor:null,assurance:{currentLevel:'aal1',nextLevel:'aal1'}};
  const [factorResult,assuranceResult]=await Promise.all([
    supabase.auth.mfa.listFactors(),
    supabase.auth.mfa.getAuthenticatorAssuranceLevel()
  ]);
  if(factorResult.error)throw factorResult.error;
  if(assuranceResult.error)throw assuranceResult.error;
  const factor=(factorResult.data?.totp||[]).find(item=>item.status==='verified')||null;
  return {demo:false,factor,assurance:assuranceResult.data};
}
async function mountRecoveryVerification(section){
  const status=section.querySelector('[role="status"]');
  const form=section.querySelector('form');
  if(mode!=='supabase'){
    status.textContent='Disponible con una cuenta conectada.';
    return;
  }
  const invoke=async body=>{
    const {data,error}=await supabase.functions.invoke('account-recovery',{body});
    if(!error)return data;
    const details=await error.context?.json?.().catch(()=>null);
    const messages={
      LOGIN_REQUIRED:'Volvé a iniciar sesión para verificar tu correo.',
      WAIT:'Esperá cinco minutos antes de pedir otro código.',
      CONTACT_REQUIRED:'Agregá un correo profesional en Mi perfil.',
      INVALID_CODE:'El código es incorrecto o ya venció.',
      MAIL_UNAVAILABLE:'El envío falló. Podés pedir otro código en cinco minutos.'
    };
    throw new Error(messages[details?.code]||'La verificación de correo no está disponible.');
  };
  try{
    const state=await invoke({action:'verification-status'});
    if(typeof state?.verified!=='boolean')throw new Error('El servidor aún no tiene habilitada la verificación de correo.');
    if(!state.email){ status.textContent='Agregá un correo profesional en Mi perfil.'; return; }
    status.textContent=(state.verified?'Verificado: ':'Pendiente de verificar: ')+state.email;
    if(state.verified)return;
    form.hidden=false;
    const send=form.querySelector('[type="button"]');
    const confirm=form.querySelector('[type="submit"]');
    const code=form.elements.code;
    const act=async action=>{
      send.disabled=confirm.disabled=true;
      try{
        await invoke({action,code:code.value.trim()});
        if(action==='confirm-code'){
          status.textContent='Verificado: '+state.email;
          form.hidden=true;
        }else{
          status.textContent='Código enviado a '+state.email+'. Vence en 15 minutos.';
          code.focus();
        }
      }catch(error){status.textContent=error.message}
      finally{send.disabled=confirm.disabled=false}
    };
    send.onclick=()=>act('request-code');
    form.onsubmit=event=>{event.preventDefault();if(!confirm.disabled)act('confirm-code')};
  }catch(error){status.textContent=error.message}
}

async function openSecurityCenter(){
  if(requiresPasswordChange()){
    openAction('changePassword');
    notify('Primero definí una contraseña segura.');
    return;
  }
  $('actionModal').querySelector('.modal').classList.remove('modal-workspace-wide');
  $('actionModal').querySelector('[data-close="actionModal"]').hidden=false;
  $('actionEyebrow').textContent='PROTECCIÓN DE LA CUENTA';
  $('actionTitle').textContent='Seguridad de la cuenta';
  $('actionBody').innerHTML='<div class="security-loading"><span class="conversion-spinner"></span><p>Revisando la protección de tu cuenta...</p></div>';
  openModal('actionModal');
  try{
    const state=await getSecurityState();
    const email=currentProfile?.email||currentUser?.email||'Sin correo disponible';
    const factorLabel=state.factor?'Protegida con aplicación autenticadora':state.demo?'Disponible al conectar Supabase':'Solo contraseña';
    const factorClass=state.factor?'status-green':state.demo?'status-gray':'status-amber';
    const assuranceLabel=state.assurance.currentLevel==='aal2'?'Verificada en dos pasos':'Sesión con contraseña';
    $('actionBody').innerHTML='<div class="security-center">'+
      '<section class="security-account"><span class="security-account-icon"><i data-lucide="user-round-check"></i></span><div><span class="eyebrow">CUENTA ACTUAL</span><h3>'+esc(currentProfile?.full_name||'Usuario SC')+'</h3><p>'+esc(email)+'</p></div><span class="status-pill '+factorClass+'">'+factorLabel+'</span></section>'+
      '<section class="security-section"><div class="security-section-head"><span><i data-lucide="key-round"></i></span><div><h3>Contraseña</h3><p>Usá una clave única de al menos 12 caracteres.</p></div></div><button class="btn btn-secondary" type="button" data-security-action="change-password" '+(state.demo?'disabled':'')+'><i data-lucide="refresh-cw"></i>Cambiar contraseña</button></section>'+
      '<section class="recovery-section" id="recoveryVerification"><h3>Correo de recuperación</h3><p role="status">Consultando verificación…</p><form class="action-form" hidden><label>Código de verificación<input name="code" autocomplete="one-time-code" maxlength="12" pattern="[0-9A-Fa-f]{12}" required></label><div class="form-actions"><button class="btn btn-secondary" type="button">Enviar código</button><button class="btn btn-primary" type="submit">Verificar código</button></div></form></section>'+
      '<section class="security-section"><div class="security-section-head"><span><i data-lucide="shield-check"></i></span><div><h3>Verificación en dos pasos</h3><p>'+(state.factor?'Tu aplicación autenticadora agrega un código temporal al inicio de sesión.':'Protegé la cuenta con Google Authenticator, Microsoft Authenticator u otra aplicación TOTP.')+'</p></div></div><div class="security-section-action"><span class="status-pill '+factorClass+'">'+factorLabel+'</span>'+(state.demo?'':'<button class="btn '+(state.factor?'btn-secondary':'btn-primary')+'" type="button" data-security-action="'+(state.factor?'remove-mfa':'enroll-mfa')+'"><i data-lucide="'+(state.factor?'shield-off':'scan-line')+'"></i>'+(state.factor?'Desactivar':'Configurar MFA')+'</button>')+'</div></section>'+
      '<section class="security-section"><div class="security-section-head"><span><i data-lucide="monitor-smartphone"></i></span><div><h3>Sesiones</h3><p>'+assuranceLabel+'. Podés cerrar los accesos abiertos en otros navegadores o dispositivos.</p></div></div><button class="btn btn-secondary" type="button" data-security-action="signout-others" '+(state.demo?'disabled':'')+'><i data-lucide="log-out"></i>Cerrar otras sesiones</button></section>'+
      '<p class="section-disclaimer"><i data-lucide="lock-keyhole"></i>SC Gestión nunca muestra contraseñas ni guarda códigos del autenticador.</p>'+
    '</div>';
    void mountRecoveryVerification($('recoveryVerification'));
    lucideRefresh();
  }catch(error){
    $('actionBody').innerHTML='<div class="integration-setup-error"><i data-lucide="circle-alert"></i><div><b>No pudimos consultar la seguridad</b><p>Volvé a intentarlo. Si continúa, cerrá la sesión e ingresá nuevamente.</p></div></div>';
    lucideRefresh();
  }
}
async function startMfaEnrollment(){
  if(mode!=='supabase')return;
  const {data,error}=await supabase.auth.mfa.enroll({factorType:'totp',friendlyName:'SC Gestión'});
  if(error){notify(error.message);return}
  pendingMfaFactor={id:data.id,status:'unverified'};
  $('actionEyebrow').textContent='VERIFICACIÓN EN DOS PASOS';
  $('actionTitle').textContent='Vincular autenticador';
  $('actionBody').innerHTML='<div class="mfa-enrollment">'+
    '<div class="mfa-steps"><span><b>1</b>Escaneá el código</span><span><b>2</b>Ingresá el número</span><span><b>3</b>Confirmá el acceso</span></div>'+
    '<div class="mfa-enrollment-grid"><div class="mfa-qr-wrap"><img id="mfaEnrollmentQr" alt="Código QR para configurar la aplicación autenticadora"></div><div class="mfa-enrollment-copy"><h3>Usá tu aplicación autenticadora</h3><p>Escaneá el QR. Si no podés hacerlo, cargá esta clave manualmente:</p><div class="mfa-secret"><code id="mfaEnrollmentSecret">'+esc(data.totp.secret)+'</code><button class="icon-btn" type="button" data-security-action="copy-mfa-secret" title="Copiar clave" aria-label="Copiar clave manual"><i data-lucide="copy"></i></button></div><p>Luego escribí el código de seis dígitos que muestra la aplicación.</p></div></div>'+
    '<form class="action-form mfa-verification-form" id="mfaEnrollmentForm"><label>Código de verificación<input name="code" type="text" inputmode="numeric" autocomplete="one-time-code" pattern="[0-9]{6}" maxlength="6" placeholder="000000" required></label><div class="form-actions"><button type="button" class="btn btn-secondary" data-security-action="cancel-mfa-enrollment">Cancelar</button><button class="btn btn-primary" type="submit"><i data-lucide="shield-check"></i>Activar MFA</button></div></form></div>';
  const qr=$('mfaEnrollmentQr');
  if(String(data.totp.qr_code||'').startsWith('data:image/'))qr.src=data.totp.qr_code;
  $('mfaEnrollmentForm').onsubmit=verifyMfaEnrollment;
  lucideRefresh();
}
async function verifyMfaEnrollment(event){
  event.preventDefault();
  const code=new FormData(event.target).get('code').trim();
  if(!pendingMfaFactor||!/^[0-9]{6}$/.test(code))return notify('Ingresá el código de seis dígitos.');
  const button=event.submitter||event.target.querySelector('button[type="submit"]');
  button.disabled=true;
  const challenge=await supabase.auth.mfa.challenge({factorId:pendingMfaFactor.id});
  if(challenge.error){button.disabled=false;notify('No se pudo iniciar la verificación.');return}
  const verification=await supabase.auth.mfa.verify({factorId:pendingMfaFactor.id,challengeId:challenge.data.id,code});
  button.disabled=false;
  if(verification.error){notify('El código no es válido o ya venció.');return}
  pendingMfaFactor=null;
  notify('Verificación en dos pasos activada');
  await openSecurityCenter();
}
async function cancelMfaEnrollment(){
  if(pendingMfaFactor?.id)await supabase.auth.mfa.unenroll({factorId:pendingMfaFactor.id});
  pendingMfaFactor=null;
  await openSecurityCenter();
}
async function removeMfaFactor(){
  const state=await getSecurityState();
  if(!state.factor)return openSecurityCenter();
  if(!confirm('¿Desactivar la verificación en dos pasos? La cuenta quedará protegida solo por contraseña.'))return;
  const {error}=await supabase.auth.mfa.unenroll({factorId:state.factor.id});
  if(error){notify(error.message);return}
  notify('Verificación en dos pasos desactivada');
  await openSecurityCenter();
}
async function closeOtherSessions(){
  const {error}=await supabase.auth.signOut({scope:'others'});
  if(error){notify('No pudimos cerrar las otras sesiones.');return}
  notify('Las otras sesiones fueron cerradas');
  await openSecurityCenter();
}
async function handleSecurityAction(action){
  if(action==='change-password'){openAction('changePassword');return}
  if(action==='enroll-mfa'){await startMfaEnrollment();return}
  if(action==='remove-mfa'){await removeMfaFactor();return}
  if(action==='cancel-mfa-enrollment'){await cancelMfaEnrollment();return}
  if(action==='signout-others'){await closeOtherSessions();return}
  if(action==='copy-mfa-secret'){
    const secret=$('mfaEnrollmentSecret')?.textContent||'';
    try{await navigator.clipboard.writeText(secret);notify('Clave copiada')}catch{notify('No pudimos copiar la clave')}
  }
}
async function submitPassword(e){
  e.preventDefault();const f=new FormData(e.target),a=f.get('password'),b=f.get('password2');
  if(a!==b){notify('Las contraseñas no coinciden');return}
  if(a.toLowerCase()===currentProfile?.username?.toLowerCase()){notify('La nueva contraseña debe ser distinta al usuario');return}
  if(a.length<12||!/[a-z]/.test(a)||!/[A-Z]/.test(a)||!/[0-9]/.test(a)){notify('Usá 12 caracteres o más, con mayúscula, minúscula y número');return}
  if(mode!=='supabase'){notify('Disponible con Supabase conectado');return}
  const update={password:a};
  if(!requiresPasswordChange())update.current_password=f.get('currentPassword');
  const {error}=await supabase.auth.updateUser(update);
  if(error){notify(error.message);return}
  const {data:updatedProfile,error:profileError}=await supabase.from('profiles').update({must_change_password:false}).eq('id',currentProfile.id).select('*').single();
  if(profileError||!updatedProfile){notify('La contraseña cambió, pero no se pudo cerrar el control inicial. Contactá a un administrador.');return}
  currentProfile=updatedProfile;
  passwordRecoveryMode=false;
  const closeButton=$('actionModal').querySelector('[data-close="actionModal"]');
  closeButton.hidden=false;
  closeModal('actionModal');notify('Contraseña actualizada');
}
function openLostReason(id,targetStatus='No interesado'){
  const prospect=data.prospects.find(item=>item.id===id);if(!prospect)return;
  $('actionEyebrow').textContent='CIERRE COMERCIAL';$('actionTitle').textContent='Cerrar oportunidad';
  $('actionBody').innerHTML='<form class="action-form" id="actionForm"><div class="form-hint full-field"><b>'+esc(prospect.business_name)+'</b><p>El motivo alimenta los reportes y ayuda a mejorar futuras propuestas.</p></div><label class="full-field">Motivo de cierre<textarea name="reason" rows="4" minlength="3" maxlength="1000" required placeholder="Ej.: presupuesto postergado, eligió otra alternativa o no es prioridad"></textarea></label><div class="form-actions"><button type="button" class="btn btn-secondary" data-close="actionModal">Cancelar</button><button class="btn btn-danger" type="submit"><i data-lucide="circle-x"></i>Cerrar oportunidad</button></div></form>';
  $('actionForm').onsubmit=async event=>{
    event.preventDefault();
    const form=event.currentTarget,field=form.elements.reason,reason=field.value.trim();
    if(reason.length<3){notify('Ingresá al menos tres caracteres.');field.focus();return}
    const submit=form.querySelector('[type="submit"]');
    if(submit.disabled)return;
    submit.disabled=true;
    try{
      const saved=await updateProspectStatus(id,targetStatus,reason);
      if(!form.isConnected)return;
      if(saved)closeModal('actionModal');
      else field.focus();
    }finally{submit.disabled=false}
  };
  openModal('actionModal');
}
async function updateProspectStatus(id,status,reason=null){
  const lead=companyProspects().find(p=>p.id===id),org=activeOrganizationId();
  if(!ensureWriteAccess('crm.write')||!lead||stageType(lead.status)==='won'||stageType(status)==='won'||
    !pipelineStages().some(s=>s.stage_key===status)){renderPipeline();return false}
  if(mode==='supabase'){
    const patch={status,probability:stageProbability(status),lost_reason:stageType(status)==='lost'?reason:null};
    const {error}=await supabase.from('prospects').update(patch).eq('id',id).eq('organization_id',org).eq('status',lead.status).select('id').single();
    if(org!==activeOrganizationId())return false;
    if(error){notify('No se pudo cambiar la etapa. Revisá si la oportunidad cambió.');await loadRemoteData();return false}
    await loadRemoteData();
  }else{
    const p=data.prospects.find(x=>x.id===id);if(p&&p.status!==status){const previous=p.status,now=new Date().toISOString();p.status=status;p.lost_reason=stageType(status)==='lost'?reason:null;p.probability=stageProbability(status);p.stage_entered_at=now;p.updated_at=now;data.prospectStageHistory.unshift({id:uuid(),organization_id:activeOrganizationId(),prospect_id:id,from_status:previous,to_status:status,reason:p.lost_reason,changed_by:currentProfile.id,changed_at:now})}saveDemo()
  }
  notify('Etapa actualizada');return true;
}
async function toggleTask(id){
  if(!ensureWriteAccess('tasks.write'))return;
  const t=data.tasks.find(x=>x.id===id);if(!t)return;
  const status=t.status==='completada'?'pendiente':'completada';
  const patch={status,completed_at:status==='completada'?new Date().toISOString():null};
  if(mode==='supabase'){const {error}=await supabase.from('tasks').update(patch).eq('id',id).eq('organization_id',activeOrganizationId());if(error){notify(error.message);return}await loadRemoteData()}
  else{Object.assign(t,patch);saveDemo()}
  notify(status==='completada'?'Tarea completada':'Tarea reabierta');
}

async function exportBackup(){
  const org = activeOrganizationId();
  const viewer = currentUser?.id;
  const clean={exported_at:new Date().toISOString(),organization:activeOrganization,profiles:data.profiles,memberships:data.organizationMemberships,pipelineStages:data.pipelineStages,prospects:data.prospects,prospectStageHistory:data.prospectStageHistory,interactions:data.interactions,tasks:data.tasks,meetings:data.meetings,proposals:data.proposals,proposalSections:data.proposalSections,proposalItems:data.proposalItems,proposalVersions:data.proposalVersions,clients:data.clients,projects:data.projects,documents:data.documents,invoices:data.invoices,payments:data.payments};
  if(hasPermission('projects.view')){
    try {
      const {milestones,entries}=await readExecution(window.SC_APP,org);
      clean.projectMilestones=milestones;
      clean.projectTimeEntries=entries;
    } catch {
      notify('No se pudo completar el respaldo de proyectos. Volvé a intentarlo.');
      return;
    }
  }
  if(data.industry?.sectors.length){
    try {clean.operations=await backupOperations(window.SC_APP,org)}
    catch {notify('No se pudo completar el respaldo de operación. Volvé a intentarlo.');return}
  }
  if(currentMembership?.role==='owner'&&canReadEmployees(window.SC_APP)){
    try{
      clean.employees=await readEmployees(window.SC_APP,org);
      clean.staffCatalog=await staffRows(window.SC_APP,'staff_catalog',org);
    }
    catch{notify('No se pudo completar el respaldo de empleados. Volvé a intentarlo.');return}
  }
  if(org!==activeOrganizationId() || viewer!==currentUser?.id)return;
  if(hasPermission('purchases.view')){
    try{Object.assign(clean,await purchaseBackup(window.SC_APP,org))}
    catch{return notify('No se pudo completar el respaldo de Compras. Actualizá la página.')}
    if(org!==activeOrganizationId()||viewer!==currentUser?.id||!hasPermission('purchases.view'))return;
  }
  if(canSupport(window.SC_APP)){
    if(data.supportUnavailable)return notify('Actualizá Mesa de ayuda antes de exportar.');
    clean.tickets=data.tickets||[];
    clean.supportMessages=data.supportMessages||[];
  }
  if(canViewFinance()){
    if(data.cashUnavailable)return notify('Actualizá Tesorería antes de exportar el respaldo.');
    clean.expenses=data.expenses||[];
    clean.invoiceItems=data.invoiceItems||[];
    if(data.contractsUnavailable)return notify('Actualizá Abonos antes de exportar el respaldo.');
    clean.contracts=data.contracts||[];
    clean.servicePeriods=data.servicePeriods||[];
  }
  if(org!==activeOrganizationId()||viewer!==currentUser?.id)return;
  for(const [key,fields] of Object.entries(dataModules)){
    const permitted=key==='support'?canSupport(window.SC_APP):hasPermission(baseApps[key].permission||key+'.view');
    if(!permitted)for(const field of fields)delete clean[field];
  }
  if(!canEnterDirectory('team')){
    delete clean.memberships;
    delete clean.profiles;
  }
  if(!canEnterDirectory('clients'))delete clean.clients;
  const blob=new Blob([JSON.stringify(clean,null,2)],{type:'application/json'}),a=document.createElement('a');
  a.href=URL.createObjectURL(blob);a.download='sc-gestion-'+(activeOrganization?.slug||'empresa')+'-'+isoDate()+'.json';a.click();URL.revokeObjectURL(a.href);
}
function globalSearch(){
  if(!hasPermission('crm.view'))return;
  const v=$('globalSearch').value.trim();
  if(!v)return;
  $('dealScope').dataset.scope='all';
  for(const id of ['statusFilter','ownerFilter','sectorFilter'])$(id).value='';
  $('prospectSearch').value=v;setView('prospects');renderProspects();$('globalSearch').value='';
}
function chooseStage(id){
  const p=companyProspects().find(row=>row.id===id);
  if(!p||!ensureWriteAccess('crm.write')||stageType(p.status)==='won')return;
  const options=pipelineStages().filter(s=>s.stage_type!=='won'&&s.stage_key!==p.status);
  $('actionEyebrow').textContent=p.business_name;$('actionTitle').textContent='Mover oportunidad';
  $('actionBody').innerHTML=`<form class="action-form" id="moveDealForm">
    <label class="full-field">De ${esc(stageLabel(p.status))} a
    <select name="stage" required><option value="">Elegí una etapa</option>${options.map(s=>`<option value="${esc(s.stage_key)}">${esc(s.label)}</option>`).join('')}</select></label>
    <p class="full-field">Para pasar a Cliente, convertí una propuesta aceptada.</p>
    <div class="form-actions"><button type="button" class="btn btn-secondary" data-close="actionModal">Cancelar</button><button type="submit" class="btn btn-primary">Continuar</button></div></form>`;
  const form=$('moveDealForm');
  form.onsubmit=async event=>{
    event.preventDefault();
    const status=form.elements.stage.value;
    if(!status||p.organization_id!==activeOrganizationId())return;
    if(stageType(status)==='lost')return openLostReason(id,status);
    const button=form.querySelector('[type=submit]');button.disabled=true;
    try{if(await updateProspectStatus(id,status)&&form.isConnected)closeModal('actionModal')}
    finally{button.disabled=false}
  };
  openModal('actionModal');form.elements.stage.focus();
}
function bindCommercial(){
  for(const [id,render] of [['dealScope',renderProspects],['clientScope',renderClients]]){
    $(id).onclick=event=>{
      const target=event.target.closest('button[data-scope]');
      if(target){$(id).dataset.scope=target.dataset.scope;render()}
    };
  }
  $('followOwner').onchange=$('followDate').onchange=$('followSearch').oninput=renderFollowups;
  $('followupGroups').onclick=event=>{
    const id=event.target.closest('[data-next]')?.dataset.next;
    const p=id&&companyProspects().find(item=>item.id===id);
    if(!p||!ensureWriteAccess('crm.write'))return;
    openAction('interaction',id);
    const fields=$('actionForm')?.elements;
    if(!fields?.next_date)return;
    $('actionTitle').textContent=p.next_followup?'Reprogramar seguimiento':'Agendar seguimiento';
    fields.type.value='Nota';fields.result.value=$('actionTitle').textContent;
    fields.next_step.value=p.next_action||'';fields.next_date.required=true;fields.next_step.required=true;
    fields.finish.closest('label').hidden=true;fields.next_date.focus();
  };
  $('pipelineModes').onclick=event=>{
    const mode=event.target.closest('[data-layout]')?.dataset.layout;
    if(mode){$('pipelineModes').dataset.mode=layout(mode);$('pipelineModes').dispatchEvent(new Event('change'));renderPipeline()}
  };
  $('morePipeline').onclick=()=>{
    const extra=$('pipelineExtra');extra.hidden=!extra.hidden;
    $('morePipeline').setAttribute('aria-expanded',String(!extra.hidden));
  };
  $('pipelineQuick').onclick=event=>{
    const key=event.target.closest('[data-quick]')?.dataset.quick;
    if(!key)return;
    const owner=$('pipelineOwnerFilter'),date=$('pipelineFollowupFilter');
    if(key==='all'){owner.value='';date.value=''}
    else if(key==='mine')owner.value=owner.value===currentUser.id?'':currentUser.id;
    else date.value=date.value===key?'':key;
    date.dispatchEvent(new Event('change'));
  };
  $('pipelineView').addEventListener('click',event=>{
    const move=event.target.closest('[data-move]');
    if(move)return chooseStage(move.dataset.move);
    const expand=event.target.closest('[data-expand-stage]');
    if(expand){
      const stage=expand.dataset.expandStage,limit=$('pipelineLimitFilter'),index=Number(limit.value);
      limit.value='all';limit.dispatchEvent(new Event('change'));
      $('kanban').querySelectorAll('[data-status="'+CSS.escape(stage)+'"] .deal-name')[index]?.focus();
      return;
    }
    const card=event.target.closest('.lead-card');
    if(card&&!event.target.closest('button'))openDetail(card.dataset.id);
  });
  for(const id of ['businessName','phone','email'])$(id).addEventListener('input',showSimilar);
}
function bindStaticEvents(){
  bindCommercial();
  $('loginForm').addEventListener('submit',login);
  $('forgotPasswordBtn').addEventListener('click',requestPasswordRecovery);
  $('mfaChallengeForm').addEventListener('submit',verifyMfaChallenge);
  $('mfaBackButton').addEventListener('click',async()=>{await supabase.auth.signOut({scope:'local'});showAuth();$('loginUser').focus()});
  $('demoLoginBtn').addEventListener('click',enterDemo);
  $('logoutBtn').addEventListener('click',logout);
  $('exportBtn').addEventListener('click',exportBackup);
  $('menuBtn').addEventListener('click',()=>setSidebar(!$('sidebar').classList.contains('open')));
  $('sidebarCloseBtn').addEventListener('click',()=>setSidebar(false,{restoreFocus:true}));
  $('sidebarBackdrop').addEventListener('click',()=>setSidebar(false,{restoreFocus:true}));
  window.matchMedia('(max-width: 840px)').addEventListener('change',()=>setSidebar(false));
  $('themeBtn').addEventListener('click',()=>{document.body.classList.toggle('dark');localStorage.setItem(THEME_KEY,document.body.classList.contains('dark')?'dark':'light');if(activeView==='reports')renderReports()});
  $('organizationSelect').addEventListener('change',event=>switchOrganization(event.target.value));
  $('newProspectBtn').addEventListener('click',()=>{resetProspectForm();openModal('prospectModal')});
  $('quickInteractionBtn').addEventListener('click',()=>openAction('interaction'));
  $('newTaskBtn').addEventListener('click',()=>openAction('task'));
  $('newClientBtn').addEventListener('click',()=>openAction('client'));
  $('newProjectBtn').addEventListener('click',()=>openAction('project'));
  $('newDocumentBtn').addEventListener('click',()=>openAction('document'));
  $('newInvoiceBtn').addEventListener('click',()=>openAction('invoice'));
  $('myProfileBtn').addEventListener('click',()=>openAction('profile'));
  $('prospectForm').addEventListener('submit',submitProspect);
  $('status').addEventListener('change',()=>{$('probability').value=stageProbability($('status').value);syncLostReasonField()});
  $('prospectSearch').addEventListener('input',renderProspects);
  ['statusFilter','ownerFilter','sectorFilter'].forEach(id=>$(id).addEventListener('change',renderProspects));
  $('pipelineSearch').addEventListener('input',renderPipeline);
  ['pipelineOwnerFilter','pipelineSectorFilter','pipelineFollowupFilter','pipelineProbabilityFilter','pipelineCurrencyFilter','pipelineOutcomeFilter','pipelineLimitFilter','pipelineHideEmpty'].forEach(id=>$(id).addEventListener('change',renderPipeline));
  $('pipelineClearFilters').addEventListener('click',clearPipelineFilters);
  $('clientSearch').addEventListener('input',renderClients);
  $('clientStatusFilter').addEventListener('change',renderClients);
  $('globalSearch').addEventListener('keydown',e=>{if(e.key==='Enter')globalSearch()});
  document.addEventListener('keydown',e=>{
    if(e.key==='/' && !['INPUT','TEXTAREA','SELECT'].includes(document.activeElement.tagName)){e.preventDefault();$('globalSearch').focus()}
    if(e.key==='Escape'&&!document.querySelector('dialog[open]')){
      if($('sidebar').classList.contains('open'))setSidebar(false,{restoreFocus:true});
      document.querySelectorAll('.modal-backdrop:not([hidden])').forEach(m=>closeModal(m.id));
    }
  });
  document.querySelectorAll('.nav button').forEach(b=>b.addEventListener('click',()=>setView(b.dataset.view)));
  document.querySelectorAll('[data-view-jump]').forEach(b=>b.addEventListener('click',()=>setView(b.dataset.viewJump)));
  document.querySelectorAll('.modal-backdrop').forEach(m=>m.addEventListener('click',e=>{if(e.target===m)closeModal(m.id)}));
  document.body.addEventListener('click',async e=>{
    const close=e.target.closest('[data-close]');if(close?.dataset.close){closeModal(close.dataset.close);return}
    const securityAction=e.target.closest('[data-security-action]');if(securityAction){await handleSecurityAction(securityAction.dataset.securityAction);return}
    const open=e.target.closest('[data-open]'); if(open?.dataset.open) openDetail(open.dataset.open);
    const edit=e.target.closest('[data-edit]'); if(edit){closeModal('detailModal');editProspect(edit.dataset.edit)}
    const action=e.target.closest('[data-action]'); if(action) openAction(action.dataset.action,action.dataset.prospect||null);
    const teamMember=e.target.closest('[data-team-edit]');if(teamMember)openAction('teamMember',teamMember.dataset.teamEdit);
    const task=e.target.closest('[data-task-toggle]'); if(task) toggleTask(task.dataset.taskToggle);
    const projectFile=e.target.closest('[data-project-open]');if(projectFile)openProjectFile(projectFile.dataset.projectOpen);
    const performance=e.target.closest('[data-performance-open]');if(performance)openProjectFile(performance.dataset.performanceOpen,true);
    const project=e.target.closest('[data-project-progress]');if(project)openAction('projectProgress',project.dataset.projectProgress);
    const documentButton=e.target.closest('[data-document-open]');if(documentButton)await openDocument(documentButton.dataset.documentOpen);
    const payment=e.target.closest('[data-payment]');if(payment)openAction('payment',payment.dataset.payment);
  });
}

window.SC_APP={
  showOperationGuide:(key,rows)=>help.operation(key,rows),
  get mode(){return mode},
  get supabase(){return supabase},
  get data(){return data},
  get currentUser(){return currentUser},
  get currentProfile(){return currentProfile},
  get currentMembership(){return currentMembership},
  get activeOrganization(){return activeOrganization},
  get memberships(){return memberships},
  get organizations(){return organizations},
  get activeView(){return activeView},
  canOperatePlatform,
  canPrepareInvoice,prepareInvoice,
  profileAvatarUrl,
  get rolePermissionDefaults(){return rolePermissionDefaults},
  hasPermission,
  notify,
  openAction,
  openSecurityCenter,
  openModal,
  closeModal,
  setView,
  reload:async()=>mode==='supabase'?loadRemoteData():(renderAll(),data),
  switchOrganization,
  saveDemo,
  applyPipelinePreferences,
  getPipelineFilters,
  applyPipelineFilters,
  pipelineStages,
  stageLabel,
  stageType,
  stageProbability,
  renderClients,
  invoiceBalances,
  format:{esc,money,fmtDate,fmtDateTime,labelFrom,roleLabel,initials}
};

const help=setupHelp(window.SC_APP,()=>!requiresPasswordChange()&&!$('appShell').hidden,isoDate);
setupProjectSpace(window.SC_APP,{mountExecution,ownerOptions,ownerName,isoDate,viewAllowed,
  ready:()=>!requiresPasswordChange()&&!$('appShell').hidden,statusNames:PROJECT_STATUS_LABELS,lucideRefresh});
window.addEventListener('sc:workspace',()=>applyBrand(activeOrganization));
init().catch(()=>{
  $('appShell').hidden=true;
  $('authShell').hidden=true;
  $('sessionBoot').hidden=false;
  $('sessionBoot').querySelector('span').textContent='No pudimos iniciar el espacio. Revisá tu conexión.';
});
