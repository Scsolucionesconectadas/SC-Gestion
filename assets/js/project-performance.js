import {cents} from './financials.js?v=20261214r';

const decimal=n=>n.toLocaleString('es-AR',{maximumFractionDigits:2});
export function performancePanel(app,ledger,accepted,rates,name){
  const {esc,money,fmtDate}=app.format;
  const {rows,people,budget,margin,missing,other}=ledger;
  const [base]=rows,goal=app.data.industry?.margin_goal??30;
  const currency=base.currency;
  const amount=(n,unit=currency)=>n==null?'Pendiente':esc(money(n/100,unit));
  const cost=base.labor+base.expenses;
  const ratio=base.billed>0&&!app.data.cashUnavailable&&!missing.length&&!other?(base.billed-cost)*100/base.billed:null;
  const plan=accepted?.amount>0&&accepted.plannedCost!=null?(accepted.amount-accepted.plannedCost)*100/accepted.amount:null;
  const difference=accepted?.plannedCost!=null&&!missing.length&&!other?accepted.plannedCost-cost:null;
  const status=ratio==null?'Sin comparar':ratio>=goal?'Objetivo alcanzado':'Por debajo del objetivo';
  const row=(label,value)=>`<div class="fin-pair"><span>${label}</span><strong>${value}</strong></div>`;
  const pricing=new Map(rates.map(rate=>[rate.id,rate]));
  const bars=[['Presupuesto vigente',budget],['Costo previsto',accepted?.plannedCost],['Costo registrado',cost]];
  const scale=Math.max(1,...bars.map(([,value])=>value??0));
  const deltas=difference==null?'':row(difference>=0?'Costo disponible':'Costo excedido',amount(Math.abs(difference)));
  const breakdown=rows.map(r=>{
    const fmt=value=>amount(value,r.currency);
    const result=r.missing?null:r.billed-r.labor-r.expenses;
    return `<div class="fin-currency" data-ledger="${esc(r.currency)}">
      <b>${esc(r.currency)} · Ejecución</b>
      ${row('Emitido neto',fmt(r.billed))}
      ${r.credits?row('Créditos descontados',fmt(r.credits)):''}
      ${row('Cobrado',fmt(r.paid))}${row('Por cobrar',fmt(r.due))}
      ${row('Horas y gastos netos',fmt(r.labor+r.expenses))}
      ${row('Emitido menos costos',fmt(result))}
      </div>`;
  }).join('');
  return `<div class="fin-performance" data-performance>
    <div class="fin-banner" data-alert="${ratio!=null&&ratio<goal}">
      <div><b>Margen sobre lo emitido · ${esc(currency)}</b><span>${status} · Meta ${Number(goal)} %</span></div>
      <strong>${ratio==null?'Pendiente':decimal(ratio)+' %'}</strong>
    </div>
    ${ratio==null?'<small>Para comparar el margen se necesitan ingresos emitidos positivos y costos conciliados en la moneda del proyecto.</small>':''}
    <div class="fin-bars">
      ${accepted?row('Aceptado · '+esc(accepted.code||'Presupuesto')+' v'+esc(accepted.version),amount(accepted.amount)):
        '<small>Sin versión aceptada disponible en esta moneda. Se usa el presupuesto del proyecto.</small>'}
      ${plan==null?'':row('Margen presupuestado',decimal(plan)+' %')}
      ${bars.map(([title,value],i)=>value==null?'':`<div>${row(title,amount(value))}
        <progress aria-label="${title}" data-bar="${i}" max="${scale}" value="${value}"></progress></div>`).join('')}
      ${deltas}
      ${budget>0&&margin!=null?row('Presupuesto restante tras costos registrados',decimal(margin*100/budget)+' %'):''}
      ${missing.length||other?'<small>Importes parciales hasta conciliar tarifas y monedas.</small>':''}
    </div>
    ${app.data.cashUnavailable?'<p role="alert">Faltan datos de Administración. Actualizá para consultar cobros.</p>':
      `<div class="fin-ledger">${breakdown}</div>
       <small>El emitido incluye débitos y descuenta notas de crédito. El saldo por cobrar corresponde a documentos abiertos. Cada moneda se informa por separado.</small>`}
    ${people.length?`<div class="fin-people"><b>Horas aprobadas por tarifa</b>
      ${people.map(person=>{
        const rate=pricing.get(person.rate);
        const price=rate?amount(cents(rate.hourly_cost),person.currency)+'/h desde '+esc(fmtDate(rate.valid_from+'T12:00:00')):'Sin tarifa disponible';
        return row(esc(name(person.id))+' · '+decimal(person.hours/100)+' h<small>'+price+'</small>',amount(person.amount,person.currency));
      }).join('')}</div>`:''}
    </div>`;
}
