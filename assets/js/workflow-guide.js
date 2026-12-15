import {templateFor,healthSectors} from './industries.js';

// One guide for the product and its public, disconnected preview. Text is rendered as text nodes.
export function workflow(key,profile={},stages=[]){
  const {sectors=[]}=profile;
  const context=templateFor(sectors,key==='pos'?'sales':key==='buy'?'stock':key);
  const medical=healthSectors.includes(context.id);
  const person=medical?'paciente':'cliente';
  const minutes=profile.agenda_minutes??30;
  const offers=profile.purchase_offers??1;
  const first=stages.find(s=>s.stage_type==='open')?.label;
  const guides={
    dashboard:[
      ['Ubicate','Verificá la empresa activa y tu rol.'],
      ['Priorizá','Consultá tus pendientes desde Ayuda.'],
      ['Abrí el módulo','Elegí el acceso del menú para continuar.']
    ],
    crm:[
      ['Identificá el negocio','Buscá coincidencias antes de darlo de alta.'],
      ['Registrá la necesidad','Anotá el contacto y asigná un responsable.'],
      ['Programá el contacto','Definí la próxima acción y su fecha.'],
      ['Actualizá el estado','Registrá la respuesta antes de avanzar. En Recorrido y archivos podés mencionar al equipo y adjuntar información interna.']
    ],
    pipeline:[
      ['Filtrá la cartera',first?'Primera etapa abierta · '+first:'Elegí un responsable y una etapa.'],
      ['Guardá una vista','Elegí Tablero, Lista o Pronóstico. Los filtros de presupuestos usan la última versión de cada código. Una oportunidad puede tener varias propuestas.'],
      ['Mové la oportunidad','Arrastrá la tarjeta o usá la flecha para elegir la nueva etapa.'],
      ['Cerrá la venta','Al convertir, revisá si ya existe el cliente. Si se perdió la venta, indicá el motivo.']
    ],
    follow:[
      ['Revisá vencidos','La fecha del contacto es independiente de la vigencia del presupuesto. Usá Historial para revisar ambas antes de llamar.'],
      ['Registrá el resultado','Anotá el canal y la respuesta. Podés cerrar el seguimiento o agendar el próximo paso.'],
      ['Agendá','Cargá la próxima acción o una reunión de '+(profile.meeting_minutes??30)+' min.']
    ],
    quotes:[
      ['Definí el alcance','Elegí la oportunidad y el tipo de propuesta.'],
      ['Cotizá','Revisá conceptos, moneda, plazos y totales.'],
      ['Presentá la versión','Compará versiones. Desde Correo podés adjuntar el PDF aprobado y revisarlo antes de confirmar. Las notas comerciales se imprimen. Las de Equipo y archivos quedan internas.'],
      ['Revisá la aceptación','Verificá el cliente y los entregables acordados.']
    ],
    clients:[
      ['Buscá al '+person,'Compará nombre y datos de contacto antes de crear otra ficha.'],
      ['Completá la ficha',medical?'Usá solo datos administrativos.':'Revisá el contacto y la localidad'+(profile.contact_city?' inicial de '+profile.contact_city:'')+'.'],
      ['Consultá la actividad','En Ficha 360° abrí Recorrido y archivos. Elegí el cliente, la oportunidad o una versión de presupuesto antes de guardar una nota.']
    ],
    mail:[
      ['Elegí destinatario','Verificá la dirección y el propósito del mensaje.'],
      ['Prepará el borrador','El presupuesto y hasta dos anexos PDF pueden sumar 10 MB. El propietario habilita los anexos en Comercial y documentos.'],
      ['Comprobá el envío','Revisá destinatarios y archivos. Abrí el código de presupuesto en Comunicaciones para consultar el PDF registrado. El estado comercial se actualiza por separado.']
    ],
    projects:[
      ['Acordá el alcance','Abrí el proyecto y verificá cliente, responsable y fecha de entrega. El porcentaje de avance lo informa el equipo.'],
      ['Definí hitos','En Tareas asigná responsables y plazos. Revisá Carga semanal y registrá evidencias en Equipo y archivos. En Seguimiento definí hitos. Historial reúne los movimientos con fecha.'],
      ['Registrá horas','Asociá el parte al hito y, si corresponde, al ticket. Solo las horas aprobadas se valorizan.'],
      ['Cerrá la entrega','Revisá pendientes. El propietario puede comparar presupuesto, costos y cobros desde Ver rentabilidad.']
    ],
    tasks:[
      ['Definí la tarea','Explicá qué resultado se espera.'],
      ['Asigná','Elegí responsable, vencimiento y prioridad'+(profile.task_priority?' inicial '+profile.task_priority:'')+'.'],
      ['Compartí avances','Abrí la tarea desde el tablero o el proyecto. En Archivos podés subir un PDF o una imagen, o vincular un documento existente si tenés acceso. El original queda en Documentos.'],
      ['Completá','En Conversación escribí @ y elegí a un integrante. Confirmá los pasos y completá la tarea. Desvincular un archivo conserva el original.']
    ],
    support:[
      ['Identificá el caso','Ubicá al cliente y describí el problema.'],
      ['Asigná','Fijá prioridad y responsable de atención.'],
      ['Respondé','Las notas y los movimientos quedan en el equipo. Usá Responder en el portal, revisá el destinatario y confirmá para compartir solo ese texto.'],
      ['Resolvé','Comprobá la solución. Revisá la bolsa de horas por período en Administración, dentro del abono.']
    ],
    docs:[
      ['Elegí el destino','Verificá la empresa y la ficha asociada.'],
      ['Clasificá el archivo','Revisá categoría y vencimiento.'],
      ['Comprobá el acceso','Abrí el documento y revisá a quién se comparte.']
    ],
    agenda:[
      ['Identificá al '+person,medical?'Verificá los datos administrativos. Sin información clínica.':'Buscá el contacto para la reserva.'],
      [context.id==='practice'?'Elegí consultorio':'Elegí el recurso',context.resource+' · '+context.example+'.'],
      ['Confirmá el turno','Revisá profesional y recurso para '+minutes+' min. Al reprogramar se conserva la franja anterior en Notas y archivos.'],
      [medical?'Registrá la atención':'Finalizá la reserva',medical?'Registrá la llegada y finalizá el turno.':'Al terminar el servicio marcá el turno como finalizado.']
    ],
    orders:[
      ['Recibí el pedido','Detallá el trabajo y el compromiso de entrega.'],
      ['Iniciá el trabajo','Si requiere aprobación, esperá la respuesta del cliente en su portal. Duración inicial de '+(profile.orders_minutes??60)+' min.'],
      ['Marcá como lista','En Parte y archivos registrá el trabajo, los minutos reales, los materiales y, si corresponde, una foto o PDF. Usá @ para avisar al equipo.'],
      ['Entregá','Verificá el requisito definido en Servicio y entregas. La conformidad se registra en el parte y es distinta de la aprobación previa.']
    ],
    stock:[
      ['Identificá el artículo',context.variant+'.'],
      ['Registrá existencias','Depósito inicial · '+(profile.stock_depot||'Principal')+'.'],
      ['Controlá los lotes','Verificá unidades y vencimientos. Adjuntá el respaldo desde el movimiento del depósito.'],
      ['Reponé','Revisá alertas. Mínimo inicial de '+(profile.stock_minimum??0)+' unidades.']
    ],
    sales:[
      ['Elegí el producto',context.variant+'.'],
      ['Revisá el lote','Confirmá disponibilidad y precio.'],
      ['Registrá la venta','El registro descuenta unidades. Para cobrar y generar un ticket usá Punto de venta.']
    ],
    pos:[
      ['Abrí la caja',profile.pos_register||'Mostrador'],
      ['Armá la venta','Revisá cantidades y precios. '+context.variant+'.'],
      ['Cobrá','Verificá el medio de pago y el total.'],
      ['Cerrá la caja','Devolvé por cantidad y motivo desde el ticket. En el historial, compará el efectivo y adjuntá el arqueo al turno.']
    ],
    buy:[
      ['Prepará la solicitud','Cargá cantidades y fecha esperada por artículo.'],
      ['Compará ofertas','Mínimo para aprobar · '+offers+(offers===1?' oferta.':' ofertas.')],
      ['Autorizá y recibí','Registrá lo recibido por línea. Adjuntar el remito por sí solo no actualiza las unidades.'],
      ['Conciliá','Si devolvés mercadería ya facturada, registrá la nota de crédito en el comprobante del proveedor.']
    ],
    billing:[
      ['Elegí el cliente','Verificá datos y moneda del comprobante interno.'],
      ['Revisá conceptos',profile.payment_days==null?'Confirmá importes y vencimiento.':'Vencimiento inicial a '+profile.payment_days+' días.'],
      ['Registrá el pago','Imputá el importe al comprobante y usá la referencia de la transferencia una sola vez.'],
      ['Controlá el saldo','Abrí Ver cobros. Cada pago tiene saldo posterior, recibo interno y respaldo propio.']
    ],
    cash:[['Revisá el período','Elegí las fechas y la moneda.'],['Contrastá movimientos','Revisá ingresos, gastos y pagos.'],['Conciliá','Verificá diferencias antes del cierre.']],
    plans:[['Revisá el acuerdo','Confirmá cliente, período y condiciones.'],['Verificá consumos','Contrastá servicios y límites contratados.'],['Cerrá el período','Controlá la liquidación y la próxima renovación.']],
    hr:[['Prepará el puesto','Verificá área, cargo y jornada.'],['Creá el legajo','Vinculá una cuenta de Equipo o dejá el alta pendiente. El acceso al directorio y el permiso para leer archivos privados son independientes.'],['Definí la dirección','Asigná uno o dos responsables. Verificá la ficha en el equipo de cada uno.'],['Revisá disponibilidad',profile.coverage_required?'Antes de aprobar una licencia, elegí un reemplazo disponible. Revisá el calendario por área.':'Revisá el calendario por área. Podés indicar quién cubre la ausencia desde el legajo.']],
    team:[['Revisá las altas','Completá una ficha pendiente, creá una cuenta o vinculá un usuario registrado.'],['Definí el rol','Verificá la empresa y los permisos. Ser propietario no habilita SC Admin.'],['Activá el acceso','Enviá el enlace por correo o en privado. La persona elige su contraseña. Comprobá el alta en el historial.']],
    reports:[['Elegí un informe','Revisá el origen, la unidad y la ventana del indicador. Compará períodos de igual duración.'],['Revisá los registros','Abrí el detalle y verificá las fechas en el módulo de origen.'],['Definí una regla','Como propietario, simulá el umbral antes de guardarlo para la empresa.']],
    agents:[['Verificá la conexión','Verificá el nombre de la empresa. Si falta la conexión, pedí al propietario que revise Integraciones.'],['Elegí el agente','Revisá instrucciones y fuentes permitidas.'],['Validá el resultado','Comprobá el borrador antes de utilizarlo.']],
    portal:[['Seleccioná el cliente','Verificá el correo de la ficha. Podés invitar a un cliente nuevo o habilitar una cuenta externa confirmada.'],['Limitá las secciones','Revisá qué puede consultar y hasta cuándo.'],['Controlá la vigencia','La invitación vence en 24 horas. Consultá el historial y revocá los permisos que ya no correspondan.']],
    settings:[['Revisá la empresa','Elegí logo, colores y superficies. El portal de clientes requiere activar la marca explícitamente.'],['Elegí los módulos','Revisá plan, dependencias y parámetros.'],['Aplicá los cambios','Leé el resumen y comprobá el menú de la empresa.']],
    admin:[['Verificá la empresa','En Empresas y planes administrás accesos reales. En Simulación comercial elegí una cuenta externa y una fecha para ensayar sin cargos.'],['Revisá límites','Distinguí entre módulos fuera del plan y módulos pausados por la empresa.'],['Ensayá la renovación','Confirmá el monto simulado. Avanzá al vencimiento para probar un rechazo, recuperá el pago y exportá los movimientos antes de cerrar.']]
  };
  return {sector:sectors.length?context.title:'',steps:guides[key]||[]};
}

export function showWorkflow(root,flow,title){
  const heading=document.createElement('h3');
  heading.textContent='Cómo funciona'+(title?' · '+title:'');
  const list=document.createElement('ol');
  for(const [label,detail] of flow.steps){
    const li=document.createElement('li');
    const strong=document.createElement('strong');
    strong.textContent=label;
    const description=document.createElement('span');
    description.textContent=detail;
    li.append(strong,description);
    list.append(li);
  }
  root.classList.add('sc-flow');
  root.replaceChildren(heading,list);
}
