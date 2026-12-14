// Lecture et classement d'une facture ou d'un ticket (texte issu de l'OCR).
const CATS=[
 ["Fournitures et consommables","Achats","Linge, produits d'entretien, ampoules, capsules, petit équipement",["linge","drap","serviette","torchon","produit","nettoyant","lessive","savon","papier","ampoule","capsule","cafe","courses","consommable","eponge","sac poubelle","carrefour","leclerc","intermarche","lidl","auchan","super u","monoprix","action","gifi","hema","la poste","timbre"]],
 ["Entretien et réparations","Autres achats et charges externes : entretien et réparations","Travaux, bricolage, artisans, ménage",["leroy merlin","castorama","brico","bricorama","mr bricolage","point p","plombier","plomberie","electricien","serrurier","serrure","cylindre","reparation","depannage","peinture","menage","nettoyage","artisan","chantier","vis ","cheville","robinet","joint"]],
 ["Énergie, eau et internet","Autres achats et charges externes : énergie, eau, télécoms",  "Électricité, gaz, eau, abonnement internet",["edf","engie","totalenergies","enedis","veolia","saur","eau","electricite","gaz","orange","free","sfr","bouygues","internet","fibre","abonnement"]],
 ["Assurances","Autres achats et charges externes : primes d'assurance","Assurance propriétaire, multirisque",["assurance","maif","macif","axa","groupama","allianz","matmut","prime d","cotisation assurance","mma","gmf"]],
 ["Honoraires et comptabilité","Autres achats et charges externes : honoraires","Comptable, conseil, logiciels",["comptable","expert","honoraires","cabinet","conseil","logiciel","avocat","notaire"]],
 ["Commissions de plateformes","Autres achats et charges externes : commissions","Airbnb, Booking.com",["airbnb","booking.com","booking","commission","frais de service"]],
 ["Frais bancaires","Autres achats et charges externes : services bancaires","Tenue de compte, cartes",["frais bancaires","tenue de compte","cotisation carte","banque","credit agricole","bnp","societe generale","credit mutuel","lcl"]],
 ["Publicité et site internet","Autres achats et charges externes : publicité","Photos, annonces, site web",["photo","annonce","site web","nom de domaine","ovh","wix","publicite","gandi"]],
 ["Déplacements","Autres achats et charges externes : déplacements","Carburant, péage, train",["carburant","essence","gazole","sp95","sp98","station","total access","peage","sncf","parking","autoroute","diesel"]],
 ["Taxes (foncière, CFE)","Impôts et taxes","Taxe foncière, CFE",["taxe fonciere","taxe fonc","cfe","cotisation fonciere","dgfip","tresor public","impot","taxe"]],
 ["Intérêts d'emprunt","Charges financières","Intérêts et assurance emprunteur",["interet","pret immobilier","emprunt","echeance de pret"]],
 ["Mobilier et équipement","Immobilisations amortissables (ou charge si moins de 500 € HT par bien)","Mobilier, électroménager, TV, serrure connectée",["ikea","conforama","but ","maisons du monde","darty","boulanger","fnac","canape","lit ","matelas","table","chaise","armoire","television","tv ","lave","refrigerateur","four ","micro-ondes","aspirateur","nuki","meuble","electromenager","radiateur"]]
];
const strip=s=>s.normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase();
const MOIS=['janv','fevr','mars','avr','mai','juin','juil','aout','sept','oct','nov','dec'];
function parseAmount(t){const lines=t.split(/\n/);const num=/(\d{1,3}(?:[ .]\d{3})*|\d+)[.,]\s?(\d{2})(?!\d)/g;const val=m=>parseFloat(m[1].replace(/[ .]/g,'')+'.'+m[2]);
 const key=/(total\s*(ttc)?|net\s*a\s*payer|montant\s*(ttc|total|paye|regle|carte)?|a\s*payer|carte\s*bancaire|\bcb\b|paiement|ttc)/;
 const cand=[];lines.forEach(l=>{const s=strip(l);if(!key.test(s)||/\bht\b|tva|rendu|monnaie|remise/.test(s))return;let m;num.lastIndex=0;while((m=num.exec(l)))cand.push(val(m))});
 if(cand.length){const c=cand.filter(v=>v>0);return c.length?Math.max(...c):null}
 const all=[];let m;num.lastIndex=0;while((m=num.exec(t)))all.push(val(m));return all.length?Math.max(...all):null}
function parseDate(t){const now=new Date(),ok=(d,m,y)=>{if(y<100)y+=2000;return m>=1&&m<=12&&d>=1&&d<=31&&y>=2015&&y<=now.getFullYear()+1?`${y}-${String(m).padStart(2,'0')}-${String(d).padStart(2,'0')}`:null};
 let m,re=/\b(\d{1,2})\s?[\/.\-]\s?(\d{1,2})\s?[\/.\-]\s?(\d{4}|\d{2})\b/g;while((m=re.exec(t))){const r=ok(+m[1],+m[2],+m[3]);if(r)return r}
 const s=strip(t);re=/\b(\d{1,2})\s+(janv|fevr|mars|avr|mai|juin|juil|aout|sept|oct|nov|dec)\w*\.?\s+(\d{4})\b/g;while((m=re.exec(s))){const r=ok(+m[1],MOIS.indexOf(m[2])+1,+m[3]);if(r)return r}return null}
function parseSupplier(t){const lines=t.split(/\n/).map(l=>l.trim()).filter(Boolean).slice(0,10);
 for(const l of lines){const letters=(l.match(/[A-Za-zÀ-ÿ]/g)||[]).length;if(letters<3||letters/l.length<0.6)continue;if(/ticket|facture|client|tel|www|http|rue |avenue|bd |boulevard|cedex|siret|tva|merci/i.test(l))continue;return l.replace(/[^\wÀ-ÿ&' .\-]/g,'').trim().slice(0,60)}return ''}
function parseObjet(t){const out=[];for(const l of t.split(/\n/)){const c=l.trim();if(!/\d[.,]\d{2}\s*(?:€|EUR|eur|E)?\s*$/.test(c))continue;const s=strip(c);if(/total|tva|ttc|payer|carte|cb|rendu|monnaie|espece|sous-total|remise|paiement|montant/.test(s))continue;const name=c.replace(/\d+[.,]\d{2}\s*(?:€|EUR|eur|E)?\s*$/,'').replace(/^\d+\s*[xX]?\s*/,'').replace(/[^\wÀ-ÿ '\-.]/g,'').trim();if(name.length>=3)out.push(name)}return out.slice(0,3).join(', ')}
function classify(t,supplier){const s=' '+strip(supplier+' '+t)+' ';let best=null,bs=0;CATS.forEach((c,i)=>{let n=0;c[3].forEach(k=>{if(s.includes(k))n+=(strip(supplier).includes(k)?3:1)});if(n>bs){bs=n;best=i}});return{index:best,score:bs}}
function analyse(t){const supplier=parseSupplier(t),c=classify(t,supplier);return{date:parseDate(t),montant:parseAmount(t),fournisseur:supplier,objet:parseObjet(t),cat:c.index,score:c.score}}
if(typeof module!=='undefined')module.exports={analyse,CATS};
