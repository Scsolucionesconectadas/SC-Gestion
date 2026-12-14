import {expect,test} from '@playwright/test';
import {canConfigureStaff} from '../assets/js/people.js';
import {loadPortraits,savePortrait,removePortrait} from '../assets/js/employee-photos.js';

test('jornadas, cambios de departamento y ausencias que cruzan de mes',async({page})=>{
  await page.goto('/?sandbox=wine&view=employees');
  const root=page.locator('#employeesView'),dlg=root.locator('dialog');
  const field=name=>dlg.locator('[name='+name+']');
  const size=async()=>{
    for(const width of [1280,820,375,320]){
      await page.setViewportSize({width,height:720});
      expect(await dlg.evaluate(el=>el.scrollWidth-el.clientWidth)).toBeLessThanOrEqual(1);
    }
    await page.setViewportSize({width:1280,height:800});
  };
  for(const [kind,label] of [['department','Desarrollo'],['schedule','Jornada reducida']]){
    await root.locator('[data-catalog]').click();
    await field('kind').selectOption(kind);
    await field('label').fill(label);
    if(kind==='schedule'){
      await size();
      await field('end_time').fill('08:00');
      await dlg.locator('[type=submit]').click();
      await expect(dlg.locator('[role=alert]')).toContainText('posterior');
      await field('end_time').fill('13:00');
      await field('weekdays').nth(4).uncheck();
    }
    await dlg.locator('[type=submit]').click();
    await expect(dlg).toBeHidden();
  }
  await root.locator('[data-edit]').click();
  await expect(dlg.locator('#staffAreas option[value=Desarrollo]')).toHaveCount(1);
  await field('department').fill('Desarrollo');
  await field('schedule_id').selectOption({label:'Jornada reducida'});
  await dlg.locator('[type=submit]').click();
  await expect(root.locator('.staff-detail')).toContainText('Lun Mar Mié Jue · 09:00 a 13:00');
  await root.locator('[data-records]').click();
  await dlg.locator('[data-history] summary').click();
  await expect(dlg.locator('[data-history]')).toContainText('Jornada reducida');
  await expect(dlg.locator('[data-history]')).toContainText('Desarrollo');
  await dlg.getByText('Registrar asistencia o ausencia',{exact:true}).click();
  const day=dlg.locator('[data-day]');
  await day.locator('[name=kind]').selectOption('vacation');
  await day.locator('[name=starts_on]').fill('2027-01-30');
  await day.locator('[name=ends_on]').fill('2027-02-02');
  await day.locator('[type=submit]').click();
  await expect(dlg).toContainText('Vacaciones · Pendiente');
  await dlg.locator('[data-close-file]').click();
  await root.locator('[data-absences]').click();
  await field('month').fill('2027-02');
  await field('area').selectOption({label:'Desarrollo'});
  await expect(dlg.locator('.staff-month button:enabled')).toHaveCount(2);
  await size();
  await dlg.locator('.staff-month button:enabled').first().click();
  await dlg.locator('[data-file-index]').click();
  page.once('dialog',d=>d.accept());
  await dlg.locator('[data-choice=rejected]').click();
  await expect(dlg).toContainText('Vacaciones · Rechazado');
  await dlg.locator('[data-close-file]').click();
  await root.locator('[data-absences]').click();
  await field('month').fill('2027-02');
  await expect(dlg).toContainText('Sin ausencias');
});

test('coberturas por empresa, cambio de reemplazo y calendario filtrado',async({page})=>{
  await page.goto('/?sandbox=wine&view=settings&tab=staff');
  await page.locator('.staff-settings [data-policy]').check();
  await expect(page.locator('#toast')).toContainText('Regla de aprobación guardada');
  await page.locator('[data-view=employees]').click();
  const root=page.locator('#employeesView'),dialog=root.locator('dialog');
  const field=name=>dialog.locator('[data-day] [name='+name+']');
  await root.locator('[data-fold]').click();
  await expect(root.locator('[data-fold]')).toContainText('Expandir');
  await root.locator('[data-fold]').click();
  await root.locator('[data-access]').selectOption('none');
  await root.locator('[data-reset]').click();
  const ids=await root.locator('[data-person]').evaluateAll(els=>els.map(el=>el.dataset.person));
  const request=async(index,replacement)=>{
    await root.locator('[data-person]').nth(index).click();
    await root.locator('[data-records]').click();
    await dialog.getByText('Registrar asistencia o ausencia',{exact:true}).click();
    await expect(field('replacement_id')).toBeHidden();
    await field('kind').selectOption('leave');
    await field('starts_on').fill('2090-03-30');
    await field('ends_on').fill('2090-04-02');
    await field('replacement_id').selectOption(replacement);
    await dialog.locator('[data-day] [type=submit]').click();
  };
  await request(0,ids[1]);
  page.on('dialog',d=>d.accept());
  await dialog.locator('.staff-items select').selectOption('');
  await dialog.locator('[data-choice=approved]').click();
  await expect(dialog.locator('[role=alert]')).toContainText('Elegí un reemplazo');
  await dialog.locator('.staff-items select').selectOption(ids[1]);
  await dialog.locator('[data-choice=approved]').click();
  await expect(dialog).toContainText('Licencia · Aprobado');
  await dialog.locator('.staff-items select').selectOption(ids[2]);
  await dialog.locator('[data-choice=coverage]').click();
  await expect(dialog.locator('.staff-items select')).toHaveValue(ids[2]);
  await dialog.locator('[data-close-file]').click();
  await request(2,'');
  await expect(dialog.locator('[role=alert]')).toContainText('cobertura');
  await dialog.locator('[data-close-file]').click();
  await root.locator('[data-absences]').click();
  await dialog.locator('[name=month]').fill('2090-04');
  await dialog.locator('[name=coverage]').selectOption('no');
  await expect(dialog).toContainText('Sin ausencias');
  await dialog.locator('[name=coverage]').selectOption('yes');
  await expect(dialog.locator('.staff-coverage')).toContainText('Cubre');
  for(const width of [1440,768,390,320]){
    await page.setViewportSize({width,height:730});
    expect(await dialog.evaluate(el=>el.scrollWidth-el.clientWidth)).toBeLessThanOrEqual(1);
  }
});

test('el catálogo requiere un administrador activo con lectura y edición de empleados',()=>{
  const app={currentMembership:{role:'owner',active:true},currentProfile:{active:true},hasPermission:()=>true};
  expect(canConfigureStaff(app)).toBe(true);
  app.currentMembership.role='commercial';
  expect(canConfigureStaff(app)).toBe(false);
  app.currentMembership.role='admin';
  expect(canConfigureStaff(app)).toBe(true);
  app.hasPermission=code=>code==='employees.view';
  expect(canConfigureStaff(app)).toBe(false);
  app.hasPermission=()=>true;
  app.currentMembership.active=false;
  expect(canConfigureStaff(app)).toBe(false);
});

test('la foto se sube al espacio de la empresa y solo se firman rutas válidas propias',async()=>{
  const org=crypto.randomUUID(),other=crypto.randomUUID(),operations=[];
  const store={
    upload:async(path,bytes,options)=>{operations.push(['upload',path,bytes.length,options]);return {}},
    createSignedUrls:async(paths,ttl)=>{
      operations.push(['sign',paths,ttl]);
      return {data:paths.map(path=>({path,signedUrl:'https://example.invalid/signed'}))};
    },
    remove:async paths=>{operations.push(['remove',paths]);return {}}
  };
  const app={mode:'supabase',activeOrganization:{id:org},hasPermission:()=>true,
    supabase:{storage:{from:bucket=>{expect(bucket).toBe('staff-portraits');return store}}}};
  const path=await savePortrait(app,org,'data:image/jpeg;base64,AA==');
  const otherPath=other+'/'+crypto.randomUUID()+'.jpg';
  const photos=await loadPortraits(app,org,[{id:'a',photo_path:path},{id:'b',photo_path:otherPath},{id:'c',photo_path:org+'/../bad.jpg'}]);
  expect([...photos.keys()]).toEqual(['a']);
  await removePortrait(app,org,otherPath);
  await removePortrait(app,org,path);
  expect(operations).toEqual([['upload',path,1,{contentType:'image/jpeg',upsert:false}],['sign',[path],1800],['remove',[path]]]);
  await expect(savePortrait(app,other,'data:image/jpeg;base64,AA==')).rejects.toThrow('access');
});

test('configura puestos y cargos, conserva fichas y separa la foto del acceso',async({page})=>{
  const errors=[];
  page.on('pageerror',e=>errors.push(e.message));
  await page.goto('/?sandbox=wine&view=settings&tab=staff');
  const settings=page.locator('.staff-settings'),form=settings.locator('dialog');
  const create=async(kind,label)=>{
    await settings.locator('[data-group='+kind+']').click();
    await settings.locator('[data-add]').click();
    await form.locator('[name=label]').fill(label);
    await form.locator('[name=description]').fill('Coordinar pedidos');
    await form.locator('[type=submit]').click();
    await expect(settings.locator('[data-item]').filter({hasText:label})).toBeVisible();
  };
  await create('position','Operaciones');
  await create('title','Supervisor');
  await settings.locator('[data-item]').filter({hasText:'Supervisor'}).locator('[data-change]').click();
  await form.locator('[name=label]').fill('Supervisión');
  await form.locator('[type=submit]').click();
  await expect(settings.locator('[data-item]').filter({hasText:'Supervisión'})).toBeVisible();
  await page.locator('[data-view=employees]').click();
  const root=page.locator('#employeesView'),detail=root.locator('.staff-detail'),dlg=root.locator('dialog');
  await root.locator('[data-create]').click();
  await dlg.locator('[name=profile_id]').selectOption('trial-user');
  await expect(dlg.locator('[name=full_name]')).toHaveValue('Alex Demo');
  await dlg.locator('[name=department]').fill('Ventas');
  await dlg.locator('[name=title_id]').selectOption({label:'Supervisión'});
  await dlg.locator('[name=position_id]').selectOption({label:'Operaciones'});
  await expect(dlg.locator('[name=job_title]')).toHaveValue('Operaciones');
  const photo=dlg.locator('[data-photo]');
  await photo.setInputFiles({name:'test.png',mimeType:'image/png',buffer:Buffer.from('invalid')});
  await expect(dlg.locator('[data-image-error]')).toContainText('Usá una imagen');
  const buffer=await page.evaluate(()=>document.createElement('canvas').toDataURL().split(',')[1]);
  await photo.setInputFiles({name:'test.png',mimeType:'image/png',buffer:Buffer.from(buffer,'base64')});
  await expect(dlg.locator('[data-preview] img')).toHaveAttribute('src',/^data:image\/jpeg/);
  for(const width of [1440,820,375,320]){
    await page.setViewportSize({width,height:720});
    expect(await dlg.evaluate(el=>el.scrollWidth-el.clientWidth)).toBeLessThanOrEqual(1);
  }
  await page.setViewportSize({width:1280,height:800});
  await dlg.locator('[type=submit]').click();
  await expect(detail).toContainText('@prueba');
  await expect(detail).toContainText('Supervisión');
  await expect(detail.locator('img')).toHaveCount(1);
  await root.locator('[data-create]').click();
  await expect(dlg.locator('[name=profile_id] option[value=trial-user]')).toHaveCount(0);
  await page.keyboard.press('Escape');
  await page.goto('/?sandbox=wine&view=settings&tab=staff');
  await settings.locator('[data-group=title]').click();
  page.once('dialog',d=>d.accept());
  const title=settings.locator('[data-item]').filter({hasText:'Supervisión'});
  await title.locator('[data-toggle]').click();
  await expect(title).toContainText('Archivado');
  await page.locator('[data-view=employees]').click();
  await root.locator('[type=search]').fill('prueba');
  await expect(detail.locator('img')).toHaveCount(1);
  await detail.locator('[data-edit]').click();
  await expect(dlg.locator('[name=title_id] option:checked')).toContainText('Archivado');
  await dlg.locator('[data-remove-photo]').click();
  await dlg.locator('[type=submit]').click();
  await expect(detail.locator('img')).toHaveCount(0);
  page.once('dialog',d=>d.accept());
  await detail.locator('[data-unlink]').click();
  await expect(detail).toContainText('Sin vincular');
  await root.locator('[data-create]').click();
  await expect(dlg.locator('[name=profile_id] option[value=trial-user]')).toHaveCount(1);
  await expect(dlg.locator('[name=title_id] option').filter({hasText:'Supervisión'})).toHaveCount(0);
  await page.keyboard.press('Escape');
  await page.locator('[data-view=settings]').click();
  await settings.locator('[data-group=title]').click();
  await title.getByRole('button',{name:'Reactivar'}).click();
  await expect(title.getByRole('button',{name:'Archivar'})).toBeVisible();
  await page.goto('/?sandbox=practice&view=settings&tab=staff');
  await settings.locator('[data-group=title]').click();
  await expect(settings).not.toContainText('Supervisión');
  expect(errors).toEqual([]);
});

test('catálogo, asignación, legajo privado, asistencia y vacaciones por empresa',async({page})=>{
  const errors=[];
  page.on('pageerror',e=>errors.push(e.message));
  await page.goto('/?sandbox=wine&view=employees');
  const root=page.locator('#employeesView'),dlg=root.locator('dialog'),detail=root.locator('.staff-detail');
  const catalog=async(kind,label)=>{
    await root.locator('[data-catalog]').click();
    await dlg.locator('[name=kind]').selectOption(kind);
    await dlg.locator('[name=label]').fill(label);
    await dlg.locator('[name=description]').fill('Seguimiento de propuestas');
    await dlg.locator('[type=submit]').click();
    await expect(dlg).toBeHidden();
  };
  await catalog('position','Gerencia comercial');
  await catalog('branch','Oficina Norte');
  await catalog('cost_center','Centro A');
  await detail.locator('[data-edit]').click();
  await dlg.locator('[data-template]').selectOption({label:'Gerencia comercial'});
  await expect(dlg.locator('[name=job_description]')).toHaveValue('Seguimiento de propuestas');
  await dlg.locator('[name=branch_id]').selectOption({label:'Oficina Norte'});
  await dlg.locator('[name=cost_center_id]').selectOption({label:'Centro A'});
  await dlg.locator('[type=submit]').click();
  await expect(detail).toContainText('Centro A');
  await root.locator('[data-branch]').selectOption({label:'Oficina Norte'});
  await expect(root.locator('.staff-person')).toHaveCount(1);
  await detail.locator('[data-records]').click();
  const contract=dlg.locator('[data-file]'),day=dlg.locator('[data-day]');
  await contract.locator('[name=file_number]').fill('L-10');
  await contract.locator('[name=starts_on]').fill('2025-01-01');
  await contract.locator('[type=submit]').click();
  await expect(dlg).toContainText('L-10');
  const addDay=async(kind,date)=>{
    if(!await day.isVisible())await dlg.getByText('Registrar asistencia o ausencia',{exact:true}).click();
    await day.locator('[name=kind]').selectOption(kind);
    await day.locator('[name=starts_on]').fill(date);
    if(kind!=='attendance')await day.locator('[name=ends_on]').fill(date);
    await day.locator('[type=submit]').click();
  };
  await addDay('attendance','2025-03-10');
  await expect(dlg).toContainText('Asistencia · Aprobado');
  await addDay('vacation','2025-03-10');
  await expect(dlg.locator('[role=alert]')).toContainText('superponen');
  await addDay('vacation','2025-03-11');
  await expect(dlg).toContainText('Vacaciones · Pendiente');
  page.once('dialog',d=>d.accept());
  await dlg.locator('[data-choice=approved]').click();
  await expect(dlg).toContainText('Vacaciones · Aprobado');
  await expect(dlg.locator('[data-choice]')).toHaveCount(0);
  await page.reload();
  await expect(detail).toContainText('Gerencia comercial');
  await detail.locator('[data-records]').click();
  await expect(dlg).toContainText('L-10');
  await dlg.getByText('Legajo y contrato',{exact:false}).click();
  for(const width of [1440,768,375,320]){
    await page.setViewportSize({width,height:740});
    expect(await dlg.evaluate(d=>d.scrollWidth-d.clientWidth)).toBeLessThanOrEqual(1);
    expect(await page.evaluate(()=>document.documentElement.scrollWidth-innerWidth)).toBeLessThanOrEqual(1);
  }
  await page.goto('/?sandbox=beauty&view=employees');
  await detail.locator('[data-records]').click();
  await expect(dlg).toContainText('Todavía no hay registros');
  await expect(dlg).not.toContainText('L-10');
  expect(errors).toEqual([]);
});
