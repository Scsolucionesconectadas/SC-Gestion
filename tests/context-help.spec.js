import {test,expect} from '@playwright/test';

test('aplicaciones, favoritos por empresa y mi día sin accesos pausados',async({page})=>{
  const launch=page.locator('#appOpen'),modal=page.locator('#appLauncher');
  await page.goto('/?sandbox=wine&view=dashboard');
  await launch.click();
  await expect(modal.locator('[data-launch=budgets]')).toHaveCount(0);
  await modal.locator('[data-favorite=stock]').click();
  await modal.locator('[data-start=pins]').click();
  await modal.locator('[data-launch=stock]').click();
  await expect(page.locator('.ops-nav [data-module=stock]')).toHaveAttribute('aria-pressed','true');
  await page.reload();
  await launch.click();
  await modal.locator('[data-start=pins]').click();
  await expect(modal.locator('[data-launch=stock]')).toBeVisible();
  await page.goto('/?sandbox=beauty&view=dashboard');
  await launch.click();
  await modal.locator('[data-start=pins]').click();
  await expect(modal.locator('[data-launch=stock]')).toHaveCount(0);
  await modal.locator('[data-start=today]').click();
  await expect(modal.locator('[data-launch=tasks]')).toBeVisible();
  await modal.locator('[data-start=apps]').click();
  for(const width of [1440,768,390,320]){
    await page.setViewportSize({width,height:750});
    expect(await modal.evaluate(el=>Math.max(document.documentElement.scrollWidth-innerWidth,el.scrollWidth-el.clientWidth))).toBeLessThanOrEqual(1);
  }
  await modal.locator('#appFind').fill('agenda');
  await page.keyboard.press('Enter');
  await expect(page.locator('.ops-nav [data-module=agenda]')).toHaveAttribute('aria-pressed','true');
});

test('tienda de gestión, dependencias, accesos y parámetros por empresa',async({page})=>{
  const form=page.locator('#industryForm');
  const settings='/?sandbox=wine&view=settings&tab=industry';
  await page.goto(settings);
  await form.locator('[data-group=business]').click();
  await expect(form.locator('[value=quotes]')).toBeDisabled();
  await form.locator('[value=crm]').check();
  await form.locator('[value=quotes]').check();
  await expect(form.locator('[value=crm]')).toBeDisabled();
  await form.locator('[value=projects]').check();
  await form.locator('[data-config=clients]').click();
  await form.locator('[name=contact_city]').fill('Concepción');
  await form.locator('[data-config=tasks]').click();
  await form.locator('[name=task_priority]').selectOption('alta');
  await form.locator('[data-find-module]').fill('proyec');
  await expect(form.locator('[data-module-card]')).toHaveCount(1);
  await form.locator('[type=submit]').click();
  await page.reload();
  await expect(page.locator('[data-view=projects]')).toBeVisible();
  await expect(page.locator('[data-view=budgets]')).toBeVisible();
  await page.locator('[data-view=tasks]').click();
  await page.locator('#guideToggle').click();
  await expect(page.locator('#moduleGuide')).toContainText('alta');
  await page.evaluate(()=>window.SC_APP.openAction('task'));
  await expect(page.locator('#actionForm [name=priority]')).toHaveValue('alta');
  await page.goto(settings);
  await form.locator('[data-group=business]').click();
  await expect(form.locator('[name=contact_city]')).toHaveValue('Concepción');
  await form.locator('[value=projects]').uncheck();
  await form.locator('[type=submit]').click();
  await page.goto('/?sandbox=wine&view=projects');
  await expect(page.locator('[data-view=projects]')).toBeHidden();
  await expect(page.locator('#operationsView')).toBeVisible();
  await page.goto('/?sandbox=practice&view=settings&tab=industry');
  await form.locator('[data-group=business]').click();
  await expect(form.locator('[name=contact_city]')).toHaveValue('');
});

test('ayuda de la empresa activa, separada por permisos, usuario y rubro',async({page})=>{
  const errors=[];
  page.on('pageerror',e=>errors.push(e.message));
  await page.goto('/?sandbox=practice&view=operations');
  await page.locator('#guideToggle').click();
  await expect(page.locator('#moduleGuide')).toContainText(/paciente/);
  await page.locator('#helpOpen').click();
  await expect(page.locator('[data-question=agenda]')).toBeVisible();
  await page.locator('[data-question=agenda]').click();
  await expect(page.locator('#helpAnswer')).toContainText('Agenda');
  await expect(page.locator('[data-question=quotes]')).toHaveCount(0);
  await page.keyboard.press('Escape');
  await expect(page.locator('#helpOpen')).toBeFocused();
  await page.goto('/?sandbox=wine&view=operations');
  await page.locator('.ops-nav [data-module=stock]').click();
  await page.locator('#guideToggle').click();
  await expect(page.locator('#moduleGuide')).toContainText('Bodega, cepa y añada');
  await page.evaluate(()=>{
    const app=window.SC_APP,org=app.activeOrganization.id,user=app.currentUser.id;
    app.data.tasks=[{organization_id:org,assigned_to:user,status:'pendiente'},
      {organization_id:'other',assigned_to:user,status:'pendiente'},
      {organization_id:org,assigned_to:'other',status:'pendiente'},
      {organization_id:org,assigned_to:user,status:'completada'}];
  });
  await page.locator('#helpOpen').click();
  await expect(page.locator('[data-question=agenda]')).toHaveCount(0);
  await page.locator('#helpQuery').fill('abcdef');
  await expect(page.locator('#helpTopics')).toContainText('Sin coincidencias');
  await page.locator('#helpQuery').fill('tareas');
  await page.locator('[data-question=tasks]').click();
  await expect(page.locator('#helpAnswer strong')).toHaveText('Resultado · 1');
  for(const width of [1440,768,390,320]){
    await page.setViewportSize({width,height:750});
    expect(await page.evaluate(()=>Math.max(document.documentElement.scrollWidth-innerWidth,
      document.getElementById('helpDialog').scrollWidth-document.getElementById('helpDialog').clientWidth))).toBeLessThanOrEqual(1);
  }
  await page.locator('#helpAnswer button').click();
  await expect(page.locator('#tasksView')).toBeVisible();
  await page.evaluate(()=>{
    window.SC_APP.data.industry.paused_modules.push('tasks');
    window.SC_APP.setView('dashboard');
  });
  await page.locator('#helpOpen').click();
  await expect(page.locator('[data-question=tasks]')).toHaveCount(0);
  await expect(page.locator('#helpAnswer')).toBeEmpty();
  expect(errors).toEqual([]);
});
