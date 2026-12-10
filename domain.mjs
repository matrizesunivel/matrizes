export const roles={admin:'Administrador',coordinator:'Coordenador de Curso',area:'Coordenador de Área',pedagogic:'Coordenação Pedagógica',academic:'Direção Acadêmica',nead:'Coordenação NEAD',pedagogic_academic:'Coordenação Pedagógica / Direção Acadêmica',regulation:'Diretoria de Regulação',secretariat:'Secretaria Acadêmica'};
export const legacyStages=['area','pedagogic','academic','regulation','secretariat'];
export const stages=['area','nead','pedagogic_academic','regulation','secretariat'];
export const assignmentStages=['area','nead','regulation','secretariat','academic'];
export const substitutionStages=['area','nead','pedagogic','academic','regulation','secretariat'];
export const flowForFormat=format=>format==='presencial'?['area','pedagogic_academic','regulation','secretariat']:['area','nead','pedagogic_academic','regulation','secretariat'];
export const approvalStages=matrix=>Array.isArray(matrix.approval_flow)&&matrix.approval_flow.length?matrix.approval_flow:['review','approved'].includes(matrix.status)?legacyStages:flowForFormat(matrix.format);
export const formats={presencial:'Presencial',ead:'EaD',semi:'Semipresencial'};
export const cols=f=>f==='presencial'?['ead','tp','prat','ext','est']:['eadAssincrona','eadSincronaMediada','eadSincrona','tp','prat','ext','est','prova'];
export const labels={ch:'CH TOTAL',ead:'CH TEÓRICA EaD',tp:'CH TEÓRICA PRESENCIAL',prat:'CH PRÁTICA PRESENCIAL',ext:'CH EXTENSÃO',est:'CH ESTÁGIO',prova:'CH PROVA PRESENCIAL',eadAssincrona:'CH EaD ASSÍNCRONA',eadSincronaMediada:'CH SÍNCRONA MEDIADA',eadSincrona:'CH EaD SÍNCRONA'};
export const normal=s=>String(s??'').normalize('NFD').replace(/[\u0300-\u036f]/g,'').trim().toLowerCase().replace(/\s+/g,' ');
// Shared mandatory minima for initial licensure programs, CNE/CP 4/2024, art. 14.
// Percentages express the fixed-hour distribution over 3200 h; they are not course inputs.
export const licensureReference=Object.freeze({baseHours:3200,source:'Resolução CNE/CP nº 4/2024 · art. 14',nuclei:Object.freeze([
 Object.freeze({id:'I',name:'Estudos de Formação Geral',hours:880}),
 Object.freeze({id:'II',name:'Aprendizagem e Aprofundamento dos Conteúdos Específicos',hours:1600}),
 Object.freeze({id:'III',name:'Atividades Acadêmicas de Extensão',hours:320}),
 Object.freeze({id:'IV',name:'Estágio Curricular Supervisionado',hours:400})
])});
export function licensureNucleusErrors(rows,degree){
 if(normal(degree)!=='licenciatura')return [];
 return licensureReference.nuclei.flatMap(rule=>{
  const hours=rows.filter(row=>row.nucleus===rule.id).reduce((sum,row)=>sum+Number(row.ch||0),0);
  return hours<rule.hours?['Núcleo '+rule.id+': '+hours+'h; mínimo obrigatório '+rule.hours+'h.']:[];
 });
}
// Convert decimal percentages to a rational before rounding the required hours.
// Multiplying binary floating point numbers can turn an exact 126 into 126.00000000000001.
export function minimumHours(total,percent){
 if(!Number.isSafeInteger(total)||total<0||!Number.isFinite(Number(percent))||Number(percent)<0)return NaN;
 const [mantissa,exponent='0']=String(Number(percent)).toLowerCase().split('e'),parts=mantissa.split('.'),scale=(parts[1]?.length||0)-Number(exponent);
 let numerator=BigInt(parts.join('')),denominator=100n;
 if(scale>0)denominator*=10n**BigInt(scale);else numerator*=10n**BigInt(-scale);
 const value=(BigInt(total)*numerator+denominator-1n)/denominator;
 return value>BigInt(Number.MAX_SAFE_INTEGER)?NaN:Number(value);
}
// Missing type is deliberately interpreted using legacy values, including approved snapshots.
export function internshipRequirement(cfg){
 const type=cfg.internshipType??(cfg.internshipPercent===null?'none':'percent');
 const value=type==='hours'?cfg.internshipHours:type==='percent'?cfg.internshipPercent:null;
 const valid=type==='none'||(['percent','hours'].includes(type)&&typeof value==='number'&&Number.isFinite(value)&&value>=0&&(type==='percent'?value<=100:Number.isSafeInteger(value)));
 return {type,value,valid};
}
export function internshipMinimum(total,cfg){const r=internshipRequirement(cfg);return !r.valid?NaN:r.type==='none'?0:r.type==='hours'?r.value:minimumHours(total,r.value);}
export function distribution(name,cfg,format){
 const n=normal(name),exclusive=['direito','medicina','enfermagem','odontologia','psicologia'].some(x=>new RegExp('(^|[^a-z])'+x+'([^a-z]|$)').test(n));
 if(exclusive&&format!=='presencial')return {blocked:true,pres:0,comp:0};
 if(format==='ead'&&(normal(cfg.degree)==='licenciatura'||['01','05','07','08','09'].includes(String(cfg.area))))return {blocked:true,pres:0,comp:0};
 if(/(^|[^a-z])medicina([^a-z]|$)/.test(n))return {pres:100,comp:0};
 if(format==='presencial')return {pres:70,comp:0};
 if(format==='ead')return {pres:10,comp:10};
 if(normal(cfg.degree)==='licenciatura')return {pres:30,comp:20};
 return {pres:['07','08','09'].includes(String(cfg.area))?40:30,comp:20};
}
export const degrees=['Bacharelado','Licenciatura','Tecnólogo'];
export const legalFormats=(name,cfg)=>['presencial','semi','ead'].filter(f=>!distribution(name,cfg,f).blocked);
export const regulatoryOfferings=reg=>Array.isArray(reg.config?.offerings)?reg.config.offerings:legalFormats(reg.name,reg.config||{}).map(format=>({degree:reg.config?.degree||'Bacharelado',format,emec:''}));
export const regulatoryDegrees=reg=>[...new Set(regulatoryOfferings(reg).map(o=>o.degree))];
export const courseLabel=c=>c.display_name||c.name;
export const offeringKey=o=>JSON.stringify([o.degree,o.format]);
export const offeringLabel=o=>[o.degree,formats[o.format]||o.format,'e-MEC: '+(o.emec||'não informado')].join(' · ');
export const courseOfferings=c=>regulatoryOfferings(c.regulation||{name:c.name,config:c.config||{}}).map(o=>({...o}));
export const matrixOfferings=c=>courseOfferings(c).filter(o=>degrees.includes(o.degree)&&legalFormats(c.name,{...courseParameters(c),degree:o.degree}).includes(o.format));
export const matrixDegree=m=>m.label_degree||m.label_snapshot?.degree||m.course_snapshot?.config?.degree||m.regulation_snapshot?.config?.degree||'';
export const sameMatrixSeries=(a,b)=>a.course_id===b.course_id&&matrixDegree(a)===matrixDegree(b)&&a.format===b.format&&String(a.year)===String(b.year)&&a.entry===b.entry;
export const courseFormatLabel=c=>[...new Set(courseOfferings(c).map(o=>formats[o.format]||o.format))].join(' / ')||'Não definido';
export const availableCourseOfferings=(reg,courses)=>courses.some(c=>c.regulation_id===reg.id)?[]:regulatoryOfferings(reg).filter(o=>legalFormats(reg.name,{...reg.config,degree:o.degree}).includes(o.format));
export const allowedFormats=(name,cfg)=>legalFormats(name,cfg).filter(format=>(!Array.isArray(cfg.offerings)||cfg.offerings.some(o=>o.degree===cfg.degree&&o.format===format))&&(!cfg.offering_format||cfg.offering_format===format)&&(!Array.isArray(cfg.legacy_formats)||cfg.legacy_formats.length>0||cfg.offering_format!==null)&&(!Array.isArray(cfg.legacy_formats)||!cfg.legacy_formats.length||!!cfg.offering_format||cfg.legacy_formats.includes(format)));
export function totals(data,format){
 const rows=data.rows||[],sum=k=>rows.reduce((a,r)=>a+Number(r[k]||0),0),ac=Number(data.ac||0),total=sum('ch')+ac;
 return {total,ac,extension:sum('ext'),internship:sum('est'),practice:sum('prat'),presential:format==='presencial'?sum('tp')+sum('prat')+sum('ext')+sum('est')+ac:sum('tp')+sum('prova')+sum('ext')+sum('est'),distance:format==='presencial'?sum('ead'):sum('eadAssincrona')+sum('eadSincronaMediada')+sum('eadSincrona')+ac,mediated:sum('eadSincronaMediada')};
}
export function validateData(data,format,reg,{submit=false,name='',lockedPeriods=0}={}){
 const errors=[],rows=data?.rows;
 if(!Array.isArray(rows)||rows.length>2000)return ['Estrutura de disciplinas inválida.'];
 if(data.ac===null||typeof data.ac==='boolean'||!Number.isSafeInteger(Number(data.ac))||Number(data.ac)<0)errors.push('AC deve ser inteira e não negativa.');
 if(!Number.isInteger(Number(data.semesters))||Number(data.semesters)<1||Number(data.semesters)>30)errors.push('Duração inválida.');
 const max=Number(data.semesters)*(format==='presencial'?1:2),names=new Set();
 if(data.certs!==undefined){
  if(!data.certs||typeof data.certs!=='object'||Array.isArray(data.certs))errors.push('Certificações inválidas.');
  else for(const [period,text] of Object.entries(data.certs))if(!/^[1-9][0-9]*$/.test(period)||Number(period)>max||typeof text!=='string'||text.length>2000)errors.push('Certificação deve pertencer a um período válido e conter texto.');
 }
 for(const row of rows){
  if(typeof row.name!=='string'||row.name.length>2000)errors.push('Nome de disciplina inválido.');
  if(row.tc!==undefined&&typeof row.tc!=='boolean'||row.online!==undefined&&typeof row.online!=='boolean')errors.push('TC e DO devem ser indicações SIM/NÃO.');
  if(format!=='presencial'&&row.online)errors.push('DO é permitido somente no Presencial.');
  if(!Number.isInteger(Number(row.period))||Number(row.period)<1||Number(row.period)>max)errors.push('Período inválido.');
  for(const k of ['ch',...cols(format)])if(row[k]===null||typeof row[k]==='boolean'||Number.isNaN(row[k])||!Number.isSafeInteger(Number(row[k]??0))||Number(row[k]??0)<0)errors.push(`${row.name||'Disciplina'}: ${labels[k]} deve ser inteira e não negativa.`);
  if(submit){
   if(!normal(row.name)||Number(row.ch)<=0)errors.push('Informe nome e CH total positiva para toda disciplina.');
   if(cols(format).reduce((n,k)=>n+Number(row[k]||0),0)!==Number(row.ch))errors.push(`${row.name}: distribuição diferente da CH TOTAL.`);
   if(names.has(normal(row.name)))errors.push(`${row.name}: nome duplicado.`);names.add(normal(row.name));
   if(normal(reg.degree)==='licenciatura'&&!['I','II','III','IV'].includes(row.nucleus))errors.push(`${row.name}: núcleo obrigatório.`);
  }
 }
 if(submit){
  const t=totals(data,format),dist=distribution(name,reg,format);
  if(Object.values(t).some(n=>!Number.isSafeInteger(n)))errors.push('Os totais ultrapassam o limite de cálculo exato.');
  if(reg.degree!=='Tecnólogo'&&Object.values(data.certs||{}).some(text=>String(text).trim()))errors.push('Certificações intermediárias são exclusivas dos cursos Tecnólogos.');
  if(!rows.length)errors.push('Inclua disciplinas.');
  if(!formats[format]||dist.blocked||!allowedFormats(name,reg).includes(format))errors.push('Formato não permitido ao curso/grau/área.');
  if(Number(data.semesters)<Number(reg.semMin)||Number(data.semesters)>Number(reg.semMax))errors.push('Duração fora dos limites de integralização.');
  if(t.total<Number(reg.minHours))errors.push('CH do curso abaixo do mínimo legal cadastrado.');
  if(t.extension<minimumHours(t.total,10))errors.push(`Extensão insuficiente: mínimo ${minimumHours(t.total,10)}h, incluindo AC na base.`);
  const internship=internshipRequirement(reg),requiredInternship=internshipMinimum(t.total,reg);
  if(!internship.valid)errors.push('Requisito de estágio inválido; revise o Cadastro de Cursos.');
  else if(t.internship<requiredInternship)errors.push('Estágio insuficiente: mínimo '+requiredInternship+'h'+(internship.type==='percent'?' ('+internship.value+'% da CH total, incluindo AC).': ' de carga horária fixa.'));
  if(reg.practicePercent!==null&&t.practice<minimumHours(t.total,reg.practicePercent))errors.push('Prática abaixo do mínimo cadastrado.');
  const minimum=minimumHours(t.total,dist.pres);
  if(t.presential<minimum)errors.push(`Presencialidade mínima: ${minimum}h.`);
  if(dist.comp&&t.mediated+Math.max(minimum,t.presential)<minimumHours(t.total,dist.pres+dist.comp))errors.push('Mínimo complementar presencial/síncrono mediado não atendido.');
  errors.push(...licensureNucleusErrors(rows,reg.degree));
  if(normal(reg.degree)==='licenciatura'&&!names.has('libras'))errors.push('Licenciatura exige LIBRAS.');
 }
 errors.push(...certificationErrors(data,format,reg,{submit,lockedPeriods}));
 return [...new Set(errors)];
}
export function validateRegulation(payload){
 const c=payload.config||{},errors=[];
 if(!payload.name?.trim())errors.push('Informe o nome do curso.');
 if(!Number.isSafeInteger(Number(c.minHours))||Number(c.minHours)<1)errors.push('CH mínima legal deve ser inteira e positiva.');
 if(!c.cine||!c.area)errors.push('Informe CINE e área.');
 if(!/^(0[0-9]|10)$/.test(String(c.area??'')))errors.push('Selecione uma área CINE válida, de 00 a 10.');
 if(c.offerings!==undefined){
  if(!Array.isArray(c.offerings)||!c.offerings.length||c.offerings.length>9)errors.push('Habilite ao menos uma combinação de grau e formato.');
  else {const seen=new Set();for(const o of c.offerings){const key=o.degree+'|'+o.format;if(seen.has(key))errors.push('Combinação de grau e formato duplicada.');seen.add(key);if(!degrees.includes(o.degree)||!legalFormats(payload.name,{...c,degree:o.degree}).includes(o.format))errors.push('Combinação de grau e formato não permitida.');if(typeof o.emec!=='string'||(o.emec&&!/^[0-9]{1,30}$/.test(o.emec)))errors.push('Código e-MEC deve conter somente dígitos, até 30 posições.');}}
 }
 return [...new Set(errors)];
}
export function courseParameters(course){const r=course.regulation?.config||{},c=course.config||{};return {...r,...c,degree:course.regulatory_degree||c.degree||r.degree,offerings:r.offerings,offering_format:course.offering_format,legacy_formats:course.legacy_formats||r.legacy_formats,minHours:r.minHours,area:r.area,cine:r.cine};}
export function validateCourse(config){
 const errors=[];
 if(!['Bacharelado','Licenciatura','Tecnólogo'].includes(config.degree))errors.push('Selecione o grau acadêmico.');
 for(const k of ['semMin','semMax'])if(!Number.isInteger(Number(config[k]))||Number(config[k])<1||Number(config[k])>30)errors.push('Integralização deve ser inteira, entre 1 e 30 semestres.');
 if(Number(config.semMax)<Number(config.semMin))errors.push('Integralização máxima inferior à mínima.');
 if(!internshipRequirement(config).valid)errors.push('Informe o estágio como percentual de 0 a 100, carga horária fixa inteira não negativa ou Não se aplica.');
 for(const k of ['practicePercent'])if(config[k]!==null&&(config[k]===''||config[k]===undefined||!Number.isFinite(Number(config[k]))||Number(config[k])<0||Number(config[k])>100))errors.push('Informe o percentual de estágio/prática, de 0 a 100, ou marque Não se aplica.');
 if(!Array.isArray(config.axes)||config.axes.length>100||config.axes.some(a=>typeof a!=='string'||!a.trim()||a.length>200)||new Set(config.axes.map(normal)).size!==config.axes.length)errors.push('Eixos devem ter nomes únicos, com até 200 caracteres.');
 if(Object.values(config.axisColors||{}).some(color=>!/^#[0-9a-f]{6}$/i.test(color)))errors.push('Cor de eixo inválida.');
 return [...new Set(errors)];
}

export const moduleLabel=period=>'MÓDULO '+period+' - '+Math.ceil(period/4)+'º ANO';

// Stable references use the discipline ID. Immutable legacy rows use a deterministic fallback.
export const certificationRowKey=row=>typeof row.id==='string'&&row.id?row.id:'legacy:'+String(row.name??'')+'\u001f'+String(row.period??'')+'\u001f'+String(row.ch??0);
export function certificationBlocks(data){
 const legacy=data.certs&&typeof data.certs==='object'&&!Array.isArray(data.certs)?Object.entries(data.certs).filter(([,name])=>typeof name==='string'&&name.trim()).map(([period,name])=>({id:'legacy-'+period,period:Number(period),name,subjectIds:[],legacy:true})):[];
 return [...legacy,...(Array.isArray(data.certifications)?data.certifications:[])].sort((a,b)=>Number(a?.period)-Number(b?.period));
}
export function certificationHours(data,block){const ids=new Set(block.subjectIds||[]);return (data.rows||[]).filter(row=>ids.has(certificationRowKey(row))).reduce((sum,row)=>sum+Number(row.ch||0),0);}
export function certificationErrors(data,format,cfg,{submit=false,lockedPeriods=0}={}){
 const errors=[],max=Number(data.semesters)*(format==='presencial'?1:2),newBlocks=data.certifications;
 if(newBlocks!==undefined&&(!Array.isArray(newBlocks)||newBlocks.length>100||newBlocks.some(b=>!b||typeof b!=='object'||Array.isArray(b)||Object.hasOwn(b,'legacy'))))return ['Estrutura das certificações inválida.'];
 const blocks=certificationBlocks(data),seen=new Set(),keys=new Map();
 for(const row of data.rows||[]){const key=certificationRowKey(row);keys.set(key,keys.has(key)?null:row);}
 for(const block of blocks){
  if(!block||typeof block!=='object'||typeof block.id!=='string'||!block.id||block.id.length>100||seen.has(block.id)){errors.push('Identificador de certificação ausente ou duplicado.');continue;}seen.add(block.id);
  if(!Number.isInteger(block.period)||block.period<1||block.period>max||typeof block.name!=='string'||block.name.length>2000||!Array.isArray(block.subjectIds)||block.subjectIds.length>2000||block.subjectIds.some(id=>typeof id!=='string'||!id||id.length>2300)||new Set(block.subjectIds).size!==block.subjectIds.length){errors.push('Certificação com nome, período ou seleção de disciplinas inválidos.');continue;}
  if(submit){
   if(normal(cfg.degree)!=='tecnologo'){errors.push('Certificações intermediárias são exclusivas dos cursos Tecnólogos.');continue;}
   if(block.period<=Number(lockedPeriods))continue; // The API separately preserves these completed blocks byte-for-byte.
   const prefix='Certificação '+(block.name.trim()||'sem nome')+': ';
   if(!block.name.trim())errors.push(prefix+'informe o nome.');
   if(!block.subjectIds.length)errors.push(prefix+'selecione as disciplinas do bloco formativo.');
   for(const id of block.subjectIds){const row=keys.get(id);if(!row)errors.push(prefix+'disciplina selecionada inexistente ou sem identificação única.');else if(Number(row.period)>block.period)errors.push(prefix+row.name+' ocorre após o período da certificação.');}
   const minimum=minimumHours(Number(cfg.minHours),20),actual=certificationHours(data,block);
   if(!Number.isFinite(minimum)||minimum<=0)errors.push(prefix+'informe a CH mínima legal do curso, conforme CNCST, no Cadastro Regulatório.');
   else if(actual<minimum)errors.push(prefix+'bloco com '+actual+'h; mínimo '+minimum+'h (20% da CH mínima legal do curso).');
  }
 }
 return [...new Set(errors)];
}
export function certificationExportMap(data){
 const result={};for(const block of certificationBlocks(data)){const label=block.name+(block.legacy?'':' · bloco formativo: '+certificationHours(data,block)+' h');result[block.period]=result[block.period]?result[block.period]+' | '+label:label;}return result;
}
