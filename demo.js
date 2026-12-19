// Mode démonstration : base fictive en mémoire, rien n'est envoyé ni enregistré en ligne.
function demoClient(){
 const now=new Date(),Y=now.getFullYear(),iso=d=>d.toISOString().slice(0,10);
 const dt=(m,j)=>{const d=new Date(Date.UTC(Y,m-1,j));return iso(d>now?now:d)};
 const cat=n=>{const c=CATS.find(x=>x[0]===n)||CATS[0];return {categorie:c[0],rubrique:c[1]}};
 let n=0;const uid=()=>'demo-'+(++n)+'-'+Math.random().toString(36).slice(2,8);
 const ME_ADMIN='demo@exemple.fr',ME_MENAGE='marie.menage@exemple.fr';
 const B={imm:'b-imm',a:'b-a',b:'b-b',c:'b-c'};
 const db={
  biens:[{id:B.imm,type:'immeuble',nom:'12 rue des Goélands',code:'immeuble',adresse:'12 rue des Goélands',code_postal:'00000',ville:'Port-Exemple',ordre:0,actif:true},
   {id:B.a,parent_id:B.imm,type:'logement',nom:'Studio Mer',code:'a',ordre:1,actif:true},
   {id:B.b,parent_id:B.imm,type:'logement',nom:'Appartement Phare',code:'b',ordre:2,actif:true},
   {id:B.c,parent_id:B.imm,type:'logement',nom:'Duplex Jardin',code:'c',ordre:3,actif:true}],
  depenses:[
   ['Leroy Merlin',86.4,'Peinture murs et rouleaux',B.a,'Entretien et réparations',3,12],
   ['Carrefour',42.15,'Produits d\'entretien et capsules café',B.b,'Fournitures et consommables',4,2],
   ['EDF',118.9,'Électricité parties communes',B.imm,'Énergie, eau et internet',4,20],
   ['Plomberie Marée',210,'Remplacement robinet cuisine',B.b,'Entretien et réparations',5,14],
   ['Assurance Atlantique',356,'Prime annuelle propriétaire',B.imm,'Assurances',2,1],
   ['Linge Océan',129.9,'Draps et serviettes',B.c,'Fournitures et consommables',5,28],
   ['Orange',39.99,'Abonnement fibre',B.imm,'Énergie, eau et internet',6,5],
   ['Brico Express',23.7,'Ampoules et joints',B.a,'Entretien et réparations',6,18],
   ['Cabinet Comptable',180,'Honoraires déclaration',null,'Honoraires et comptabilité',7,9],
   ['Électricité Phare',145,'Remplacement prise salle de bain',B.c,'Entretien et réparations',8,3],
   ['Action',31.2,'Vaisselle et petit équipement',B.b,'Fournitures et consommables',9,10],
   ['EDF',121.3,'Électricité parties communes',B.imm,'Énergie, eau et internet',10,20],
   ['Marie Ménage',75,'Ménage entre deux séjours',B.a,'Entretien et réparations',11,6],
   ['Leroy Merlin',58.6,'Serrure et clés',B.c,'Entretien et réparations',12,1]
  ].map(r=>({id:uid(),date:dt(r[5],r[6]),montant:r[1],fournisseur:r[0],objet:r[2],bien_id:r[3],...cat(r[4]),statut:'valide',created_at:new Date().toISOString()}))
   .concat([
    ['Brico Express',18.9,'Joint de douche',B.a,'a_valider',11,25,null],
    ['Carrefour',27.4,'Produits ménage',B.b,'a_valider',12,2,null],
    ['Leroy Merlin',64,'Ampoules LED',B.c,'a_rembourser',11,15,null],
    ['Action',12.5,'Éponges et sacs poubelle',null,'rembourse',10,22,dt(11,2)]
   ].map(r=>({id:uid(),date:dt(r[5],r[6]),montant:r[1],fournisseur:r[0],objet:r[2],bien_id:r[3],...cat('Fournitures et consommables'),statut:r[4],rembourse_le:r[7],auteur:ME_MENAGE,notifie_le:new Date().toISOString(),created_at:new Date().toISOString()}))),
  membres:[{email:ME_ADMIN,nom:'Visiteur (propriétaire)',role:'admin',droits:{depenses:'tout',gestion:'modifier'},biens:null,infos:'Compte de démonstration'},
   {email:ME_MENAGE,nom:'Marie',role:'entretien',droits:{depenses:'propres',gestion:'aucun'},biens:null,infos:'Ménage et petit entretien'},
   {email:'camille@exemple.fr',nom:'Camille',role:'gestionnaire',droits:{depenses:'tout',gestion:'modifier'},biens:null}],
  intervenants:[
   {id:uid(),nom:'Plomberie Marée',metier:'Plombier',telephone:'0600000001',email:'plomberie@exemple.fr',notes:'Intervient sous 24 h',created_at:'2026-01-01'},
   {id:uid(),nom:'Électricité Phare',metier:'Électricien',telephone:'0600000002',created_at:'2026-01-02'},
   {id:uid(),nom:'Marie Ménage',metier:'Ménage et linge',telephone:'0600000003',email:'marie.menage@exemple.fr',created_at:'2026-01-03'}],
  taxes:[
   {id:uid(),type:'Taxe foncière',annee:Y,bien_id:B.imm,montant:1240,echeance:dt(10,15),date_paiement:dt(10,12),mode_paiement:'Paiement en ligne impots.gouv.fr',created_at:'2026-01-01'},
   {id:uid(),type:'Assurance',annee:Y+1,bien_id:B.imm,montant:360,echeance:iso(new Date(Date.UTC(Y+1,1,1))),created_at:'2026-01-02'}],
  rubriques:[],rubrique_items:[],
  guide:[{id:uid(),titre:'Bienvenue',contenu:'Ceci est une démonstration. Ajoutez, modifiez ou supprimez ce que vous voulez : rien n\'est conservé.',ordre:0,created_at:'2026-01-01'}]
 };
 let email=ME_ADMIN;const files=new Map();
 const builder=t=>{let op='select',rows,patch,f=[],ord=[],one=false,ret=false;
  const run=()=>{const tb=db[t]||(db[t]=[]);
   if(op==='insert'){const out=rows.map(r=>{const x={id:uid(),created_at:new Date().toISOString(),...(t==='depenses'?{statut:'valide'}:{ordre:0,actif:true}),...r};if(t==='membres'){delete x.id}tb.push(x);return x});return {data:ret?(one?out[0]:out):null,error:null}}
   const m=tb.filter(x=>f.every(g=>g(x)));
   if(op==='update'){m.forEach(x=>Object.assign(x,patch));return {data:null,error:null}}
   if(op==='delete'){db[t]=tb.filter(x=>!m.includes(x));return {data:null,error:null}}
   let out=m.map(x=>({...x}));ord.forEach(([k,s])=>{});for(let i=ord.length-1;i>=0;i--){const [k,s]=ord[i];out.sort((a,b)=>(a[k]>b[k]?1:a[k]<b[k]?-1:0)*s)}
   return {data:one?(out[0]||null):out,error:null}};
  const q={select(){ret=true;return q},insert(r){op='insert';rows=Array.isArray(r)?r:[r];return q},update(p){op='update';patch=p;return q},delete(){op='delete';return q},
   eq(k,v){f.push(x=>x[k]===v);return q},in(k,a){f.push(x=>a.includes(x[k]));return q},order(k,o){ord.push([k,o&&o.ascending===false?-1:1]);return q},single(){one=true;return q},
   then(ok,ko){try{ok(run())}catch(e){ko&&ko(e)}}};return q};
 return {
  demo:true,
  setEmail(e){email=e},
  auth:{getSession:async()=>({data:{session:{user:{email}}}}),signOut:async()=>{location.reload()},refreshSession:async()=>({}),onAuthStateChange(){return {data:{subscription:{unsubscribe(){}}}}},signInWithPassword:async()=>({error:{message:'Démonstration'}}),signUp:async()=>({error:{message:'Démonstration'}}),resetPasswordForEmail:async()=>({error:null}),updateUser:async()=>({error:null})},
  from:builder,
  rpc:async n=>({data:n==='email_configure'?true:n==='mes_espaces'?[{espace_id:'demo',nom:'12 rue des Goélands',statut:'actif',role:'admin'}]:n==='est_plateforme'?false:n==='choisir_espace'?null:[],error:null}),
  storage:{from:()=>({upload:async(p,b)=>{files.set(p,b);return {error:null}},createSignedUrl:async p=>({data:files.has(p)?{signedUrl:URL.createObjectURL(files.get(p))}:null}),remove:async p=>{(p||[]).forEach(x=>files.delete(x));return {error:null}}})},
  functions:{invoke:async(n,o)=>{const b=(o&&o.body)||{};if(b.action==='facture'){const d=db.depenses.find(x=>x.id===b.id);if(d)d.notifie_le=new Date().toISOString()}toast('Démonstration : aucun e-mail réel n\'est envoyé.');return {data:{ok:true},error:null}}},
  adminEmail:ME_ADMIN,menageEmail:ME_MENAGE
 }}
