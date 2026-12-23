(()=>{
const palettes = {
  gris: ['#F3F4F5','#FFFFFF','#222427','#46494D','#62666A','#CBCDD0'],
  geodashboard: ['#F1F5F9','#FFFFFF','#0F172A','#2563EB','#0D9488','#64748B'],
  geocommand: ['#0B1120','#131E30','#263449','#22D3EE','#F59E0B','#EF4444'],
  geotwin: ['#0D1117','#161D27','#344155','#38BDF8','#A78BFA','#E2E8F0'],
  geocadastre: ['#F5F5F0','#FFFFFF','#253D36','#19765B','#D4A64A','#94A3B8'],
  georisk: ['#101820','#1B2735','#334155','#38BDF8','#F59E0B','#DC2626'],
  geocompare: ['#F8FAFC','#FFFFFF','#1E293B','#2563EB','#EA580C','#94A3B8'],
  geoanalytics: ['#090E1A','#151C2C','#334155','#2DD4BF','#818CF8','#F472B6'],
  geostory: ['#F6F3ED','#FFFFFF','#292F2B','#52735E','#BF8352','#A8A29E'],
  geotemporal: ['#0F172A','#1E293B','#334155','#60A5FA','#C084FC','#FBBF24'],
  geominimal: ['#F8FAFC','#FFFFFF','#1E293B','#0284C7','#14B8A6','#CBD5E1'],
};

const sel=document.querySelector('#tema');
for(const k of Object.keys(palettes))sel.add(new Option(k==='gris'?'Blanco y gris':'Geo'+k[3].toUpperCase()+k.slice(4),k));
function apply(k){
 const [bg,panel,line,accent,secondary]=palettes[k];
 const light=panel==='#FFFFFF';
 const root=document.documentElement;
 root.dataset.tema=light?'claro':'oscuro';
 for(const [name,color] of Object.entries({bg,panel,line:light?'#d0d8d7':line,accent:light?'color-mix(in srgb,'+accent+' 76%, black)':accent,amber:light?'color-mix(in srgb,'+secondary+' 60%, black)':secondary,text:light?line:'#f1f5f9',muted:light?'#495865':'#bbc9dc',on:light?'white':'#101820'}))root.style.setProperty('--'+name,color);
 if(k==='gris'){
  root.style.setProperty('--line','#D6D8DA');
  root.style.setProperty('--muted','#55595E');
 }
 sel.value=k;
}
let key;
try{key=localStorage.getItem('shobol-tema-v2')}catch{}
apply(Object.hasOwn(palettes,key)?key:'gris');
sel.onchange=()=>{apply(sel.value);try{localStorage.setItem('shobol-tema-v2',sel.value)}catch{}};
})();
