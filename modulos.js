const fechaLocal = () => new Date().toLocaleDateString('sv-SE');
const vencida = a => a.estado !== 'Aprobada' && a.fecha_limite && a.fecha_limite < fechaLocal();
const enFechas = a => (!$('#desde').value || a.fecha_asignacion >= $('#desde').value) && (!$('#hasta').value || a.fecha_asignacion <= $('#hasta').value);
function filasExcel(){
 const q=$('#search').value.toLowerCase(), estado=$('#fStatus').value, proyecto=$('#fProject').value;
 return assignments.filter(a=>enFechas(a)&&(!proyecto||a.proyecto_id===proyecto)&&(!estado||estado===a.estado||(estado==='Vencida'&&vencida(a)))&&[pname(a.persona_id),course(a.capacitacion_id)?.titulo].join(' ').toLowerCase().includes(q));
}
function urlSegura(s){if(!s)return '';const u=new URL(s);if(u.protocol!=='https:')throw Error('Usa un enlace HTTPS.');return u.href}
$('#masModulo').onclick=()=>{
 const d=document.createElement('fieldset');d.innerHTML='<label>Nombre del módulo<input required></label><label>Contenido e instrucciones<textarea required></textarea></label><label>Video o material complementario (enlace)<input type="url"></label><button type="button">Quitar módulo</button>';d.querySelector('button').onclick=()=>d.remove();$('#modulos').append(d);
};
function leerModulos(){return Array.from($('#modulos').children,d=>({titulo:d.querySelector('input').value,texto:d.querySelector('textarea').value,url:urlSegura(d.querySelector('[type=url]').value)}))}
$('#alta').onsubmit=async e=>{
 e.preventDefault();const f=new FormData(e.target),b=e.submitter;b.disabled=true;
 try{const {error}=await sb.rpc('cap_alta',{nombre_p:f.get('nombre'),correo_p:f.get('correo'),rut_p:f.get('rut'),cargo_p:f.get('cargo'),proyecto_p:f.get('proyecto'),cc_p:f.get('cc')});if(error)throw error;await enter();e.target.reset();notice('Trabajador habilitado para asignaciones.')}catch(err){notice(err.message,true)}finally{b.disabled=false}
};
function seleccionarGrupo(porCC){
 const id=$('[name=project]').value, pr=ctx.proyectos.find(p=>p.id===id);if(!pr)return alert('Selecciona primero un proyecto o centro de costo.');
 for(const opt of $('[name=people]').options){const persona=ctx.trabajadores.find(p=>p.id===opt.value),grupo=ctx.proyectos.find(p=>p.id===persona?.proyecto_id);opt.selected=porCC?!!pr.centro_costo&&grupo?.centro_costo===pr.centro_costo:grupo?.id===id}
}
$('#grupo').onclick=()=>seleccionarGrupo(false);$('#grupoCC').onclick=()=>seleccionarGrupo(true);
const login=$('#loginForm');
login.insertAdjacentHTML('beforeend','<details><summary>Primer ingreso y otras opciones</summary><button id="enlace" type="button">Ingresar por enlace al correo</button> <button id="crear" type="button">Crear mi contraseña de trabajador</button></details>');
function modo(m){sessionStorage.setItem("cap-vista",m);setMode(m);$('#passwordField').hidden=false;login.password.required=true;$('#loginBtn').textContent=m==='admin'?'Ingresar a administración':'Ingresar';$('.caja h2').textContent=m==='admin'?'Acceso de administración':'Ingresa a tu cuenta';notice('',false,'#loginMsg');$('#crear').hidden=m==='admin';$('#loginPanel p').textContent=m==='admin'?'Ingresa con tu cuenta administradora o solicita un enlace a tu correo.':'Usa el correo SAPRI que habilitó la administradora.'}
$('#workerTab').onclick=()=>modo('worker');$('#adminTab').onclick=()=>modo('admin');modo(sessionStorage.getItem('cap-vista')==='admin'?'admin':'worker');
async function autenticar(tipo){
 const email=login.email.value.trim().toLowerCase(),password=login.password.value,redirect=location.origin+location.pathname;
 const botones=[...login.querySelectorAll('button')];
 if(botones.some(b=>b.disabled))return;
 botones.forEach(b=>b.disabled=true);
 let fase='Acceso con contraseña';
 try{
  if(!/^[^@\s]+@sapri\.cl$/.test(email))throw Error('Ingresa tu correo SAPRI.');
  let r;
  if(tipo==='enlace'){fase='Envío del enlace';r=await sb.auth.signInWithOtp({email,options:{shouldCreateUser:mode==='worker',emailRedirectTo:redirect}})}
  else if(tipo==='crear'){fase='Creación de cuenta';r=await sb.auth.signUp({email,password,options:{emailRedirectTo:redirect}})}
  else r=await sb.auth.signInWithPassword({email,password});
  if(r.error)throw r.error;
  if(r.data.session){fase='Cuenta autenticada · carga del panel';await enter();return}
  notice('Revisa tu correo SAPRI para continuar.',false,'#loginMsg');
 }catch(e){
  let mensaje=e.message||'No se recibió respuesta.';
  if(e.code==='invalid_credentials')mensaje='Supabase rechazó el correo o la contraseña ingresados.';
  if(e.status===429)mensaje=tipo==='enlace'?'Supabase limitó temporalmente el envío de correos.':'Supabase limitó temporalmente esta solicitud.';
  notice(fase+' — '+mensaje+(e.code?' ('+e.code+')':''),true,'#loginMsg');
 }finally{botones.forEach(b=>b.disabled=false)}
}
login.onsubmit=e=>{e.preventDefault();autenticar('clave')};$('#crear').onclick=()=>{if(login.reportValidity())autenticar('crear')};$('#enlace').onclick=()=>autenticar('enlace');
const originalLearn=window.openLearn;
window.openLearn=async id=>{
 try{await originalLearn(id);await pintarPaso()}catch(e){notice(e.message,true,'#result')}
};
const declaracion='Declaro haber recibido, revisado y comprendido el material de esta capacitación.';
async function pintarPaso(){
 const a=active,c=course(a.capacitacion_id),mods=c.modulos||[],n=mods.length+1,i=a.avance||0,fin=a.estado==='Aprobada';
 const m=$('#material'),quiz=$('#quizForm');quiz.hidden=true;
 const paso=(i===0?'Material inicial':i<=mods.length?mods[i-1].titulo:i===n?'Firma de difusión':'Evaluación final');
 m.insertAdjacentHTML('afterbegin','<h3>'+esc(fin?'Capacitación aprobada':'Etapa '+(i+1)+' de '+(n+2)+' · '+paso)+'</h3>');
 if(fin){m.innerHTML='<h3>Capacitación aprobada</h3>';return}
 if(i>0)m.innerHTML='<h3>Etapa '+(i+1)+' de '+(n+2)+' · '+esc(paso)+'</h3>';
 if(i>0&&i<n){const mod=mods[i-1];m.insertAdjacentHTML('beforeend','<p>'+esc(mod.texto)+'</p>'+(mod.url?'<a target="_blank" rel="noopener" href="'+esc(urlSegura(mod.url))+'">Abrir material del módulo</a>':''))}
 if(i<n){m.insertAdjacentHTML('beforeend','<p><button id="siguiente" class="primary">Confirmar revisión y continuar</button></p>');$('#siguiente').onclick=e=>avanzar(e.currentTarget);return}
 quiz.reset();quiz.hidden=false;
 for(const child of quiz.children)child.hidden=i===n?child.id==='quiz'||child.tagName==='H3':!['quiz'].includes(child.id)&&child.tagName!=='H3'&&!child.classList.contains('actions');
 quiz.querySelector('[type=checkbox]').required=i===n;quiz.signatureName.required=i===n;
 for(const input of $('#quiz').querySelectorAll('input'))input.required=i>n;
 $('#clearSignature').hidden=i!==n;quiz.querySelector('button.primary').textContent=i===n?'Firmar difusión y continuar':'Enviar evaluación';
 if(i===n){quiz.querySelector('.notice').textContent=declaracion;clearSignature()}
}
async function avanzar(b,firma=null,nombre=null){
 b.disabled=true;try{const id=active.id;const {error}=await sb.rpc('cap_avanzar',{asig:id,paso:active.avance,firma,nombre});if(error)throw error;$('#learnDialog').hidePopover();await enter();await openLearn(id)}catch(e){notice(e.message,true,'#result')}finally{b.disabled=false}
}
$('#quizForm').onsubmit=async e=>{
 e.preventDefault();const a=active,c=course(a.capacitacion_id),b=e.submitter,f=new FormData(e.target);b.disabled=true;
 try{if(a.avance===1+c.modulos.length){if(!signatureDirty)throw Error('Firma antes de continuar.');const blob=await new Promise(ok=>canvas.toBlob(ok,'image/png'));const path='firmas/'+ctx.me.id+'/'+crypto.randomUUID()+'.png';const up=await sb.storage.from('gp-capacitaciones').upload(path,blob,{contentType:'image/png'});if(up.error)throw up.error;await avanzar(b,path,f.get('signatureName'));return}
 const answers=c.preguntas.map(q=>({id:q.id,respuesta:f.get('q_'+q.id)}));const {data,error}=await sb.rpc('gp_cap_enviar_intento',{p_asignacion:a.id,p_respuestas:answers,p_firma_nombre:a.firmante,p_firma_ruta:a.firma_previa,p_inicio:startTime});if(error)throw error;$('#learnDialog').hidePopover();await enter();alert(data.resultado+' · '+data.porcentaje+'%');
 }catch(err){notice(err.message,true,'#result')}finally{b.disabled=false}
};
function actualizarAmbito(){
 const f=$('#courseForm'),sel=f.elements.proyectoCurso,mostrar=f.elements.ambito.value==='Proyecto';
 $('#ambitoProyecto').hidden=!mostrar;sel.disabled=!mostrar;sel.required=mostrar;
 const elegido=sel.value;sel.replaceChildren(new Option('Selecciona un proyecto',''));
 for(const p of ctx?.proyectos||[])sel.add(new Option([p.nombre,p.centro_costo].filter(Boolean).join(' · '),p.id));
 sel.value=elegido;
}
$('#courseForm').elements.ambito.onchange=actualizarAmbito;
$('#courseDialog').addEventListener('beforetoggle',e=>{if(e.newState==='open')actualizarAmbito()});
window.printProof=async id=>{
 const a=assignments.find(x=>x.id===id);
 const t=attempts.filter(x=>x.asignacion_id===id).sort((x,y)=>y.numero-x.numero)[0];
 if(!a||!t)return alert('El documento estará disponible cuando se envíe la evaluación.');
 const w=window.open('','_blank');if(!w)return alert('Permite abrir la ventana del certificado.');
 try{
 const ev=t.evidencia||{},p=ev.persona||{},c=ev.curso||course(a.capacitacion_id),pr=ev.proyecto||{};
 const aprobado=t.resultado==='Aprobada'&&a.estado==='Aprobada';
 const titulo=aprobado?'Certificado de capacitación':'Constancia de participación';
 const logo=new URL('sapri-logo.png',location.href).href;
 const fecha=v=>v?new Date(v).toLocaleDateString('es-CL',{timeZone:'America/Santiago',year:'numeric',month:'long',day:'numeric'}):'';
 let firma='';
 if(t.firma_ruta){const r=await sb.storage.from('gp-capacitaciones').createSignedUrl(t.firma_ruta,600);
 if(r.error)throw Error('No se pudo recuperar la firma. Actualiza el portal y vuelve a abrir el documento.');
 firma='<img class="firma" alt="Firma del participante" src="'+esc(r.data.signedUrl)+'">'}
 const datos=[['RUT',p.rut],['Cargo',p.cargo],['Ámbito',c.ambito],['Proyecto / CC',[pr.nombre,pr.centro_costo].filter(Boolean).join(' · ')],['Procedimiento',[c.codigo,c.revision?'Rev. '+c.revision:''].filter(Boolean).join(' · ')],['Resultado',t.resultado+' · '+t.porcentaje+'%']];
 w.document.open();w.document.write(`<!doctype html><html lang="es"><meta charset="utf-8"><title>${esc(titulo)} SAPRI</title><style>@page{size:A4 landscape;margin:10mm}*{box-sizing:border-box}body{font:14px Arial,sans-serif;color:#202020;margin:0}.hoja{border:1px solid #c9c9c3;border-top:10px solid #efb900;padding:8mm 12mm;max-width:277mm;margin:auto}header,footer{display:flex;align-items:center;justify-content:space-between;gap:24px}header img{width:64px}header b{letter-spacing:.13em}h1{font:38px Georgia,serif;margin:18px 0}h2{font:32px Georgia,serif;margin:7px 0}h3{font-size:21px;margin:7px 0}p{margin:8px 0}.datos{display:grid;grid-template-columns:repeat(3,1fr);gap:12px;border-block:1px solid #d2d2c9;padding:12px 0;margin:16px 0}.campo small,footer small{display:block;color:#575752;margin-bottom:3px}.firma{width:155px;height:54px;object-fit:contain}footer{align-items:flex-end}.registro{font:11px monospace}button{display:block;margin:15px auto;padding:10px 20px}@media print{button{display:none}.hoja{break-inside:avoid}*{print-color-adjust:exact}}</style><main class="hoja"><header><img src="${esc(logo)}" alt="SAPRI"><b>CAPACITACIONES SAPRI</b></header><h1>${titulo}</h1><p>SAPRI deja constancia de que</p><h2>${esc(p.nombre||t.firma_nombre)}</h2><p>${aprobado?'completó y aprobó':'participó en'} la siguiente actividad:</p><h3>${esc(c.titulo)}</h3><p>Evaluación del ${esc(fecha(t.enviado_en))}</p><div class="datos">${datos.filter(x=>x[1]).map(([k,v])=>'<div class="campo"><small>'+esc(k)+'</small><b>'+esc(v)+'</b></div>').join('')}</div><footer><div>${firma}<small>${firma?'Firma del trabajador':'Nombre registrado'}</small>${esc(t.firma_nombre)}</div><div><small>Folio del registro</small><span class="registro">${esc(t.id)}</span></div></footer></main><button onclick="print()">Guardar como PDF</button></html>`);w.document.close();
 }catch(e){w.close();alert(e.message)}
};
$('#cambiarVista').onclick=async e=>{
 const b=e.currentTarget,anterior=mode;b.disabled=true;
 try{modo(mode==='admin'?'worker':'admin');await enter()}
 catch(err){modo(anterior);notice(err.message,true)}
 finally{b.disabled=false}
};
init();

$('#miClave').onsubmit=async e=>{
 e.preventDefault();
 const form=e.target,button=e.submitter,msg=$('#claveMsg');
 if(form.clave.value!==form.confirma.value){msg.textContent='Las contraseñas deben coincidir.';return}
 button.disabled=true;
 try{
  const {error}=await sb.auth.updateUser({password:form.clave.value});
  if(error)throw error;
  form.reset();msg.textContent='Contraseña guardada. Puedes usarla en tu próximo ingreso.';
 }catch(err){msg.textContent=err.message}finally{button.disabled=false}
};
window.asistencia=async id=>{
 if(!ctx?.admin)return;
 const w=window.open('','_blank');
 if(!w)return alert('Permite abrir ventanas para ver el registro.');
 w.document.write('<p>Preparando registro de asistencia…</p>');w.document.close();
 try{
  const rows=assignments.filter(a=>a.capacitacion_id===id);
  if(!rows.length){w.close();alert('Primero asigna la capacitación a los trabajadores.');return}
  const c=course(id),detalle=[];
  for(const a of rows){
   const intentos=attempts.filter(i=>i.asignacion_id===a.id);
   const t=intentos[0],persona=ctx.trabajadores.find(p=>p.id===a.persona_id)||{};
   const path=a.firma_previa||t?.firma_ruta;
   let firma='Pendiente de firma';
   if(path){const {data,error}=await sb.storage.from('gp-capacitaciones').createSignedUrl(path,600);firma=error?'Firma registrada · imagen no disponible':'<img alt="Firma" width="100" src="'+esc(data.signedUrl)+'">'}
   const fecha=a.firmado_en||t?.evidencia?.firma_en||t?.enviado_en;
   detalle.push('<tr>'+[persona.nombre||t?.firma_nombre,persona.correo,project(a.proyecto_id),a.fecha_asignacion,fecha?new Date(fecha).toLocaleString('es-CL'):'Pendiente',a.estado,t?t.porcentaje+'%':'—'].map(v=>'<td>'+esc(v)+'</td>').join('')+'<td>'+firma+'</td></tr>');
  }
  w.document.open();w.document.write('<!doctype html><meta charset="utf-8"><title>Registro de asistencia SAPRI</title><style>body{font:14px system-ui;color:#232323}table{border-collapse:collapse;width:100%}td,th{padding:6px;border:1px solid #bbb;text-align:left}tr{break-inside:avoid}@page{size:A4 landscape}@media print{button{display:none}}</style><img width="140" src="'+esc(new URL('sapri-logo.png',location.href).href)+'"><h1>Registro de asistencia y difusión</h1><h2>'+esc(c.titulo)+'</h2><p>Código '+esc(c.codigo||'—')+' · Revisión '+esc(c.revision||'—')+'</p><table><thead><tr>'+['Trabajador','Correo','Proyecto / CC','Asignación','Última firma registrada','Estado actual','Último resultado','Firma'].map(v=>'<th>'+v+'</th>').join('')+'</tr></thead><tbody>'+detalle.join('')+'</tbody></table><p>La fecha de firma acredita la declaración de revisión del material.</p><button onclick="print()">Guardar como PDF</button>');w.document.close();
 }catch(err){w.close();alert(err.message)}
};

const abrirSeguimiento=openReview;
window.openReview=id=>{
 if(!ctx?.admin||mode!=='admin')return;
 abrirSeguimiento(id);
 const lista=attempts.filter(i=>i.asignacion_id===id);
 if(!lista.length)return;
 const area=$('#answerReview');
 area.innerHTML='<label>Evaluación a revisar<select id="intentoPrivado"></select></label><div id="detallePrivado" aria-live="polite"></div><button type="button" class="secondary" id="pdfPrivado" disabled>Guardar evaluación en PDF</button>';
 const sel=$('#intentoPrivado'),detalle=$('#detallePrivado'),btn=$('#pdfPrivado');
 lista.forEach(i=>sel.add(new Option('Intento '+i.numero+' · '+i.resultado+' · '+i.porcentaje+'%',i.id)));
 async function cargar(){
  const elegido=sel.value,t=lista.find(i=>i.id===elegido),persona=t.evidencia?.persona?.nombre||pname(active.persona_id),curso=t.evidencia?.curso?.titulo||course(active.capacitacion_id).titulo;
  btn.disabled=true;detalle.textContent='Cargando evaluación…';
  try{
   const {data,error}=await sb.rpc('cap_prueba_privada',{p_intento:elegido});
   if(elegido!==sel.value||!detalle.isConnected)return;
   if(error)throw error;
   const filas=data.preguntas.map((q,k)=>{
    const resp=data.respuestas.find(r=>r.id===q.id)?.respuesta;
    const tieneClave=data.pauta_archivada&&q.correcta!=null;
    const resultado=tieneClave?(resp===q.correcta?'Correcta':'Requiere refuerzo'):'Sin pauta histórica';
    return '<tr><td>'+esc(k+1)+'. '+esc(q.texto)+'</td><td>'+esc(q.opciones?.[resp]||resp||'Sin respuesta')+'</td><td>'+esc(tieneClave?q.opciones?.[q.correcta]||q.correcta:'—')+'</td><td>'+esc(resultado)+'</td></tr>';
   }).join('');
   const info='<p>'+esc(persona)+' · '+esc(curso)+'</p><p>Intento '+esc(t.numero)+' · '+esc(new Date(t.enviado_en).toLocaleString('es-CL'))+' · '+esc(t.resultado)+' · '+esc(t.porcentaje)+'% ('+esc(t.correctas)+' de '+esc(t.total)+')</p>';
   const tabla='<table><thead><tr><th>Pregunta</th><th>Respuesta del trabajador</th><th>Respuesta esperada</th><th>Revisión</th></tr></thead><tbody>'+filas+'</tbody></table>';
   const nota=data.pauta_archivada?'':'<p>Intento anterior a la incorporación de la pauta histórica. Se muestran las respuestas disponibles y el resultado original.</p>';
   detalle.innerHTML=info+tabla+nota;btn.disabled=false;
   btn.onclick=()=>{
    if(!ctx?.admin||mode!=='admin')return;
    const w=window.open('','_blank');if(!w)return alert('Permite abrir el informe para guardarlo como PDF.');
    w.document.write('<!doctype html><html lang="es"><meta charset="utf-8"><title>Evaluación interna SAPRI</title><style>@page{size:A4;margin:16mm}body{font:14px Arial;color:#212121}header{border-bottom:5px solid #ffc400}table{border-collapse:collapse;width:100%}td,th{border:1px solid #ccc;padding:8px;text-align:left}tr{break-inside:avoid}th{background:#fff4ba}@media print{button{display:none}}</style><header><b>SAPRI · Uso interno de Administración</b><h1>Revisión de evaluación</h1></header>'+info+tabla+nota+'<p>Folio '+esc(t.id)+'</p><button onclick="print()">Guardar como PDF</button></html>');w.document.close();
   };
  }catch(e){if(sel.value===elegido)detalle.textContent=e.message}
 }
 sel.onchange=cargar;cargar();
};
