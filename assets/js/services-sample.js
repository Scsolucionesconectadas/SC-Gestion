// Only used by the isolated services sandbox. The sample always starts in the current period.
export function servicesSample(organization_id,user_id){
  const created_at=new Date().toISOString();
  const today=new Intl.DateTimeFormat('sv-SE',{timeZone:'America/Argentina/Buenos_Aires'}).format(new Date());
  const day=offset=>new Date(Date.parse(today+'T12:00:00Z')+offset*86400000).toISOString().slice(0,10);
  const start=today.slice(0,8)+'01';
  const end=new Date(Date.UTC(Number(today.slice(0,4)),Number(today.slice(5,7)),0)).toISOString().slice(0,10);
  const next=new Date(Date.parse(end)+86400000).toISOString().slice(0,10);
  const own={organization_id,created_at,created_by:user_id};
  const client_id=organization_id+'-person',project_id='project-portal',proposal_id='offer-portal';
  const account={...own,client_id,project_id,currency:'ARS'};
  const proposal={...own,id:proposal_id,document_code:'PRE-014',version:1,prospect_id:'lead-portal',
    converted_project_id:project_id,converted_client_id:client_id,status:'aceptada',currency:'ARS',title:'Implementación del portal',
    project_name:'Portal de distribuidores',issue_date:day(-28),valid_until:day(-5),proposal_type:'detailed',
    pricing_display:'itemized',amount:900000,subtotal_sale:900000,subtotal_cost:600000,tax_percent:0,tax_amount:0,discount_percent:0};
  const stage={...own,proposal_id,id:'phase-1',title:'Desarrollo e integración',position:0};
  const line={...own,proposal_id,section_id:stage.id,id:'line-1',description:'Desarrollo y pruebas',category:'Implementación',
    quantity:60,unit:'hora',unit_cost:10000,margin_percent:50,unit_price:15000,subtotal_cost:600000,subtotal_sale:900000,position:0};
  const rates=[{id:'old',valid_from:day(-30),hourly_cost:10000},{id:'new',valid_from:day(-1),hourly_cost:12000}]
    .map(r=>({...own,...r,currency:'ARS',user_id}));
  const entries=[{id:'a',hours:8,work_date:day(-12),note:'Relevamiento del flujo'},
    {id:'b',hours:8,work_date:day(-8),note:'Integración de pedidos'},
    {id:'c',hours:5,work_date:today,note:'Asistencia a distribuidores',ticket_id:'ticket-1'}]
    .map(e=>({...own,...e,user_id,project_id,review_state:'approved',milestone_id:'delivery',review_history:[]}));
  const bill={...account,document_type:'invoice',tax_amount:0,is_fiscal:false};
  return {
    clients:[{...own,id:client_id,business_name:'Distrito Norte · Prueba',status:'active'}],
    prospects:[{...own,id:proposal.prospect_id,business_name:'Distrito Norte · Prueba',status:'Cliente',owner_id:user_id}],
    projects:[{...account,id:project_id,name:proposal.project_name,description:'Pedidos mayoristas y asistencia técnica.',
      status:'in_progress',priority:'high',owner_id:user_id,start_date:day(-20),due_date:day(21),budget:900000,progress:35}],
    proposals:[proposal],proposalItems:[line],proposalSections:[stage],
    proposalVersions:[{...own,id:'v1',proposal_id,version:1,snapshot:{proposal,sections:[{...stage,items:[line]}]}}],
    projectMilestones:[{...own,project_id,id:'delivery',title:stage.title,sold_hours:60,source_proposal_id:proposal_id,
      source_version:1,source_position:1,responsible_id:user_id,due_date:day(21)}],
    projectTimeEntries:entries,project_hour_rates:rates,
    project_time_costs:entries.map(e=>{
      const rate=e.work_date<rates[1].valid_from?rates[0]:rates[1];
      return {...own,project_id,entry_id:e.id,currency:'ARS',amount:e.hours*rate.hourly_cost,rate_id:rate.id};
    }),
    expenses:[{...own,id:'expense-1',project_id,currency:'ARS',supplier:'Infraestructura de prueba',description:'Alojamiento',
      amount:55000,credited_amount:5000,credit_notes:[{amount:5000}],due_on:day(4)}],
    invoices:[{...bill,id:'iv-1',internal_number:'INT-014',status:'partially_paid',subtotal:450000,total:450000,
      description:'Anticipo del portal',issue_date:day(-4),due_date:day(6)},
      {...bill,id:'iv-2',internal_number:'AB-014',status:'issued',description:'Soporte mensual',
        subtotal:120000,total:120000,issue_date:start,due_date:day(5)}],
    payments:[{...own,id:'demo-pay-01',invoice_id:'iv-1',paid_at:created_at,currency:'ARS',amount:250000,
      method:'transfer',reference:'DEMO-014'}],
    contracts:[{...account,id:'contract-1',service:'Soporte del portal',responsible_id:user_id,fee:120000,
      hours_included:6,interval_months:1,starts_on:start,next_on:next,period_no:1,active:true,due_days:10}],
    servicePeriods:[{...own,id:'period-1',contract_id:'contract-1',invoice_id:'iv-2',starts_on:start,ends_on:end}],
    tickets:[{...account,id:'ticket-1',contract_id:'contract-1',subject:'Importación del catálogo',description:'Revisar los códigos nuevos.',
      priority:'normal',target_on:day(2),assigned_to:user_id,status:'working'}],supportMessages:[]
  };
}
