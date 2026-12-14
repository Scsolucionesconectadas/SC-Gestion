import {test,expect} from '@playwright/test';
import {navigationPreferences} from '../assets/js/navigation-preferences.js';

test('inicio por empresa, enlaces directos y preferencias para apps permitidas',async({page})=>{
  const errors=[];
  page.on('pageerror',e=>errors.push(e.message));
  await page.goto('/?sandbox=wine&view=dashboard');
  await page.click('#appOpen');
  const choice=page.locator('#appHome');
  await expect(choice.locator('[value=budgets]')).toHaveCount(0);
  await choice.selectOption('employees');
  await expect(page.locator('#appSaved')).toContainText('este navegador');
  await page.goto('/?sandbox=wine');
  await expect(page.locator('#employeesView [data-person]')).toHaveCount(4);
  await page.goto('/?sandbox=wine&view=tasks');
  await expect(page.locator('#tasksView')).toBeVisible();
  await page.goto('/?sandbox=beauty');
  await expect(page.locator('#operationsView')).toBeVisible();
  await page.goto('/?sandbox=wine');
  await page.click('#appOpen');
  await expect(choice).toHaveValue('employees');
  await choice.selectOption('');
  await page.goto('/?sandbox=wine');
  await expect(page.locator('#operationsView')).toBeVisible();
  await page.evaluate(()=>{
    const a=window.SC_APP;
    localStorage.setItem(['sc.home.v1',a.mode,a.activeOrganization.id,a.currentUser.id].join('.'),'budgets');
  });
  await page.goto('/?sandbox=wine');
  await expect(page.locator('#operationsView')).toBeVisible();
  expect(errors).toEqual([]);
});

test('sincroniza entre sesiones y no pisa una edición simultánea',async()=>{
  let record=null,failed=false;
  const member={id:'empleado'},org={id:'empresa'};
  const app={mode:'supabase',activeOrganization:org,currentUser:member,supabase:{
    from(table){
      expect(table).toBe('navigation_preferences');
      let update=null,insert=null;
      const filter={};
      return {select(){return this},abortSignal(){return this},eq(k,v){filter[k]=v;return this},
        insert(values){insert=values;return this},update(values){update=values;return this},
        async maybeSingle(){
          if(failed)return {error:{code:'NETWORK'}};
          const scoped=insert||filter;
          if(scoped.organization_id!==org.id||scoped.user_id!==member.id)return {error:{code:'SCOPE'}};
          if(insert){
            if(record)return {error:{code:'23505'}};
            record={...insert,revision:1};
          }else if(update){
            if(filter.revision!==record.revision)return {data:null};
            record={...record,...update};
          }
          return {data:record};
        }};
    }
  }};
  const first=navigationPreferences(app),second=navigationPreferences(app);
  await first.load();
  await first.save('employees',new Set(['tasks']));
  expect(record).toMatchObject({organization_id:org.id,user_id:member.id,revision:1});
  await second.load();
  expect(second.current.home).toBe('employees');
  expect([...second.current.favorites]).toEqual(['tasks']);
  await first.save('clients',new Set(['clients']));
  await second.save('tasks',new Set(['tasks']));
  expect(second.current.message).toContain('otro dispositivo');
  expect(second.current.home).toBe('clients');
  expect(record.revision).toBe(2);
  failed=true;
  await second.save('tasks',new Set());
  expect(second.current.message).toContain('No se pudo');
  expect(second.current.home).toBe('clients');
  app.activeOrganization={id:'otra'};
  expect(first.current).toBeNull();
  await first.save('team',new Set());
  expect(record.revision).toBe(2);
});
