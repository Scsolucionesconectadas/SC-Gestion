import {test,expect} from '@playwright/test';

test('la grilla es opcional y respeta los enlaces a un módulo',async({page})=>{
  await page.goto('/?sandbox=services');
  await page.locator('#appOpen').click();
  await page.locator('#gridHome').check();
  await page.goto('/?sandbox=services&view=projects');
  await expect(page.locator('#projectsView')).toBeVisible();
  await expect(page.locator('#appLauncher')).not.toBeVisible();
  await page.goto('/?sandbox=services');
  await expect(page.locator('#appLauncher')).toBeVisible();
  await page.locator('[data-launch=projects]').click();
  await expect(page.locator('#projectsView')).toBeVisible();
});

test('proyecto navegable, tarea vinculada, historial y acceso directo',async({page})=>{
  await page.goto('/?sandbox=services&view=projects');
  await page.locator('[data-enter-project]').first().click();
  const root=page.locator('#projectSpace');
  const id=await root.getAttribute('data-id');
  await root.locator('[data-add-project-task]').click();
  await expect(page.locator('#actionForm [name=project_id]')).toHaveValue(id);
  await page.locator('#actionForm [name=title]').fill('Revisar la entrega');
  await page.locator('#actionForm .btn-primary').click();
  await root.locator('nav [data-section=tasks]').click();
  await expect(root.locator('[data-task-open]')).toHaveText('Revisar la entrega');
  await root.locator('[data-task-toggle]').click();
  await expect(root.locator('[data-task-toggle]')).toHaveText('Reabrir');
  await root.locator('nav [data-section=history]').click();
  await expect(root).toContainText('Tarea completada');
  await page.reload();
  await expect(root).toContainText('Revisar la entrega');
  await page.goBack();
  await expect(root.locator('.ps-board')).toBeVisible();
  await root.locator('nav [data-section=tracking]').click();
  await expect(root).toContainText('Hitos y horas');
  await page.setViewportSize({width:360,height:780});
  expect(await page.evaluate(()=>document.documentElement.scrollWidth)).toBeLessThanOrEqual(360);
  await page.evaluate(()=>{SC_APP.data.industry.paused_modules.push('projects');SC_APP.setView('projects')});
  await expect(root).toBeHidden();
  await expect(root).toBeEmpty();
});

test('marca aislada por empresa, persistencia, logo y menú adaptable',async({page})=>{
  await page.goto('/?sandbox=services&view=settings');
  const form=page.locator('#companySettingsForm');
  await form.locator('[name=brand_color]').fill('#efedf0');
  const data=await page.evaluate(()=>{const c=document.createElement('canvas');c.width=c.height=32;c.getContext('2d').fillRect(0,0,10,10);return c.toDataURL().split(',')[1]});
  await form.locator('input[type=file]').setInputFiles({name:'logo.png',mimeType:'image/png',buffer:Buffer.from(data,'base64')});
  await expect(form.locator('.brand-sample img')).toBeVisible();
  await form.locator('[type=submit]').click();
  await expect(page.locator('.side-logo-box img')).toBeVisible();
  await page.reload();
  await page.locator('#appOpen').click();
  await expect(page.locator('[data-brand-mark] img')).toBeVisible();
  await expect(page.locator('#appLauncher .module-sign').first()).toBeVisible();
  for(const width of [320,390,768,1366]){
    await page.setViewportSize({width,height:800});
    expect(await page.locator('#appLauncher').evaluate(el=>el.scrollWidth-el.clientWidth)).toBeLessThanOrEqual(1);
  }
  await page.goto('/?sandbox=wine&view=dashboard');
  await page.locator('#appOpen').click();
  await expect(page.locator('[data-brand-mark] img')).toHaveCount(0);
});
