import {allowed} from './industries.js';

export const records={
  agenda:{field:'appointment_id',table:'service_jobs',label:'Turno',view:['agenda.view','clients.view'],write:'agenda.write'},
  stock:{field:'movement_id',table:'stock_movements',label:'Movimiento de inventario',view:['stock.view'],write:'stock.write'},
  sales:{field:'sale_id',table:'stock_movements',label:'Venta',view:['sales.view','stock.view'],write:'sales.write'},
  shift:{field:'shift_id',table:'pos_sessions',label:'Turno de caja',view:['sales.view','stock.view','pos.use'],write:'sales.write'},
  receipt:{field:'receipt_id',table:'pos_tickets',label:'Ticket',view:['sales.view','stock.view','pos.use'],write:'sales.write'},
  purchases:{field:'purchase_id',table:'purchase_orders',label:'Orden de compra',view:['purchases.view'],write:'purchases.write'},
  invoice:{field:'invoice_id',table:'invoices',label:'Comprobante',view:['billing.view'],write:'billing.write'},
  payment:{field:'payment_id',table:'payments',label:'Cobro',view:['billing.view'],write:'billing.write'},
  expense:{field:'expense_id',table:'operating_expenses',label:'Gasto',view:['billing.view'],write:'billing.write'},
  contract:{field:'contract_id',table:'service_contracts',label:'Abono',view:['billing.view'],write:'billing.write'},
  staff:{field:'employee_id',table:'employees',label:'Legajo privado',view:['employees.view','employees.records'],write:'employees.write'}
};

export function canReadRecord(app,area,row,write){
  const rule=records[area];
  if(!rule||!app.currentMembership?.active||!app.currentProfile?.active||
    row.organization_id!==app.activeOrganization?.id||!rule.view.every(app.hasPermission)||
    (write&&!app.hasPermission(rule.write)))return false;
  if(area==='agenda'&&(row.kind!=='agenda'||row.blocked))return false;
  if(['stock','sales'].includes(area)&&(row.kind==='sale')!==(area==='sales'))return false;
  if(['agenda','stock','sales'].includes(area))return allowed(app,area,write?'write':'view');
  if(area==='shift'||area==='receipt')return allowed(app,'sales',write?'write':'view')&&
    (row.cashier===app.currentUser?.id||app.hasPermission('pos.manage'));
  return true;
}
