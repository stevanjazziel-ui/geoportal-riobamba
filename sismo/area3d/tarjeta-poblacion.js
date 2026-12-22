const scope=new URLSearchParams(location.search).get('plataformas')==='k-enie'?'kn':'piloto';
const reportURL=new URL('./datos/revision-derrumbes-poblacion.json?v=mc41',import.meta.url);
const fmt=new Intl.NumberFormat('es-EC');
const number=v=>v==null?'Sin dato':fmt.format(v);
const names={bajo:'Bajo · Mw 6,5',medio:'Medio · Mw 7,2',fuerte:'Alto · Mw 8,0',historico:'Histórico 1797 · Mw 7,6'};
const keys={moderate:'moderate_or_more',extensive:'extensive_or_more',collapse:'collapse'};
class PilotPopulation extends HTMLElement {
 static observedAttributes=['escenario'];
 constructor(){
  super();
  const root=this.attachShadow({mode:'open'});
  root.innerHTML=`<style>
   :host{display:block;margin:12px 0;font:13px/1.4 system-ui,sans-serif;color:#edf8fa;min-width:0;pointer-events:auto}
   *{box-sizing:border-box}
   details{background:#10242e;border:1px solid #3a5963;border-radius:12px;overflow:hidden}
   summary{cursor:pointer;display:flex;align-items:center;gap:8px;padding:12px 13px;list-style:none;font-weight:650;touch-action:manipulation}
   summary::-webkit-details-marker{display:none}
   summary:after{content:'+';margin-left:auto;font-size:17px;color:#91e8d4}
   details[open] summary:after{content:'−'}
   summary:focus-visible{outline:2px solid #91e8d4;outline-offset:-3px}
   summary b{color:#91e8d4;font-variant-numeric:tabular-nums}
   details[open] summary b{display:none}
   article{border-top:1px solid #34505b;padding:12px 13px;overflow:auto;overscroll-behavior:contain;touch-action:pan-y}
   small,p,label{display:block;color:#c1d4da;font-size:11.5px;margin:0}
   select{display:block;width:100%;font:inherit;font-size:13px;margin:4px 0 10px;border-radius:6px;border:1px solid #456774;background:#183540;color:#fff;padding:8px}
   strong{font-size:26px;color:#99f5dd;line-height:1.25;font-weight:650}
   .digits{font-variant-numeric:tabular-nums}
   .ages{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:9px 6px;padding:10px 0;margin:10px 0;border-block:1px solid #34505b}
   .ages b{font-size:15px}
   a{display:inline-block;color:#99f5dd;text-underline-offset:3px;padding:8px 0 1px}
   #warn:not(:empty){color:#f2cd94;margin-top:5px}
   :host([compact]){margin:0;width:min(325px,92vw);pointer-events:none}
   :host([compact]) details{pointer-events:auto}
   :host([compact]) article{max-height:calc(100dvh - 212px);min-height:90px}
   :host([compact]) details:not([open]){width:max-content;max-width:100%;background:#10242ef0}
   :host([compact]) summary{padding:9px 13px}
  </style>
  <details><summary><span>Población expuesta</span><b></b></summary>
   <article>
    <label><span id="case"></span><select aria-label="Umbral de daño simulado">
     <option value="moderate">Daño moderado o mayor</option>
     <option value="extensive">Daño extenso o mayor</option>
     <option value="collapse">Derrumbe ilustrativo</option>
    </select></label>
    <div aria-live="polite" class="digits"><div id="total">Cargando datos censales…</div><div id="ages"></div></div>
    <p>INEC · Censo 2022. Se cuenta una vez a todos los residentes de cada manzana con daños simulados. Estas cifras no estiman víctimas ni ocupantes de los edificios.</p>
    <p id="band" style="color:#95eedc"></p><p id="warn"></p>
    <a target="_blank" rel="noopener">Ver manzanas y edades ↗</a>
   </article>
  </details>`;
  this.el=q=>root.querySelector(q);
  this.el('select').onchange=()=>this.render();
 }
 connectedCallback(){
  this.el('details').open=!this.hasAttribute('compact');
  this.render();
  fetch(reportURL).then(r=>{if(!r.ok)throw Error();return r.json();}).then(data=>{
   this.data=data;this.render();
  }).catch(()=>{this.el('#total').textContent='No se pudieron cargar los datos censales.';});
 }
 attributeChangedCallback(){this.render();}
 render(){
  const el=this.el,scenario=this.getAttribute('escenario')||'medio',threshold=el('select').value;
  const url=new URL('./poblacion.html',import.meta.url);
  url.search=new URLSearchParams({escenario:scenario,umbral:threshold,scope});
  el('a').href=url.href;
  el('#case').textContent='Escenario '+names[scenario]+' · Resultado final';
  const group=this.data?.[scope==='kn'?'kn':'cases']?.[scenario];
  if(!group)return;
  const d=group[keys[threshold]];
  el('summary b').textContent=number(d.population);
  el('summary span').textContent=threshold==='collapse'?'Exposición · Derrumbe':threshold==='extensive'?'Exposición · Extenso o mayor':'Población expuesta';
  const count=document.createElement('strong');
  count.textContent=number(d.population);
  el('#total').replaceChildren(count,' residentes en '+number(d.blocks)+(d.blocks===1?' manzana':' manzanas'));
  const ages=el('#ages');ages.className='ages';
  ages.replaceChildren(...this.data.age_labels.map((label,i)=>{
   const cell=document.createElement('div'),age=document.createElement('small'),value=document.createElement('b');
   age.textContent=label+' años';value.textContent=number(d.ages[i]);
   cell.append(age,value);return cell;
  }));
  const sample=this.data.ensemble.cases[scenario][scope],q=sample[keys[threshold]],c=sample.collapse;
  el('#band').textContent='4.096 simulaciones · P5–P95 de residentes para este umbral: '+number(q[0][1])+'–'+number(q[2][1])+'. Derrumbes en pantalla al finalizar: '+sample.shown+'. Mediana: '+c[1][0]+' (P5–P95: '+c[0][0]+'–'+c[2][0]+').';
  if(scenario==='fuerte')el('#band').textContent+=' Mw 8 extrapolado. Duración significativa limitada a unos 46 s.';
  el('#warn').textContent=group.unmatched?number(group.unmatched)+' registros de daño del escenario sin manzana identificada.':'';
 }
}
customElements.define('poblacion-piloto',PilotPopulation);
