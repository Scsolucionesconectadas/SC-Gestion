// One switch per business capability. Related views share the same data and permission.
export const baseApps={
  crm:{title:'CRM y pipeline',icon:'columns-3',description:'Oportunidades, reuniones y seguimientos.',views:['prospects','pipeline','followups']},
  quotes:{title:'Presupuestos',icon:'file-spreadsheet',description:'Propuestas comerciales, versiones y aprobaciones.',views:['budgets'],requires:'crm',tab:'commercial'},
  projects:{title:'Proyectos',icon:'briefcase-business',description:'Entregas, hitos y horas del equipo.',views:['projects']},
  tasks:{title:'Tareas',icon:'list-checks',description:'Asignaciones, subtareas y comentarios.',views:['tasks']},
  support:{title:'Mesa de ayuda',icon:'headset',description:'Tickets y respuestas al cliente.',views:['support'],requires:'tasks'},
  documents:{title:'Documentos',icon:'files',description:'Archivos, categorías y vencimientos.',views:['documents']},
  billing:{title:'Administración',icon:'receipt-text',description:'Comprobantes internos, tesorería y abonos.',views:['billing']},
  communications:{title:'Comunicaciones',icon:'send',description:'Borradores, plantillas y envíos.',views:['communications'],permission:'communications.send'},
  employees:{title:'Empleados',icon:'network',description:'Legajos, organigrama y ausencias.',views:['employees'],tab:'staff'},
  reports:{title:'Reportes comerciales',icon:'chart-no-axes-combined',description:'Conversión y actividad por rubro.',views:['reports'],requires:'crm'},
  agents:{title:'Agentes IA',icon:'bot',description:'Asistentes y borradores. Requiere una integración habilitada.',views:[],permission:'agents.run',tab:'integrations'}
};
export const baseIds=Object.keys(baseApps);
const viewMap=new Map(baseIds.flatMap(k=>baseApps[k].views.map(view=>[view,k])));
const focused=new Set(["health","ophthalmology","practice","dentistry","physio","psychology","nutrition","beauty","cosmetics","wine","retail","food","appointments","vet","gym"]);
export function suggestedPauses(sectors){
  return sectors.length&&sectors.every(s=>focused.has(s))?["crm","quotes","projects","support","communications","reports","agents"]:[];
}
export function moduleAvailable(profile,key){
  if(!profile)return true; // The caller separately checks membership and profile readiness.
  return !(profile.paused_modules||[]).includes(key)&&!(profile.excluded_modules||[]).includes(key);
}
export function viewAllowed(app,view){
  const key=viewMap.get(view);
  if(!key)return true;
  if(!moduleAvailable(app.data.industry,key))return false;
  if(key==='support')return app.hasPermission('tasks.view')&&app.hasPermission('clients.view');
  return app.hasPermission(baseApps[key].permission||key+'.view');
}
export const companyFields={
  clients:[['contact_city','Localidad inicial de clientes y oportunidades','',0,100]],
  crm:[['meeting_minutes','Duración de reunión (min)',30,10,480]],
  tasks:[['task_priority','Prioridad inicial','media',{baja:'Baja',media:'Media',alta:'Alta'}]],
  projects:[['project_priority','Prioridad inicial','medium',{low:'Baja',medium:'Media',high:'Alta',urgent:'Urgente'}],['margin_goal','Margen objetivo (%)',30,0,100]],
  support:[['ticket_priority','Prioridad inicial','normal',{normal:'Normal',high:'Alta',urgent:'Urgente'}],['usage_notice','Aviso de consumo de horas (%)',80,1,100]],
  documents:[['document_category','Categoría inicial','general',{general:'General',contract:'Contrato',proposal:'Propuesta',invoice:'Comprobante',receipt:'Recibo',technical:'Técnico',legal:'Legal'}]],
  communications:[['mail_signature','Firma para nuevos borradores','',0,160]],
  billing:[['payment_days','Días al vencimiento (opcional)',null,0,365],['renewal_notice','Anticipar renovaciones (días)',7,0,90]],
  reports:[['report_limit','Rubros destacados en el gráfico',10,1,100]]
};
export function initialPauses(data){
  const profile=data.industry;
  // A previously used demo keeps the modules with saved examples accessible.
  const existing={crm:'prospects',quotes:'proposals',projects:'projects',support:'tickets',communications:'emailMessages'};
  const paused=suggestedPauses(profile.sectors).filter(k=>!data[existing[k]]?.length);
  if(!paused.includes('quotes'))return paused.filter(k=>k!=='crm');
  return paused;
}
export const dataModules={
  crm:['prospects','pipelineStages','prospectStageHistory','pipelineSavedViews','interactions','meetings'],
  projects:['projects','projectMilestones','projectTimeEntries'],
  tasks:['tasks','taskComments','taskWatchers'],support:['tickets','supportMessages','supportUsage'],
  quotes:['proposals','proposalSections','proposalItems','proposalVersions'],documents:['documents'],
  billing:['invoices','invoiceItems','payments','expenses','contracts','servicePeriods','generatedDocuments'],
  communications:['emailMessages','emailTemplates'],agents:['agentDefinitions']
};
