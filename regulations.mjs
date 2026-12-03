import {formats,distribution,normal,validateRegulation,allowedFormats,degrees,legalFormats,regulatoryOfferings,regulatoryDegrees,availableCourseOfferings} from './domain.mjs';

export const cineAreas={'00':'Programas básicos','01':'Educação','02':'Artes e humanidades','03':'Ciências sociais, jornalismo e informação','04':'Negócios, administração e direito','05':'Ciências naturais, matemática e estatística','06':'Computação e Tecnologias da Informação e Comunicação (TIC)','07':'Engenharia, produção e construção','08':'Agricultura, silvicultura, pesca e veterinária','09':'Saúde e bem-estar','10':'Serviços'};
const esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
export function formatRows(name,config){
 return ['presencial','semi','ead'].map(format=>{
  const d=distribution(name,config,format),medicine=/(^|[^a-z])medicina([^a-z]|$)/.test(normal(name));
  const pres=medicine?100:format==='presencial'?70:format==='ead'?10:normal(config.degree)==='licenciatura'?30:['07','08','09'].includes(config.area)?40:30;
  const comp=medicine||format==='presencial'?0:format==='ead'?10:20;
  let detail=medicine?'Regra específica por curso: 100% de carga horária presencial e 0% EaD. Prevalece sobre a distribuição geral do formato e da área CINE.':format==='presencial'?'Distribuição de referência do projeto (70% / 0% / 30%). Oferta exclusivamente presencial não significa, por si só, 100% de CH presencial; conferir a DCN específica.':format==='ead'?'Percentuais de referência do projeto; verificar enquadramento e limites específicos do curso.':normal(config.degree)==='licenciatura'?'Enquadramento pelo grau acadêmico; conferir a DCN da licenciatura e demais exigências específicas.':['07','08','09'].includes(config.area)?'Enquadramento pela área CINE, para cursos não classificados como Licenciatura.':['01','05'].includes(config.area)?'Enquadramento pela área CINE, sujeito à verificação normativa por curso.':'Referência provisória: a classificação por curso e a DCN podem exigir percentuais diferentes.';
  if(d.blocked)detail=['direito','medicina','enfermagem','odontologia','psicologia'].some(n=>new RegExp('(^|[^a-z])'+n+'([^a-z]|$)').test(normal(name)))?'Este curso deve ser ofertado exclusivamente no formato presencial.':normal(config.degree)==='licenciatura'?'Cursos de Licenciatura não podem ser ofertados no formato EaD.':`Cursos da área CINE ${config.area} — ${cineAreas[config.area]||''} não podem ser ofertados no formato EaD.`;
  const enabled=!d.blocked;
  return {format,allowed:enabled,pres,comp,ead:100-pres-comp,detail};
 });
}
export function formatTable(name,config){return `<h3>Permissões e limites dos formatos de oferta do curso</h3><p class="compact-note">Consulta das regras normativas por curso, grau acadêmico e área CINE, independente do formato habilitado no cadastro. Os percentuais representam a distribuição de referência de cada formato. ${!config.area?'Selecione a área CINE para completar o enquadramento. ':''}A autorização efetiva de oferta deve ser conferida nos registros regulatórios.</p><div class="reg-table-scroll"><table class="reg-format-table"><thead><tr><th>Formato de oferta</th><th>Situação</th><th>Presencial</th><th>Presencial ou síncrona mediada</th><th>EaD</th><th>Informações e detalhamentos</th></tr></thead><tbody>${formatRows(name,config).map(r=>`<tr><th scope="row">${formats[r.format]}</th><td><span class="reg-status ${r.allowed?'reg-allowed':'reg-blocked'}">${r.allowed?'Permitido':'Não permitido'}</span></td><td class="reg-pct">${r.pres}%</td><td class="reg-pct">${r.comp}%</td><td class="reg-pct">${r.ead}%</td><td>${esc(r.detail)}</td></tr>`).join('')}</tbody></table></div>`;}
export function regulationPayload(record,form,offerings){
 const config={...record.config};
 for(const k of ['cine','area'])config[k]=String(form.get(k)??'').trim();
 config.minHours=Number(form.get('minHours'));
 config.offerings=Array.isArray(offerings)?offerings.map(o=>({...o})):degrees.flatMap(degree=>['presencial','semi','ead'].filter(format=>form.get('offer-'+degree+'-'+format)==='on').map(format=>({degree,format,emec:String(form.get('emec-'+degree+'-'+format)||'').trim()})));
 config.formats=[...new Set(config.offerings.map(o=>o.format))];
 return {id:record.id,revision:record.revision,name:String(form.get('name')??'').trim(),config};
}
export function storeRegulatoryOffering(selected,candidate,{name,config,editingIndex=null}){
 const item={degree:String(candidate.degree||''),format:String(candidate.format||''),emec:String(candidate.emec||'').trim()};
 if(!degrees.includes(item.degree))throw Error('Selecione o grau acadêmico.');
 if(!item.format||!legalFormats(name,{...config,degree:item.degree}).includes(item.format))throw Error('Selecione um formato de oferta permitido para o curso e grau acadêmico.');
 if(item.emec&&!/^[0-9]{1,30}$/.test(item.emec))throw Error('O código e-MEC deve conter somente números, com até 30 posições.');
 if(selected.some((o,index)=>index!==editingIndex&&o.degree===item.degree&&o.format===item.format))throw Error('Esta combinação de grau acadêmico e formato já está cadastrada na lista.');
 const result=selected.map(o=>({...o}));
 if(editingIndex===null)result.push(item);else{if(!result[editingIndex])throw Error('Combinação não encontrada.');result[editingIndex]=item;}
 return result;
}
export function regulatoryOfferingListMarkup(selected,editable){
 if(!selected.length)return editable?'<p class="compact-note">Nenhuma combinação adicionada. Selecione grau, formato e código acima e clique em Adicionar.</p>':'<p class="compact-note">Nenhuma combinação cadastrada.</p>';
 return `<table class="mini-table reg-combination-table"><thead><tr><th>Grau acadêmico</th><th>Formato de oferta</th><th>Código e-MEC</th>${editable?'<th>Ações</th>':''}</tr></thead><tbody>${selected.map((o,index)=>`<tr><td>${esc(o.degree)}</td><td>${esc(formats[o.format]||o.format)}</td><td>${esc(o.emec||'Não informado')}</td>${editable?`<td><div class="reg-combination-actions"><button class="btn tiny" type="button" data-offering-edit="${index}">Editar</button><button class="btn tiny" type="button" data-offering-remove="${index}">Remover</button></div></td>`:''}</tr>`).join('')}</tbody></table>`;
}
export function confirmRegulationRename(root,preview){
 return new Promise(resolve=>{
  const dialog=document.createElement('dialog');dialog.className='approval-dialog regulatory-rename-dialog';
  dialog.setAttribute('aria-labelledby','reg-rename-title');
  dialog.innerHTML=`<h3 id="reg-rename-title">Confirmar alteração</h3><p>Já há matriz curricular vinculada a esse curso. Deseja prosseguir com a alteração?</p><p><strong>Nome atual:</strong> ${esc(preview.previous_name)}</p><p><strong>Novo nome:</strong> ${esc(preview.new_name)}</p><div class="actions"><button type="button" class="btn" data-rename-cancel>Não</button><button type="button" class="btn primary" data-rename-confirm>Sim</button></div>`;
  let finished=false;const finish=value=>{if(finished)return;finished=true;dialog.close();dialog.remove();resolve(value);};
  dialog.querySelector('[data-rename-cancel]').onclick=()=>finish(false);
  dialog.querySelector('[data-rename-confirm]').onclick=()=>finish(true);
  dialog.addEventListener('cancel',event=>{event.preventDefault();finish(false);});root.append(dialog);dialog.showModal();dialog.querySelector('[data-rename-cancel]').focus();
 });
}
export async function saveRegulationWithConfirmation({record,payload,api,confirmRename}){
 let finalPayload={...payload};
 if(record.id&&String(record.name)!==payload.name){
  const preview=await api('regulation_save',{...payload,preview_rename:true});
  if(preview.requires_confirmation){
   if(await confirmRename(preview)!==true)return false;
   finalPayload.rename_confirmation={confirmed:true,previous_name:preview.previous_name,new_name:preview.new_name,revision:preview.revision,matrix_count:preview.matrix_count};
  }
 }
 await api('regulation_save',finalPayload);return true;
}
export function regulationsPage(ctx){
 const {root,me,regs,courses,level,shell,input,select,safe,api,reload,toast,leave,createCourse}=ctx;
 const fields=(label,html)=>{const name=html.match(/name="([^"]+)"/)?.[1];return `<div class="field"><label for="reg-${name}">${label}</label>${html.replace(/^<(input|select)/,`<$1 id="reg-${name}"`)}</div>`;};
 const editable=level('regulations')>=2&&me.profiles.some(p=>['admin','regulation'].includes(p));
 const heading='<div class="panel-head"><h2>Cadastro Regulatório</h2><span class="pill">Diretoria de Regulação</span></div>';
 const panel=body=>`<div class="panel regulatory-panel">${heading}<div class="panel-body">${body}</div></div>`;
 function listing(){shell(panel(`<div class="toolbar reg-list-toolbar">${editable?'<button type="button" class="btn primary" id="reg-new">+ Novo cadastro</button>':''}</div>${regs.length?`<div class="reg-table-scroll"><table class="mini-table reg-list"><thead><tr><th>Curso</th><th>Código CINE</th><th>Área CINE</th><th>Situação</th><th>Ações</th></tr></thead><tbody>${regs.map((r,i)=>`<tr><td>${esc(r.name)}</td><td>${esc(r.config.cine)}</td><td>${esc(r.config.area)} — ${esc(cineAreas[r.config.area]||r.config.area)}</td><td>${validateRegulation({name:r.name,config:r.config}).length?'Em preenchimento':'Concluído'}</td><td class="reg-list-actions"><button class="btn tiny" data-reg="${i}">${editable?'Editar':'Visualizar'}</button>${me.profiles.includes('admin')&&availableCourseOfferings(r,courses).length?`<button class="btn tiny" data-create-course="${r.id}">Cadastrar novo curso</button>`:''}</td></tr>`).join('')}</tbody></table></div>`:'<p class="muted">Nenhum cadastro regulatório realizado.</p>'}`));
  root.querySelector('#reg-new')?.addEventListener('click',()=>edit({config:{degree:'Bacharelado',area:'',minHours:'',semMin:4,semMax:8,internshipPercent:null,practicePercent:null,formats:['presencial'],source:''}}));
  root.querySelectorAll('[data-reg]').forEach(b=>b.onclick=()=>edit(regs[b.dataset.reg]));
  root.querySelectorAll('[data-create-course]').forEach(b=>b.onclick=()=>safe(()=>createCourse(b.dataset.createCourse)));
 }
 function edit(record){const c=record.config;let selected=(record.id?regulatoryOfferings(record):[]).map(o=>({...o})),editingIndex=null;
  const areaOptions={'':'Selecionar',...Object.fromEntries(Object.entries(cineAreas).map(([k,v])=>[k,k+' — '+v]))};
  if(c.area&&!Object.hasOwn(areaOptions,c.area))areaOptions[c.area]=c.area+' — valor existente; selecione a área CINE';
  shell(panel(`<button type="button" class="btn" id="reg-back">← Voltar à lista</button><form id="reg-form"><fieldset class="reg-fieldset" ${editable?'':'disabled'}><div class="course-grid ident-grid reg-ident">${fields('Nome do curso',input('name',record.name,'text','required'))}${fields('Área CINE','<select name="area">'+Object.entries(areaOptions).sort(([a],[b])=>a.localeCompare(b)).map(([k,v])=>'<option value="'+esc(k)+'" '+(String(c.area??'')===k?'selected':'')+'>'+esc(v)+'</option>').join('')+'</select>')}${fields('Código CINE',input('cine',c.cine,'text','required'))}${fields('CH mínima legal (hora relógio)',input('minHours',c.minHours,'number','min="1" step="1" required'))}</div><section id="reg-format-reference" class="reg-format-reference" aria-live="polite"><h3>Graus, formatos de oferta e códigos e-MEC</h3><p class="compact-note">Habilite as combinações ofertadas. As restrições por curso, grau e área CINE continuam obrigatórias. Cada combinação possui seu próprio código e-MEC.</p>
  ${c.emec?'<p class="notice">Código e-MEC anterior, sem formato identificado: <strong>'+esc(c.emec)+'</strong>. Confira e informe na combinação correspondente. O código anterior será preservado.</p>':''}${editable?`<div class="reg-combination-builder">${fields('Grau acadêmico','<select name="offering_degree"><option value="">Selecionar grau</option>'+degrees.map(degree=>'<option value="'+esc(degree)+'">'+esc(degree)+'</option>').join('')+'</select>')}${fields('Formato de oferta','<select name="offering_format" disabled><option value="">Selecionar formato</option></select>')}${fields('Código e-MEC (opcional)','<input name="offering_emec" type="text" inputmode="numeric" maxlength="30" placeholder="Código e-MEC">')}<button class="btn primary" type="button" id="reg-offering-add">Adicionar</button></div><p class="compact-note">Adicione cada combinação à lista. Ao concluir, clique em Salvar para gravar o cadastro.</p><p id="reg-offering-feedback" class="reg-feedback" role="status"></p>`:''}<div id="reg-offerings" class="reg-combination-list">${regulatoryOfferingListMarkup(selected,editable)}</div></section></fieldset><p id="reg-feedback" role="status" class="reg-feedback"></p>${editable?'<div class="actions reg-save"><button type="submit" class="btn primary">Salvar</button></div>':'<p class="compact-note">Modo Visualizar. Seu perfil não permite alterar este cadastro.</p>'}</form>`));
  const form=root.querySelector('#reg-form');form.elements.area.required=true;
  const updateFormats=()=>{if(!editable)return;const degree=form.elements.offering_degree.value,format=form.elements.offering_format,previous=format.value,allowed=degrees.includes(degree)?legalFormats(form.elements.name.value,{...c,area:form.elements.area.value,degree}):[];format.innerHTML='<option value="">Selecionar formato</option>'+allowed.map(f=>'<option value="'+f+'">'+esc(formats[f])+'</option>').join('');format.disabled=!degree;format.value=allowed.includes(previous)?previous:'';};
  const resetBuilder=()=>{editingIndex=null;form.elements.offering_degree.value='';form.elements.offering_emec.value='';root.querySelector('#reg-offering-add').textContent='Adicionar';updateFormats();};
  const renderOfferings=()=>{root.querySelector('#reg-offerings').innerHTML=regulatoryOfferingListMarkup(selected,editable);if(!editable)return;
   root.querySelectorAll('[data-offering-edit]').forEach(button=>button.onclick=()=>{editingIndex=Number(button.dataset.offeringEdit);const item=selected[editingIndex];form.elements.offering_degree.value=item.degree;updateFormats();form.elements.offering_format.value=item.format;form.elements.offering_emec.value=item.emec||'';root.querySelector('#reg-offering-add').textContent='Atualizar';root.querySelector('#reg-offering-feedback').textContent='Edite os campos e clique em Atualizar para confirmar esta combinação.';form.elements.offering_degree.focus();});
   root.querySelectorAll('[data-offering-remove]').forEach(button=>button.onclick=()=>{selected=selected.filter((_,index)=>index!==Number(button.dataset.offeringRemove));resetBuilder();renderOfferings();ctx.onChange?.();root.querySelector('#reg-offering-feedback').textContent='Combinação removida da lista. Clique em Salvar para gravar a alteração.';});
  };
  if(editable){form.elements.offering_degree.addEventListener('change',updateFormats);root.querySelector('#reg-offering-add').onclick=()=>{try{const updating=editingIndex!==null;selected=storeRegulatoryOffering(selected,{degree:form.elements.offering_degree.value,format:form.elements.offering_format.value,emec:form.elements.offering_emec.value},{name:form.elements.name.value,config:{...c,area:form.elements.area.value},editingIndex});resetBuilder();renderOfferings();ctx.onChange?.();root.querySelector('#reg-offering-feedback').textContent=updating?'Combinação atualizada na lista. Clique em Salvar para gravar.':'Combinação adicionada à lista. Você pode adicionar outra combinação ou salvar o cadastro.';form.elements.offering_degree.focus();}catch(error){root.querySelector('#reg-offering-feedback').textContent=error.message;}};}
  for(const name of ['name','area'])form.elements[name].addEventListener('input',updateFormats);updateFormats();renderOfferings();
  root.querySelector('#reg-back').onclick=()=>leave(listing);
  form.onsubmit=e=>{e.preventDefault();if(!editable)return;safe(async()=>{if(form.elements.offering_degree.value||form.elements.offering_format.value||form.elements.offering_emec.value||editingIndex!==null){root.querySelector('#reg-offering-feedback').textContent='Clique em Adicionar ou Atualizar para incluir a combinação na lista antes de salvar.';return;}const payload=regulationPayload(record,new FormData(form),selected),errors=validateRegulation(payload);if(errors.length){root.querySelector('#reg-feedback').textContent=errors.join('\n');return;}const button=form.querySelector('[type="submit"]');button.disabled=true;try{const saved=await saveRegulationWithConfirmation({record,payload,api,confirmRename:preview=>confirmRegulationRename(root,preview)});if(!saved)return;await reload();toast('Cadastro regulatório salvo.');}finally{button.disabled=false;}});};
 }
 listing();
}
