import {test,expect} from '@playwright/test';

async function sample(page){
  await page.route(url => url.pathname === '/assets/js/config.js',r=>r.fulfill({contentType:'application/javascript',body:'window.SC_CONFIG={};'}));
  await page.goto('/');
  await page.locator('#demoLoginBtn').click();
  await page.locator('[data-view=tasks]').click();
  await page.locator('[data-task-open]').first().click();
}

test('ficha compartida conserva borrador, busca responsable y menciona por teclado',async({page})=>{
  await sample(page);
  const text=page.locator('#taskCommentForm textarea');
  await text.fill('Revisá esta entrega');
  await page.locator('.task-edit summary').first().click();
  const edit=page.locator('#taskEditForm');
  await edit.locator('[name=description]').fill('La entrega está lista para probar.');
  await edit.locator('summary').click();
  await edit.getByRole('searchbox').fill('Oriana');
  await expect(edit.locator('.choice-items button:visible')).toHaveCount(1);
  await edit.getByRole('searchbox').fill('oroj');
  await page.keyboard.press('Enter');
  await expect(edit.locator('summary')).toContainText('Oriana');
  await edit.getByRole('button',{name:'Urgente'}).click();
  await edit.getByRole('button',{name:'Guardar tarea'}).click();
  await expect(page.locator('.task-detail-grid')).toContainText('urgente');
  await expect(text).toHaveValue('Revisá esta entrega');
  await page.getByRole('button',{name:'@ Mencionar'}).click();
  await page.keyboard.type('arey');
  await expect(page.locator('.mention-results')).toContainText('@areyes');
  await page.keyboard.press('Enter');
  await text.pressSequentially(' y @areyes.');
  await page.locator('#taskCommentForm [type=submit]').click();
  await expect(page.locator('.comment-list')).toContainText('Revisá esta entrega');
  expect(await page.evaluate(()=>SC_APP.data.taskComments.at(-1).mentions.length)).toBe(1);
  await expect(text).toHaveValue('');
});

test('proyecto comparte imágenes con tareas y desvincula sin eliminar el original',async({page})=>{
  await page.goto('/?sandbox=services&view=projects');
  await page.locator('[data-enter-project]').first().click();
  const root=page.locator('#projectSpace');
  await root.locator('[data-add-project-task]').click();
  await page.locator('#actionForm [name=title]').fill('Material de entrega');
  await page.locator('#actionForm .btn-primary').click();
  await root.locator('nav [data-section=tasks]').click();
  await root.locator('[data-task-open]').click();
  const files=page.locator('.task-files'),input=files.locator('input[type=file]');
  await input.setInputFiles({name:'prueba.png',mimeType:'image/png',buffer:Buffer.from('no es una imagen')});
  await expect(files.locator('[role=status]')).toContainText('Revisá el formato');
  const data=await page.evaluate(()=>document.createElement('canvas').toDataURL().split(',')[1]);
  await input.setInputFiles({name:'evidencia.png',mimeType:'image/png',buffer:Buffer.from(data,'base64')});
  await expect(files.locator('.attached-file')).toHaveCount(1);
  await page.goto('/?sandbox=services&view=tasks');
  await page.locator('[data-task-open]').first().click();
  await files.locator('[data-read]').click();
  await expect(files.locator('img')).toBeVisible();
  page.once('dialog',dialog=>dialog.accept());
  await files.locator('[data-unlink]').click();
  await expect(files.locator('.attached-file')).toHaveCount(0);
  await files.locator('[data-library]').click();
  await files.getByRole('searchbox').fill('evidencia');
  await files.locator('[data-link]').click();
  await expect(files.locator('.attached-file')).toHaveCount(1);
  expect(await page.evaluate(()=>SC_APP.data.documents.filter(d=>d.title==='evidencia.png').length)).toBe(1);
});

test('empresa debajo del usuario y último botón alcanzable sin desplazamiento sobrante',async({page})=>{
  await sample(page);
  await expect(page.locator('.sync-card')).toBeHidden();
  await page.locator('.task-edit summary').first().click();
  for(const width of [320,390,768,841,955,960,1024,1366]){
    await page.setViewportSize({width,height:640});
    const result=await page.evaluate(()=>{
      const el=q=>document.querySelector(q);
      const body=el('#actionBody');
      body.scrollTop=body.scrollHeight;
      return {
        fits:['html','.topbar','.top-left','.top-actions','#actionBody'].every(q=>el(q).scrollWidth<=el(q).clientWidth+1),
        below:el('#organizationSelect').getBoundingClientRect().top>=el('#userPill').getBoundingClientRect().bottom,
        end:body.getBoundingClientRect().bottom-el('#taskCommentForm [type=submit]').getBoundingClientRect().bottom
      };
    });
    expect(result.fits,String(width)).toBe(true);
    expect(result.below).toBe(true);
    expect(result.end).toBeGreaterThanOrEqual(-1);
    expect(result.end).toBeLessThan(90);
  }
});

test('fondo y color secundario persisten solo para la empresa elegida',async({page})=>{
  await page.goto('/?sandbox=services&view=settings');
  const form=page.locator('#companySettingsForm');
  await form.locator('[name=secondary]').fill('#04775f');
  await form.locator('[value=blend]').check();
  await form.locator('[type=submit]').click();
  await page.reload();
  await expect(form.locator('[name=secondary]')).toHaveValue('#04775f');
  await expect(page.locator('html')).toHaveAttribute('data-surface','blend');
  await page.goto('/?sandbox=wine&view=settings');
  await expect(page.locator('html')).toHaveAttribute('data-surface','classic');
});
