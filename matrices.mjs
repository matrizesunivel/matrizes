import {formats,cols,labels,normal,totals,allowedFormats,courseParameters,distribution,minimumHours,internshipRequirement,internshipMinimum,moduleLabel,matrixOfferings,offeringKey,offeringLabel,matrixDegree} from './domain.mjs';
export const escapeHTML=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const esc=escapeHTML;
export const entryOptions=format=>format==='presencial'?{verao:'1º Entrada',inverno:'2º Entrada'}:{'01':'Entrada 01','02':'Entrada 02','03':'Entrada 03','04':'Entrada 04'};
export const entryLabel=(format,entry)=>entryOptions(format)[entry]||entry;
export const nucleusLabels={I:'I — Estudos de Formação Geral',II:'II — Aprendizagem e Aprofundamento dos Conteúdos Específicos',III:'III — Atividades Acadêmicas de Extensão',IV:'IV — Estágio Curricular Supervisionado'};
export function durationError(data,semesters,format,locked,config){
 if(!Number.isInteger(semesters)||semesters<1||semesters>30)return 'Informe uma duração inteira entre 1 e 30 semestres.';
 if(semesters<Number(config.semMin)||semesters>Number(config.semMax))return 'A duração deve respeitar os limites de integralização do curso.';
 const max=semesters*(format==='presencial'?1:2);
 if(max<Number(locked||0)||data.rows.some(r=>Number(r.period)>max)||Object.entries(data.certs||{}).some(([p,text])=>Number(p)>max&&String(text).trim()))return 'A duração não pode descartar disciplinas, certificações ou períodos concluídos.';
 return '';
}
export function periodTotals(data,format,period){const rows=data.rows.filter(r=>period===undefined||Number(r.period)===period);return Object.fromEntries(['ch',...cols(format)].map(k=>[k,rows.reduce((n,r)=>n+Number(r[k]||0),0)]));}
export function summaryMarkup(data,format){
 const t=totals(data,format),sum=k=>data.rows.reduce((n,r)=>n+Number(r[k]||0),0),tc=data.rows.reduce((n,r)=>n+(r.tc?Number(r.ch||0):0),0);
 const rows=format==='presencial'?[['Total Carga Horária do Curso (hora relógio)',t.total],['Carga Horária Presencial',t.presential],['Carga Horária EaD no Curso',t.distance],['Carga Horária de Estágio',t.internship],['Carga Horária de Extensão',t.extension],['Carga Horária do Trabalho de Conclusão de Curso (TCC)',tc],['Carga Horária de Atividades Complementares (AC)',t.ac]]:[['Total Carga Horária do Curso (hora relógio)',t.total],['Carga Horária de Prova Presencial',sum('prova')],['Carga Horária Síncrona Mediada',t.mediated],['Carga Horária de Extensão',t.extension],['Carga Horária Teórica EaD',sum('eadAssincrona')+sum('eadSincrona')],['Carga Horária de Estágio',t.internship],['Carga Horária de Atividades Complementares (AC)',t.ac],['Carga Horária do Trabalho de Conclusão de Curso (TCC)',tc],['Carga Horária Prática Presencial (se houver)',t.practice]];
 const line=([label,h],cls='')=>`<tr class="${cls}"><td>${esc(label)}</td><td>${Number.isFinite(h)?h:'—'}</td><td>${Number.isFinite(h)&&Number.isFinite(t.total)?(t.total?100*h/t.total:0).toFixed(1)+'%':'—'}</td></tr>`;
 return `<table class="matrix-summary-table"><thead><tr><th>SÍNTESE DA CARGA HORÁRIA DA MATRIZ</th><th>HORAS</th><th>PERCENTUAL</th></tr></thead><tbody>${rows.map(r=>line(r)).join('')}${line(['Carga Horária Total Presencial no Curso',t.presential],'grand')}${line(['Carga Horária Total EaD no Curso',t.distance],'grand')}</tbody></table>${format==='presencial'?'':'<p class="compact-note">AC integra o total EaD. Prática presencial é um indicador separado, fora dos dois totalizadores.</p>'}`;
}
export const matrixEditingHint='Edite diretamente as células. Cada módulo/semestre admite múltiplas disciplinas. Em cursos de Licenciatura, a coluna Núcleo (I a IV) é obrigatória e aparece automaticamente.';
export const periodLabel=(format,period)=>format==='presencial'?period+'º SEMESTRE':moduleLabel(period);
export const periodCount=matrix=>Number(matrix.data.semesters)*(matrix.format==='presencial'?1:2);
function movablePeriod(matrix,period){
 if(matrix.status!=='draft')throw Error('Somente rascunhos podem ser reorganizados.');
 if(!Array.isArray(matrix.data.rows)||matrix.data.rows.some(row=>!Number.isInteger(Number(row.period))||Number(row.period)<1||Number(row.period)>periodCount(matrix)))throw Error('Corrija os períodos inválidos antes de reorganizar.');
 if(!Number.isInteger(period)||period<1||period>periodCount(matrix))throw Error('Período inválido.');
 if(period<=Number(matrix.locked_periods||0))throw Error('Períodos concluídos não podem ser movidos, deslocados ou receber disciplinas.');
}
export function movePeriod(matrix,from,to){
 movablePeriod(matrix,from);movablePeriod(matrix,to);
 const data=structuredClone(matrix.data);if(from===to)return data;
 const sequence=Array.from({length:periodCount(matrix)},(_,i)=>i+1);
 sequence.splice(to-1,0,sequence.splice(from-1,1)[0]);
 const positions=new Map(sequence.map((old,index)=>[old,index+1]));
 const locked=Number(matrix.locked_periods||0),protectedRows=data.rows.filter(row=>Number(row.period)<=locked);
 data.rows=[...protectedRows,...data.rows.filter(row=>Number(row.period)>locked).map(row=>({...row,period:positions.get(Number(row.period))})).sort((a,b)=>a.period-b.period)];
 return data;
}
export function moveDisciplines(matrix,indices,to,position=Infinity){
 movablePeriod(matrix,to);
 const chosen=[...new Set(indices)].sort((a,b)=>a-b);
 if(!chosen.length)throw Error('Selecione ao menos uma disciplina.');
 for(const index of chosen){if(!Number.isInteger(index)||!matrix.data.rows[index])throw Error('Disciplina não encontrada.');movablePeriod(matrix,Number(matrix.data.rows[index].period));}
 if(position!==Infinity&&(!Number.isInteger(position)||position<0))throw Error('Posição inválida.');
 const data=structuredClone(matrix.data),picked=new Set(chosen),moved=chosen.map(index=>({...data.rows[index],period:to})),remaining=data.rows.filter((_,index)=>!picked.has(index));
 const groups=Array.from({length:periodCount(matrix)},(_,i)=>remaining.filter(row=>Number(row.period)===i+1));
 groups[to-1].splice(Math.min(position,groups[to-1].length),0,...moved);const locked=Number(matrix.locked_periods||0);data.rows=[...remaining.filter(row=>Number(row.period)<=locked),...groups.slice(locked).flat()];return data;
}
export function movementToolbar(matrix,editable,state){
 if(!editable)return '';
 return `<div class="matrix-movement-tools"><p class="compact-note">Arraste pela alça ⠿ para mover blocos ou disciplinas. A sequência e os anos são atualizados automaticamente. As alterações dependem de Salvar rascunho.</p><div class="actions"><button type="button" class="btn" id="move-selected">Mover disciplinas selecionadas</button><button type="button" class="btn" id="undo-movement" ${state.undo.length?'':'disabled'}>Desfazer movimentação</button></div><p id="movement-feedback" role="status" aria-live="polite"></p></div>`;
}
function moveDialog(root,matrix,block,from,indices){return new Promise(resolve=>{
 const dialog=document.createElement('dialog');dialog.className='matrix-move-dialog';
 const locked=Number(matrix.locked_periods||0),max=periodCount(matrix),periods=Array.from({length:max-locked},(_,i)=>i+locked+1);
 dialog.innerHTML=`<h3>${block?'Mover '+esc(periodLabel(matrix.format,from)):'Mover '+indices.length+' disciplina(s)'}</h3><p>${block?'Os demais blocos serão deslocados automaticamente.':'As disciplinas selecionadas serão mantidas na ordem atual.'}</p><form><label>Posição de destino<select name="period">${periods.map(p=>`<option value="${p}" ${p===from?'selected':''}>${esc(periodLabel(matrix.format,p))}</option>`).join('')}</select></label>${block?'':'<label>Posição no período<select name="position"></select></label>'}<div class="actions"><button type="button" class="btn" data-cancel>Cancelar</button><button class="btn primary" type="submit">Mover</button></div></form>`;
 root.append(dialog);const form=dialog.querySelector('form');
 const update=()=>{if(block)return;const chosen=new Set(indices),count=matrix.data.rows.filter((row,index)=>!chosen.has(index)&&Number(row.period)===Number(form.elements.period.value)).length;form.elements.position.innerHTML=Array.from({length:count+1},(_,i)=>`<option value="${i}">${i===count?'Ao final':i===0?'No início':'Antes da disciplina '+(i+1)}</option>`).join('');form.elements.position.value=String(count);};
 form.elements.period.onchange=update;update();let done=false;const finish=value=>{if(done)return;done=true;dialog.close();dialog.remove();resolve(value);};
 dialog.querySelector('[data-cancel]').onclick=()=>finish(null);dialog.oncancel=e=>{e.preventDefault();finish(null);};form.onsubmit=e=>{e.preventDefault();finish({period:Number(form.elements.period.value),position:block?0:Number(form.elements.position.value)});};dialog.showModal();form.elements.period.focus();
});}
export function bindMatrixMovement({root,matrix,editable,state,apply,safe}){
 if(!editable)return;
 const table=root.querySelector('#matrix-table'),hasCerts=()=>Object.entries(matrix.data.certs||{}).some(([period,text])=>Number(period)>Number(matrix.locked_periods||0)&&String(text).trim());
 const perform=(next,period)=>{
  if(JSON.stringify(next.rows)===JSON.stringify(matrix.data.rows))return;
  state.undo.push({data:structuredClone(matrix.data),certReview:state.certReview});if(state.undo.length>30)state.undo.shift();
  if(hasCerts())state.certReview=true;
  apply(next);root.querySelector(`[data-block="${period}"]`)?.scrollIntoView({block:'nearest'});
  const feedback=root.querySelector('#movement-feedback');if(feedback)feedback.textContent='Sequência atualizada. Alterações ainda não salvas.';
 };
 const picked=()=>[...root.querySelectorAll('[data-pick-row]:checked')].map(el=>Number(el.dataset.pickRow));
 const chooseRows=indices=>safe(async()=>{if(!indices.length)throw Error('Selecione ao menos uma disciplina.');const answer=await moveDialog(root,matrix,false,Number(matrix.data.rows[indices[0]].period),indices);if(answer)perform(moveDisciplines(matrix,indices,answer.period,answer.position),answer.period);});
 root.querySelectorAll('[data-move-block]').forEach(button=>button.onclick=()=>safe(async()=>{const from=Number(button.dataset.moveBlock),answer=await moveDialog(root,matrix,true,from,[]);if(answer)perform(movePeriod(matrix,from,answer.period),answer.period);}));
 root.querySelectorAll('[data-move-row]').forEach(button=>button.onclick=()=>chooseRows([Number(button.dataset.moveRow)]));
 root.querySelector('#move-selected').onclick=()=>chooseRows(picked());
 root.querySelector('#undo-movement').onclick=()=>{const previous=state.undo.pop();if(!previous)return;state.certReview=previous.certReview;apply(previous.data);};
 // Non-movement edits invalidate undo snapshots so no subsequent edit can be lost.
 const invalidate=()=>{state.undo=[];const button=root.querySelector('#undo-movement');if(button)button.disabled=true;};
 table.addEventListener('input',event=>{if(event.target.matches('[data-field],#ac'))invalidate();});
 root.querySelectorAll('#duration,[data-cert],[data-cert-check]').forEach(el=>el.addEventListener('input',invalidate));
 root.querySelectorAll('[data-add],[data-remove]').forEach(el=>el.addEventListener('click',invalidate));
 // Pointer capture provides the same drag behavior with mouse, pen and touch.
 let dragging=null,frame=0;
 const clean=()=>{table.querySelectorAll('.move-drop-before,.move-drop-after,.move-dragging').forEach(el=>el.classList.remove('move-drop-before','move-drop-after','move-dragging'));};
 const destination=()=>{const element=document.elementFromPoint(dragging.x,dragging.y),body=element?.closest('[data-block]');if(!body||!table.contains(body)||Number(body.dataset.block)<=Number(matrix.locked_periods||0))return null;return {body,element,to:Number(body.dataset.block)};};
 const mark=()=>{clean();const dest=destination();if(!dest)return;const target=dragging.block?dest.body:dest.element.closest('[data-row]')||dest.body,after=dragging.block?dragging.index<dest.to:dragging.y>target.getBoundingClientRect().top+target.getBoundingClientRect().height/2;target.classList.add(after?'move-drop-after':'move-drop-before');};
 const scroll=()=>{if(!dragging?.active)return;const delta=dragging.y<75?-14:dragging.y>window.innerHeight-75?14:0;if(delta){window.scrollBy(0,delta);mark();}frame=requestAnimationFrame(scroll);};
 root.querySelectorAll('[data-drag-block],[data-drag-row]').forEach(handle=>{
  handle.draggable=false;
  handle.onpointerdown=event=>{if(event.button!==0||!event.isPrimary)return;event.preventDefault();const block=handle.hasAttribute('data-drag-block'),index=Number(block?handle.dataset.dragBlock:handle.dataset.dragRow),selected=picked();dragging={...(block?{block:true,index}:{block:false,indices:selected.includes(index)?selected:[index]}),x:event.clientX,y:event.clientY,startX:event.clientX,startY:event.clientY,active:false};handle.setPointerCapture(event.pointerId);};
  handle.onpointermove=event=>{if(!dragging)return;dragging.x=event.clientX;dragging.y=event.clientY;if(!dragging.active&&Math.hypot(event.clientX-dragging.startX,event.clientY-dragging.startY)>5){dragging.active=true;frame=requestAnimationFrame(scroll);}if(dragging.active){event.preventDefault();mark();}};
  const cancel=()=>{cancelAnimationFrame(frame);dragging=null;clean();};
  handle.onpointercancel=cancel;
  handle.onlostpointercapture=cancel;
  handle.onpointerup=event=>{if(!dragging)return;dragging.x=event.clientX;dragging.y=event.clientY;const move=dragging,dest=move.active?destination():null;cancel();if(handle.hasPointerCapture(event.pointerId))handle.releasePointerCapture(event.pointerId);if(!dest)return;safe(async()=>{if(move.block){perform(movePeriod(matrix,move.index,dest.to),dest.to);return;}const target=dest.element.closest('[data-row]');let position=Infinity;if(target){const index=Number(target.dataset.row),selected=new Set(move.indices);if(selected.has(index))return;const remaining=matrix.data.rows.map((row,index)=>({row,index})).filter(x=>Number(x.row.period)===dest.to&&!selected.has(x.index));const at=remaining.findIndex(x=>x.index===index);if(at>=0)position=at+(event.clientY>target.getBoundingClientRect().top+target.getBoundingClientRect().height/2?1:0);}perform(moveDisciplines(matrix,move.indices,dest.to,position),dest.to);});};
 });
}
export function identificationMarkup({matrix:m,course:c,regulation:r},editable=false){
 const cfg={...r.config,...courseParameters({...c,regulation:r})},d=distribution(c.name,cfg,m.format),t=totals(m.data,m.format);
 const field=(label,value,extra='')=>'<label class="matrix-reference-field"><span>'+esc(label)+'</span><input readonly value="'+esc(value)+'" '+extra+'></label>';
 const hours=percent=>Number.isFinite(t.total)?minimumHours(t.total,percent)+' h':'—';
 const panel=(heading,body,badge='')=>'<section class="panel matrix-reference-block"><div class="panel-head"><h2>'+heading+'</h2>'+badge+'</div><div class="panel-body">'+body+'</div></section>';
 const internship=internshipRequirement(cfg);
 const legal=panel('Requisitos legais do curso','<div class="matrix-legal-grid">'+field('Grau acadêmico',cfg.degree)+field('CH mínima legal (hora relógio)',cfg.minHours)+field('Estágio mínimo previsto na DCN',!internship.valid?'Requisito inválido':internship.type==='none'?'Não se aplica':internship.value+(internship.type==='hours'?' h (carga horária fixa)':'% da CH total'))+field('% Extensão','10%')+field('CH mínima de extensão (h)',hours(10),'data-course-minimum="10"')+field('Estágio mínimo (h)',!internship.valid?'—':internship.type==='none'?'Não se aplica':internshipMinimum(t.total,cfg)+' h',internship.valid&&internship.type==='percent'?'data-course-minimum="'+esc(internship.value)+'"':'')+(cfg.practicePercent===null?'':field('Prática mínima prevista na DCN',cfg.practicePercent+'%'))+'</div>');
 const identity=panel('Identificação da matriz','<div class="matrix-identity-grid">'+field('Curso',c.name)+field('Etiqueta da matriz',offeringLabel(m.label_snapshot||{degree:cfg.degree,format:m.format,emec:cfg.emec}))+field('Formato de oferta da matriz',formats[m.format])+field('Ano da matriz',m.year)+field('Entrada',entryLabel(m.format,m.entry))+field('Integralização mínima (semestres)',cfg.semMin)+field('Integralização máxima (semestres)',cfg.semMax)+'<label class="matrix-reference-field"><span>Duração da matriz (semestres)</span><input id="duration" type="number" step="1" min="'+esc(cfg.semMin||1)+'" max="'+esc(cfg.semMax||30)+'" value="'+esc(m.data.semesters)+'" '+(editable?'':'disabled')+'></label></div><p class="notice">Os campos de CH mínima, estágio e integralização são vinculados ao Cadastro de Cursos. Para alterá-los, use o cadastro correspondente. A identificação desta matriz é preservada; a duração respeita os limites do curso.</p>','<span class="pill">'+esc(({draft:'Rascunho',review:'Em aprovação',approved:'Aprovada'})[m.status])+' · v'+esc(m.version)+'</span>');
 const normative=panel('Presencialidade e enquadramento normativo','<div class="matrix-format-reference"><strong>'+esc(c.display_name||c.name)+' · '+esc(formats[m.format])+'</strong><div class="matrix-format-pills"><span>Presencial mínimo: <strong>'+d.pres+'%</strong></span><span>Presencial ou síncrona mediada: <strong>'+d.comp+'%</strong></span><span>EaD de referência: <strong>'+(100-d.pres-d.comp)+'%</strong></span></div><p class="compact-note">'+(d.blocked?'Formato não permitido para o curso, grau ou área CINE.':'Percentuais de referência conforme o enquadramento do curso, grau e área CINE. Extensão e estágio consideram a carga horária total da matriz, incluindo AC; mínimos fracionários exigem o inteiro imediatamente superior.')+'</p></div>');
 return legal+identity+normative;
}
export function matrixTableMarkup({matrix:m,course:c,regulation:r},editable){
 const d=m.data,config={...r.config,...courseParameters({...c,regulation:r})},lic=normal(config.degree)==='licenciatura',columns=cols(m.format),pres=m.format==='presencial',span=columns.length+6+(lic?1:0)+(pres?1:0),count=Number(d.semesters)*(pres?1:2);
 const disabled=on=>on?'':'disabled',integer=(key,value,on)=>`<input data-field="${key}" type="number" min="0" step="1" value="${esc(value??0)}" ${disabled(on)} aria-label="${esc(labels[key])}">`;
 const sumrow=(label,period,cls)=>{const v=periodTotals(d,m.format,period);return `<tr class="${cls}" data-totals="${period??'all'}"><td></td><td>${label}</td><td></td>${lic?'<td></td>':''}${['ch',...columns].map(k=>`<td data-total="${k}">${v[k]}</td>`).join('')}${pres?'<td></td>':''}<td></td><td></td></tr>`;};
 let html=Array.from({length:count},(_,i)=>{const period=i+1,locked=period<=Number(m.locked_periods||0),on=editable&&!locked;
 return `<tbody data-block="${period}"><tr class="period"><td colspan="${span}"><div class="period-wrap"><strong>${periodLabel(m.format,period)}${locked?' · concluído (protegido)':''}</strong>${on?`<div class="period-tools"><button type="button" class="btn tiny move-handle" draggable="true" data-drag-block="${period}" aria-label="Arrastar ${periodLabel(m.format,period)}" title="Arraste para mover o bloco inteiro">⠿</button><button type="button" class="btn tiny" data-move-block="${period}">Mover ${pres?'semestre':'módulo'}</button><button type="button" class="btn tiny" data-add="${period}">+ Disciplina</button></div>`:''}</div></td></tr><tr><th>Nº</th><th class="name">DISCIPLINA</th><th>EIXO</th>${lic?'<th>NÚCLEO</th>':''}<th>CH TOTAL</th>${columns.map(k=>`<th>${labels[k]}</th>`).join('')}${pres?'<th title="Disciplinas online têm carga horária integral a distância e gestão em parceria com o NEAD.">É disciplina online (DO)? ⓘ</th>':''}<th>A DISCIPLINA É TC?</th><th>AÇÃO</th></tr>${d.rows.map((row,j)=>({row,j})).filter(({row})=>Number(row.period)===period).map(({row,j},n)=>`<tr data-row="${j}"><td>${n+1}</td><td><div class="discipline-name-cell">${on?`<div class="discipline-pick"><input type="checkbox" data-pick-row="${j}" aria-label="Selecionar disciplina ${n+1}, período ${period}"><button type="button" draggable="true" class="move-handle" data-drag-row="${j}" aria-label="Arrastar disciplina ${n+1}, período ${period}" title="Arraste para reorganizar a disciplina">⠿</button></div>`:''}<input data-field="name" value="${esc(row.name)}" maxlength="2000" aria-label="Disciplina ${n+1}, período ${period}" ${disabled(on)}></div></td><td><select data-field="axis" aria-label="Eixo" ${disabled(on)}><option value="">Selecionar</option>${[...new Set([...(config.axes||[]),...(row.axis?[row.axis]:[])])].map(a=>`<option value="${esc(a)}" ${a===row.axis?'selected':''}>${esc(a)}</option>`).join('')}</select></td>${lic?`<td><select data-field="nucleus" aria-label="Núcleo" ${disabled(on)}><option value="">Selecionar</option>${Object.entries(nucleusLabels).map(([k,label])=>`<option value="${k}" ${row.nucleus===k?'selected':''}>${label}</option>`).join('')}</select></td>`:''}<td>${integer('ch',row.ch,on)}</td>${columns.map(k=>`<td>${integer(k,row[k],on)}</td>`).join('')}${pres?`<td><input data-field="online" type="checkbox" aria-label="Disciplina online" ${row.online?'checked':''} ${disabled(on)}></td>`:''}<td><input data-field="tc" type="checkbox" aria-label="Disciplina é TC" ${row.tc?'checked':''} ${disabled(on)}></td><td>${on?`<div class="discipline-actions"><button type="button" class="btn tiny" data-move-row="${j}" title="Mover disciplina" aria-label="Mover disciplina ${n+1}, período ${period}">↕</button><button type="button" class="btn tiny danger" data-remove="${j}" title="Excluir disciplina">✕</button></div>`:''}</td></tr>`).join('')}${sumrow('TOTAL DO '+(pres?'SEMESTRE':'MÓDULO'),period,'subtotal')}</tbody>`;
 }).join('');
 html+=`<tbody>${sumrow('TOTAL GERAL DA MATRIZ',undefined,'grand')}</tbody><tbody class="matrix-ac"><tr><td>—</td><td colspan="2"><strong>ATIVIDADES COMPLEMENTARES</strong></td><td colspan="${span-3}"><label>CH (h): <input id="ac" type="number" min="0" step="1" value="${esc(d.ac)}" ${disabled(editable)} aria-label="Carga horária de atividades complementares"></label></td></tr></tbody>${lic?'':`<tbody class="optional-libras"><tr><td>—</td><td><strong>LIBRAS (OPTATIVA)</strong></td><td colspan="${span-2}">Carga horária: 80 h · fora do total da matriz</td></tr></tbody>`}`;
 const colKeys=['number','name','axis',...(lic?['nucleus']:[]),'ch',...columns,...(pres?['online']:[]),'tc','action'],fixed={number:3,name:24,axis:10,nucleus:8,online:4,tc:4,action:4},remaining=100-colKeys.reduce((sum,key)=>sum+(fixed[key]||0),0),numericCount=colKeys.filter(key=>!fixed[key]).length;
 return '<colgroup>'+colKeys.map(key=>'<col data-column="'+key+'" style="width:'+(fixed[key]||remaining/numericCount)+'%">').join('')+'</colgroup>'+html;
}
export function certificationsMarkup({matrix:m,course:c,regulation:r},editable){
 if(normal(courseParameters({...c,regulation:r}).degree)!=='tecnologo')return '';
 const count=m.data.semesters*(m.format==='presencial'?1:2),certs=m.data.certs||{};
 // Keep an existing final-period certification visible; never drop legacy content.
 const periods=Array.from({length:Math.max(0,count-1)},(_,i)=>i+1);if(certs[count])periods.push(count);
 return `<div id="certification-options" class="notice"><strong>Certificações intermediárias entre períodos</strong><p>Marque após o módulo/semestre correspondente. O salvamento é explícito.</p><div class="cert-grid">${periods.map(p=>{const locked=p<=Number(m.locked_periods||0),value=certs[p]||'';return `<div class="cert-item"><label><input type="checkbox" data-cert-check="${p}" ${value?'checked':''} ${editable&&!locked?'':'disabled'}> Inserir certificação após ${m.format==='presencial'?'semestre':'módulo'} ${p}${locked?' · protegido':''}</label><input data-cert="${p}" maxlength="2000" aria-label="Nome da certificação do período ${p}" placeholder="Nome da certificação intermediária" value="${esc(value)}" ${editable&&!locked&&value?'':'disabled'}></div>`;}).join('')}</div></div>`;
}
export function refreshMatrixTotals(root,data,format){
 root.querySelector('#summary').innerHTML=summaryMarkup(data,format);
 root.querySelectorAll('[data-course-minimum]').forEach(el=>{el.value=Number.isFinite(totals(data,format).total)?minimumHours(totals(data,format).total,Number(el.dataset.courseMinimum))+' h':'—';});
 root.querySelectorAll('[data-totals]').forEach(tr=>{const v=periodTotals(data,format,tr.dataset.totals==='all'?undefined:Number(tr.dataset.totals));tr.querySelectorAll('[data-total]').forEach(td=>td.textContent=Number.isFinite(v[td.dataset.total])?v[td.dataset.total]:'—');});
}
export function guardIntegerInputs(root){
 root.querySelectorAll('input[type="number"]').forEach(el=>{el.addEventListener('wheel',e=>e.preventDefault(),{passive:false});el.addEventListener('keydown',e=>{if(['ArrowUp','ArrowDown','e','E','+','-','. ','.',','].includes(e.key))e.preventDefault();});});
}
export function exportOptions(root,kind,format,status){return new Promise(resolve=>{
 const dialog=document.createElement('dialog');dialog.id='matrix-export-dialog';dialog.innerHTML=`<div class="export-dialog-body"><h3>Exportar ${{pdf:'PDF',docx:'Word',xlsx:'Excel','axes-docx':'Eixos (Word)'}[kind]}</h3><p>Selecione as colunas adicionais que deseja incluir no arquivo.</p><label class="export-check"><input type="checkbox" name="axis"><span>Inserir a visualização da coluna eixo na exportação do arquivo.</span></label>${format==='presencial'?'<label class="export-check"><input type="checkbox" name="online"><span>Inserir a visualização da coluna Disciplina online (DO) na exportação do arquivo.</span></label>':''}<label class="export-check"><input type="checkbox" name="tc"><span>Inserir a visualização da coluna A disciplina é TC? na exportação do arquivo.</span></label>${kind==='pdf'&&status==='approved'?'<label class="export-check"><input type="checkbox" name="audit"><span>Exibir auditoria de aprovação</span></label>':''}<div class="actions"><button class="btn" id="cancel-export">Cancelar</button><button class="btn primary" id="confirm-export">Confirmar exportação</button></div></div>`;
 root.append(dialog);let done=false;const finish=value=>{if(done)return;done=true;dialog.close();dialog.remove();resolve(value);};dialog.oncancel=e=>{e.preventDefault();finish(null);};dialog.querySelector('#cancel-export').onclick=()=>finish(null);dialog.querySelector('#confirm-export').onclick=()=>finish(Object.fromEntries(['axis','online','tc',...(kind==='pdf'&&status==='approved'?['audit']:[])].map(k=>[k,!!dialog.querySelector(`[name="${k}"]`)?.checked])));dialog.showModal();
});}
export function newMatrixPage({root,shell,panel,api,courses,matrices,canEdit,safe,open,back}){
 const available=courses.filter(c=>canEdit(c.id)&&matrixOfferings(c).length>0);
 const options=values=>Object.entries(values).map(([value,label])=>'<option value="'+esc(value)+'">'+esc(label)+'</option>').join('');
 shell(panel('Cadastrar nova matriz independente','<button class="btn" id="back-matrix-list">← Voltar à relação de matrizes</button><p>Selecione o curso e uma etiqueta do Cadastro Regulatório. Grau acadêmico, formato de oferta e código e-MEC serão vinculados à matriz.</p>'+(available.length?'<form id="new-matrix-form"><div class="fields"><label>Curso<select name="course_id" required>'+options(Object.fromEntries(available.map(c=>[c.id,c.name])))+'</select></label><label class="matrix-label-select">Etiqueta da matriz — grau, formato e código e-MEC<select name="offering" required></select></label><label>Ano da matriz<input name="year" type="number" min="2020" max="2100" step="1" value="'+new Date().getFullYear()+'" required></label><label>Entrada<select name="entry"></select></label><label>Duração em semestres<input name="semesters" type="number" min="1" max="30" step="1" required></label></div><p id="matrix-creation-info" class="notice" aria-live="polite"></p><button class="btn primary" id="create-matrix">Criar rascunho</button><button type="button" class="btn" id="existing-matrix" hidden>Abrir matriz existente</button></form>':'<p class="notice">Nenhum curso com etiqueta permitida disponível para edição. Verifique o Cadastro Regulatório, o vínculo de curso e a permissão de Matrizes Curriculares.</p>')));
 root.querySelector('#back-matrix-list').onclick=back;const form=root.querySelector('form');if(!form)return;
 let existing;
 const course=()=>available.find(c=>c.id===form.elements.course_id.value);
 const selected=()=>matrixOfferings(course()).find(o=>offeringKey(o)===form.elements.offering.value);
 const check=()=>{const label=selected();existing=matrices.find(m=>m.course_id===course().id&&matrixDegree(m)===label.degree&&m.format===label.format&&String(m.year)===form.elements.year.value&&m.entry===form.elements.entry.value);root.querySelector('#existing-matrix').hidden=!existing;root.querySelector('#create-matrix').disabled=!!existing;root.querySelector('#matrix-creation-info').textContent=existing?'Já existe uma matriz com esta etiqueta, ano e entrada. Abra a matriz existente; revisões partem da última versão aprovada.':'Integralização: '+courseParameters(course()).semMin+' a '+courseParameters(course()).semMax+' semestres. '+offeringLabel(label);};
 const offeringChanged=()=>{form.elements.entry.innerHTML=options(entryOptions(selected().format));check();};
 const courseChanged=()=>{const cfg=courseParameters(course());form.elements.offering.innerHTML=options(Object.fromEntries(matrixOfferings(course()).map(o=>[offeringKey(o),offeringLabel(o)])));form.elements.semesters.value=cfg.semMin||1;form.elements.semesters.min=cfg.semMin||1;form.elements.semesters.max=cfg.semMax||30;offeringChanged();};
 form.elements.course_id.onchange=courseChanged;form.elements.offering.onchange=offeringChanged;form.elements.entry.onchange=check;form.elements.year.oninput=check;courseChanged();guardIntegerInputs(root);
 root.querySelector('#existing-matrix').onclick=()=>safe(()=>open(existing.id));
 form.onsubmit=e=>{e.preventDefault();safe(async()=>{check();if(existing)return;const label=selected(),semesters=Number(form.elements.semesters.value),error=durationError({rows:[],certs:{}},semesters,label.format,0,courseParameters(course()));if(error)throw Error(error);const matrix=await api('matrix_create',{course_id:course().id,degree:label.degree,format:label.format,regulation_revision:course().regulation.revision,data:{semesters,ac:0,rows:[],certs:{}},year:Number(form.elements.year.value),entry:form.elements.entry.value});await open(matrix.id);});};
}
export function copiedMatrixSnapshot(source,course,year,entry){
 const origin=source.matrix,degree=matrixDegree(origin),label=matrixOfferings(course).find(o=>o.degree===degree&&o.format===origin.format);
 if(!['draft','approved'].includes(origin.status)||!origin.id)throw Error('Selecione uma matriz aprovada ou um rascunho salvo.');
 if(course.id!==origin.course_id||!label)throw Error('A etiqueta da matriz de origem não está permitida no curso atual.');
 if(!Number.isInteger(year)||year<2020||year>2100||!Object.hasOwn(entryOptions(origin.format),entry))throw Error('Ano ou entrada inválidos.');
 if(year===Number(origin.year)&&entry===origin.entry)throw Error('Escolha outro ano ou outra entrada para a nova matriz.');
 const data=structuredClone(origin.data);delete data._calculation;
 const currentCourse={...course,regulatory_degree:degree,config:{...course.config,degree}};
 const regulation={...course.regulation,config:{...course.regulation.config,...course.config,degree}};
 return {matrix:{id:null,course_id:course.id,label_degree:degree,label_snapshot:{...label,regulation_id:course.regulation_id},format:origin.format,year,entry,version:'1',status:'draft',revision:0,round:0,step:0,locked_periods:0,data,source_matrix_id:origin.id,source_matrix_revision:origin.revision,source_matrix_version:origin.version},course:currentCourse,regulation,events:[]};
}
export function copyMatrixPage({root,shell,panel,source,course,matrices,safe,prepare,open,back}){
 const m=source.matrix,entries=entryOptions(m.format),year=Number(m.year),first=Object.keys(entries).find(entry=>entry!==m.entry)||Object.keys(entries)[0];
 shell(panel('Criar matriz a partir desta','<button class="btn" id="copy-back">← Voltar</button><p>A nova matriz manterá curso, grau e formato. Disciplinas, cargas horárias, AC e certificações serão aproveitadas. A origem permanece intacta, e aprovações e solicitações de ajustes não serão copiadas.</p><p class="notice"><strong>'+esc(course.name)+'</strong> · '+esc(offeringLabel(m.label_snapshot||{degree:matrixDegree(m),format:m.format,emec:''}))+' · Origem: '+esc(m.year)+' · '+esc(entryLabel(m.format,m.entry))+' · versão '+esc(m.version)+'</p><form id="copy-matrix-form"><div class="fields"><label>Ano da nova matriz<input name="year" type="number" min="2020" max="2100" step="1" value="'+year+'" required></label><label>Entrada da nova matriz<select name="entry">'+Object.entries(entries).map(([value,label])=>'<option value="'+value+'" '+(value===first?'selected':'')+'>'+esc(label)+'</option>').join('')+'</select></label></div><p id="copy-feedback" class="notice" aria-live="polite"></p><div class="actions"><button class="btn primary" id="prepare-copy">Preparar rascunho</button><button type="button" class="btn" id="open-copy-existing" hidden>Abrir matriz existente</button></div></form>'));
 const form=root.querySelector('#copy-matrix-form');let existing;
 const check=()=>{existing=matrices.filter(x=>x.course_id===m.course_id&&matrixDegree(x)===matrixDegree(m)&&x.format===m.format&&String(x.year)===form.elements.year.value&&x.entry===form.elements.entry.value&&!x.deleted_at).sort((a,b)=>String(b.created_at||'').localeCompare(String(a.created_at||'')))[0];const same=Number(form.elements.year.value)===year&&form.elements.entry.value===m.entry;root.querySelector('#prepare-copy').disabled=!!existing||same;root.querySelector('#open-copy-existing').hidden=!existing;root.querySelector('#copy-feedback').textContent=existing?'Já existe matriz para este destino. Abra o registro existente; ele não será sobrescrito.':same?'Escolha outro ano ou outra entrada.':'O conteúdo será preparado na tela. Use Salvar rascunho para gravar a nova matriz e iniciar seu processo independente.';};
 form.elements.year.oninput=check;form.elements.entry.onchange=check;check();guardIntegerInputs(root);
 root.querySelector('#copy-back').onclick=back;root.querySelector('#open-copy-existing').onclick=()=>safe(()=>open(existing.id));
 form.onsubmit=event=>{event.preventDefault();safe(async()=>{check();if(existing||root.querySelector('#prepare-copy').disabled)return;const result=copiedMatrixSnapshot(source,course,Number(form.elements.year.value),form.elements.entry.value),error=durationError(result.matrix.data,result.matrix.data.semesters,m.format,0,courseParameters(course));if(error)throw Error(error);await prepare(result);});};
}
