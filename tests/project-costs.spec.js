import {test,expect} from '@playwright/test';
import {projectSummary,priceDemo} from '../assets/js/project-costs.js';

test('no mezcla monedas ni muestra margen con costos pendientes de conciliar',()=>{
  const project={organization_id:'A',id:'p',budget:500,currency:'USD'};
  const link={organization_id:'A',project_id:'p',currency:'USD'};
  const entries=[{...link,id:1,review_state:'approved'},{...link,id:2,review_state:'returned'}];
  const costs=[{...link,entry_id:1,amount:25.32}];
  const expenses=[{...link,amount:99.99},{...link,voided:true,amount:10},{...link,amount:100,organization_id:'B'}];
  expect(projectSummary(project,entries,costs,expenses).margin).toBe(37469);
  expect(projectSummary(project,entries,[],expenses).margin).toBeNull();
  expect(projectSummary({...project,budget:null},entries,costs,expenses).margin).toBeNull();
  expenses.push({...link,currency:'ARS',amount:20});
  expect(projectSummary(project,entries,costs,expenses)).toMatchObject({margin:null,other:1,spending:9999});
});
test('en demo toma la tarifa de la fecha de trabajo y nunca revaloriza el mismo parte',()=>{
  const rate={organization_id:'A',user_id:'u',currency:'ARS',valid_from:'2026-03-01',hourly_cost:300.01};
  const data={
    projects:[{organization_id:'A',id:'p',currency:'ARS'}],
    projectTimeEntries:[{id:'e',user_id:'u',review_state:'approved',organization_id:'A',project_id:'p',work_date:'2026-03-15',hours:0.5}],
    project_hour_rates:[{...rate,valid_from:'2026-04-01',hourly_cost:500},{...rate,currency:'USD'},rate]
  };
  priceDemo(data,'A');
  expect(data.project_time_costs[0].amount).toBe(150.01);
  data.project_hour_rates.push({...rate,valid_from:'2026-03-13',hourly_cost:400});
  priceDemo(data,'A');
  expect(data.project_time_costs).toHaveLength(1);
  expect(data.project_time_costs[0].amount).toBe(150.01);
});
