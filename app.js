const SB_URL='https://dtsdcrpvmlkrmbbceuxy.supabase.co',SB_KEY='sb_publishable_tH1xgrlwyjGtOcG0c5471Q_2pKS-tOq';
const sb=supabase.createClient(SB_URL,SB_KEY);
const $=s=>document.querySelector(s),eur=n=>(n||0).toLocaleString('fr-FR',{style:'currency',currency:'EUR'});
const esc=s=>String(s??'').replace(/[&<>"]/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c]));
const pad=n=>String(n).padStart(2,'0');
const fdate=s=>s?s.split('-').reverse().join('/'):'';
const fdt=t=>{const d=new Date(t);return `${pad(d.getDate())}/${pad(d.getMonth()+1)}/${d.getFullYear()} à ${pad(d.getHours())}h${pad(d.getMinutes())}`};
const fv=fdt,sum=a=>a.reduce((s,x)=>s+(+x.montant||0),0);
let BIENS=[],LOGS=[],LOGN={},D=[],ME=null,an=new Date().getFullYear(),filter=null,cur=null,logSel=null,editId=null,worker=null,wlog=()=>{};
function toast(t,bad){const e=document.createElement('div');e.className='toast';if(bad)e.style.background='#b3261e';e.textContent=t;document.body.appendChild(e);setTimeout(()=>e.remove(),4500)}
const must=r=>{if(r.error){toast('Erreur : '+r.error.message,true);throw r.error}return r.data};
// ---- fichiers (stockage en ligne)
const extOf=(mime,name)=>mime==='application/pdf'?'pdf':(/\.(\w{2,4})$/.exec(name||'')||[])[1]||'jpg';
async function upFile(blob,mime,name){const p=crypto.randomUUID()+'.'+extOf(mime,name);const r=await sb.storage.from('justificatifs').upload(p,blob,{contentType:mime||'application/octet-stream'});if(r.error){toast('Envoi du fichier impossible : '+r.error.message,true);throw r.error}return p}
async function fileUrl(p){const r=await sb.storage.from('justificatifs').createSignedUrl(p,600);return r.data&&r.data.signedUrl}
async function openFile(p){const w=window.open('','_blank');const u=await fileUrl(p);if(u&&w)w.location=u;else if(w)w.close()}
// ---- biens
function buildLogs(){LOGS=[];const im=BIENS.filter(b=>b.type==='immeuble'),kids=p=>BIENS.filter(b=>b.parent_id===p).sort((a,b)=>a.ordre-b.ordre);
 im.forEach(i=>{kids(i.id).forEach(l=>LOGS.push([l.id,l.nom]));LOGS.push([i.id,'Parties communes · '+i.nom])});
 BIENS.filter(b=>b.type==='logement'&&(!b.parent_id||!BIENS.some(p=>p.id===b.parent_id))).forEach(l=>LOGS.push([l.id,l.nom]));
 LOGN=Object.fromEntries(BIENS.map(b=>[b.id,b.nom]));LOGS.forEach(l=>LOGN[l[0]]=l[1])}
async function loadBiens(){BIENS=must(await sb.from('biens').select('*').order('ordre').order('created_at'));buildLogs();
 $('#chips').innerHTML=LOGS.map(l=>`<button type="button" class="chip" data-l="${l[0]}">${esc(l[1])}</button>`).join('');
 document.querySelectorAll('#chips .chip').forEach(c=>c.onclick=()=>{setLog(SIMPLE&&logSel===c.dataset.l?null:c.dataset.l);$('#err').textContent=''});
 $('#allog').innerHTML='<option value="">Choisir…</option>'+LOGS.map(l=>`<option value="${l[0]}">${esc(l[1])}</option>`).join('')}
// ---- connexion
function eyes(){document.querySelectorAll('#auth .eye').forEach(b=>b.onclick=()=>{const i=b.previousElementSibling,v=i.type==='password';i.type=v?'text':'password';b.textContent=v?'Masquer':'Afficher'})}
function showAuth(html){$('#auth').hidden=false;$('#app').hidden=true;$('#tabs').hidden=true;$('#htitle').hidden=true;document.body.classList.remove('simple');$('#auth').innerHTML=`<div class="card auth">${html}</div>`;eyes()}
function authForm(msg){showAuth(`<h2>Mes dépenses locatives</h2><p class="note">Accès réservé aux personnes invitées.</p><form id="af"><label>Adresse e-mail<input type="email" name="e" required autocomplete="username"></label><label>Mot de passe<span class="pw"><input type="password" name="p" minlength="6" required autocomplete="current-password"><button type="button" class="eye" aria-label="Afficher le mot de passe">Afficher</button></span></label><div class="err" id="aerr">${msg||''}</div><button class="btn big-btn" name="in">Se connecter</button><button type="button" class="btn alt" id="asu">Créer mon compte (première connexion)</button><button type="button" class="lnk" id="afg">Mot de passe oublié</button></form>`);
 const f=$('#af'),err=m=>$('#aerr').textContent=m;
 f.onsubmit=async e=>{e.preventDefault();const r=await sb.auth.signInWithPassword({email:f.e.value.trim(),password:f.p.value});if(r.error)err(r.error.message.includes('Invalid')?'E-mail ou mot de passe incorrect.':r.error.message.includes('not confirmed')?'Adresse non confirmée : cliquez sur le lien reçu par e-mail.':r.error.message);else start()};
 $('#asu').onclick=async()=>{if(!f.e.value||f.p.value.length<6){err('Saisissez votre e-mail et un mot de passe de 6 caractères minimum.');return}const r=await sb.auth.signUp({email:f.e.value.trim(),password:f.p.value,options:{emailRedirectTo:location.origin+location.pathname}});if(r.error)err(r.error.message);else if(r.data.session)start();else err('Un e-mail de confirmation vous a été envoyé : cliquez sur le lien, puis connectez-vous.')};
 $('#afg').onclick=async()=>{if(!f.e.value){err('Saisissez d\'abord votre e-mail.');return}const r=await sb.auth.resetPasswordForEmail(f.e.value.trim(),{redirectTo:location.origin+location.pathname});err(r.error?r.error.message:'E-mail envoyé : suivez le lien pour choisir un nouveau mot de passe.')}}
function newPwd(){showAuth(`<h2>Nouveau mot de passe</h2><form id="af"><label>Nouveau mot de passe<span class="pw"><input type="password" name="p" minlength="6" required autocomplete="new-password"><button type="button" class="eye" aria-label="Afficher le mot de passe">Afficher</button></span></label><div class="err" id="aerr"></div><button class="btn big-btn">Enregistrer</button></form>`);$('#af').onsubmit=async e=>{e.preventDefault();const r=await sb.auth.updateUser({password:e.target.p.value});if(r.error)$('#aerr').textContent=r.error.message;else{toast('Mot de passe modifié.');start()}}}
async function start(){const {data:{session}}=await sb.auth.getSession();if(!session){authForm();return}
 const m=await sb.from('membres').select('*');const mine=(m.data||[]).find(x=>x.email.toLowerCase()===session.user.email.toLowerCase());
 if(!mine){showAuth(`<h2>Accès non autorisé</h2><p>L'adresse <b>${esc(session.user.email)}</b> n'est pas dans la liste des personnes invitées. Demandez à l'administrateur de l'ajouter, puis reconnectez-vous.</p><button class="btn alt" id="lo2">Se déconnecter</button>`);$('#lo2').onclick=logout;return}
 ME=mine;PM=perm();SIMPLE=PM.dep==='propres';document.body.classList.toggle('simple',SIMPLE);document.body.classList.toggle('ro',PM.ges==='lecture');$('#auth').hidden=true;$('#app').hidden=false;
 await loadBiens();await loadDeps();
 if(SIMPLE){$('#tabs').hidden=true;$('#htitle').hidden=false;$('#home').hidden=true;$('#tab-rev').hidden=true;$('#tab-ges').hidden=true;$('#simple').hidden=false;$('#shello').textContent='Bonjour '+(ME.nom||'');renderSimple();return}
 $('#htitle').hidden=true;$('#simple').hidden=true;$('#tabs').hidden=false;document.querySelector('[data-tab=rev]').hidden=PM.dep==='aucun';document.querySelector('[data-tab=ges]').hidden=PM.ges==='aucun';home();
 if(PM.ges!=='aucun')await gInit();render();migCheck()}
let PM={dep:'tout',ges:'modifier'},SIMPLE=false;
function perm(){const r=ME.role,d=ME.droits||{};return{dep:r==='admin'?'tout':d.depenses||(r==='gestionnaire'?'tout':'propres'),ges:r==='admin'?'modifier':d.gestion||(r==='gestionnaire'?'modifier':'aucun')}}
async function logout(){await sb.auth.signOut();ME=null;authForm()}
function home(){document.querySelectorAll('.tab').forEach(b=>b.classList.remove('on'));$('#home').hidden=false;$('#tab-rev').hidden=true;$('#tab-ges').hidden=true}
function tab(t){$('#home').hidden=true;document.querySelectorAll('.tab').forEach(b=>b.classList.toggle('on',b.dataset.tab===t));$('#tab-rev').hidden=t!=='rev';$('#tab-ges').hidden=t!=='ges';if(t==='ges')gRender();window.scrollTo(0,0)}

// --- lecture de la facture
const toCanvas=(img,max)=>{const s=Math.min(1,max/Math.max(img.width,img.height)),c=document.createElement('canvas');c.width=Math.round(img.width*s);c.height=Math.round(img.height*s);c.getContext('2d').drawImage(img,0,0,c.width,c.height);return c};
const loadImg=u=>new Promise((r,j)=>{const i=new Image();i.onload=()=>r(i);i.onerror=j;i.src=u});
async function getWorker(){if(!worker)worker=await Tesseract.createWorker('fra',1,{logger:m=>wlog(m)});return worker}
async function ocr(canvas){wlog=m=>{if(m.status==='recognizing text')$('#stat').textContent=`Lecture de la facture… ${Math.round(m.progress*100)} %`;else if(m.status&&m.status.includes('loading'))$('#stat').textContent='Préparation de la lecture… (première fois : quelques secondes)'};const w=await getWorker();return (await w.recognize(canvas)).data.text}
async function readFile(file){// renvoie {text,blob,mime}
 if(file.type==='application/pdf'||/\.pdf$/i.test(file.name)){pdfjsLib.GlobalWorkerOptions.workerSrc='https://cdnjs.cloudflare.com/ajax/libs/pdf.js/3.11.174/pdf.worker.min.js';const pdf=await pdfjsLib.getDocument({data:await file.arrayBuffer()}).promise;const pg=await pdf.getPage(1);const tc=await pg.getTextContent();let text=tc.items.map(i=>i.str+(i.hasEOL?'\n':' ')).join('');const vp=pg.getViewport({scale:2}),cv=document.createElement('canvas');cv.width=vp.width;cv.height=vp.height;await pg.render({canvasContext:cv.getContext('2d'),viewport:vp}).promise;if(text.replace(/\s/g,'').length<40)text=await ocr(cv);return{text,blob:file,mime:'application/pdf',preview:cv.toDataURL('image/jpeg',.7)}}
 const url=URL.createObjectURL(file),img=await loadImg(url);const text=await ocr(toCanvas(img,2200));const small=toCanvas(img,1600);const blob=await new Promise(r=>small.toBlob(r,'image/jpeg',.82));return{text,blob,mime:'image/jpeg',preview:url}}
async function scanFile(file){openModal();$('#stat').className='stat';$('#stat').textContent='Lecture de la facture…';
 try{const r=await readFile(file);$('#prev').src=r.preview;cur={blob:r.blob,mime:r.mime,src:srcKey(file)};const a=analyse(r.text);fill(a);$('#stat').className='stat done';$('#stat').textContent=(a.montant||a.date||a.fournisseur)?'Facture lue. Vérifiez les champs avant d\'envoyer.':'Lecture peu lisible : complétez les champs à la main.'}
 catch(e){cur={blob:file,mime:file.type,src:srcKey(file)};fill({});$('#stat').className='stat warn';$('#stat').textContent='La lecture automatique a échoué (connexion ?). Complétez les champs à la main.'}}
const srcKey=f=>`${f.name}|${f.size}|${f.lastModified}`;
// ---- revenus / dépenses
const ST={a_valider:['À valider',''],a_rembourser:['À rembourser','ko'],rembourse:['Remboursée','ok'],refuse:['Refusée','']};
const nomAut=e=>{const m=(G.mem||[]).find(x=>x.email.toLowerCase()===String(e).toLowerCase());return m&&m.nom||e};
function renderRbs(){const box=$('#rbs'),p=D.filter(x=>x.auteur&&x.statut==='a_valider'),r=D.filter(x=>x.auteur&&x.statut==='a_rembourser'),done=D.filter(x=>x.auteur&&x.statut==='rembourse').sort((a,b)=>(b.rembourse_le||'').localeCompare(a.rembourse_le||'')).slice(0,5);
 const tb=document.querySelector('[data-tab=rev]');tb.innerHTML='Dépenses'+(p.length?` <span class="badge">${p.length}</span>`:'');
 if(!p.length&&!r.length&&!done.length){box.hidden=true;return}box.hidden=false;box.classList.toggle('alert',p.length>0);
 const nm=x=>esc(x.fournisseur&&x.fournisseur!=='Non précisé'?x.fournisseur:x.objet||'Facture');
 const li=(x,pill)=>`<div class="li ${x.statut==='a_valider'?'new':''}" data-e="${x.id}" style="cursor:pointer"><div><b>${nm(x)}</b> ${pill||''}<div class="note">${fdate(x.date)} · ${esc(nomAut(x.auteur))} · ${esc(LOGN[x.bien_id]||'logement non précisé')}${x.objet?' · '+esc(x.objet):''}${x.statut==='rembourse'&&x.rembourse_le?' · remboursée le '+fdate(x.rembourse_le):''}</div></div><div class="r"><b>${eur(x.montant)}</b>${x.img?` <a href="#" class="lk" data-f="${x.id}">facture</a>`:''}</div></div>`;
 const auts=[...new Set(r.map(x=>x.auteur))];
 box.innerHTML='<h2>Factures des intervenants</h2>'+(p.length?`<div class="warnbar">${p.length} facture${p.length>1?'s':''} en attente de validation : touchez une ligne, choisissez la rubrique fiscale et le logement, puis enregistrez.</div>`+p.map(x=>li(x,'<span class="pill ko">À valider</span>')).join(''):'')
 +auts.map(e=>{const l=r.filter(x=>x.auteur===e);return `<div class="lbl" style="margin-top:12px">À rembourser à ${esc(nomAut(e))} : <b>${eur(sum(l))}</b> (${l.length})</div>${l.map(x=>li(x,'')).join('')}<button class="btn sm" data-pay="${esc(e)}">Marquer comme remboursées…</button>`}).join('')
 +(done.length?`<div class="lbl" style="margin-top:12px">Dernières factures remboursées</div>`+done.map(x=>li(x,'<span class="pill ok">Remboursée</span>')).join(''):'');
 box.querySelectorAll('[data-e]').forEach(r=>r.onclick=e=>{if(e.target.closest('a,button'))return;editDep(r.dataset.e)});
 box.querySelectorAll('[data-f]').forEach(a=>a.onclick=e=>{e.preventDefault();openFile(D.find(v=>v.id==a.dataset.f).fichier_path)});
 box.querySelectorAll('[data-pay]').forEach(b=>b.onclick=()=>{const e=b.dataset.pay,l=D.filter(x=>x.auteur===e&&x.statut==='a_rembourser');
  openForm({title:'Remboursement à '+nomAut(e),note:`${l.length} facture${l.length>1?'s':''} pour un total de ${eur(sum(l))}.`,vals:{rembourse_le:new Date().toISOString().slice(0,10)},fields:[{k:'rembourse_le',l:'Remboursée le',t:'date',req:1}],onSave:async o=>{must(await sb.from('depenses').update({statut:'rembourse',rembourse_le:o.rembourse_le}).in('id',l.map(x=>x.id)));await loadDeps();toast('Remboursement enregistré.')}})})}
// ---- écran simplifié (entretien)
function renderSimple(){const l=D.filter(x=>x.auteur&&x.auteur.toLowerCase()===ME.email.toLowerCase()).sort((a,b)=>b.date.localeCompare(a.date)||0),du=sum(l.filter(x=>x.statut==='a_rembourser'));
 $('#ssum').textContent=du>0?`Reste à vous rembourser : ${eur(du)}`:(l.length?'Aucun remboursement en attente.':'');
 $('#slist').innerHTML=l.map(x=>{const s=ST[x.statut]||['',''];return `<div class="li" data-e="${x.id}" style="cursor:${x.statut==='a_valider'?'pointer':'default'}"><div><b>${esc(x.objet||x.fournisseur||'Facture')}</b><div class="note">${fdate(x.date)}${x.bien_id?' · '+esc(LOGN[x.bien_id]||''):''}${x.statut==='rembourse'&&x.rembourse_le?' · remboursée le '+fdate(x.rembourse_le):''}</div>${x.notifie_le?'':`<a href="#" class="lk" data-re="${x.id}">E-mail non envoyé : renvoyer</a>`}</div><div class="r"><b>${eur(x.montant)}</b><div><span class="pill ${s[1]}">${s[0]}</span></div></div></div>`}).join('')||'<p class="note">Aucune facture pour le moment.</p>';
 document.querySelectorAll('#slist [data-e]').forEach(r=>r.onclick=e=>{if(e.target.closest('a'))return;const x=D.find(v=>v.id===r.dataset.e);if(x&&x.statut==='a_valider')editDep(x.id)});
 document.querySelectorAll('#slist [data-re]').forEach(a=>a.onclick=async e=>{e.preventDefault();await notifier(a.dataset.re);await loadDeps()})}
async function notifier(id){const r=await sb.functions.invoke('envoyer',{body:{action:'facture',id}});if(r.error||(r.data&&r.data.error)){toast('Facture enregistrée, mais l\'e-mail n\'est pas parti ('+((r.data&&r.data.error)||(r.error&&r.error.message)||'erreur')+'). Touchez « renvoyer » dans la liste.',true);return false}toast('Facture envoyée. Une copie vous a été envoyée par e-mail.');return true}
const toRow=r=>({...r,logement:r.bien_id,img:!!r.fichier_path});
async function loadDeps(){D=must(await sb.from('depenses').select('*').order('date',{ascending:false})).map(toRow);render();if(SIMPLE)renderSimple()}
function bars(el,rows,key){const mx=Math.max(1,...rows.map(r=>r[1]));$(el).innerHTML=rows.map(r=>`<button class="row ${filter&&filter.k===key&&filter.v===r[2]?'on':''}" data-k="${key}" data-v="${esc(r[2])}"><span class="rl">${esc(r[0])}</span><span class="rb"><i style="width:${r[1]/mx*100}%"></i></span><span class="rv">${eur(r[1])}</span></button>`).join('')||'<p class="note">Aucune dépense pour le moment.</p>'}
const VAL=x=>x.statut!=='refuse'&&x.statut!=='a_valider';
function render(){if(SIMPLE)return;const d=D.filter(x=>VAL(x)&&x.date.startsWith(String(an)));renderRbs();$('#ya').textContent=an;$('#total').textContent=eur(sum(d));$('#sub').textContent=d.length?`${d.length} facture${d.length>1?'s':''} enregistrée${d.length>1?'s':''}`:'Aucune facture enregistrée cette année';
 bars('#blog',LOGS.map(l=>[l[1],sum(d.filter(x=>x.logement===l[0])),l[0]]).filter(r=>r[1]>0),'logement');
 bars('#bcat',CATS.map(c=>[c[0],sum(d.filter(x=>x.categorie===c[0])),c[0]]).filter(r=>r[1]>0),'categorie');
 let l=d;if(filter)l=d.filter(x=>x[filter.k]===filter.v);$('#reset').hidden=!filter;$('#ltitle').textContent=filter?`Dépenses : ${filter.k==='logement'?LOGN[filter.v]:filter.v} (${eur(sum(l))})`:'Dernières dépenses';
 $('#liste').innerHTML=(filter?l:l.slice(0,15)).map(x=>`<div class="li" data-e="${x.id}" style="cursor:pointer"><div><b>${esc(x.fournisseur)}</b><div class="note">${fdate(x.date)} · ${esc(LOGN[x.logement]||'')} · ${esc(x.categorie)}${x.objet?' · '+esc(x.objet):''}${x.statut==='rembourse'&&x.rembourse_le?' · remboursée le '+fdate(x.rembourse_le):''}</div></div><div class="r"><b>${eur(x.montant)}</b><div>${x.img?`<a href="#" class="lk" data-f="${x.id}">facture</a> `:''}<button class="x" data-d="${x.id}" title="Supprimer">×</button></div></div></div>`).join('')||'<p class="note">Ajoutez votre première facture avec le bouton ci-dessus.</p>';
 document.querySelectorAll('.row').forEach(b=>b.onclick=()=>{filter=(filter&&filter.k===b.dataset.k&&filter.v===b.dataset.v)?null:{k:b.dataset.k,v:b.dataset.v};render()});
 document.querySelectorAll('#liste [data-e]').forEach(r=>r.onclick=e=>{if(e.target.closest('a,button'))return;editDep(r.dataset.e)});
 document.querySelectorAll('[data-d]').forEach(b=>b.onclick=()=>delDep(b.dataset.d));
 document.querySelectorAll('[data-f]').forEach(a=>a.onclick=e=>{e.preventDefault();openFile(D.find(v=>v.id==a.dataset.f).fichier_path)})}
async function delDep(id){if(!confirm('Supprimer cette dépense ?'))return;const x=D.find(v=>v.id===id);must(await sb.from('depenses').delete().eq('id',id));if(x&&x.fichier_path)await sb.storage.from('justificatifs').remove([x.fichier_path]);await loadDeps();if(!$('#allm').hidden)renderAll()}

function fill(a){const f=$('#form');f.date.value=a.date||new Date().toISOString().slice(0,10);f.montant.value=a.montant??'';f.fournisseur.value=a.fournisseur||'';f.objet.value=a.objet||'';$('#cat').value=a.cat!=null?CATS[a.cat][0]:'';hint();
 ['date','montant','fournisseur','objet'].forEach(k=>f[k].classList.toggle('auto',!!a[k]))}
function hint(){const c=CATS.find(x=>x[0]===$('#cat').value);$('#catHint').textContent=c?`Rubrique de la liasse : ${c[1]}.`:''}
function setLog(l){logSel=l;document.querySelectorAll('.chip[data-l]').forEach(x=>x.classList.toggle('on',x.dataset.l===l))}
function openModal(){$('#stL').hidden=true;$('#rbL').hidden=true;$('#catL').hidden=SIMPLE;$('#catHint').hidden=SIMPLE;$('#logQ').textContent=SIMPLE?'Pour quel logement ? (facultatif)':'Quel logement est concerné ?';$('#form').fournisseur.required=!SIMPLE;$('#save').textContent=SIMPLE?'Envoyer':'Enregistrer';$('#vbox').hidden=!(SIMPLE&&SR);editId=null;$('#mt').textContent='Nouvelle facture';$('#del').hidden=true;setLog(null);cur=null;$('#err').textContent='';$('#form').reset();$('#prev').removeAttribute('src');$('#scan').hidden=false;$('#stat').textContent='';$('#modal').hidden=false;document.body.style.overflow='hidden'}
function closeModal(){$('#modal').hidden=true;document.body.style.overflow=($('#allm').hidden&&$('#imp').hidden)?'':'hidden'}
async function editDep(id){const x=D.find(v=>v.id===id);if(!x)return;if(SIMPLE&&x.statut!=='a_valider'){toast('Cette facture a déjà été traitée.');return}openModal();editId=id;$('#stL').hidden=SIMPLE||!x.auteur;$('#stsel').value=x.statut==='a_valider'?'a_rembourser':(x.statut==='valide'?'a_rembourser':x.statut);$('#rbd').value=x.rembourse_le||new Date().toISOString().slice(0,10);$('#rbL').hidden=SIMPLE||!x.auteur||$('#stsel').value!=='rembourse';cur={};$('#mt').textContent='Modifier la dépense';$('#del').hidden=false;const f=$('#form');f.date.value=x.date;f.montant.value=x.montant;f.fournisseur.value=x.fournisseur;f.objet.value=x.objet||'';$('#cat').value=x.categorie;hint();setLog(x.logement);
 if(x.img){$('#stat').className='stat';$('#stat').textContent=x.src?'Facture importée : '+x.src.split('|')[0]:'Facture enregistrée.';const u=await fileUrl(x.fichier_path);if(u&&x.mime!=='application/pdf')$('#prev').src=u;else $('#prev').removeAttribute('src')}else $('#scan').hidden=true}
function openAll(){$('#allm').hidden=false;document.body.style.overflow='hidden';const ys=[...new Set(D.map(x=>x.date.slice(0,4)).concat(String(an)))].sort().reverse();$('#fl').innerHTML=ys.map(y=>`<option ${+y===an?'selected':''}>${y}</option>`).join('')+'<option value="">Toutes les années</option>';renderAll()}
function renderAll(){const y=$('#fl').value,q=strip($('#q').value||''),o=$('#ord').value==='asc'?1:-1;let l=D.filter(x=>(!y||x.date.startsWith(y))&&(!q||strip([x.fournisseur,x.objet,x.categorie,LOGN[x.logement],x.montant,fdate(x.date)].join(' ')).includes(q))).sort((a,b)=>o*a.date.localeCompare(b.date));
 $('#allt').textContent=`Toutes les dépenses (${l.length} · ${eur(sum(l))})`;
 $('#allist').innerHTML=l.map(x=>`<div class="ar" data-e="${x.id}"><span>${fdate(x.date)}</span><span><b>${esc(x.fournisseur)}</b><div class="n">${esc(x.objet||'')}</div></span><span class="c3 n">${esc(LOGN[x.logement]||'')}<br>${esc(x.categorie)}</span><span class="a">${eur(x.montant)}</span></div>`).join('')||'<p class="note">Aucune dépense.</p>';
 document.querySelectorAll('#allist [data-e]').forEach(r=>r.onclick=()=>editDep(r.dataset.e))}
// ---- import d'un dossier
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
function qChange(el){const q=Q[+el.dataset.i],k=el.dataset.k;if(k==='on')q.on=el.checked;else if(k==='log')q.log=el.value;else if(k==='cat')q.a.cat=el.value===''?null:CATS.findIndex(c=>c[0]===el.value);else if(k==='montant')q.a.montant=parseFloat(el.value);else q.a[k]=el.value}
function renderQ(light){const box=$('#implist');if(light&&box.children.length===Q.length){Q.forEach((q,i)=>updRow(i));return}
 box.innerHTML=Q.map((q,i)=>rowHtml(q,i)).join('');box.querySelectorAll('[data-i]').forEach(el=>{el.onchange=el.oninput=()=>qChange(el)})}
function rowHtml(q,i){const a=q.a||{},st=q.st==='wait'?'En attente de lecture…':q.st==='err'?'Lecture impossible : saisissez à la main ou décochez.':q.dup?'Déjà enregistrée ou doublon probable (décochée).':q.warn?'Lecture incomplète : vérifiez.':'';
 return `<div class="ir ${q.dup?'dup':''}" id="ir${i}"><input type="checkbox" data-i="${i}" data-k="on" ${q.on?'checked':''}><div class="f"><div class="nm">${esc(q.rel)} ${st?'· <b>'+st+'</b>':''} · <a href="#" class="vf" data-vf="${i}">Voir la facture</a></div>
 <input type="date" data-i="${i}" data-k="date" value="${a.date||''}"><input type="number" step="0.01" data-i="${i}" data-k="montant" placeholder="Montant" value="${a.montant??''}"><input data-i="${i}" data-k="fournisseur" placeholder="Fournisseur" value="${esc(a.fournisseur)}">
 <input data-i="${i}" data-k="objet" placeholder="Objet" value="${esc(a.objet)}"><select data-i="${i}" data-k="cat"><option value="">Rubrique…</option>${CATS.map((c,j)=>`<option ${a.cat===j?'selected':''}>${c[0]}</option>`).join('')}</select>
 <select data-i="${i}" data-k="log"><option value="">Logement…</option>${LOGS.map(l=>`<option value="${l[0]}" ${q.log===l[0]?'selected':''}>${esc(l[1])}</option>`).join('')}</select></div></div>`}
function updRow(i){const q=Q[i],el=$('#ir'+i);if(!el||q.st==='wait'||el.contains(document.activeElement))return;const t=document.createElement('div');t.innerHTML=rowHtml(q,i);const n=t.firstElementChild;el.replaceWith(n);n.querySelectorAll('[data-i]').forEach(e=>{e.onchange=e.oninput=()=>qChange(e)})}
async function saveQ(){if(imp){$('#imperr').textContent='Patientez : la lecture est en cours.';return}let bad=0,n=0;document.querySelectorAll('.ir').forEach(e=>e.classList.remove('bad'));
 Q.forEach((q,i)=>{if(!q.on)return;const a=q.a;if(!q.log||!a.date||!(a.montant>0)||!(a.fournisseur||'').trim()||a.cat==null){bad++;$('#ir'+i).classList.add('bad')}});
 if(bad){$('#imperr').textContent=`${bad} ligne${bad>1?'s':''} à compléter (logement, date, montant, fournisseur et rubrique sont obligatoires).`;return}
 $('#impsave').disabled=true;$('#imperr').textContent='Enregistrement en ligne…';
 try{for(const q of Q){if(!q.on)continue;const a=q.a,c=CATS[a.cat];const o={date:a.date,montant:a.montant,fournisseur:a.fournisseur.trim(),objet:(a.objet||'').trim(),categorie:c[0],rubrique:c[1],bien_id:q.log,src:q.key};if(q.blob){o.fichier_path=await upFile(q.blob,q.mime,q.f.name);o.mime=q.mime}must(await sb.from('depenses').insert(o));n++}}catch(e){$('#imperr').textContent='Enregistrement interrompu : '+(e.message||e);$('#impsave').disabled=false;await loadDeps();return}
 $('#impsave').disabled=false;closeImp();await loadDeps();toast(`${n} dépense${n>1?'s':''} enregistrée${n>1?'s':''}.`)}
function closeImp(){$('#imp').hidden=true;Q=[];$('#imp0').hidden=false;$('#imp1').hidden=true;$('#implist').innerHTML='';document.body.style.overflow=''}
function dl(n,b){const a=document.createElement('a');a.href=URL.createObjectURL(b);a.download=n;a.click()}
function xlsxBlob(){const d=D.filter(x=>VAL(x)&&x.date.startsWith(String(an))).sort((a,b)=>a.date.localeCompare(b.date)).map(x=>({Date:x.date,Logement:LOGN[x.logement]||'',Fournisseur:x.fournisseur,Objet:x.objet||'',Rubrique:x.categorie,Rubrique_liasse:x.rubrique||'',Montant_TTC:+x.montant}));const wb=XLSX.utils.book_new(),n=Math.max(d.length,1)+1;
 const S=[['Synthèse '+an,''],['Total des dépenses',{f:`SUM(Dépenses!G2:G${n})`}],['',''],['Par rubrique','']].concat(CATS.map(c=>[c[0],{f:`SUMIF(Dépenses!E2:E${n},"${c[0]}",Dépenses!G2:G${n})`}])).concat([['',''],['Par logement','']]).concat(LOGS.map(l=>[l[1],{f:`SUMIF(Dépenses!B2:B${n},"${l[1].replace(/"/g,'')}",Dépenses!G2:G${n})`}]));
 const ws=XLSX.utils.aoa_to_sheet(S.map(r=>r.map(c=>c&&c.f?'':c)));S.forEach((r,i)=>r.forEach((c,j)=>{if(c&&c.f)ws[XLSX.utils.encode_cell({r:i,c:j})]={t:'n',f:c.f}}));ws['!ref']='A1:B'+S.length;ws['!cols']=[{wch:36},{wch:16}];
 XLSX.utils.book_append_sheet(wb,ws,'Synthèse');XLSX.utils.book_append_sheet(wb,XLSX.utils.json_to_sheet(d.length?d:[{}]),'Dépenses');return [`depenses-locatives-${an}.xlsx`,new Blob([XLSX.write(wb,{bookType:'xlsx',type:'array'})],{type:'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'})]}
function exportXlsx(){const [n,b]=xlsxBlob();dl(n,b)}
// ---- transfert des données de cet appareil
const un64=t=>{const s=atob(t),u=new Uint8Array(s.length);for(let i=0;i<s.length;i++)u[i]=s.charCodeAt(i);return u.buffer};
const OLD={rdc:'rdc',e1g:'e1g',e1d:'e1d',e2:'e2',commun:'immeuble'};
function oldDb(){return new Promise(r=>{if(!indexedDB.databases){r(null);return}const q=indexedDB.open('compta-locations');q.onerror=()=>r(null);q.onupgradeneeded=()=>{q.transaction.abort();r(null)};q.onsuccess=()=>{const d=q.result;if(!d.objectStoreNames.contains('dep')){r(null);return}d.transaction('dep').objectStore('dep').getAll().onsuccess=e=>r(e.target.result)}})}
async function migCheck(){const box=$('#mig');if(ME.role!=='admin'){box.hidden=true;return}let rows=null;try{rows=await oldDb()}catch(e){}if(!rows||!rows.length||localStorage.getItem('migDone')==='1'){box.hidden=true;return}
 box.hidden=false;box.innerHTML=`<h2>Dépenses trouvées sur cet appareil</h2><p>${rows.length} dépense${rows.length>1?'s':''} enregistrée${rows.length>1?'s':''} dans ce navigateur avant le passage en ligne. Les transférer vers la base partagée ? Les doublons sont ignorés.</p><button class="btn" id="migb">Transférer maintenant</button> <button class="lnk" id="migs">Ne plus proposer</button>`;
 $('#migs').onclick=()=>{localStorage.setItem('migDone','1');box.hidden=true};
 $('#migb').onclick=async()=>{$('#migb').disabled=true;await importRows(rows.map(x=>({...x,img:x.img||null})),'migb');localStorage.setItem('migDone','1');box.hidden=true}}
async function importRows(rows,btn){let n=0,sk=0;const code2id=c=>{const k=OLD[c]||c;const b=BIENS.find(b=>b.code===k);return b?b.id:null};
 const same=(a,b)=>(a.src&&a.src===b.src)||(a.date===b.date&&Math.abs(a.montant-b.montant)<.005&&strip(a.fournisseur)===strip(b.fournisseur));
 for(const x of rows){if(D.some(y=>same(y,x))){sk++;continue}let img=x.img;if(typeof img==='string')img=un64(img);const o={date:x.date,montant:x.montant,fournisseur:x.fournisseur,objet:x.objet||'',categorie:x.categorie,rubrique:x.rubrique,bien_id:code2id(x.logement),src:x.src||null};
  try{if(img){o.mime=x.mime;o.fichier_path=await upFile(new Blob([img],{type:x.mime}),x.mime,'')}const r=await sb.from('depenses').insert(o).select().single();if(r.error)throw r.error;D.push(toRow(r.data));n++}catch(e){toast('Échec sur une dépense : '+(e.message||e),true)}}
 await loadDeps();toast(`${n} dépense${n>1?'s':''} transférée${n>1?'s':''}${sk?` (${sk} déjà présente${sk>1?'s':''})`:''}.`)}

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
 o.txt=s;return o}
function applyVoice(o){const f=$('#form');if(o.date)f.date.value=o.date;if(o.montant!=null)f.montant.value=o.montant;if(o.fournisseur)f.fournisseur.value=o.fournisseur;if(o.objet)f.objet.value=o.objet;if(o.cat!=null){$('#cat').value=CATS[o.cat][0];hint()}{let id=o.log?(BIENS.find(b=>b.code===(o.log==='commun'?'immeuble':o.log))||{}).id:null;if(!id&&o.txt)id=(BIENS.filter(b=>b.type==='logement').find(b=>strip(o.txt).includes(strip(b.nom)))||{}).id;if(id)setLog(id)}['date','montant','fournisseur','objet'].forEach(k=>f[k].classList.toggle('auto',!!o[k]))}
let rec=null;
function dicter(){if(rec){rec.stop();return}rec=new SR();rec.lang='fr-FR';rec.interimResults=true;rec.continuous=false;const b=$('#vbtn');b.textContent='⏹ Arrêter';b.classList.add('rec');let fin='';
 rec.onresult=e=>{let t='';for(const r of e.results)t+=r[0].transcript+' ';fin=t.trim();$('#vtxt').textContent='« '+fin+' »'};
 rec.onerror=e=>{$('#vtxt').textContent=e.error==='not-allowed'?'Micro refusé : autorisez le micro pour ce site.':'La dictée a échoué ('+e.error+'). Réessayez.'};
 rec.onend=()=>{rec=null;b.textContent='🎤 Dicter la facture';b.classList.remove('rec');if(fin){applyVoice(voice(fin));$('#vtxt').textContent='« '+fin+' » — vérifiez les champs ci-dessous.'}};
 try{rec.start()}catch(e){rec=null;b.textContent='🎤 Dicter la facture'}}

// ---- gestion de l'immeuble
let G={int:[],tax:[],rub:[],itm:[],gui:[],mem:[]},SUB='start',GA={};
const TYPES=[['texte','Texte'],['montant','Montant (€)'],['date','Date'],['fichier','Fichier / photo'],['lien','Lien web'],['telephone','Téléphone'],['email','E-mail']];
const T2I={texte:'text',montant:'number',date:'date',fichier:'file',lien:'url',telephone:'tel',email:'email'};
async function gInit(){const q=t=>sb.from(t).select('*').order('created_at');const [a,b,c,d,e,f]=await Promise.all([q('intervenants'),q('taxes'),q('rubriques'),q('rubrique_items'),q('guide'),q('membres')]);
 G={int:a.data||[],tax:b.data||[],rub:(c.data||[]).sort((x,y)=>x.ordre-y.ordre),itm:d.data||[],gui:(e.data||[]).sort((x,y)=>x.ordre-y.ordre),mem:f.data||[]};gRender()}
const bienOpts=z=>[['',z||'— Aucun / général —']].concat(BIENS.map(b=>[b.id,(b.type==='immeuble'?'Immeuble : ':'')+b.nom]));
function openForm({title,fields,vals={},onSave,onDel,note}){$('#gft').textContent=title;const f=$('#gform');
 f.innerHTML=(note?`<p class="note">${note}</p>`:'')+fields.map(x=>{const v=vals[x.k]??'',id='gf_'+x.k;let inp;
  if(x.t==='select')inp=`<select name="${x.k}">${x.opts.map(o=>`<option value="${esc(o[0])}" ${String(o[0])===String(v)?'selected':''}>${esc(o[1])}</option>`).join('')}</select>`;
  else if(x.t==='textarea')inp=`<textarea name="${x.k}" placeholder="${esc(x.ph||'')}">${esc(v)}</textarea>`;
  else if(x.t==='checks')inp=`<div class="chks">${x.opts.map(o=>`<label class="inl"><input type="checkbox" data-ck="${x.k}" value="${esc(o[0])}" ${(vals[x.k]||[]).includes(o[0])?'checked':''} style="width:auto"> ${esc(o[1])}</label>`).join('')}</div>`;
  else if(x.t==='file')inp=`<input type="file" name="${x.k}" accept="image/*,application/pdf">${v?`<a href="#" class="lk" data-ofile="${esc(v)}">Voir le fichier actuel</a>`:''}`;
  else inp=`<input name="${x.k}" type="${x.t||'text'}" ${x.t==='number'?'step="0.01"':''} value="${esc(v)}" placeholder="${esc(x.ph||'')}" ${x.list?`list="dl_${x.k}"`:''} ${x.req?'required':''}>${x.list?`<datalist id="dl_${x.k}">${x.list.map(o=>`<option>${esc(o)}</option>`).join('')}</datalist>`:''}`;
  return `<label>${esc(x.l)}${inp}</label>`}).join('')+'<div class="err" id="gerr"></div><div class="acts"><button class="btn big-btn">Enregistrer</button>'+(onDel?'<button type="button" class="lnk dang" id="gdel">Supprimer</button>':'')+'</div>';
 f.querySelectorAll('[data-ofile]').forEach(a=>a.onclick=e=>{e.preventDefault();openFile(a.dataset.ofile)});
 f.onsubmit=async e=>{e.preventDefault();const o={};f.querySelectorAll('[name]').forEach(el=>{if(el.type!=='file')o[el.name]=el.value});fields.forEach(x=>{if(x.t==='checks')o[x.k]=[...f.querySelectorAll(`[data-ck="${x.k}"]:checked`)].map(c=>c.value)});const btn=f.querySelector('.big-btn');btn.disabled=true;
  try{for(const x of fields)if(x.t==='file'){const fl=f.elements[x.k].files[0];o[x.k]=fl?await upFile(fl,fl.type,fl.name):(vals[x.k]||null)}await onSave(o);closeForm()}catch(er){$('#gerr').textContent='Enregistrement impossible : '+(er.message||er);btn.disabled=false}};
 if(onDel)$('#gdel').onclick=async()=>{if(confirm('Supprimer définitivement ?')){try{await onDel();closeForm()}catch(er){$('#gerr').textContent=er.message}}};
 $('#gf').hidden=false;document.body.style.overflow='hidden'}
function closeForm(){$('#gf').hidden=true;document.body.style.overflow=''}
const clean=o=>{const r={};for(const k in o)r[k]=o[k]===''?null:o[k];return r};
async function save(table,id,o){const r=id?await sb.from(table).update(clean(o)).eq('id',id):await sb.from(table).insert(clean(o));must(r);await gInit()}
async function rm(table,id){must(await sb.from(table).delete().eq('id',id));await gInit();await loadBiens();await loadDeps()}
// navigation
function subnav(){const items=[['start','Démarrer ici'],['biens','Biens'],['int','Intervenants'],['tax','Taxes et impôts']].concat(G.rub.map(r=>['r:'+r.id,r.nom]),[['new','+ Nouvelle rubrique']],ME.role==='admin'?[['equipe','Équipe']]:[]);
 $('#subnav').innerHTML=items.map(i=>`<button class="chip ${SUB===i[0]?'on':''}" data-s="${i[0]}">${esc(i[1])}</button>`).join('')}
function gRender(){if(!ME)return;subnav();const p=$('#gpanel');GA={};
 if(SUB==='start')pStart(p);else if(SUB==='biens')pBiens(p);else if(SUB==='int')pInt(p);else if(SUB==='tax')pTax(p);else if(SUB==='equipe')pEquipe(p);else if(SUB.startsWith('r:'))pRub(p,SUB.slice(2));else{SUB='start';gRender()}}
const card=(t,body,add)=>`<section class="card"><div class="bar"><h2>${t}</h2>${add?`<button class="btn sm" data-a="${add[0]}">${add[1]}</button>`:''}</div>${body}</section>`;
const slot=(h,n)=>h||'<span></span>';
const nomBien=id=>id?(LOGN[id]||''):'';
// Démarrer ici
function pStart(p){const today=new Date().toISOString().slice(0,10),due=G.tax.filter(t=>!t.date_paiement).sort((a,b)=>(a.echeance||'9').localeCompare(b.echeance||'9'));
 const cts=G.int.filter(i=>i.telephone||i.email).sort((a,b)=>(a.metier||'').localeCompare(b.metier||''));
 p.innerHTML=card('Bienvenue : guide de reprise',G.gui.map(g=>`<div class="it"><div><div class="t">${esc(g.titre)}</div><div class="m" style="white-space:pre-wrap;color:var(--ink)">${esc(g.contenu)}</div></div><div class="ac"><button class="btn alt sm" data-a="egui" data-id="${g.id}">Modifier</button></div></div>`).join('')||'<p class="note">Ajoutez ici les consignes pour la personne qui reprend la gestion : tâches récurrentes, accès, habitudes, personnes à prévenir.</p>',['agui','+ Ajouter une consigne'])
 +card('Échéances et paiements à faire',due.map(t=>`<div class="it"><div><div class="t">${esc(t.type)} ${t.annee}${t.bien_id?' · '+esc(nomBien(t.bien_id)):''}</div><div class="m">${t.montant!=null?eur(t.montant)+' · ':''}${t.echeance?'échéance le '+fdate(t.echeance):'sans échéance'}</div></div><span class="pill ${t.echeance&&t.echeance<today?'ko':''}">${t.echeance&&t.echeance<today?'en retard':'à payer'}</span></div>`).join('')||'<p class="note">Aucun paiement en attente.</p>')
 +card('Contacts utiles',cts.map(i=>`<div class="it"><div><div class="t">${esc(i.nom)}</div><div class="m">${esc(i.metier||'')}</div></div><div class="ac" style="--n:2">${slot(i.telephone?`<a class="btn sm" href="tel:${esc(i.telephone)}">Appeler</a>`:'')}${slot(i.email?`<a class="btn alt sm" href="mailto:${esc(i.email)}">Écrire</a>`:'')}</div></div>`).join('')||'<p class="note">Aucun intervenant enregistré. Ajoutez-les dans l\'onglet Intervenants.</p>');
 const gf=g=>openForm({title:g?'Modifier la consigne':'Nouvelle consigne',vals:g||{},fields:[{k:'titre',l:'Titre',req:1},{k:'contenu',l:'Contenu',t:'textarea'}],onSave:o=>save('guide',g&&g.id,o),onDel:g?()=>rm('guide',g.id):null});
 GA.agui=()=>gf();GA.egui=id=>gf(G.gui.find(x=>x.id===id))}
// Biens
function pBiens(p){const row=(b,ind)=>`<div class="it" style="padding-left:${ind*18}px"><div><div class="t">${esc(b.nom)} <span class="pill">${b.type==='immeuble'?'Immeuble':'Logement'}</span></div><div class="m">${esc([b.adresse,b.code_postal,b.ville].filter(Boolean).join(' '))}${b.notes?' · '+esc(b.notes):''}</div></div><div class="ac"><button class="btn alt sm" data-a="eb" data-id="${b.id}">Modifier</button></div></div>`;
 const im=BIENS.filter(b=>b.type==='immeuble'),h=im.map(i=>row(i,0)+BIENS.filter(b=>b.parent_id===i.id).map(b=>row(b,1)).join('')).join('')+BIENS.filter(b=>b.type==='logement'&&!b.parent_id).map(b=>row(b,0)).join('');
 p.innerHTML=card('Immeubles et logements',h||'<p class="note">Aucun bien.</p>',['ab','+ Ajouter un bien'])+'<p class="note">Un immeuble contient des logements. Un logement individuel (maison, appartement isolé) se crée sans immeuble.</p>';
 const bf=b=>openForm({title:b?'Modifier le bien':'Nouveau bien',vals:b||{type:'logement',ville:'Saint-Renan'},fields:[{k:'type',l:'Type',t:'select',opts:[['immeuble','Immeuble (contient des logements)'],['logement','Logement']]},{k:'nom',l:'Nom (ex. 8 rue de Brest, Studio RDC)',req:1},{k:'parent_id',l:'Situé dans l\'immeuble',t:'select',opts:[['','— Logement individuel, hors immeuble —']].concat(im.map(i=>[i.id,i.nom]))},{k:'adresse',l:'Adresse'},{k:'code_postal',l:'Code postal'},{k:'ville',l:'Ville'},{k:'notes',l:'Notes (compteurs, équipements, codes…)',t:'textarea'}],
  onSave:async o=>{if(o.type==='immeuble')o.parent_id='';await save('biens',b&&b.id,o);await loadBiens();render()},onDel:b?async()=>{await rm('biens',b.id)}:null});
 GA.ab=()=>bf();GA.eb=id=>bf(BIENS.find(x=>x.id===id))}
// Intervenants
function pInt(p){const mets=[...new Set(G.int.map(i=>i.metier).filter(Boolean))].sort(),q=($('#iq')||{}).value||'';
 p.innerHTML=card('Intervenants et entreprises',`<div class="tools"><input id="iq" placeholder="Rechercher (métier, nom…)" value="${esc(q)}"></div><div id="ilist"></div>`,['ai','+ Ajouter']);
 const list=()=>{const s=strip($('#iq').value);$('#ilist').innerHTML=G.int.filter(i=>!s||strip([i.nom,i.metier,i.notes,i.contact].join(' ')).includes(s)).sort((a,b)=>(a.metier||'').localeCompare(b.metier||'')||a.nom.localeCompare(b.nom)).map(i=>`<div class="it"><div><div class="t">${esc(i.nom)} ${i.metier?`<span class="pill">${esc(i.metier)}</span>`:''}</div><div class="m">${esc([i.contact,i.telephone,i.email,i.adresse,i.siret?'SIRET '+i.siret:'',i.bien_id?'Pour : '+nomBien(i.bien_id):''].filter(Boolean).join(' · '))}${i.notes?'<br>'+esc(i.notes):''}</div></div><div class="ac" style="--n:3">${slot(i.telephone?`<a class="btn sm" href="tel:${esc(i.telephone)}">Appeler</a>`:'')}${slot(i.email?`<a class="btn alt sm" href="mailto:${esc(i.email)}">Écrire</a>`:'')}<button class="btn alt sm" data-a="ei" data-id="${i.id}">Modifier</button></div></div>`).join('')||'<p class="note">Aucun intervenant. Ajoutez votre électricien, plombier, serrurier…</p>'};list();$('#iq').oninput=list;
 const f=i=>openForm({title:i?'Modifier l\'intervenant':'Nouvel intervenant',vals:i||{},fields:[{k:'nom',l:'Entreprise ou nom',req:1},{k:'metier',l:'Métier',list:['Électricien','Plombier','Serrurier','Chauffagiste','Femme/homme de ménage','Peintre','Menuisier','Vitrier','Dépanneur internet','Comptable','Assureur','Syndic'].concat(mets),ph:'Électricien, plombier…'},{k:'contact',l:'Personne à contacter'},{k:'telephone',l:'Téléphone',t:'tel'},{k:'email',l:'E-mail',t:'email'},{k:'adresse',l:'Adresse'},{k:'siret',l:'SIRET'},{k:'bien_id',l:'Intervient pour',t:'select',opts:bienOpts('Tous les biens')},{k:'notes',l:'Notes (tarifs, disponibilités, devis…)',t:'textarea'}],onSave:o=>save('intervenants',i&&i.id,o),onDel:i?()=>rm('intervenants',i.id):null});
 GA.ai=()=>f();GA.ei=id=>f(G.int.find(x=>x.id===id))}
// Taxes
function pTax(p){const today=new Date().toISOString().slice(0,10),l=[...G.tax].sort((a,b)=>b.annee-a.annee||(a.echeance||'').localeCompare(b.echeance||''));
 p.innerHTML=card('Taxes et déclarations fiscales',l.map(t=>`<div class="it"><div><div class="t">${esc(t.type)} ${t.annee} ${t.date_paiement?'<span class="pill ok">payée</span>':`<span class="pill ${t.echeance&&t.echeance<today?'ko':''}">${t.echeance&&t.echeance<today?'en retard':'à payer'}</span>`}</div><div class="m">${esc([nomBien(t.bien_id),t.montant!=null?eur(t.montant):'',t.echeance?'échéance '+fdate(t.echeance):'',t.date_paiement?'payée le '+fdate(t.date_paiement):'',t.mode_paiement,t.lieu_paiement,t.reference?'réf. '+t.reference:''].filter(Boolean).join(' · '))}${t.notes?'<br>'+esc(t.notes):''}</div></div><div class="ac" style="--n:2">${slot(t.fichier_path?`<a href="#" class="btn alt sm" data-of="${esc(t.fichier_path)}">Justificatif</a>`:'')}<button class="btn alt sm" data-a="et" data-id="${t.id}">Modifier</button></div></div>`).join('')||'<p class="note">Aucune taxe enregistrée.</p>',['at','+ Ajouter'])
 const f=t=>openForm({title:t?'Modifier':'Nouvelle taxe',vals:t||{annee:new Date().getFullYear()},fields:[{k:'type',l:'Type',list:['Taxe foncière','Taxe d\'habitation','CFE','Taxe de séjour','Assurance','Autre'],req:1},{k:'annee',l:'Année',t:'number',req:1},{k:'bien_id',l:'Bien concerné',t:'select',opts:bienOpts()},{k:'montant',l:'Montant (€)',t:'number'},{k:'echeance',l:'Date limite de paiement',t:'date'},{k:'date_paiement',l:'Date de paiement (laisser vide si non payée)',t:'date'},{k:'mode_paiement',l:'Mode de paiement',list:['Prélèvement mensuel','Prélèvement à l\'échéance','Paiement en ligne impots.gouv.fr','Carte bancaire','Chèque','Virement']},{k:'lieu_paiement',l:'Lieu / organisme de paiement',ph:'impots.gouv.fr, Trésorerie de Saint-Renan…'},{k:'reference',l:'Référence / numéro de avis'},{k:'fichier_path',l:'Avis ou justificatif',t:'file'},{k:'notes',l:'Notes',t:'textarea'}],onSave:o=>save('taxes',t&&t.id,o),onDel:t?()=>rm('taxes',t.id):null});
 GA.at=()=>f();GA.et=id=>f(G.tax.find(x=>x.id===id))}
// Rubriques personnalisées
const parseChamps=t=>t.split('\n').map(l=>l.trim()).filter(Boolean).map(l=>{const [n,ty]=l.split(/[:|]/).map(s=>s.trim());const k=(TYPES.find(x=>strip(x[1]).startsWith(strip(ty||'')))||TYPES.find(x=>x[0]===strip(ty||''))||TYPES[0])[0];return {l:n,t:k}});
const champsTxt=c=>(c||[]).map(x=>x.l+' : '+x.t).join('\n');
function rubForm(r){openForm({title:r?'Modifier la rubrique':'Nouvelle rubrique',vals:r?{nom:r.nom,champs:champsTxt(r.champs)}:{champs:'Fournisseur : texte\nMontant : montant\nDate : date\nDocument : fichier'},note:'Une ligne par champ : « Nom du champ : type ». Types possibles : texte, montant, date, fichier, lien, téléphone, e-mail.',fields:[{k:'nom',l:'Nom de la rubrique (ex. Assurance, Emprunt, Copropriété)',req:1},{k:'champs',l:'Champs',t:'textarea'}],
 onSave:async o=>{const row={nom:o.nom,champs:parseChamps(o.champs)};if(!r){row.ordre=G.rub.length;const d=must(await sb.from('rubriques').insert(row).select().single());SUB='r:'+d.id}else must(await sb.from('rubriques').update(row).eq('id',r.id));await gInit()},onDel:r?async()=>{await rm('rubriques',r.id);SUB='start';gRender()}:null})}
function pRub(p,id){const r=G.rub.find(x=>x.id===id);if(!r){SUB='start';gRender();return}const items=G.itm.filter(i=>i.rubrique_id===id);
 const val=(c,i)=>{const v=(i.donnees||{})[c.l];if(!v)return '';if(c.t==='fichier')return `${esc(c.l)} : <a href="#" data-of="${esc(v)}">voir</a>`;if(c.t==='montant')return esc(c.l)+' : '+eur(+v);if(c.t==='date')return esc(c.l)+' : '+fdate(v);if(c.t==='lien')return `${esc(c.l)} : <a href="${esc(v)}" target="_blank" rel="noopener">${esc(v)}</a>`;if(c.t==='telephone')return `${esc(c.l)} : <a href="tel:${esc(v)}">${esc(v)}</a>`;if(c.t==='email')return `${esc(c.l)} : <a href="mailto:${esc(v)}">${esc(v)}</a>`;return esc(c.l)+' : '+esc(v)};
 p.innerHTML=card(esc(r.nom),items.map(i=>`<div class="it"><div><div class="t">${esc(i.titre)}${i.bien_id?` <span class="pill">${esc(nomBien(i.bien_id))}</span>`:''}</div><div class="m">${r.champs.map(c=>val(c,i)).filter(Boolean).join('<br>')}</div></div><div class="ac"><button class="btn alt sm" data-a="eit" data-id="${i.id}">Modifier</button></div></div>`).join('')||'<p class="note">Rien pour le moment dans cette rubrique.</p>',['ait','+ Ajouter'])+'<button class="lnk" data-a="er">Modifier cette rubrique (nom, champs)</button>';
 const f=i=>openForm({title:i?'Modifier':'Ajouter : '+r.nom,vals:i?{titre:i.titre,bien_id:i.bien_id,...i.donnees}:{},fields:[{k:'titre',l:'Titre',req:1},{k:'bien_id',l:'Bien concerné',t:'select',opts:bienOpts()}].concat(r.champs.map((c,n)=>({k:'c'+n,l:c.l,t:T2I[c.t]||'text'}))),
  vals2:null,onSave:async o=>{const d={};r.champs.forEach((c,n)=>{if(o['c'+n]!=null&&o['c'+n]!=='')d[c.l]=o['c'+n]});await save('rubrique_items',i&&i.id,{titre:o.titre,bien_id:o.bien_id,rubrique_id:id,donnees:d})},onDel:i?()=>rm('rubrique_items',i.id):null});
 const orig=f;GA.ait=()=>orig();GA.eit=iid=>{const i=G.itm.find(x=>x.id===iid);const vals={};r.champs.forEach((c,n)=>vals['c'+n]=(i.donnees||{})[c.l]);openForm({title:'Modifier',vals:{titre:i.titre,bien_id:i.bien_id,...vals},fields:[{k:'titre',l:'Titre',req:1},{k:'bien_id',l:'Bien concerné',t:'select',opts:bienOpts()}].concat(r.champs.map((c,n)=>({k:'c'+n,l:c.l,t:T2I[c.t]||'text'}))),onSave:async o=>{const d={};r.champs.forEach((c,n)=>{if(o['c'+n])d[c.l]=o['c'+n]});await save('rubrique_items',i.id,{titre:o.titre,bien_id:o.bien_id,donnees:d})},onDel:()=>rm('rubrique_items',i.id)})};
 GA.er=()=>rubForm(r)}
// Équipe
const DEPO=[['tout','Voir et modifier toutes les dépenses'],['propres','Seulement ses propres factures (envoi simplifié)'],['aucun','Aucun accès aux dépenses']],GESO=[['modifier','Gestion : voir et modifier'],['lecture','Gestion : lecture seule'],['aucun','Gestion : aucun accès']],ROLEO=[['gestionnaire','Gestionnaire'],['entretien','Entretien (photos de factures)'],['admin','Administrateur (tous les droits, gère l\'équipe)']];
const dr=m=>{const r=m.role,d=m.droits||{};return{dep:r==='admin'?'tout':d.depenses||(r==='gestionnaire'?'tout':'propres'),ges:r==='admin'?'modifier':d.gestion||(r==='gestionnaire'?'modifier':'aucun')}};
function pEquipe(p){p.innerHTML=card('Équipe et droits',G.mem.map(m=>{const d=dr(m),nb=m.biens?m.biens.length:null;return `<div class="it"><div><div class="t">${esc(m.nom||m.email)} <span class="pill">${esc((ROLEO.find(r=>r[0]===m.role)||[0,m.role])[1].split(' (')[0])}</span></div><div class="m">${esc(m.email)}<br>${esc(DEPO.find(x=>x[0]===d.dep)[1])} · ${esc(GESO.find(x=>x[0]===d.ges)[1])} · ${nb===null?'tous les biens':nb+' bien'+(nb>1?'s':'')}</div></div><div class="ac" style="--n:3"><button class="btn alt sm" data-a="dm" data-id="${esc(m.email)}">Droits</button><button class="btn alt sm" data-a="im" data-id="${esc(m.email)}">Inviter</button>${slot(m.email.toLowerCase()!==ME.email.toLowerCase()?`<button class="btn alt sm" data-a="em" data-id="${esc(m.email)}">Retirer</button>`:'')}</div></div>`}).join(''),['am','+ Ajouter une personne'])+card('Envoi des e-mails',`<p class="note" id="mst">Vérification…</p><button class="btn alt sm" data-a="cm">Configurer l'envoi des e-mails</button>`)+'<p class="note">Une personne invitée ouvre l\'application, clique sur « Créer mon compte » avec son adresse e-mail, confirme son adresse, puis se connecte. Sans être dans cette liste, personne ne voit rien. Vous pouvez modifier les droits à tout moment.</p>';
 const bopts=BIENS.map(b=>[b.id,(b.type==='immeuble'?'Immeuble : ':'')+b.nom]);
 const mf=m=>openForm({title:m?'Droits de '+(m.nom||m.email):'Ajouter une personne',note:'Pour une personne en « Entretien », cochez les biens dont elle s\'occupe : elle ne verra que ceux-là. Rien de coché = tous les biens.',vals:m?{nom:m.nom,role:m.role,depenses:dr(m).dep,gestion:dr(m).ges,biens:m.biens||[]}:{role:'gestionnaire',depenses:'tout',gestion:'modifier',biens:[]},
  fields:(m?[]:[{k:'email',l:'Adresse e-mail',t:'email',req:1}]).concat([{k:'nom',l:'Prénom ou nom'},{k:'role',l:'Rôle',t:'select',opts:ROLEO},{k:'depenses',l:'Dépenses',t:'select',opts:DEPO},{k:'gestion',l:'Gestion de l\'immeuble',t:'select',opts:GESO},{k:'biens',l:'Biens accessibles',t:'checks',opts:bopts}]),
  onSave:async o=>{const row={nom:o.nom||null,role:o.role,droits:{depenses:o.depenses,gestion:o.gestion},biens:o.biens&&o.biens.length?o.biens:null};if(m){must(await sb.from('membres').update(row).eq('email',m.email))}else{row.email=o.email.trim().toLowerCase();must(await sb.from('membres').insert(row))}await gInit()}});
 sb.rpc('email_configure').then(r=>{const e=$('#mst');if(e)e.textContent=r.data?'L\'envoi des e-mails est configuré (factures et invitations).':'L\'envoi des e-mails n\'est pas encore configuré : les factures sont enregistrées mais aucun e-mail ne part.'});
 GA.cm=()=>openForm({title:'Envoi des e-mails (Brevo)',note:'Dans Brevo : Paramètres, puis « SMTP et API », puis « Clés API » pour créer une clé. L\'expéditeur est l\'adresse validée dans Brevo (Expéditeurs). La clé est enregistrée sans pouvoir être relue.',fields:[{k:'cle',l:'Clé API Brevo',t:'password',ph:'xkeysib-…'},{k:'exp',l:'Adresse e-mail expéditeur',t:'email'}],onSave:async o=>{const rows=[];if(o.cle)rows.push({name:'brevo_api_key',value:o.cle.trim()});if(o.exp)rows.push({name:'brevo_sender',value:o.exp.trim()});if(!rows.length)throw new Error('Rien à enregistrer');must(await sb.from('app_secrets').upsert(rows));toast('Configuration enregistrée.');gRender()}});
 GA.am=()=>mf();GA.dm=e=>mf(G.mem.find(x=>x.email===e));
 GA.im=async e=>{if(!confirm('Envoyer un e-mail d\'invitation à '+e+' ?'))return;const r=await sb.functions.invoke('envoyer',{body:{action:'invitation',email:e}});if(r.error||(r.data&&r.data.error))toast('Invitation non envoyée : '+((r.data&&r.data.error)||(r.error&&r.error.message)||'erreur inconnue'),true);else toast('Invitation envoyée à '+e+'.')};
 GA.em=async email=>{if(confirm('Retirer '+email+' ?')){must(await sb.from('membres').delete().eq('email',email));await gInit()}}}
$('#gpanel')&&0;

function bind(){
 $('#cat').innerHTML='<option value="">— Choisir une rubrique —</option>'+CATS.map(c=>`<option>${c[0]}</option>`).join('');$('#cat').onchange=hint;
 const y=new Date().getFullYear();$('#annee').innerHTML=[y,y-1,y-2].map(v=>`<option>${v}</option>`).join('');$('#annee').onchange=e=>{an=+e.target.value;filter=null;render()};
 document.querySelectorAll('.tab').forEach(b=>b.onclick=()=>tab(b.dataset.tab));$('#logout').onclick=logout;$('#gohome').onclick=home;
 ['#f1','#f2'].forEach(s=>$(s).onchange=e=>{const f=e.target.files[0];e.target.value='';if(f)scanFile(f)});
 $('#manuel').onclick=()=>{openModal();$('#scan').hidden=true;cur={};fill({});$('#vbox').hidden=!SR;$('#vtxt').textContent=''};$('#vbtn').onclick=dicter;
 $('#close').onclick=closeModal;$('#reset').onclick=()=>{filter=null;render()};
 $('#form').onsubmit=async e=>{e.preventDefault();const f=e.target,err=m=>{$('#err').textContent=m};
  if(SIMPLE){const t=new Date().toISOString().slice(0,10),lim=new Date(Date.now()-366*864e5).toISOString().slice(0,10),m=+f.montant.value,ob=f.objet.value.trim();
   if(!f.date.value||f.date.value>t||f.date.value<lim){err('Vérifiez la date : elle doit être comprise dans les 12 derniers mois et ne pas être dans le futur.');return}
   if(!(m>0)||m>10000){err('Vérifiez le montant : il doit être supérieur à 0 € et raisonnable.');return}
   if(ob.length<3){err('Indiquez l\'objet de la dépense (par exemple : ampoules, joint de robinet).');return}
   if(!confirm(`Envoyer cette facture ?\n\nDate : ${fdate(f.date.value)}\nMontant : ${eur(m)}\nObjet : ${ob}`))return;
   const o={date:f.date.value,montant:m,fournisseur:f.fournisseur.value.trim()||'Non précisé',objet:ob,bien_id:logSel||null,auteur:ME.email.toLowerCase(),statut:'a_valider'},b=$('#save');b.disabled=true;err('');
   try{let id=editId;if(editId)must(await sb.from('depenses').update(o).eq('id',editId));else{if(cur&&cur.blob){o.fichier_path=await upFile(cur.blob,cur.mime,'');o.mime=cur.mime}if(cur&&cur.src)o.src=cur.src;id=must(await sb.from('depenses').insert(o).select().single()).id}
    b.disabled=false;closeModal();await loadDeps();if(!editId)await notifier(id);await loadDeps()}catch(er){err('Envoi impossible : '+(er.message||er));b.disabled=false}return}
  if(!logSel){err('Choisissez le logement concerné.');return}if(!f.categorie.value){err('Choisissez une rubrique.');return}
  const c=CATS.find(x=>x[0]===f.categorie.value);const o={date:f.date.value,montant:+f.montant.value,fournisseur:f.fournisseur.value.trim(),objet:f.objet.value.trim(),categorie:f.categorie.value,rubrique:c[1],bien_id:logSel,maj:new Date().toISOString()};
  if(editId){const x=D.find(v=>v.id===editId);if(x&&x.auteur){o.statut=$('#stsel').value;o.rembourse_le=o.statut==='rembourse'?($('#rbd').value||new Date().toISOString().slice(0,10)):null}}
  const b=$('#save');b.disabled=true;err('');
  try{if(editId)must(await sb.from('depenses').update(o).eq('id',editId));else{if(cur&&cur.blob){o.fichier_path=await upFile(cur.blob,cur.mime,'');o.mime=cur.mime}if(cur&&cur.src)o.src=cur.src;must(await sb.from('depenses').insert(o));an=+o.date.slice(0,4)||an;if([...$('#annee').options].some(x=>+x.value===an))$('#annee').value=an;filter=null}}
  catch(er){err('Enregistrement impossible : '+(er.message||er));b.disabled=false;return}
  b.disabled=false;closeModal();await loadDeps();if(!$('#allm').hidden)renderAll()};
 $('#del').onclick=async()=>{if(editId){await delDep(editId);closeModal()}};
 $('#ball').onclick=openAll;$('#allx').onclick=()=>{$('#allm').hidden=true;document.body.style.overflow=''};['#q','#ord','#fl'].forEach(i=>$(i).oninput=renderAll);
 $('#bimp').onclick=()=>{$('#imp').hidden=false;document.body.style.overflow='hidden';$('#impnote').textContent='';const ok=!!window.showDirectoryPicker;$('#pick').hidden=!ok;$('#pickfb').hidden=ok;if(!ok)$('#impnote').textContent='Ce navigateur ne permet pas de parcourir un dossier directement : utilisez le sélecteur ci-dessous.'};
 $('#implist').addEventListener('click',e=>{const l=e.target.closest('[data-vf]');if(!l)return;e.preventDefault();const q=Q[+l.dataset.vf];if(q&&q.f)window.open(URL.createObjectURL(q.f),'_blank')});$('#pick').onclick=pickDir;$('#dirin').onchange=e=>{const fl=[...e.target.files];e.target.value='';startImport(fl)};$('#impx').onclick=()=>{if(imp&&!confirm('Une lecture est en cours. Fermer quand même ?'))return;closeImp()};$('#impsave').onclick=saveQ;
 $('#allog').onchange=e=>{Q.forEach(q=>{if(q.on)q.log=e.target.value});renderQ()};$('#bx').onclick=exportXlsx;
 $('#stsel').onchange=()=>{$('#rbL').hidden=$('#stsel').value!=='rembourse'};$('#gfx').onclick=closeForm;$('#sf1').onchange=e=>{const f=e.target.files[0];e.target.value='';if(f)scanFile(f)};$('#sman').onclick=()=>{openModal();$('#scan').hidden=true;cur={};fill({});$('#vbox').hidden=!SR;$('#vtxt').textContent=''};
 $('#subnav').onclick=e=>{const b=e.target.closest('[data-s]');if(!b)return;if(b.dataset.s==='new'){rubForm();return}SUB=b.dataset.s;gRender()};
 $('#gpanel').onclick=e=>{const o=e.target.closest('[data-of]');if(o){e.preventDefault();openFile(o.dataset.of);return}const a=e.target.closest('[data-a]');if(a&&GA[a.dataset.a])GA[a.dataset.a](a.dataset.id)};
 $('#updb')&&($('#updb').onclick=majApp)}
async function init(){bind();
 sb.auth.onAuthStateChange((ev)=>{if(ev==='PASSWORD_RECOVERY')newPwd()});
 if(!/type=recovery/.test(location.hash))await start();
 if('serviceWorker' in navigator&&location.protocol.startsWith('http'))navigator.serviceWorker.register('sw.js').catch(()=>{})}
async function verCheck(){const el=$('#ver');if(!window.BUILD){el.textContent='Version inconnue';return}el.textContent='Version publiée le '+fv(window.BUILD);
 try{const r=await fetch('version.json?'+Date.now(),{cache:'no-store'});const j=await r.json();if(j.build&&new Date(j.build)>new Date(window.BUILD)){$('#upd').hidden=false;el.textContent+=' (obsolète : dernière version publiée le '+fv(j.build)+')'}else el.textContent+=' · à jour'}catch(e){el.textContent+=' · vérification impossible (hors ligne)'}}
async function majApp(){$('#updb').textContent='Mise à jour…';try{for(const f of ['','index.html','style.css','version.js','parse.js','app.js'])await fetch(f||location.pathname,{cache:'reload'})}catch(e){}location.reload()}
verCheck();init();
