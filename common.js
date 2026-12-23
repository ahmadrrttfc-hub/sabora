/* common.js — الكود المشترك: البيانات، الدخول، التنقل، الصفحة العامة */
const KEY='sabora-v1';
const uid=()=>Math.random().toString(36).slice(2,10);
const esc=s=>String(s??'').replace(/[&<>"']/g,c=>'&#'+c.charCodeAt(0)+';');

/* ---------- البيانات ---------- */
const defaults=()=>({
  users:[
    {id:'a1',role:'admin',name:'الإدارة',email:'admin@demo.com',pass:'admin123'},
    {id:'t1',role:'teacher',name:'أ. أحمد سمير',email:'ahmed@demo.com',pass:'123456',subject:'رياضيات'},
    {id:'t2',role:'teacher',name:'أ. منى عادل',email:'mona@demo.com',pass:'123456',subject:'فيزياء'},
    {id:'s1',role:'student',name:'عمر خالد',email:'omar@demo.com',pass:'123456'},
    {id:'s2',role:'student',name:'سارة محمود',email:'sara@demo.com',pass:'123456'}],
  subs:[{s:'s1',t:'t1'},{s:'s2',t:'t1'},{s:'s2',t:'t2'}],
  ratings:[{s:'s1',t:'t1',v:5},{s:'s2',t:'t2',v:4}],
  posts:[{id:'p1',by:'a1',text:'أهلاً بكم في المنصة. التسجيل مع المدرسين مفتوح الآن.',at:Date.now()}],
  videos:[],live:{}
});

/* يقرأ البيانات ويصلّح أي شكل قديم أو ناقص بدل ما الصفحة تقع */
function loadData(){
  let d=null;
  try{d=JSON.parse(localStorage.getItem(KEY)||'null')}catch(e){d=null}
  const base=defaults();
  if(!d||typeof d!=='object')return base;
  ['users','subs','ratings','posts','videos'].forEach(k=>{if(!Array.isArray(d[k]))d[k]=base[k]});
  if(!d.live||typeof d.live!=='object'||Array.isArray(d.live))d.live={};
  d.users=d.users.filter(u=>u&&u.id&&u.role&&u.email);
  d.subs=d.subs.filter(x=>x&&x.s&&x.t);
  d.ratings=d.ratings.filter(x=>x&&x.s&&x.t);
  d.videos=d.videos.filter(v=>v&&v.id);
  return d;
}
let D=loadData();
let me=null,tab='home',shown={};
try{me=sessionStorage.getItem(KEY)}catch(e){}
let saveOk=true;
const save=()=>{try{localStorage.setItem(KEY,JSON.stringify(D));return true}
  catch(e){if(saveOk){saveOk=false;toast('تعذر الحفظ في هذا المتصفح — المساحة ممتلئة')}return false}};

const $=i=>document.getElementById(i);
const user=id=>D.users.find(u=>u.id===id);
const by=r=>D.users.filter(u=>u.role===r);
const subsOf=t=>D.subs.filter(x=>x.t===t).map(x=>user(x.s)).filter(Boolean);
const rate=t=>{const r=D.ratings.filter(x=>x.t===t);return{n:r.length,avg:r.length?r.reduce((a,x)=>a+(+x.v||0),0)/r.length:0}};
const initials=n=>{const s=String(n||'').replace('أ. ','').trim();return s?s[0]:'؟'};
const av=(u,sm)=>u&&u.photo?`<img class="av${sm?' sm':''}" src="${u.photo}" alt="">`:`<span class="av${sm?' sm':''}">${esc(initials(u&&u.name))}</span>`;
const fmtDate=ms=>{try{return new Date(ms).toLocaleString('ar-EG',{dateStyle:'medium',timeStyle:'short'})}catch(e){return ''}};

let tm;
function toast(m){const t=$('toast');if(!t)return;t.textContent=m;t.style.display='block';clearTimeout(tm);tm=setTimeout(()=>t.style.display='none',2800)}

/* ---------- الفيديوهات: IndexedDB مع بديل في الذاكرة ---------- */
const mem={};
const idb=()=>new Promise((ok,no)=>{const r=indexedDB.open(KEY,1);r.onupgradeneeded=()=>r.result.createObjectStore('v');r.onsuccess=()=>ok(r.result);r.onerror=no});
const store=async(mode,fn)=>{const db=await idb();return new Promise((ok,no)=>{const tx=db.transaction('v',mode),q=fn(tx.objectStore('v'));tx.oncomplete=()=>ok(q.result);tx.onerror=tx.onabort=no})};
async function loadVideos(){
  for(const el of document.querySelectorAll('video[data-v]')){
    const id=el.dataset.v;let b=mem[id];
    try{b=b||await store('readonly',s=>s.get(id))}catch(e){}
    if(b){el.src=URL.createObjectURL(b)}
    else{el.insertAdjacentHTML('afterend','<p class="mute">الفيديو غير متاح على هذا الجهاز — ارفعه من جديد.</p>');el.remove()}
  }
}

/* ---------- عناصر مشتركة ---------- */
function stars(t,mine,readonly){
  const v=mine!==undefined?mine:Math.round(rate(t).avg);
  return `<div class="stars">${[1,2,3,4,5].map(i=>`<button class="star ${i<=v?'on':''}" ${readonly?'disabled':`data-a="rate" data-id="${t}" data-v="${i}"`} aria-label="${i} من 5">★</button>`).join('')}</div>`;
}
const rtxt=t=>{const r=rate(t);return r.n?`${r.avg.toFixed(1)} من 5 (${r.n} تقييم)`:'لا يوجد تقييم بعد'};

const vids=(t,del)=>{
  const l=D.videos.filter(v=>v.t===t);
  if(!l.length)return '<p class="empty">لا توجد فيديوهات بعد.</p>';
  return `<div class="grid">${l.map(v=>`<div class="card"><video controls playsinline preload="metadata" data-v="${v.id}"></video><div class="row between" style="margin-top:8px"><h3>${esc(v.title)}</h3>${del?`<button class="d" data-a="delVideo" data-id="${v.id}">حذف</button>`:''}</div></div>`).join('')}</div>`;
};

const liveLink=t=>{
  if(!D.live[t])return '';
  const url='https://meet.jit.si/'+D.live[t];
  return `<div class="livebox"><span class="live">● بث مباشر الآن</span>
  <input readonly value="${esc(url)}" aria-label="رابط البث" onclick="this.select()">
  <a href="${esc(url)}" target="_blank" rel="noopener"><button class="p">انضم للبث</button></a></div>`;
};

/* ---------- الصفحة العامة (المنشورات) ---------- */
function home(u){
  const canPost=u.role!=='student';
  const feed=[...D.posts].sort((a,b)=>(b.at||0)-(a.at||0)).map(p=>{
    const w=user(p.by)||{name:'حساب محذوف'};
    return `<div class="card"><div class="row between"><div class="row">${av(w,1)}<div><h3>${esc(w.name)}</h3><span class="mute">${esc(fmtDate(p.at))}</span></div></div>${(u.role==='admin'||p.by===u.id)?`<button class="d" data-a="delPost" data-id="${p.id}">حذف</button>`:''}</div><p>${esc(p.text)}</p></div>`;
  }).join('');
  return `${canPost?`<div class="card"><h2>منشور جديد</h2><textarea id="post" maxlength="800" placeholder="اكتب الخبر أو الإعلان للطلاب والمدرسين"></textarea><div class="actions"><button class="p" data-a="post">نشر</button></div></div>`:''}
  ${feed||'<p class="empty">لا توجد منشورات.</p>'}`;
}

/* ---------- إضافة مستخدم ---------- */
function addUser(role){
  const name=$('nName').value.trim(),email=$('nEmail').value.trim().toLowerCase(),pass=$('nPass').value;
  if(!name||!/^\S+@\S+\.\S+$/.test(email)||pass.length<6){toast('اكتب الاسم وبريداً صحيحاً وكلمة مرور ٦ أحرف على الأقل');return}
  if(D.users.some(u=>u.email===email)){toast('البريد مستخدم من قبل');return}
  const u={id:uid(),role,name,email,pass,subject:$('nSub')?$('nSub').value.trim():''};
  D.users.push(u);save();return u;
}

/* ---------- الربط بين الصفحات ---------- */
const PAGE={admin:'admin.html',teacher:'teacher.html',student:'student.html'};
function enter(id){
  const u=user(id);
  if(!u){toast('الحساب غير موجود');return}
  try{sessionStorage.setItem(KEY,id)}catch(e){}
  location.href=PAGE[u.role]||'index.html';
}
function logout(){try{sessionStorage.removeItem(KEY)}catch(e){}location.href='index.html'}

/* ---------- كل صفحة تنادي start ---------- */
function start(role,tabs,views,actions,after){
  const u=me&&user(me);
  if(!u||u.role!==role){location.replace('index.html');return}
  let busy=false;

  const render=()=>{
    if(!$('who')||!$('app'))return;
    $('who').innerHTML=`<span class="who">${av(u,1)}<b>${esc(u.name)}</b></span><button class="ghost" data-a="out">خروج</button>`;
    if(!views[tab])tab='home';
    $('app').innerHTML=`<nav aria-label="أقسام الصفحة">${Object.entries(tabs).map(([k,n])=>
      `<button class="${k===tab?'on':''}" data-a="tab" data-v="${k}" ${k===tab?'aria-current="page"':''}>${n}</button>`).join('')}</nav>
      ${views[tab](u)}
      <p class="foot">نسخة تجريبية · كل البيانات محفوظة في هذا المتصفح فقط</p>`;
    loadVideos();
    if(after)after(u,render);
  };

  const all={
    out:logout,
    tab:({v})=>{tab=v;shown={};return true},
    post:()=>{const t=$('post').value.trim();if(!t){toast('اكتب نص المنشور');return false}
      if(u.role==='student')return false;
      D.posts.push({id:uid(),by:u.id,text:t,at:Date.now()})},
    delPost:({id})=>{D.posts=D.posts.filter(p=>p.id!==id||!(u.role==='admin'||p.by===u.id))},
    ...actions
  };

  document.addEventListener('click',async e=>{
    const b=e.target.closest('[data-a]');
    if(!b||!all[b.dataset.a]||busy)return;
    busy=true;
    try{
      const r=await all[b.dataset.a](b.dataset,u,render);
      if(r===false)return;
      save();render();
    }catch(err){
      toast('حدث خطأ غير متوقع، جرّب تاني');
      if(window.console)console.error(err);
    }finally{busy=false}
  });

  /* لو البيانات اتغيرت من تبويب تاني في نفس المتصفح */
  addEventListener('storage',e=>{
    if(e.key!==KEY||!e.newValue)return;
    try{D=JSON.parse(e.newValue)}catch(err){return}
    D=loadData();
    if(!user(me)){logout();return}
    if(tab!=='board'&&!document.activeElement.matches('input,textarea'))render();
  });

  render();
}
