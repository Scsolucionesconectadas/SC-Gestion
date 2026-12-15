const kinds={receipt:'Comprobante',contract:'Contrato',certificate:'Constancia',other:'Otro documento'};
const states={pending:'Revisión pendiente',approved:'Aprobado',rejected:'Observado'};
export const filing=area=>['invoice','payment','expense','contract','staff'].includes(area);
export function retention(work){
  return [6,12,24,36,60,120].includes(work?.keepMonths)?work.keepMonths:0;
}

export function fileOptions(area,work){
  const selected={contract:'contract',staff:'certificate'}[area]||'receipt';
  return `<fieldset data-file-options hidden disabled><legend>Tipo de respaldo</legend>
    ${Object.entries(kinds).map(([k,v])=>`<label><input type="radio" name="file_kind" value="${k}" ${k===selected?'checked':''}>${v}</label>`).join('')}
    <small>${work?.reviewFiles===true?'Otra persona deberá revisar el documento. ':''}${retention(work)?'Conservación prevista de '+retention(work)+' meses.':'Sin plazo definido.'}</small>
    </fieldset>`;
}

export function describeFile(app,area,row,owner){
  if(!row.file_name||!filing(area))return '';
  const {esc,fmtDate,fmtDateTime}=app.format;
  const me=app.currentUser.id,manager=app.currentMembership.role==='owner';
  const review=me!==row.created_by&&row.review_state==='pending'&&(manager||area!=='staff'&&app.hasPermission('billing.approve'));
  const action=(key,label)=>`<button type="button" class="mini-btn" data-decision="${key}" data-note="${esc(row.id)}">${label}</button>`;
  return `<div class="record-review"><strong>${kinds[row.file_kind]||kinds.other}</strong>
    ${row.keep_until?`<small>Conservar hasta ${esc(fmtDate(row.keep_until))}</small>`:''}
    ${row.review_state?`<span>${states[row.review_state]}${row.reviewed_at?' · '+esc(owner(row.reviewed_by))+' · '+esc(fmtDateTime(row.reviewed_at)):''}</span>`:''}
    ${row.revoked_at?`<small>Descarga revocada por ${esc(owner(row.revoked_by))} · ${esc(fmtDateTime(row.revoked_at))}</small>`:
      (review?action('approved','Aprobar')+action('rejected','Observar'):'')+
      (manager||me===row.created_by?action('revoke','Revocar descarga'):'')}
    </div>`;
}

// Only the sandbox simulates the database stamp. The server sets it for connected companies.
export function stampDemo(row,work){
  const months=retention(work);
  if(months){
    const day=new Date().toLocaleDateString('sv-SE',{timeZone:'America/Argentina/Buenos_Aires'});
    const until=new Date(day+'T00:00:00Z'),d=until.getUTCDate();
    until.setUTCMonth(until.getUTCMonth()+months+1,0);
    until.setUTCDate(Math.min(d,until.getUTCDate()));
    row.keep_until=until.toISOString().slice(0,10);
  }
  if(work?.reviewFiles===true)row.review_state='pending';
}

export async function decide(app,row,decision){
  const me=app.currentUser.id;
  if(app.mode==='demo'){
    const now=new Date().toISOString();
    const patch=decision==='revoke'?{revoked_at:now,revoked_by:me}:{review_state:decision,reviewed_by:me,reviewed_at:now};
    const before={...row};
    Object.assign(row,patch);
    try{app.saveDemo()}catch(error){
      for(const k of Object.keys(patch))row[k]=before[k];
      throw error;
    }
  }else{
    const {error}=await app.supabase.rpc('decide_record_file',{team:row.organization_id,note:row.id,decision});
    if(error)throw error;
  }
}
