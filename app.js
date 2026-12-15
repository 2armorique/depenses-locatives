const LOGS=[["rdc","Studio RDC"],["e1g","1er gauche"],["e1d","1er droit"],["e2","2e étage"],["commun","Plusieurs / immeuble"]];
const LOGN=Object.fromEntries(LOGS);
const $=s=>document.querySelector(s),eur=n=>(n||0).toLocaleString('fr-FR',{style:'currency',currency:'EUR'});
let db,D=[],an=new Date().getFullYear(),filter=null,cur=null,logSel=null,editId=null,worker=null,wlog=()=>{};
const open=()=>new Promise((r,j)=>{const q=indexedDB.open('compta-locations',1);q.onupgradeneeded=()=>{const d=q.result;['dep','rec'].forEach(s=>d.createObjectStore(s,{keyPath:'id',autoIncrement:true}));d.createObjectStore('prm')};q.onsuccess=()=>{db=q.result;r()};q.onerror=()=>j(q.error)});
const req=r=>new Promise((ok,ko)=>{r.onsuccess=()=>ok(r.result);r.onerror=()=>ko(r.error)});
const put=(s,v)=>{if(s==='dep')v.maj=Date.now();return req(db.transaction(s,'readwrite').objectStore(s).put(v))},getPrm=k=>req(db.transaction('prm').objectStore('prm').get(k)),setPrm=(k,v)=>req(db.transaction('prm','readwrite').objectStore('prm').put(v,k)),del=(s,k)=>req(db.transaction(s,'readwrite').objectStore(s).delete(k));
const load=async()=>{D=(await req(db.transaction('dep').objectStore('dep').getAll())).sort((a,b)=>b.date.localeCompare(a.date));render();bkStatus();autoSave()};
const sum=a=>a.reduce((s,x)=>s+x.montant,0);
const fdate=s=>s.split('-').reverse().join('/');
function bars(el,rows,key){const mx=Math.max(1,...rows.map(r=>r[1]));$(el).innerHTML=rows.map(r=>`<button class="row ${filter&&filter.k===key&&filter.v===r[2]?'on':''}" data-k="${key}" data-v="${r[2]}"><span class="rl">${r[0]}</span><span class="rb"><i style="width:${r[1]/mx*100}%"></i></span><span class="rv">${eur(r[1])}</span></button>`).join('')||'<p class="note">Aucune dépense pour le moment.</p>'}
function render(){const d=D.filter(x=>x.date.startsWith(String(an)));$('#ya').textContent=an;$('#total').textContent=eur(sum(d));$('#hdt').textContent=eur(sum(d));$('#hdn').textContent=`${d.length} facture${d.length>1?'s':''} · ${an}`;$('#sub').textContent=d.length?`${d.length} facture${d.length>1?'s':''} enregistrée${d.length>1?'s':''}`:'Aucune facture enregistrée cette année';
 bars('#blog',LOGS.map(l=>[l[1],sum(d.filter(x=>x.logement===l[0])),l[0]]).filter(r=>r[1]>0),'logement');
 bars('#bcat',CATS.map((c,i)=>[c[0],sum(d.filter(x=>x.categorie===c[0])),c[0]]).filter(r=>r[1]>0),'categorie');
 let l=d;if(filter)l=d.filter(x=>x[filter.k]===filter.v);$('#reset').hidden=!filter;$('#ltitle').textContent=filter?`Dépenses : ${filter.k==='logement'?LOGN[filter.v]:filter.v} (${eur(sum(l))})`:'Dernières dépenses';
 $('#liste').innerHTML=(filter?l:l.slice(0,15)).map(x=>`<div class="li" data-e="${x.id}" style="cursor:pointer"><div><b>${x.fournisseur}</b><div class="note">${fdate(x.date)} · ${LOGN[x.logement]||''} · ${x.categorie}${x.objet?' · '+x.objet:''}</div></div><div class="r"><b>${eur(x.montant)}</b><div>${x.img?`<a href="#" class="lk" data-f="${x.id}">facture</a> `:''}<button class="x" data-d="${x.id}" title="Supprimer">×</button></div></div></div>`).join('')||'<p class="note">Ajoutez votre première facture avec le bouton ci-dessus.</p>';
 document.querySelectorAll('.row').forEach(b=>b.onclick=()=>{filter=(filter&&filter.k===b.dataset.k&&filter.v===b.dataset.v)?null:{k:b.dataset.k,v:b.dataset.v};render()});
  document.querySelectorAll('#liste [data-e]').forEach(r=>r.onclick=e=>{if(e.target.closest('a,button'))return;editDep(+r.dataset.e)});
 document.querySelectorAll('[data-d]').forEach(b=>b.onclick=async()=>{if(confirm('Supprimer cette dépense ?')){await del('dep',+b.dataset.d);load()}});
 document.querySelectorAll('[data-f]').forEach(a=>a.onclick=e=>{e.preventDefault();const x=D.find(v=>v.id==a.dataset.f);window.open(URL.createObjectURL(new Blob([x.img],{type:x.mime})))})}
// --- lecture de la facture
const toCanvas=(img,max)=>{const s=Math.min(1,max/Math.max(img.width,img.height)),c=document.createElement('canvas');c.width=Math.round(img.width*s);c.height=Math.round(img.height*s);c.getContext('2d').drawImage(img,0,0,c.width,c.height);return c};
const loadImg=u=>new Promise((r,j)=>{const i=new Image();i.onload=()=>r(i);i.onerror=j;i.src=u});
async function getWorker(){if(!worker)worker=await Tesseract.createWorker('fra',1,{logger:m=>wlog(m)});return worker}
async function ocr(canvas){wlog=m=>{if(m.status==='recognizing text')$('#stat').textContent=`Lecture de la facture… ${Math.round(m.progress*100)} %`;else if(m.status&&m.status.includes('loading'))$('#stat').textContent='Préparation de la lecture… (première fois : quelques secondes)'};const w=await getWorker();return (await w.recognize(canvas)).data.text}
async function readFile(file){// renvoie {text,blob,mime}
 if(file.type==='application/pdf'||/\.pdf$/i.test(file.name)){pdfjsLib.GlobalWorkerOptions.workerSrc='https://cdnjs.cloudflare.com/ajax/libs/pdf.js/3.11.174/pdf.worker.min.js';const pdf=await pdfjsLib.getDocument({data:await file.arrayBuffer()}).promise;const pg=await pdf.getPage(1);const tc=await pg.getTextContent();let text=tc.items.map(i=>i.str+(i.hasEOL?'\n':' ')).join('');const vp=pg.getViewport({scale:2}),cv=document.createElement('canvas');cv.width=vp.width;cv.height=vp.height;await pg.render({canvasContext:cv.getContext('2d'),viewport:vp}).promise;if(text.replace(/\s/g,'').length<40)text=await ocr(cv);return{text,blob:file,mime:'application/pdf',preview:cv.toDataURL('image/jpeg',.7)}}
 const url=URL.createObjectURL(file),img=await loadImg(url);const text=await ocr(toCanvas(img,2200));const small=toCanvas(img,1600);const blob=await new Promise(r=>small.toBlob(r,'image/jpeg',.82));return{text,blob,mime:'image/jpeg',preview:url}}
async function scanFile(file){openModal();$('#stat').className='stat';$('#stat').textContent='Lecture de la facture…';
 try{const r=await readFile(file);$('#prev').src=r.preview;cur={blob:r.blob,mime:r.mime,src:srcKey(file)};const a=analyse(r.text);fill(a);$('#stat').className='stat done';$('#stat').textContent=(a.montant||a.date||a.fournisseur)?'Facture lue. Vérifiez les champs, puis choisissez le logement.':'Lecture peu lisible : complétez les champs à la main.'}
 catch(e){cur={blob:file,mime:file.type,src:srcKey(file)};fill({});$('#stat').className='stat warn';$('#stat').textContent='La lecture automatique a échoué (connexion ?). Complétez les champs à la main.'}}
const srcKey=f=>`${f.name}|${f.size}|${f.lastModified}`;
function fill(a){const f=$('#form');f.date.value=a.date||new Date().toISOString().slice(0,10);f.montant.value=a.montant??'';f.fournisseur.value=a.fournisseur||'';f.objet.value=a.objet||'';$('#cat').value=a.cat!=null?CATS[a.cat][0]:CATS[CATS.length-1][0];if(a.cat==null)$('#cat').value='';hint();
 ['date','montant','fournisseur','objet'].forEach(k=>f[k].classList.toggle('auto',!!a[k]))}
function hint(){const c=CATS.find(x=>x[0]===$('#cat').value);$('#catHint').textContent=c?`Rubrique de la liasse : ${c[1]}.`:''}
function setLog(l){logSel=l;document.querySelectorAll('.chip').forEach(x=>x.classList.toggle('on',x.dataset.l===l))}
function openModal(){$('#vbox').hidden=true;editId=null;$('#mt').textContent='Nouvelle facture';$('#del').hidden=true;setLog(null);cur=null;$('#err').textContent='';$('#form').reset();$('#prev').removeAttribute('src');$('#scan').hidden=false;$('#stat').textContent='';$('#modal').hidden=false;document.body.style.overflow='hidden'}
function closeModal(){$('#modal').hidden=true;document.body.style.overflow=($('#allm').hidden&&$('#imp').hidden)?'':'hidden'}
function editDep(id){const x=D.find(v=>v.id===id);if(!x)return;openModal();editId=id;cur={};$('#mt').textContent='Modifier la dépense';$('#del').hidden=false;const f=$('#form');f.date.value=x.date;f.montant.value=x.montant;f.fournisseur.value=x.fournisseur;f.objet.value=x.objet||'';$('#cat').value=x.categorie;hint();setLog(x.logement);
 if(x.img){$('#prev').src=URL.createObjectURL(new Blob([x.img],{type:x.mime}));$('#stat').className='stat';$('#stat').textContent=x.src?'Facture importée : '+x.src.split('|')[0]:'Facture enregistrée.'}else $('#scan').hidden=true}
// --- liste complète
function openAll(){$('#allm').hidden=false;document.body.style.overflow='hidden';const ys=[...new Set(D.map(x=>x.date.slice(0,4)).concat(String(an)))].sort().reverse();$('#fl').innerHTML=ys.map(y=>`<option ${+y===an?'selected':''}>${y}</option>`).join('')+'<option value="">Toutes les années</option>';renderAll()}
function renderAll(){const y=$('#fl').value,q=strip($('#q').value||''),o=$('#ord').value==='asc'?1:-1;let l=D.filter(x=>(!y||x.date.startsWith(y))&&(!q||strip([x.fournisseur,x.objet,x.categorie,LOGN[x.logement],x.montant,fdate(x.date)].join(' ')).includes(q))).sort((a,b)=>o*a.date.localeCompare(b.date)||o*(a.id-b.id));
 $('#allt').textContent=`Toutes les dépenses (${l.length} · ${eur(sum(l))})`;
 $('#allist').innerHTML=l.map(x=>`<div class="ar" data-e="${x.id}"><span>${fdate(x.date)}</span><span><b>${x.fournisseur}</b><div class="n">${x.objet||''}</div></span><span class="c3 n">${LOGN[x.logement]||''}<br>${x.categorie}</span><span class="a">${eur(x.montant)}</span></div>`).join('')||'<p class="note">Aucune dépense.</p>';
 document.querySelectorAll('[data-e]').forEach(r=>r.onclick=()=>editDep(+r.dataset.e))}
// --- import d'un dossier
let Q=[],imp=false;
const EXT=/\.(jpe?g|png|webp|pdf)$/i;
async function walk(h,path,out){for await(const [n,e] of h.entries()){if(n.startsWith('.'))continue;if(e.kind==='directory')await walk(e,path+n+'/',out);else if(EXT.test(n))out.push({h:e,path:path+n})}}
async function pickDir(){const note=$('#impnote');note.textContent='';let files=[];
 if(window.showDirectoryPicker){try{const d=await showDirectoryPicker({mode:'read'});const out=[];note.textContent='Recherche des fichiers…';await walk(d,'',out);files=await Promise.all(out.map(async o=>{const f=await o.h.getFile();f.rel=o.path;return f}))}catch(e){if(e.name==='AbortError')return;note.textContent='Accès au dossier impossible : '+e.message;return}}
 startImport(files)}
function startImport(files){files=files.filter(f=>EXT.test(f.name)).sort((a,b)=>(a.rel||a.webkitRelativePath||a.name).localeCompare(b.rel||b.webkitRelativePath||b.name));if(!files.length){$('#impnote').textContent='Aucune image ni PDF trouvé dans ce dossier.';return}
 if(files.length>300){$('#impnote').textContent=`${files.length} fichiers : seuls les 300 premiers sont traités.`;files=files.slice(0,300)}
 const known=new Set(D.map(x=>x.src).filter(Boolean));Q=files.map(f=>({f,key:srcKey(f),rel:f.rel||f.webkitRelativePath||f.name,st:'wait',a:null,on:true,log:'',dup:known.has(srcKey(f))}));Q.forEach(q=>{if(q.dup)q.on=false});
 $('#imp0').hidden=true;$('#imp1').hidden=false;$('#imperr').textContent='';renderQ();processQ()}
async function processQ(){imp=true;let n=0;const todo=Q.filter(q=>q.st==='wait'&&!q.dup);for(const q of todo){n++;$('#impst').textContent=`Lecture des factures… ${n} sur ${todo.length}`;$('#impbar').style.width=(n-1)/todo.length*100+'%';try{wlog=()=>{};const r=await readFile(q.f);q.blob=r.blob;q.mime=r.mime;q.a=analyse(r.text);q.st='ok';if(!(q.a.montant&&q.a.date))q.warn=true;const d=D.find(x=>x.date===q.a.date&&Math.abs(x.montant-(q.a.montant||-1))<.005);if(d){q.dup=true;q.on=false}}catch(e){q.st='err';q.a={};q.on=false}renderQ(true)}
 $('#impbar').style.width='100%';$('#impst').textContent=`Lecture terminée : ${todo.length} fichier${todo.length>1?'s':''} lu${todo.length>1?'s':''}. Vérifiez, choisissez le logement, puis enregistrez.`;imp=false;renderQ()}
function renderQ(light){const box=$('#implist');if(light&&box.children.length===Q.length){Q.forEach((q,i)=>updRow(i));return}
 box.innerHTML=Q.map((q,i)=>rowHtml(q,i)).join('');box.querySelectorAll('[data-i]').forEach(el=>{el.onchange=el.oninput=()=>{const q=Q[+el.dataset.i],k=el.dataset.k;if(k==='on')q.on=el.checked;else if(k==='log')q.log=el.value;else if(k==='cat')q.a.cat=el.value===''?null:CATS.findIndex(c=>c[0]===el.value);else if(k==='montant')q.a.montant=parseFloat(el.value);else q.a[k]=el.value}})
 $('#impsave').textContent=`Enregistrer les factures cochées`}
function rowHtml(q,i){const a=q.a||{},st=q.st==='wait'?'En attente de lecture…':q.st==='err'?'Lecture impossible : saisissez à la main ou décochez.':q.dup?'Déjà enregistrée ou doublon probable (décochée).':q.warn?'Lecture incomplète : vérifiez.':'';
 return `<div class="ir ${q.dup?'dup':''}" id="ir${i}"><input type="checkbox" data-i="${i}" data-k="on" ${q.on?'checked':''}><div class="f"><div class="nm">${q.rel} ${st?'· <b>'+st+'</b>':''} · <a href="#" class="vf" data-vf="${i}">Voir la facture</a></div>
 <input type="date" data-i="${i}" data-k="date" value="${a.date||''}"><input type="number" step="0.01" data-i="${i}" data-k="montant" placeholder="Montant" value="${a.montant??''}"><input data-i="${i}" data-k="fournisseur" placeholder="Fournisseur" value="${(a.fournisseur||'').replace(/"/g,'&quot;')}">
 <input data-i="${i}" data-k="objet" placeholder="Objet" value="${(a.objet||'').replace(/"/g,'&quot;')}"><select data-i="${i}" data-k="cat"><option value="">Rubrique…</option>${CATS.map((c,j)=>`<option ${a.cat===j?'selected':''}>${c[0]}</option>`).join('')}</select>
 <select data-i="${i}" data-k="log"><option value="">Logement…</option>${LOGS.map(l=>`<option value="${l[0]}" ${q.log===l[0]?'selected':''}>${l[1]}</option>`).join('')}</select></div></div>`}
function updRow(i){const q=Q[i],el=$('#ir'+i);if(!el)return;if(q.st==='wait')return;const act=document.activeElement;if(el.contains(act))return;const t=document.createElement('div');t.innerHTML=rowHtml(q,i);const n=t.firstElementChild;el.replaceWith(n);n.querySelectorAll('[data-i]').forEach(e=>{e.onchange=e.oninput=()=>{const k=e.dataset.k;if(k==='on')q.on=e.checked;else if(k==='log')q.log=e.value;else if(k==='cat')q.a.cat=e.value===''?null:CATS.findIndex(c=>c[0]===e.value);else if(k==='montant')q.a.montant=parseFloat(e.value);else q.a[k]=e.value}})}
async function saveQ(){if(imp){$('#imperr').textContent='Patientez : la lecture est en cours.';return}let bad=0,n=0;document.querySelectorAll('.ir').forEach(e=>e.classList.remove('bad'));
 Q.forEach((q,i)=>{if(!q.on)return;const a=q.a;if(!q.log||!a.date||!(a.montant>0)||!(a.fournisseur||'').trim()||a.cat==null){bad++;$('#ir'+i).classList.add('bad')}});
 if(bad){$('#imperr').textContent=`${bad} ligne${bad>1?'s':''} à compléter (logement, date, montant, fournisseur et rubrique sont obligatoires).`;return}
 for(const q of Q){if(!q.on)continue;const a=q.a,c=CATS[a.cat];const o={date:a.date,montant:a.montant,fournisseur:a.fournisseur.trim(),objet:(a.objet||'').trim(),categorie:c[0],rubrique:c[1],logement:q.log,src:q.key};if(q.blob){o.img=await q.blob.arrayBuffer();o.mime=q.mime}await put('dep',o);n++}
 closeImp();await load();toast(`${n} dépense${n>1?'s':''} enregistrée${n>1?'s':''}.`)}
function toast(t){const e=document.createElement('div');e.className='toast';e.textContent=t;document.body.appendChild(e);setTimeout(()=>e.remove(),4000)}
function closeImp(){$('#imp').hidden=true;Q=[];$('#imp0').hidden=false;$('#imp1').hidden=true;$('#implist').innerHTML='';document.body.style.overflow=''}
async function init(){await open();
 $('#cat').innerHTML='<option value="">— Choisir une rubrique —</option>'+CATS.map(c=>`<option>${c[0]}</option>`).join('');$('#cat').onchange=hint;
 $('#chips').innerHTML=LOGS.map(l=>`<button type="button" class="chip" data-l="${l[0]}">${l[1]}</button>`).join('');
 document.querySelectorAll('.chip').forEach(c=>c.onclick=()=>{setLog(c.dataset.l);$('#err').textContent=''});
 const y=new Date().getFullYear();$('#annee').innerHTML=[y,y-1,y-2].map(v=>`<option>${v}</option>`).join('');$('#annee').onchange=e=>{an=+e.target.value;filter=null;render()};
 ['#f1','#f2'].forEach(s=>$(s).onchange=e=>{const f=e.target.files[0];e.target.value='';if(f)scanFile(f)});
 $('#manuel').onclick=()=>{openModal();$('#scan').hidden=true;cur={};fill({});$('#vbox').hidden=!SR;$('#vtxt').textContent=''};$('#vbtn').onclick=dicter;
 $('#close').onclick=closeModal;$('#reset').onclick=()=>{filter=null;render()};
 $('#form').onsubmit=async e=>{e.preventDefault();const f=e.target;if(!logSel){$('#err').textContent='Choisissez le logement concerné.';return}if(!f.categorie.value){$('#err').textContent='Choisissez une rubrique.';return}
  const c=CATS.find(x=>x[0]===f.categorie.value);const o={date:f.date.value,montant:+f.montant.value,fournisseur:f.fournisseur.value.trim(),objet:f.objet.value.trim(),categorie:f.categorie.value,rubrique:c[1],logement:logSel};
  if(editId){const old=D.find(v=>v.id===editId);Object.assign(old,o);await put('dep',old)}else{if(cur&&cur.blob){o.img=await cur.blob.arrayBuffer();o.mime=cur.mime}if(cur&&cur.src)o.src=cur.src;await put('dep',o);an=+o.date.slice(0,4)||an;if([...$('#annee').options].some(x=>+x.value===an))$('#annee').value=an;filter=null}
  closeModal();await load();if(!$('#allm').hidden)renderAll()};
 $('#del').onclick=async()=>{if(editId&&confirm('Supprimer cette dépense ?')){await del('dep',editId);closeModal();await load();if(!$('#allm').hidden)renderAll()}};
 $('#ball').onclick=openAll;$('#allx').onclick=()=>{$('#allm').hidden=true;document.body.style.overflow=''};['#q','#ord','#fl'].forEach(i=>$(i).oninput=renderAll);
 $('#bimp').onclick=()=>{$('#imp').hidden=false;document.body.style.overflow='hidden';$('#impnote').textContent='';const ok=!!window.showDirectoryPicker;$('#pick').hidden=!ok;$('#pickfb').hidden=ok;if(!ok)$('#impnote').textContent='Ce navigateur ne permet pas de parcourir un dossier directement : utilisez le sélecteur ci-dessous.'};
 $('#implist').addEventListener('click',e=>{const l=e.target.closest('[data-vf]');if(!l)return;e.preventDefault();const q=Q[+l.dataset.vf];if(q&&q.f)window.open(URL.createObjectURL(q.f),'_blank')});$('#pick').onclick=pickDir;$('#dirin').onchange=e=>{const fl=[...e.target.files];e.target.value='';startImport(fl)};$('#impx').onclick=()=>{if(imp&&!confirm('Une lecture est en cours. Fermer quand même ?'))return;closeImp()};$('#impsave').onclick=saveQ;
 $('#allog').innerHTML='<option value="">Choisir…</option>'+LOGS.map(l=>`<option value="${l[0]}">${l[1]}</option>`).join('');$('#allog').onchange=e=>{Q.forEach(q=>{if(q.on)q.log=e.target.value});renderQ()};
 $('#bx').onclick=exportXlsx;$('#bsave').onclick=doBackup;$('#bauto').onclick=enableAuto;$('#bstop').onclick=stopAuto;$('#restore').onchange=restore;$('#rstx').onclick=()=>{$('#rst').hidden=true;pend=null};$('#rmerge').onclick=()=>applyRestore(false);$('#rrepl').onclick=()=>applyRestore(true);await load();
 if('serviceWorker' in navigator&&location.protocol.startsWith('http'))navigator.serviceWorker.register('sw.js').catch(()=>{})}
function dl(n,b){const a=document.createElement('a');a.href=URL.createObjectURL(b);a.download=n;a.click()}
function xlsxBlob(){const d=D.filter(x=>x.date.startsWith(String(an))).sort((a,b)=>a.date.localeCompare(b.date)).map(x=>({Date:x.date,Logement:LOGN[x.logement],Fournisseur:x.fournisseur,Objet:x.objet||'',Rubrique:x.categorie,Rubrique_liasse:x.rubrique||'',Montant_TTC:x.montant}));const wb=XLSX.utils.book_new(),n=Math.max(d.length,1)+1;
 const S=[['Synthèse '+an,''],['Total des dépenses',{f:`SUM(Dépenses!G2:G${n})`}],['',''],['Par rubrique','']].concat(CATS.map(c=>[c[0],{f:`SUMIF(Dépenses!E2:E${n},"${c[0]}",Dépenses!G2:G${n})`}])).concat([['',''],['Par logement','']]).concat(LOGS.map(l=>[l[1],{f:`SUMIF(Dépenses!B2:B${n},"${l[1]}",Dépenses!G2:G${n})`}]));
 const ws=XLSX.utils.aoa_to_sheet(S.map(r=>r.map(c=>c&&c.f?'':c)));S.forEach((r,i)=>r.forEach((c,j)=>{if(c&&c.f)ws[XLSX.utils.encode_cell({r:i,c:j})]={t:'n',f:c.f}}));ws['!ref']='A1:B'+S.length;ws['!cols']=[{wch:36},{wch:16}];
 XLSX.utils.book_append_sheet(wb,ws,'Synthèse');XLSX.utils.book_append_sheet(wb,XLSX.utils.json_to_sheet(d.length?d:[{}]),'Dépenses');return [`depenses-locatives-${an}.xlsx`,new Blob([XLSX.write(wb,{bookType:'xlsx',type:'array'})],{type:'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'})]}
function exportXlsx(){const [n,b]=xlsxBlob();dl(n,b)}
function b64(buf){let s='';const b=new Uint8Array(buf);for(let i=0;i<b.length;i+=8192)s+=String.fromCharCode.apply(null,b.subarray(i,i+8192));return btoa(s)}
const un64=t=>{const s=atob(t),u=new Uint8Array(s.length);for(let i=0;i<s.length;i++)u[i]=s.charCodeAt(i);return u.buffer};
const pad=n=>String(n).padStart(2,'0');
const fdt=t=>{const d=new Date(t);return `${pad(d.getDate())}/${pad(d.getMonth()+1)}/${d.getFullYear()} à ${pad(d.getHours())}h${pad(d.getMinutes())}`};
let autoT=null,autoBusy=false;
async function dirOk(ask){const dir=await getPrm('dir');if(!dir)return null;try{let p=await dir.queryPermission({mode:'readwrite'});if(p!=='granted'&&ask)p=await dir.requestPermission({mode:'readwrite'});return p==='granted'?dir:null}catch(e){return null}}
function autoSave(force){clearTimeout(autoT);autoT=setTimeout(()=>autoRun(force),force?0:800)}
async function autoRun(force){if(autoBusy){autoSave(force);return}autoBusy=true;try{if(!await getPrm('auto'))return;const m=await getPrm('lastBackup');if(!force&&m&&m.auto&&D.length===m.count&&!D.some(x=>(x.maj||0)>m.at))return;const dir=await dirOk(false);if(!dir){bkStatus();return}
 const now=Date.now(),name='sauvegarde-depenses-auto.json';const blob=new Blob([JSON.stringify({v:3,app:'depenses-locatives',exportedAt:new Date(now).toISOString(),count:D.length,dep:D.map(x=>({...x,img:x.img?b64(x.img):null}))})],{type:'application/json'});
 let w=await (await dir.getFileHandle(name,{create:true})).createWritable();await w.write(blob);await w.close();
 try{const [xn,xb]=xlsxBlob();w=await (await dir.getFileHandle(xn,{create:true})).createWritable();await w.write(xb);await w.close()}catch(e){}
 await setPrm('lastBackup',{at:now,name,count:D.length,where:'dossier « '+dir.name+' » · automatique',auto:true})}catch(e){await setPrm('autoErr',String(e.message||e))}finally{autoBusy=false;bkStatus()}}
async function enableAuto(){try{let dir=await dirOk(true);if(!dir){dir=await showDirectoryPicker({mode:'readwrite',id:'sauvegardes-depenses'});await setPrm('dir',dir)}await setPrm('auto',true);await autoRun(true);toast('Sauvegarde automatique activée.')}catch(e){if(e.name!=='AbortError')toast('Activation impossible : '+(e.message||e))}}
async function stopAuto(){await setPrm('auto',false);bkStatus();toast('Sauvegarde automatique désactivée.')}
async function bkStatus(){const m=await getPrm('lastBackup'),el=$('#bk'),auto=!!await getPrm('auto'),can=!!window.showDirectoryPicker,perm=auto?!!await dirOk(false):false,ba=$('#bauto');
 ba.hidden=!can||(auto&&perm);ba.textContent=auto?'Réactiver la sauvegarde automatique':'Activer la sauvegarde automatique';$('#bstop').hidden=!auto;
 const as=!can?'Sur téléphone : « Sauvegarder maintenant » ouvre le menu Partager, choisissez OneDrive. La sauvegarde automatique est réservée à Chrome ou Edge sur ordinateur.':auto?(perm?'Sauvegarde automatique activée : chaque modification est enregistrée dans le dossier choisi (JSON + Excel).':'Sauvegarde automatique en pause : cliquez sur « Réactiver » pour autoriser de nouveau l\'accès au dossier.'):'';
 if(!m){el.classList.add('warn');$('#bkd').textContent='Aucune sauvegarde pour le moment';$('#bkf').textContent=D.length?`${D.length} dépense${D.length>1?'s':''} non sauvegardée${D.length>1?'s':''}.`:'Les données sont stockées uniquement dans ce navigateur.';$('#bkm').textContent=as;return}
 const n=D.filter(x=>(x.maj||0)>m.at).length,old=Date.now()-m.at>30*864e5&&!(auto&&perm),warn=n>0||old||D.length<m.count||(auto&&!perm);el.classList.toggle('warn',warn);
 $('#bkd').textContent='Dernière sauvegarde : '+fdt(m.at);$('#bkf').textContent=`Fichier : ${m.name} (${m.count} dépense${m.count>1?'s':''}${m.where?' · '+m.where:''})`;
 const st=n>0?`${n} dépense${n>1?'s':''} ajoutée${n>1?'s':''} ou modifiée${n>1?'s':''} depuis cette sauvegarde.`:old?'Cette sauvegarde a plus de 30 jours.':D.length<m.count?'Des dépenses ont été supprimées depuis cette sauvegarde.':'Vos données sont à jour dans cette sauvegarde.';
 $('#bkm').textContent=st+(as?' '+as:'')}
async function doBackup(){const now=new Date(),name=`sauvegarde-depenses-${now.getFullYear()}-${pad(now.getMonth()+1)}-${pad(now.getDate())}-${pad(now.getHours())}h${pad(now.getMinutes())}.json`;
 const blob=new Blob([JSON.stringify({v:3,app:'depenses-locatives',exportedAt:now.toISOString(),count:D.length,dep:D.map(x=>({...x,img:x.img?b64(x.img):null}))})],{type:'application/json'});let where='dossier Téléchargements';
 try{if(window.showDirectoryPicker){let dir=await getPrm('dir');let ok=false;if(dir){try{ok=(await dir.queryPermission({mode:'readwrite'}))==='granted'||(await dir.requestPermission({mode:'readwrite'}))==='granted'}catch(e){}}
   if(!ok){dir=await showDirectoryPicker({mode:'readwrite',id:'sauvegardes-depenses'});await setPrm('dir',dir)}
   const fh=await dir.getFileHandle(name,{create:true}),w=await fh.createWritable();await w.write(blob);await w.close();where='dossier « '+dir.name+' »'}
  else{const file=new File([blob],name,{type:'application/json'});if(navigator.canShare&&navigator.canShare({files:[file]})){await navigator.share({files:[file],title:name});where='menu Partager du téléphone'}else dl(name,blob)}}catch(e){if(e.name==='AbortError')return;dl(name,blob)}
 await setPrm('lastBackup',{at:now.getTime(),name,count:D.length,where});bkStatus();toast('Sauvegarde enregistrée : '+name)}
let pend=null;
async function restore(e){const f=e.target.files[0];e.target.value='';if(!f)return;try{const j=JSON.parse(await f.text());if(!Array.isArray(j.dep))throw 0;pend=j;$('#rsti').innerHTML=`Fichier <b>${f.name}</b> : ${j.dep.length} dépense${j.dep.length>1?'s':''}${j.exportedAt?', sauvegardées le '+fdt(Date.parse(j.exportedAt)):''}.`;$('#rst').hidden=false}catch(x){toast('Ce fichier n\'est pas une sauvegarde valide.')}}
const same=(a,b)=>(a.src&&a.src===b.src)||(a.date===b.date&&Math.abs(a.montant-b.montant)<.005&&strip(a.fournisseur)===strip(b.fournisseur));
async function applyRestore(replace){if(!pend)return;if(replace)for(const x of D)await del('dep',x.id);let cur2=replace?[]:D.slice(),n=0;for(const x of pend.dep){const o={...x};delete o.id;if(o.img)o.img=un64(o.img);if(cur2.some(y=>same(y,o)))continue;await put('dep',o);cur2.push(o);n++}
 const sk=pend.dep.length-n;pend=null;$('#rst').hidden=true;await load();toast(`${n} dépense${n>1?'s':''} restaurée${n>1?'s':''}${sk&&!replace?` (${sk} déjà présente${sk>1?'s':''})`:''}.`)}
init();

const SR=window.SpeechRecognition||window.webkitSpeechRecognition;
const MOISV=['janvier','fevrier','mars','avril','mai','juin','juillet','aout','septembre','octobre','novembre','decembre'];
function voice(t){const s=strip(t).replace(/[.,;]/g,m=>m===','?',':' ');const o={};const today=new Date(),iso=d=>`${d.getFullYear()}-${pad(d.getMonth()+1)}-${pad(d.getDate())}`;
 let m=s.match(/\b(1er|premier|\d{1,2})\s+(janvier|fevrier|mars|avril|mai|juin|juillet|aout|septembre|octobre|novembre|decembre)(?:\s+(\d{4}))?/);
 if(m){const j=parseInt(m[1],10)||1;o.date=`${m[3]||today.getFullYear()}-${pad(MOISV.indexOf(m[2])+1)}-${pad(j)}`}
 else if(/\bhier\b/.test(s)){const d=new Date();d.setDate(d.getDate()-1);o.date=iso(d)}else if(/aujourd/.test(s))o.date=iso(today);
 const s2=s.replace(m?m[0]:'#','');
 let a=s2.match(/(\d+(?:[.,]\d+)?)\s*(?:€|euros?)\s*(\d{1,2})?\b/)||s2.match(/(\d+(?:[.,]\d+)?)\s*(?:€|euros?)?/);
 if(a){let v=parseFloat(a[1].replace(',','.'));if(a[2]&&!/[.,]/.test(a[1]))v+=parseInt(a[2],10)/(a[2].length===1?10:100);o.montant=Math.round(v*100)/100}
 const raw=t.replace(/\s+/g,' ');let f=raw.match(/(?:chez|fournisseur|magasin)\s+(.+?)(?=\s*(?:,|;|\.\s|\bpour\b|\ble\b|\bdu\b|\bhier\b|\baujourd|\bmontant\b|\bobjet\b|\blogement\b|\d)|$)/i);if(f)o.fournisseur=f[1].trim().replace(/^./,c=>c.toUpperCase());
 let ob=raw.match(/(?:objet|pour(?! le (?:studio|logement|premier|deuxi)))\s+(.+?)(?=\s*(?:,|;|\bpour le\b|\bchez\b|\blogement\b|\bdans le\b|\ble studio\b|\bstudio\b|\bpremier\b|\bdeuxi|\bimmeuble\b|\d)|$)/i);if(ob)o.objet=ob[1].trim();
 const c=classify(t,o.fournisseur||'');if(c.index!=null&&c.score>0)o.cat=c.index;
 if(/studio|rez.de.chaussee|\brdc\b/.test(s))o.log='rdc';else if(/(1er|premier).{0,12}gauche/.test(s))o.log='e1g';else if(/(1er|premier).{0,12}droit/.test(s))o.log='e1d';else if(/(2e|2eme|deuxieme|second).{0,8}etage/.test(s))o.log='e2';else if(/immeuble|plusieurs|tous les logements/.test(s))o.log='commun';
 return o}
function applyVoice(o){const f=$('#form');if(o.date)f.date.value=o.date;if(o.montant!=null)f.montant.value=o.montant;if(o.fournisseur)f.fournisseur.value=o.fournisseur;if(o.objet)f.objet.value=o.objet;if(o.cat!=null){$('#cat').value=CATS[o.cat][0];hint()}if(o.log)setLog(o.log);['date','montant','fournisseur','objet'].forEach(k=>f[k].classList.toggle('auto',!!o[k]))}
let rec=null;
function dicter(){if(rec){rec.stop();return}rec=new SR();rec.lang='fr-FR';rec.interimResults=true;rec.continuous=false;const b=$('#vbtn');b.textContent='⏹ Arrêter';b.classList.add('rec');let fin='';
 rec.onresult=e=>{let t='';for(const r of e.results)t+=r[0].transcript+' ';fin=t.trim();$('#vtxt').textContent='« '+fin+' »'};
 rec.onerror=e=>{$('#vtxt').textContent=e.error==='not-allowed'?'Micro refusé : autorisez le micro pour ce site.':'La dictée a échoué ('+e.error+'). Réessayez.'};
 rec.onend=()=>{rec=null;b.textContent='🎤 Dicter la facture';b.classList.remove('rec');if(fin){applyVoice(voice(fin));$('#vtxt').textContent='« '+fin+' » — vérifiez les champs ci-dessous.'}};
 try{rec.start()}catch(e){rec=null;b.textContent='🎤 Dicter la facture'}}

const fv=t=>{const d=new Date(t);return `${pad(d.getDate())}/${pad(d.getMonth()+1)}/${d.getFullYear()} à ${pad(d.getHours())}h${pad(d.getMinutes())}`};
async function verCheck(){const el=$('#ver');if(!window.BUILD){el.textContent='Version inconnue';return}el.textContent='Version publiée le '+fv(window.BUILD);
 try{const r=await fetch('version.json?'+Date.now(),{cache:'no-store'});const j=await r.json();if(j.build&&new Date(j.build)>new Date(window.BUILD)){$('#upd').hidden=false;el.textContent+=' (obsolète : dernière version publiée le '+fv(j.build)+')'}else el.textContent+=' · à jour'}catch(e){el.textContent+=' · vérification impossible (hors ligne)'}}
async function majApp(){$('#updb').textContent='Mise à jour…';try{for(const f of ['','index.html','style.css','version.js','parse.js','app.js'])await fetch(f||location.pathname,{cache:'reload'})}catch(e){}location.reload()}
document.addEventListener('DOMContentLoaded',()=>{$('#updb').onclick=majApp});verCheck();
