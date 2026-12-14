const LOGS=[["rdc","Studio RDC"],["e1g","1er gauche"],["e1d","1er droit"],["e2","2e étage"],["commun","Plusieurs / immeuble"]];
const LOGN=Object.fromEntries(LOGS);
const $=s=>document.querySelector(s),eur=n=>(n||0).toLocaleString('fr-FR',{style:'currency',currency:'EUR'});
let db,D=[],an=new Date().getFullYear(),filter=null,cur=null,logSel=null;
const open=()=>new Promise((r,j)=>{const q=indexedDB.open('compta-locations',1);q.onupgradeneeded=()=>{const d=q.result;['dep','rec'].forEach(s=>d.createObjectStore(s,{keyPath:'id',autoIncrement:true}));d.createObjectStore('prm')};q.onsuccess=()=>{db=q.result;r()};q.onerror=()=>j(q.error)});
const req=r=>new Promise((ok,ko)=>{r.onsuccess=()=>ok(r.result);r.onerror=()=>ko(r.error)});
const put=(s,v)=>req(db.transaction(s,'readwrite').objectStore(s).put(v)),del=(s,k)=>req(db.transaction(s,'readwrite').objectStore(s).delete(k));
const load=async()=>{D=(await req(db.transaction('dep').objectStore('dep').getAll())).sort((a,b)=>b.date.localeCompare(a.date));render()};
const sum=a=>a.reduce((s,x)=>s+x.montant,0);
const fdate=s=>s.split('-').reverse().join('/');
function bars(el,rows,key){const mx=Math.max(1,...rows.map(r=>r[1]));$(el).innerHTML=rows.map(r=>`<button class="row ${filter&&filter.k===key&&filter.v===r[2]?'on':''}" data-k="${key}" data-v="${r[2]}"><span class="rl">${r[0]}</span><span class="rb"><i style="width:${r[1]/mx*100}%"></i></span><span class="rv">${eur(r[1])}</span></button>`).join('')||'<p class="note">Aucune dépense pour le moment.</p>'}
function render(){const d=D.filter(x=>x.date.startsWith(String(an)));$('#ya').textContent=an;$('#total').textContent=eur(sum(d));$('#sub').textContent=d.length?`${d.length} facture${d.length>1?'s':''} enregistrée${d.length>1?'s':''}`:'Aucune facture enregistrée cette année';
 bars('#blog',LOGS.map(l=>[l[1],sum(d.filter(x=>x.logement===l[0])),l[0]]).filter(r=>r[1]>0),'logement');
 bars('#bcat',CATS.map((c,i)=>[c[0],sum(d.filter(x=>x.categorie===c[0])),c[0]]).filter(r=>r[1]>0),'categorie');
 let l=d;if(filter)l=d.filter(x=>x[filter.k]===filter.v);$('#reset').hidden=!filter;$('#ltitle').textContent=filter?`Dépenses : ${filter.k==='logement'?LOGN[filter.v]:filter.v} (${eur(sum(l))})`:'Dernières dépenses';
 $('#liste').innerHTML=(filter?l:l.slice(0,15)).map(x=>`<div class="li"><div><b>${x.fournisseur}</b><div class="note">${fdate(x.date)} · ${LOGN[x.logement]||''} · ${x.categorie}${x.objet?' · '+x.objet:''}</div></div><div class="r"><b>${eur(x.montant)}</b><div>${x.img?`<a href="#" class="lk" data-f="${x.id}">facture</a> `:''}<button class="x" data-d="${x.id}" title="Supprimer">×</button></div></div></div>`).join('')||'<p class="note">Ajoutez votre première facture avec le bouton ci-dessus.</p>';
 document.querySelectorAll('.row').forEach(b=>b.onclick=()=>{filter=(filter&&filter.k===b.dataset.k&&filter.v===b.dataset.v)?null:{k:b.dataset.k,v:b.dataset.v};render()});
 document.querySelectorAll('[data-d]').forEach(b=>b.onclick=async()=>{if(confirm('Supprimer cette dépense ?')){await del('dep',+b.dataset.d);load()}});
 document.querySelectorAll('[data-f]').forEach(a=>a.onclick=e=>{e.preventDefault();const x=D.find(v=>v.id==a.dataset.f);window.open(URL.createObjectURL(new Blob([x.img],{type:x.mime})))})}
// --- lecture de la facture
const toCanvas=(img,max)=>{const s=Math.min(1,max/Math.max(img.width,img.height)),c=document.createElement('canvas');c.width=Math.round(img.width*s);c.height=Math.round(img.height*s);c.getContext('2d').drawImage(img,0,0,c.width,c.height);return c};
const loadImg=u=>new Promise((r,j)=>{const i=new Image();i.onload=()=>r(i);i.onerror=j;i.src=u});
async function ocr(canvas){const {data}=await Tesseract.recognize(canvas,'fra',{logger:m=>{if(m.status==='recognizing text')$('#stat').textContent=`Lecture de la facture… ${Math.round(m.progress*100)} %`;else if(m.status&&m.status.includes('loading'))$('#stat').textContent='Préparation de la lecture… (première fois : quelques secondes)'}});return data.text}
async function scanFile(file){openModal();$('#stat').className='stat';$('#stat').textContent='Lecture de la facture…';let text='',blob=file,mime=file.type;
 try{if(file.type==='application/pdf'){pdfjsLib.GlobalWorkerOptions.workerSrc='https://cdnjs.cloudflare.com/ajax/libs/pdf.js/3.11.174/pdf.worker.min.js';const pdf=await pdfjsLib.getDocument({data:await file.arrayBuffer()}).promise;const pg=await pdf.getPage(1);const tc=await pg.getTextContent();text=tc.items.map(i=>i.str+(i.hasEOL?'\n':' ')).join('');const vp=pg.getViewport({scale:2}),cv=document.createElement('canvas');cv.width=vp.width;cv.height=vp.height;await pg.render({canvasContext:cv.getContext('2d'),viewport:vp}).promise;$('#prev').src=cv.toDataURL('image/jpeg',.8);if(text.replace(/\s/g,'').length<40)text=await ocr(cv);}
  else{const url=URL.createObjectURL(file),img=await loadImg(url);$('#prev').src=url;const big=toCanvas(img,2200);text=await ocr(big);const small=toCanvas(img,1600);blob=await new Promise(r=>small.toBlob(r,'image/jpeg',.82));mime='image/jpeg'}
  cur={blob,mime};const a=analyse(text);fill(a);$('#stat').className='stat done';$('#stat').textContent=(a.montant||a.date||a.fournisseur)?'Facture lue. Vérifiez les champs, puis choisissez le logement.':'Lecture peu lisible : complétez les champs à la main.'}
 catch(e){cur={blob,mime};fill({});$('#stat').className='stat warn';$('#stat').textContent='La lecture automatique a échoué (connexion ?). Complétez les champs à la main.'}}
function fill(a){const f=$('#form');f.date.value=a.date||new Date().toISOString().slice(0,10);f.montant.value=a.montant??'';f.fournisseur.value=a.fournisseur||'';f.objet.value=a.objet||'';$('#cat').value=a.cat!=null?CATS[a.cat][0]:CATS[CATS.length-1][0];if(a.cat==null)$('#cat').value='';hint();
 ['date','montant','fournisseur','objet'].forEach(k=>f[k].classList.toggle('auto',!!a[k]))}
function hint(){const c=CATS.find(x=>x[0]===$('#cat').value);$('#catHint').textContent=c?`Rubrique de la liasse : ${c[1]}.`:''}
function openModal(){logSel=null;cur=null;$('#err').textContent='';document.querySelectorAll('.chip').forEach(c=>c.classList.remove('on'));$('#form').reset();$('#prev').removeAttribute('src');$('#scan').hidden=false;$('#modal').hidden=false;document.body.style.overflow='hidden'}
function closeModal(){$('#modal').hidden=true;document.body.style.overflow=''}
async function init(){await open();
 $('#cat').innerHTML='<option value="">— Choisir une rubrique —</option>'+CATS.map(c=>`<option>${c[0]}</option>`).join('');$('#cat').onchange=hint;
 $('#chips').innerHTML=LOGS.map(l=>`<button type="button" class="chip" data-l="${l[0]}">${l[1]}</button>`).join('');
 document.querySelectorAll('.chip').forEach(c=>c.onclick=()=>{logSel=c.dataset.l;document.querySelectorAll('.chip').forEach(x=>x.classList.toggle('on',x===c));$('#err').textContent=''});
 const y=new Date().getFullYear();$('#annee').innerHTML=[y,y-1,y-2].map(v=>`<option>${v}</option>`).join('');$('#annee').onchange=e=>{an=+e.target.value;filter=null;render()};
 ['#f1','#f2'].forEach(s=>$(s).onchange=e=>{const f=e.target.files[0];e.target.value='';if(f)scanFile(f)});
 $('#manuel').onclick=()=>{openModal();$('#scan').hidden=true;cur={};fill({})};
 $('#close').onclick=closeModal;$('#reset').onclick=()=>{filter=null;render()};
 $('#form').onsubmit=async e=>{e.preventDefault();const f=e.target;if(!logSel){$('#err').textContent='Choisissez le logement concerné.';return}if(!f.categorie.value){$('#err').textContent='Choisissez une rubrique.';return}
  const c=CATS.find(x=>x[0]===f.categorie.value);const o={date:f.date.value,montant:+f.montant.value,fournisseur:f.fournisseur.value.trim(),objet:f.objet.value.trim(),categorie:f.categorie.value,rubrique:c[1],logement:logSel};if(cur&&cur.blob){o.img=await cur.blob.arrayBuffer();o.mime=cur.mime}
  await put('dep',o);closeModal();an=+o.date.slice(0,4)||an;if([...$('#annee').options].some(x=>+x.value===an))$('#annee').value=an;filter=null;load()};
 $('#bx').onclick=exportXlsx;$('#bj').onclick=backup;$('#restore').onchange=restore;await load();
 if('serviceWorker' in navigator&&location.protocol.startsWith('http'))navigator.serviceWorker.register('sw.js').catch(()=>{})}
function dl(n,b){const a=document.createElement('a');a.href=URL.createObjectURL(b);a.download=n;a.click()}
function exportXlsx(){const d=D.filter(x=>x.date.startsWith(String(an))).sort((a,b)=>a.date.localeCompare(b.date)).map(x=>({Date:x.date,Logement:LOGN[x.logement],Fournisseur:x.fournisseur,Objet:x.objet||'',Rubrique:x.categorie,Rubrique_liasse:x.rubrique||'',Montant_TTC:x.montant}));const wb=XLSX.utils.book_new(),n=Math.max(d.length,1)+1;
 const S=[['Synthèse '+an,''],['Total des dépenses',{f:`SUM(Dépenses!G2:G${n})`}],['',''],['Par rubrique','']].concat(CATS.map(c=>[c[0],{f:`SUMIF(Dépenses!E2:E${n},"${c[0]}",Dépenses!G2:G${n})`}])).concat([['',''],['Par logement','']]).concat(LOGS.map(l=>[l[1],{f:`SUMIF(Dépenses!B2:B${n},"${l[1]}",Dépenses!G2:G${n})`}]));
 const ws=XLSX.utils.aoa_to_sheet(S.map(r=>r.map(c=>c&&c.f?'':c)));S.forEach((r,i)=>r.forEach((c,j)=>{if(c&&c.f)ws[XLSX.utils.encode_cell({r:i,c:j})]={t:'n',f:c.f}}));ws['!ref']='A1:B'+S.length;ws['!cols']=[{wch:36},{wch:16}];
 XLSX.utils.book_append_sheet(wb,ws,'Synthèse');XLSX.utils.book_append_sheet(wb,XLSX.utils.json_to_sheet(d.length?d:[{}]),'Dépenses');XLSX.writeFile(wb,`depenses-locatives-${an}.xlsx`)}
function b64(buf){let s='';const b=new Uint8Array(buf);for(let i=0;i<b.length;i+=8192)s+=String.fromCharCode.apply(null,b.subarray(i,i+8192));return btoa(s)}
function backup(){dl(`sauvegarde-depenses-${new Date().toISOString().slice(0,10)}.json`,new Blob([JSON.stringify({v:2,dep:D.map(x=>({...x,img:x.img?b64(x.img):null}))})],{type:'application/json'}))}
async function restore(e){const f=e.target.files[0];if(!f)return;const j=JSON.parse(await f.text());if(!confirm('Ajouter les données de cette sauvegarde ?'))return;for(const x of j.dep){const o={...x};delete o.id;if(o.img){const s=atob(o.img),u=new Uint8Array(s.length);for(let i=0;i<s.length;i++)u[i]=s.charCodeAt(i);o.img=u.buffer}await put('dep',o)}load()}
init();
