const $=id=>document.getElementById(id);
const n=value=>value==null?'Sin datos':value.toLocaleString('es-EC');
function table(id,headers,rows){
 const t=$(id);t.replaceChildren();
 const head=t.createTHead().insertRow();
 for(const text of headers){const th=document.createElement('th');th.textContent=text;head.append(th);}
 const body=t.createTBody();
 for(const values of rows){const row=body.insertRow();for(const value of values){const cell=row.insertCell();if(value instanceof Node)cell.append(value);else cell.textContent=value;}}
}
const report=await fetch('datos/revision-derrumbes-poblacion.json?v=mc41').then(r=>{if(!r.ok)throw Error('Datos pendientes');return r.json();});
const cut=new URLSearchParams(location.search).get('scope')==='kn';
if(cut){
 report.cases=report.kn;
 document.querySelector('a[download]').href='datos/poblacion-kn.csv?v=mc41';
 document.querySelector('h1').textContent='K y Ñ parcial · Población potencialmente expuesta';
}
const labels=['Moderado o mayor','Extenso o mayor','Colapso ilustrativo'];
const keys=['moderate_or_more','extensive_or_more','collapse'];
let scenario=new URLSearchParams(location.search).get('escenario')??'fuerte';
if(!report.cases[scenario])scenario='fuerte';
const thresholdParam=new URLSearchParams(location.search).get('umbral');
if(['moderate','extensive','collapse'].includes(thresholdParam))$('threshold').value=thresholdParam;
function render(){
 const current=report.cases[scenario];
 for(const b of $('scenarios').querySelectorAll('button'))b.setAttribute('aria-pressed',b.dataset.case===scenario);
 $('cards').replaceChildren();
 for(let i=0;i<keys.length;i++){
  const d=current[keys[i]],card=document.createElement('div');card.className='card';
  const label=document.createElement('span'),value=document.createElement('strong'),sub=document.createElement('small');
  label.textContent=labels[i];value.textContent=n(d.population)+' residentes';sub.textContent=n(d.blocks)+' manzanas con eventos';
  const q=report.ensemble.cases[scenario][cut?'kn':'piloto'][keys[i]];
  sub.textContent+=' · P5–P95 de residentes '+n(q[0][1])+'–'+n(q[2][1])+' · P5–P95 de estructuras '+n(q[0][0])+'–'+n(q[2][0]);
  card.append(label,value,sub);$('cards').append(card);
 }
 table('ages',['Edad',...labels],report.age_labels.map((age,i)=>[age,...keys.map(k=>{const q=report.ensemble.cases[scenario][cut?'kn':'piloto'][k];return n(current[k].ages[i])+' ('+n(q[0][i+2])+'–'+n(q[2][i+2])+')';})]));
 const threshold=$('threshold').value;
 const selected=current.blocks.filter(b=>threshold==='collapse'?b.collapse:threshold==='extensive'?b.extensive||b.collapse:true);
 table('blocks',['Manzana','Población',...report.age_labels,'Moderado','Extenso','Colapso'],selected.map(b=>[b.code,n(b.population),...b.ages.map(n),n(b.moderate),n(b.extensive),n(b.collapse)]));
 $('coverage').textContent=n(current.unmatched)+' registros de daño sin asignación censal inequívoca.';
}
function buildingLink(r){const link=document.createElement('a');link.href='./?escenario=fuerte&huella='+r.canonical+'&v=23';link.textContent=String(r.canonical);return link;}
table('audit',['ID original','Vías próximas','Huella vigente','Pisos anteriores','Pisos revisados','Altura malla (m)','Tipología estimada','Pisos catastrales','Derrumbe en Alto','Estado'],report.audit.map(r=>[r.id,r.streets.join(' / '),buildingLink(r),r.floors_before,r.floors_after,n(r.observed_height),r.family,r.cadastral.map(c=>c.pisos).filter(Boolean).join(', ')||'Sin dato',r.complete_after?'Sí, ilustrativo':'Sin derrumbe completo',r.status]));
$('scenarios').addEventListener('click',e=>{if(e.target.dataset.case){scenario=e.target.dataset.case;render();}});
$('threshold').onchange=render;
render();
