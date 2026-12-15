import {test,expect} from '@playwright/test';

test('el directorio separa la revisión del legajo y permite revocar el archivo',async({page})=>{
  await page.goto('/?sandbox=wine&view=settings&tab=service');
  const prefs=page.locator('#serviceRules');
  await prefs.locator('[name=keepMonths]').selectOption('12');
  await prefs.locator('[name=reviewFiles]').check();
  await prefs.locator('[type=submit]').click();
  await page.reload();
  await expect(prefs.locator('[name=reviewFiles]')).toBeChecked();
  await page.locator('[data-view=employees]').click();
  await page.locator('[data-staff-log]').click();
  const dlg=page.locator('.record-dialog');
  await dlg.locator('textarea').fill('Alta del equipo');
  await dlg.locator('[type=file]').setInputFiles({name:'curso.pdf',mimeType:'application/pdf',buffer:Buffer.from('%PDF-1.4\n%%EOF')});
  await expect(dlg.locator('[data-file-options]')).toContainText('12 meses');
  await dlg.locator('[value=certificate]').check();
  for(const width of [320,390,768,1300]){
    await page.setViewportSize({width,height:680});
    expect(await dlg.locator('.work-body').evaluate(el=>el.scrollWidth-el.clientWidth)).toBeLessThanOrEqual(1);
  }
  await dlg.locator('[type=submit]').click();
  await expect(dlg.locator('.record-review')).toContainText('Revisión pendiente');
  await expect(dlg.locator('[data-decision=approved]')).toHaveCount(0);
  await dlg.getByRole('button',{name:'Cerrar',exact:true}).click();
  const queue=page.locator('#employeesView .record-queue');
  await queue.locator('summary').click();
  await queue.locator('[data-entry]').click();
  await expect(dlg.locator('#recordName')).not.toBeEmpty();
  const download=page.waitForEvent('download');
  await dlg.locator('[data-proof]').click();
  expect((await download).suggestedFilename()).toBe('curso.pdf');
  page.once('dialog',d=>d.accept());
  await dlg.locator('[data-decision=revoke]').click();
  await expect(dlg.locator('.record-review')).toContainText('Descarga revocada');
  await expect(dlg.locator('[data-proof]')).toHaveCount(0);
  await dlg.getByRole('button',{name:'Cerrar',exact:true}).click();
  await expect(queue).toContainText('No hay archivos pendientes');
});

test('abono, comprobante, pago y gasto conservan expedientes independientes',async({page})=>{
  await page.goto('/?sandbox=services&view=billing');
  const dlg=page.locator('.record-dialog');
  const check=async(selector,text)=>{
    await page.locator(selector).first().click();
    await expect(dlg.locator('[data-timeline]')).toContainText('Todavía');
    await dlg.locator('textarea').fill(text);
    await dlg.locator('[type=submit]').click();
    await expect(dlg.locator('.work-event')).toContainText(text);
    await dlg.getByRole('button',{name:'Cerrar',exact:true}).click();
    await expect(dlg).toHaveCount(0);
  };
  await page.click('#contracts [data-open]');
  await check('[data-contract-log]','Alcance de soporte');
  await page.click('#contractEditor [data-close]');
  await check('#invoiceRows [data-invoice-log]','Entrega de la factura');
  await check('[data-expense-log]','Factura de proveedor');
  await page.click('#invoiceRows [data-history-invoice]');
  await check('[data-payment-log]','Transferencia parcial');
});
