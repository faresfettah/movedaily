// MoveDaily — appli de motivation sport (PWA)
{
const VAPID_PUBLIC = 'BDxWutrtXeZFKb-fLmbJ2qlC-uihHCk2ZDQjwP3vClcJfV-F9ZzgUmPLr2d-GU7k_Pp76Ea6kIWQ43OPuNHMuB0';
const $ = id => document.getElementById(id);
const DN = ['L','M','M','J','V','S','D'];
const BADGES = [
  ['Premier pas','1 séance',s=>s.total>=1],['Lancé',"3 jours d'affilée",s=>s.best>=3],
  ['Semaine pleine',"7 jours d'affilée",s=>s.best>=7],['Régulier','10 séances',s=>s.total>=10],
  ['Relève-défis','10 défis relevés',s=>s.chal>=10],['Objectif x4','4 semaines objectif atteint',s=>s.weeks>=4],
  ['Machine','30 séances',s=>s.total>=30],['Inarrêtable',"30 jours d'affilée",s=>s.best>=30],
  ['Endurant','1 000 minutes',s=>s.min>=1000],['Légende','100 séances',s=>s.total>=100]];
let MSG = {quotes:["Le toi de demain te remercie déjà pour la séance d'aujourd'hui."],challenges:['3 × 15 squats sautés'],hooks:["C'est l'heure !"]};

const key = d => d.getFullYear()+'-'+String(d.getMonth()+1).padStart(2,'0')+'-'+String(d.getDate()).padStart(2,'0');
const dayNum = d => Math.floor(Date.UTC(d.getFullYear(),d.getMonth(),d.getDate())/864e5);
let today, tk;
function setToday(){ today = new Date(); today.setHours(0,0,0,0); tk = key(today); }
setToday();

let st = {days:[],chalDays:[],chal:0,xp:0,skip:{},minutes:0,goal:3,rem:{days:[0,2,4],hour:18},timer:null};
try { Object.assign(st, JSON.parse(localStorage.getItem('movedaily')||'{}')); } catch(e) {}
const save = () => { try { localStorage.setItem('movedaily', JSON.stringify(st)); } catch(e) {} };

// ---------- calculs ----------
function streaks(){
  const set = new Set(st.days); let cur = 0; const d = new Date(today);
  if (!set.has(tk)) d.setDate(d.getDate()-1);
  while (set.has(key(d))) { cur++; d.setDate(d.getDate()-1); }
  let best = 0, run = 0, prev = null;
  for (const k of [...set].sort()) { const t = new Date(k+'T00:00'); run = prev && Math.round((t-prev)/864e5)===1 ? run+1 : 1; best = Math.max(best,run); prev = t; }
  return {cur, best};
}
const monday = d => { const m = new Date(d); m.setDate(m.getDate()-((m.getDay()+6)%7)); return m; };
function weekCount(ref){ const m = monday(ref), e = new Date(m); e.setDate(e.getDate()+7); return st.days.filter(k=>{const t=new Date(k+'T00:00');return t>=m&&t<e}).length; }
function weeksReached(){ const ws = {}; st.days.forEach(k=>{ws[key(monday(new Date(k+'T00:00')))]=(ws[key(monday(new Date(k+'T00:00')))]||0)+1}); return Object.values(ws).filter(n=>n>=st.goal).length; }
const chalIdx = () => (dayNum(today) + (st.skip[tk]||0)) % MSG.challenges.length;

// ---------- rendu ----------
function render(){
  const n = dayNum(today);
  $('date').textContent = today.toLocaleDateString('fr-FR',{weekday:'long',day:'numeric',month:'long'});
  $('quote').textContent = MSG.quotes[n % MSG.quotes.length];
  $('chal').textContent = MSG.challenges[chalIdx()];
  const did = st.days.includes(tk), didC = st.chalDays.includes(tk);
  $('done').textContent = did ? 'Séance validée ✓' : "J'ai fait ma séance";
  $('done').classList.toggle('ok', did); $('done').disabled = did;
  $('chalDone').textContent = didC ? 'Relevé ✓' : 'Défi relevé'; $('chalDone').disabled = didC; $('next').disabled = didC;
  const {cur,best} = streaks();
  $('streak').textContent = cur; $('best').textContent = 'Record : '+best;
  const wc = weekCount(today);
  $('weekN').textContent = wc+'/'+st.goal;
  $('ringProg').style.strokeDashoffset = 314.16*(1-Math.min(1,wc/st.goal));
  const lv = Math.floor(st.xp/100)+1;
  $('lvl').textContent = 'Niv. '+lv; $('lvl2').textContent = 'Niveau '+lv;
  $('xpTxt').textContent = (st.xp%100)+' / 100 XP'; $('xpFill').style.width = (st.xp%100)+'%';
  $('sTot').textContent = st.days.length; $('sChal').textContent = st.chal; $('sMin').textContent = st.minutes;
  $('sMonth').textContent = st.days.filter(k=>k.slice(0,7)===tk.slice(0,7)).length;
  const start = monday(today); start.setDate(start.getDate()-28);
  let h = DN.map(x=>'<i>'+x+'</i>').join('');
  for (let i=0;i<35;i++){ const d=new Date(start); d.setDate(d.getDate()+i); const k=key(d);
    h += '<div class="cell'+(st.days.includes(k)?' on':'')+(k===tk?' today':'')+(d>today?' fut':'')+'">'+d.getDate()+'</div>'; }
  $('days').innerHTML = h;
  const s = {total:st.days.length,best,chal:st.chal,weeks:weeksReached(),min:st.minutes};
  $('badges').innerHTML = BADGES.map(b=>'<div class="badge'+(b[2](s)?' got':'')+'"><b>'+b[0]+'</b>'+b[1]+'</div>').join('');
  $('goal').innerHTML = [2,3,4,5].map(g=>'<button data-g="'+g+'" class="'+(g===st.goal?'on':'')+'">'+g+' / sem.</button>').join('');
  $('dpick').innerHTML = DN.map((d,i)=>'<button data-d="'+i+'" class="'+(st.rem.days.includes(i)?'on':'')+'" aria-pressed="'+st.rem.days.includes(i)+'">'+d+'</button>').join('');
}
const flash = t => { $('msg').textContent = t; };

// ---------- confettis ----------
function boom(){
  if (matchMedia('(prefers-reduced-motion: reduce)').matches) return;
  const c = $('fx'), x = c.getContext('2d'), W = c.width = innerWidth*devicePixelRatio, H = c.height = innerHeight*devicePixelRatio;
  const cols = ['#ff4b2b','#c6ff3d','#141414','#ffffff','#ffb800'];
  const P = Array.from({length:140},()=>({x:W/2,y:H*.7,vx:(Math.random()-.5)*W*.03,vy:-Math.random()*H*.035-H*.01,r:Math.random()*6+4,c:cols[Math.random()*5|0],a:Math.random()*6}));
  let f = 0;
  (function loop(){ x.clearRect(0,0,W,H);
    P.forEach(p=>{ p.vy += H*.0012; p.x += p.vx; p.y += p.vy; p.a += .2; x.save(); x.translate(p.x,p.y); x.rotate(p.a); x.fillStyle=p.c; x.fillRect(-p.r,-p.r/2,p.r*2,p.r); x.restore(); });
    if (++f < 110) requestAnimationFrame(loop); else x.clearRect(0,0,W,H); })();
}

// ---------- actions ----------
$('done').onclick = () => {
  if (st.days.includes(tk)) return;
  st.days.push(tk); st.xp += 50;
  if (st.timer) { st.minutes += Math.max(1, Math.round((Date.now()-st.timer)/60000)); st.timer = null; tick(); }
  const {cur} = streaks(), wc = weekCount(today);
  flash(wc===st.goal ? 'Objectif de la semaine atteint ! +50 XP' : cur>1 ? cur+" jours d'affilée ! +50 XP. Ne casse pas la chaîne." : 'Première brique posée, +50 XP. Reviens demain !');
  save(); render(); boom();
};
$('chalDone').onclick = () => { if (st.chalDays.includes(tk)) return; st.chalDays.push(tk); st.chal++; st.xp += 30; flash('Défi relevé, +30 XP. Respect.'); save(); render(); boom(); };
$('next').onclick = () => { st.skip[tk] = (st.skip[tk]||0)+1; save(); render(); };
$('goal').onclick = e => { const g = +e.target.dataset.g; if (g) { st.goal = g; save(); render(); } };
$('dpick').onclick = e => { const d = e.target.dataset.d; if (d===undefined) return; const i=+d;
  st.rem.days = st.rem.days.includes(i) ? st.rem.days.filter(x=>x!==i) : [...st.rem.days,i].sort(); save(); render(); };

// chrono
function tick(){ const s = st.timer ? Math.floor((Date.now()-st.timer)/1000) : 0;
  $('clock').textContent = String(Math.floor(s/60)).padStart(2,'0')+':'+String(s%60).padStart(2,'0');
  $('tgo').textContent = st.timer ? 'Arrêter' : 'Démarrer'; }
$('tgo').onclick = () => {
  if (st.timer) { st.minutes += Math.max(1, Math.round((Date.now()-st.timer)/60000)); st.timer = null; flash('Temps ajouté à ton total.'); }
  else st.timer = Date.now();
  save(); tick(); render(); };
setInterval(tick, 1000); tick();

// onglets
document.querySelector('.tabs').onclick = e => { const b = e.target.closest('button'); if (!b) return;
  document.querySelectorAll('.tabs button').forEach(x=>x.classList.toggle('on',x===b));
  ['today','prog','rem'].forEach(v=>$('v-'+v).hidden = v!==b.dataset.v); scrollTo(0,0); };

// ---------- rappels / notifications ----------
for (let h=6; h<=23; h++) $('hour').insertAdjacentHTML('beforeend','<option value="'+h+'">'+h+' h 00</option>');
$('hour').value = st.rem.hour; $('hour').onchange = () => { st.rem.hour = +$('hour').value; save(); };
const standalone = matchMedia('(display-mode: standalone)').matches || navigator.standalone === true;
const pushOK = 'serviceWorker' in navigator && 'PushManager' in window && 'Notification' in window;
if (!standalone && /iPhone|iPad|iPod/.test(navigator.userAgent)) { $('install').hidden = false; $('enable').disabled = true; }
if (pushOK && Notification.permission === 'granted') $('test').hidden = false;
const b64 = s => { const p = '='.repeat((4-s.length%4)%4); const r = atob((s+p).replace(/-/g,'+').replace(/_/g,'/')); return Uint8Array.from(r,c=>c.charCodeAt(0)); };

$('enable').onclick = async () => {
  const m = $('remMsg');
  if (!st.rem.days.length) { m.textContent = 'Choisis au moins un jour.'; return; }
  if (!pushOK) { m.textContent = "Ton téléphone ne permet pas les notifications ici. Ouvre l'appli depuis l'écran d'accueil."; return; }
  try {
    const perm = await Notification.requestPermission();
    if (perm !== 'granted') { m.textContent = "Notifications refusées. Va dans Réglages > Notifications > MoveDaily pour les autoriser."; return; }
    const reg = await navigator.serviceWorker.ready;
    let sub = await reg.pushManager.getSubscription();
    if (!sub) sub = await reg.pushManager.subscribe({userVisibleOnly:true, applicationServerKey:b64(VAPID_PUBLIC)});
    const code = 'MD1.' + btoa(JSON.stringify({s:sub.toJSON(), d:st.rem.days, h:st.rem.hour}));
    $('code').value = code; $('codeBox').hidden = false; $('test').hidden = false;
    m.textContent = 'Notifications autorisées ✓';
  } catch (e) { m.textContent = 'Erreur : ' + (e && e.message || e); }
};
$('copy').onclick = async () => { try { await navigator.clipboard.writeText($('code').value); $('copy').textContent = 'Copié ✓'; } catch(e) { $('code').select(); $('copy').textContent = 'Sélectionné : copie-le'; } };
$('test').onclick = async () => { try { const reg = await navigator.serviceWorker.ready;
  await reg.showNotification(MSG.hooks[dayNum(today)%MSG.hooks.length], {body: MSG.quotes[dayNum(today)%MSG.quotes.length]+'\nDéfi : '+MSG.challenges[chalIdx()], icon:'icons/icon-192.png', tag:'movedaily-test'});
  $('remMsg').textContent = 'Notification envoyée. Verrouille ton iPhone pour la voir sur ta montre.'; } catch(e) { $('remMsg').textContent = 'Erreur : '+(e && e.message || e); } };

// ---------- démarrage ----------
if ('serviceWorker' in navigator) navigator.serviceWorker.register('sw.js').catch(()=>{});
fetch('messages.json').then(r=>r.json()).then(j=>{ MSG = j; render(); }).catch(()=>{});
document.addEventListener('visibilitychange', () => { if (!document.hidden) { setToday(); render(); tick(); } });
render();
}
