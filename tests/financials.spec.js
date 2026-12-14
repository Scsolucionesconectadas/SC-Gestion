import {test,expect} from '@playwright/test';
import {readFile} from 'node:fs/promises';
import {acceptedVersion,invoiceBalances,projectLedger,paymentHistory,supportBalance} from '../assets/js/financials.js';

test('separa empresas, monedas, documentos y costos con créditos',()=>{
  const p={id:'p',organization_id:'a',currency:'ARS',budget:100};
  const link={organization_id:'a',project_id:'p',currency:'ARS'};
  const bills=['invoice','credit_note','quote','receipt','debit_note'].map((document_type,i)=>
    ({...link,id:document_type,total:[100.39,3,250,100,20][i],status:'issued',document_type}));
  bills.push({...bills[0],id:'usd',currency:'USD',total:5},{...bills[0],id:'draft',status:'draft'});
  const payment={...link,id:'p1',invoice_id:'invoice',amount:40.19,created_at:'2026-10-10'};
  const paid=[{...payment,organization_id:'b'},payment,{...payment,currency:'USD'}];
  expect(invoiceBalances(bills,paid).map(i=>i.balance)).toEqual([60.20,0,0,0,20,5,0]);
  expect(paymentHistory(bills[0],paid)).toMatchObject([{remaining:60.2}]);
  const costs=[{...link,amount:55,credited_amount:5},{...link,amount:80,voided:true}];
  const summary=projectLedger(p,[],[],costs,bills,paid);
  expect(summary.rows).toMatchObject([{billed:11739,credits:300,paid:4019,due:8020,expenses:5000},{currency:'USD',billed:500,due:500}]);
  expect(summary.margin).toBe(5000);
  expect(supportBalance({hours_included:2,used_hours:2.01})).toMatchObject({available:0,excess:.01,warning:true});
  expect(supportBalance({hours_included:0,used_hours:0})).toMatchObject({percent:null,warning:false});
});

test('fija el costo de la versión aceptada del servidor y no usa la revisada',()=>{
  const p={id:'p',organization_id:'a',currency:'ARS'};
  const data={proposals:[{...p,id:'q',converted_project_id:'p',status:'aceptada',version:2,amount:200}],
    proposalVersions:[{organization_id:'a',proposal_id:'q',version:1,
      snapshot:{proposal:{currency:'ARS'},totals:{total:112.50,cost:40.15}}}]};
  const milestones=[{organization_id:'a',project_id:'p',source_proposal_id:'q',source_version:1}];
  expect(acceptedVersion(p,data,milestones)).toMatchObject({amount:11250,plannedCost:4015,version:1});
  data.proposalVersions[0].organization_id='other';
  expect(acceptedVersion(p,data,milestones)).toBeNull();
});

test('aplica alertas por empresa y no crea comprobantes al modificar umbrales',async({page})=>{
  const settings='/?sandbox=services&view=settings&tab=industry';
  const form=page.locator('#industryForm');
  await page.goto(settings);
  await form.getByRole('button',{name:'Gestión',exact:true}).click();
  for(const [module,field,value] of [['projects','margin_goal','65'],['billing','renewal_notice','40'],['support','usage_notice','95']]){
    await form.locator('[data-config='+module+']').click();
    await form.locator('[name='+field+']').fill(value);
  }
  await form.locator('[type=submit]').click();
  await page.goto('/?sandbox=services&view=projects');
  await page.locator('[data-performance-open]').click();
  await expect(page.locator('.fin-banner')).toContainText('Por debajo del objetivo');
  await page.keyboard.press('Escape');
  await page.locator('[data-view=billing]').click();
  await expect(page.locator('#contracts')).toContainText('Próximo a renovar');
  await expect(page.locator('#invoiceRows tr')).toHaveCount(2);
  await page.locator('#contracts [data-open]').click();
  await expect(page.locator('.fin-usage')).toHaveAttribute('data-alert','false');
  await page.goto('/?sandbox=wine&view=settings&tab=industry');
  await form.getByRole('button',{name:'Gestión',exact:true}).click();
  await form.locator('[data-config=billing]').click();
  await expect(form.locator('[name=renewal_notice]')).toHaveValue('7');
});

test('servicios muestra costos por tarifa, consumo y saldo tras cada cobro',async({page})=>{
  const errors=[];
  page.on('pageerror',e=>errors.push(e.message));
  const url='/?sandbox=services&view=projects';
  await page.goto(url);
  await page.locator('[data-performance-open]').click();
  const report=page.locator('[data-performance]');
  await expect(report).toContainText('PRE-014');
  await expect(report).toContainText('600.000');
  await expect(report).toContainText('270.000');
  await expect(report).toContainText('70 %');
  await expect(report).toContainText('33,33 %');
  await expect(report.locator('.fin-banner')).toContainText('52,63 %');
  await expect(report.locator('.fin-people')).toContainText('10.000');
  await expect(report.locator('.fin-people')).toContainText('12.000');
  await expect(report.locator('[data-ledger=ARS]')).toContainText('320.000');
  const noOverflow=async element=>expect(await element.evaluate(el=>el.scrollWidth-el.clientWidth)).toBeLessThanOrEqual(1);
  for(const width of [320,390,768,1440]){
    await page.setViewportSize({width,height:750});
    await noOverflow(page.locator('#actionModal .modal'));
    await noOverflow(report);
    await noOverflow(page.locator('html'));
  }
  await page.keyboard.press('Escape');
  await page.locator('[data-view=billing]').click();
  await page.locator('#contracts [data-open]').click();
  await expect(page.locator('.fin-usage')).toContainText('5 h de 6 h');
  await expect(page.locator('.fin-usage')).toContainText('Consumo elevado');
  await page.locator('#contractEditor [data-close]').click();
  const invoice=page.locator('#invoiceRows tr').filter({hasText:'INT-014'});
  await invoice.locator('[data-payment]').click();
  const form=page.locator('#actionForm');
  await form.locator('[name=amount]').fill('50000');
  await expect(form.locator('output')).toContainText('150.000');
  await form.locator('[name=reference]').fill('demo-014');
  await form.locator('.btn-primary').click();
  await expect(form).toBeVisible();
  await form.locator('[name=reference]').fill('PRUEBA-002');
  await form.locator('.btn-primary').click();
  await expect(invoice).toContainText('150.000');
  await invoice.locator('[data-history-invoice]').click();
  const history=page.locator('.fin-history');
  await expect(history.locator('article')).toHaveCount(2);
  await expect(history.locator('article').first()).toContainText('200.000');
  await expect(history.locator('article').last()).toContainText('150.000');
  await page.setViewportSize({width:320,height:700});
  await noOverflow(history);
  const download=page.waitForEvent('download');
  await history.locator('[data-receipt]').last().click();
  const pdf=await download;
  expect(pdf.suggestedFilename()).toMatch(/^RC-.+\.pdf$/);
  expect((await readFile(await pdf.path())).subarray(0,5).toString()).toBe('%PDF-');
  await page.goto(url);
  await page.locator('[data-performance-open]').click();
  await expect(report.locator('[data-ledger=ARS]')).toContainText('270.000');
  await expect(report.locator('[data-ledger=ARS]')).toContainText('300.000');
  expect(errors).toEqual([]);
});
