/* PBD DEMO · แอปบันทึกงานสาธิต (หน้าพนักงานและหน้าผู้ตรวจใช้ไฟล์เดียวกัน)
   ส่วนที่คุยกับ Apps Script (api, ชื่อฟิลด์, คิวออฟไลน์) คงเดิมทุกอย่าง */
const $=s=>document.querySelector(s),f=$('#form');
const admin=location.pathname.endsWith('/admin.html');
let user,mode,id=crypto.randomUUID(),generation=0,rows=[],chip='all';
const esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
function msg(t,kind){const s=$('#status');s.textContent=t||'';s.className=t?(kind||''):''}
function showError(e){msg(e&&e.message||'เชื่อมต่อไม่สำเร็จ ลองกดรีเฟรชอีกครั้ง','error')}
let toastTimer;function toast(t){const b=$('#toast');b.textContent=t;b.hidden=false;clearTimeout(toastTimer);toastTimer=setTimeout(()=>b.hidden=true,3200)}
async function api(op,data={}){
 const response=await fetch(CONFIG.api,{method:'POST',body:JSON.stringify({...data,op,token:liff.getIDToken()})});
 const r=await response.json();if(!r.ok)throw Error(r.error);return r.data
}

/* แคช: รายการล่าสุดเก็บในเครื่อง (เปิดแล้วเห็นทันที แล้วอัปเดตเบื้องหลัง)
   รูปเก็บในหน่วยความจำและ IndexedDB แยกฐานข้อมูล (รูปของรหัสรายการเดิมไม่เปลี่ยน จึงไม่ต้องโหลดซ้ำ) */
let allRows=null,listSeq=0,listApplied=0;
const listKey=()=>storageKey+':list:'+owner;
function saveList(data){try{localStorage.setItem(listKey(),JSON.stringify(data))}catch{}}
function cachedList(){try{return JSON.parse(localStorage.getItem(listKey())||'null')}catch{return null}}
const photoData=new Map(),photoWait=new Map(),PHOTO_MAX=150;let photoDb;
function photoStore(){
 if(!photoDb)photoDb=new Promise((ok,no)=>{const req=indexedDB.open(storageKey+':photos',1);req.onupgradeneeded=()=>req.result.createObjectStore('p',{keyPath:'k'}).createIndex('at','at');req.onsuccess=()=>ok(req.result);req.onerror=()=>no(req.error)});
 return photoDb
}
async function photoGet(k){const db=await photoStore();return new Promise(ok=>{const req=db.transaction('p').objectStore('p').get(k);req.onsuccess=()=>ok(req.result&&req.result.v);req.onerror=()=>ok(undefined)})}
async function photoPut(k,v){
 const db=await photoStore(),tx=db.transaction('p','readwrite'),st=tx.objectStore('p');st.put({k,v,at:Date.now()});
 const n=st.count();n.onsuccess=()=>{let extra=n.result-PHOTO_MAX;if(extra<=0)return;st.index('at').openCursor().onsuccess=e=>{const c=e.target.result;if(c&&extra-->0){c.delete();c.continue()}}}
}
/* โหลดรูปพร้อมกันไม่เกิน PHOTO_SLOTS รูป (Apps Script รับได้ราว 30 คำขอพร้อมกันทั้งระบบ) รูปที่ขอล่าสุดได้ก่อน
   ถ้าเครือข่ายมีปัญหาหรือเกิน 45 วินาที ลองใหม่เองอีก 2 ครั้ง */
const PHOTO_SLOTS=4,PHOTO_RETRY=[1500,5000],photoQueue=[];let photoBusy=0;
const pause=ms=>new Promise(ok=>setTimeout(ok,ms));
function photoPump(){while(photoBusy<PHOTO_SLOTS&&photoQueue.length){const job=photoQueue.pop();photoBusy++;let timer;Promise.race([api('photo',{id:job.id}),new Promise((_,no)=>{timer=setTimeout(()=>no(Error('timeout')),45000)})]).then(job.ok,job.no).finally(()=>{clearTimeout(timer);photoBusy--;photoPump()})}}
const photoSlot=id=>new Promise((ok,no)=>{photoQueue.push({id,ok,no});photoPump()});
async function photoFetch(id){for(let n=0;;n++){try{return await photoSlot(id)}catch(e){if(n>=PHOTO_RETRY.length||!netError(e))throw e;await pause(PHOTO_RETRY[n]+Math.random()*1000)}}}
function loadPhoto(id){
 const k=owner+':'+id;if(photoData.has(k))return Promise.resolve(photoData.get(k));
 const at=photoQueue.findIndex(j=>j.id===id);if(at>=0)photoQueue.push(photoQueue.splice(at,1)[0]);
 if(!photoWait.has(k))photoWait.set(k,(async()=>{let v=await photoGet(k).catch(()=>undefined);if(!v){v=await photoFetch(id);photoPut(k,v).catch(()=>{})}photoData.set(k,v);return v})().finally(()=>photoWait.delete(k)));
 return photoWait.get(k)
}
function showPhoto(img,id){const v=photoData.get(owner+':'+id);if(v)img.src='data:image/jpeg;base64,'+v;else{img.dataset.id=id;observer.observe(img)}}

/* ผลตรวจ: คอลัมน์ในแถวที่ Apps Script ส่งมา */
const checks=[{name:'หัวหน้าทีม',col:11,note:12,by:10},{name:'บัญชี',col:14,note:15,by:13},{name:'AI',col:16,note:17}];
const verdictClass=v=>v==='ผ่าน'?'c-pass':v==='ไม่ผ่าน'?'c-fail':'';
const icon=v=>v==='ผ่าน'?'✓':v==='ไม่ผ่าน'?'✕':'⏳';
/* นับผ่าน 2 ใน 3: AI หัวหน้าทีม บัญชี ผ่าน 2 ฝ่าย = ผ่าน, ไม่ผ่าน 2 ฝ่าย = ไม่ผ่าน (ตรงกับ demoVerdict ใน Apps Script) */
function overall(r){const v=checks.map(c=>r[c.col]);if(v.filter(x=>x==='ผ่าน').length>=2)return 'pass';if(v.filter(x=>x==='ไม่ผ่าน').length>=2)return 'fail';return 'wait'}
const overallText={pass:'ผ่าน',fail:'ไม่ผ่าน',wait:'รอตรวจ'};
const reviewColOf=r=>r.length>18?Number(r[18])||0:(user[2]==='admin'?14:user[2]==='lead'&&r[3]===user[1]?11:0);
const myTurn=r=>{if(!user||user[2]==='sales')return 0;const c=reviewColOf(r);return c&&r[c]==='รอตรวจ'?c:0};
const roleName=c=>c===14?'บัญชี':'หัวหน้าทีม';
const months=['ม.ค.','ก.พ.','มี.ค.','เม.ย.','พ.ค.','มิ.ย.','ก.ค.','ส.ค.','ก.ย.','ต.ค.','พ.ย.','ธ.ค.'];
const bkkDay=d=>new Intl.DateTimeFormat('sv-SE',{timeZone:'Asia/Bangkok'}).format(d);
function dayLabel(iso){const t=bkkDay(new Date()),y=bkkDay(new Date(Date.now()-864e5)),[Y,M,D]=String(iso).split('-');const plain=D?Number(D)+' '+months[Number(M)-1]+' '+Y:iso;return iso===t?'วันนี้ · '+plain:iso===y?'เมื่อวาน · '+plain:plain}
const mapUrl=loc=>'https://maps.google.com/?q='+encodeURIComponent(loc);

const titles={today:'สาธิตวันนี้',all:'สาธิตรวม',new:'ส่งสาธิต',settings:'ตั้งค่าขั้นต่ำสาธิต',team:'สาธิตที่ต้องส่ง'};
async function page(m){
 if(settingsDirty()&&!confirm('ขั้นต่ำที่แก้ยังไม่ได้บันทึก ต้องการออกจากหน้านี้หรือไม่'))return;
 tgEdits.clear();dropKept();
 const gen=++generation;if(m!==mode){$('#query').value='';chip='all'}mode=m;document.body.dataset.page=m;$('#bottomNav').hidden=false;
 $('#pageTitle').textContent=titles[m];
 for(const [k,b] of Object.entries({new:'newBtn',today:'today',all:'all',settings:'settings',team:'teamBtn'}))if($('#'+b))$('#'+b).classList.toggle('active',m===k);
 const listPage=m==='today'||m==='all';$('#filter').hidden=!listPage&&m!=='settings'&&m!=='team';if($('#goal'))$('#goal').hidden=!listPage;$('#chips').hidden=true;
 $('#query').placeholder=m==='settings'||m==='team'?'ค้นหาชื่อ รหัส หรือทีม':'ค้นหา ชื่อลูกค้า เบอร์โทร หรือสินค้า';
 f.hidden=m!=='new';const list=$('#list');list.replaceChildren();msg('');window.scrollTo(0,0);
 if(m==='new')return;
 if(m==='settings')return settingsPage(gen);
 if(m==='team')return teamPage(gen);
 if(!admin)loadGoal();
 if(!allRows){const saved=cachedList();if(saved)allRows=overlay(saved)}
 if(allRows)showRows();else msg('กำลังโหลดรายการ…','loading');
 await refreshList()
}
function showRows(){
 if(!allRows||!['today','all'].includes(mode))return;
 const today=bkkDay(new Date());rows=mode==='today'?allRows.filter(r=>r[0]===today):allRows;msg('');
 /* รายการใหม่ที่เข้ามาข้างบนต้องไม่ดันการ์ดที่กำลังตรวจให้เลื่อนไปใต้นิ้ว */
 const cards=()=>[...document.querySelectorAll('.record')],edge=$('header').getBoundingClientRect().bottom;
 if(cards().length)holdTaps();
 const at=window.scrollY>4&&cards().find(c=>c.getBoundingClientRect().bottom>edge),y=at&&at.getBoundingClientRect().top;
 renderList();
 const same=at&&cards().find(c=>c.dataset.id===at.dataset.id);if(same)window.scrollBy(0,same.getBoundingClientRect().top-y)
}
/* ดึงรายการใหม่จากชีตเบื้องหลัง แสดงใหม่เฉพาะเมื่อข้อมูลเปลี่ยน */
async function refreshList(){
 const seq=++listSeq,btn=$('#refresh');btn.classList.add('spin');
 try{const data=await api('list');if(seq<listApplied)return;listApplied=seq;
  saveList(data);pruneReviews(data);const fresh=overlay(data);
  if(JSON.stringify(fresh)!==JSON.stringify(allRows)){allRows=fresh;showRows()}
 }catch(e){if(!allRows){if(['today','all'].includes(mode))showError(e)}else toast('อัปเดตรายการไม่สำเร็จ กำลังแสดงข้อมูลล่าสุดที่มี')}
 finally{if(seq===listSeq)btn.classList.remove('spin')}
}
const observer=new IntersectionObserver(entries=>entries.forEach(async entry=>{if(!entry.isIntersecting)return;const img=entry.target;observer.unobserve(img);try{img.src='data:image/jpeg;base64,'+await loadPhoto(img.dataset.id)}catch{img.alt='โหลดภาพไม่สำเร็จ'}}),{rootMargin:'200px'});
const checksHtml=r=>checks.map(c=>{const wait=sending(r,c.col);return '<span class="ck '+verdictClass(r[c.col])+(wait?' sending':'')+'">'+icon(r[c.col])+' '+c.name+'</span>'}).join('');
/* อัปเดตเฉพาะการ์ดเดียว ไม่วาดรายการใหม่ การ์ดอื่นจึงไม่ขยับ */
function updateCard(id){
 const r=allRows&&allRows.find(x=>x[2]===id),card=[...document.querySelectorAll('.record')].find(x=>x.dataset.id===id);if(!r||!card)return;
 const s=overall(r),tag=card.querySelector('.tag');card.className='record s-'+s;tag.className='tag t-'+s;tag.textContent=overallText[s];
 card.querySelector('.checks').innerHTML=checksHtml(r);drawReview(card,r)
}
/* ปุ่มตรวจบนการ์ด: แตะครั้งเดียว แล้วเปลี่ยนเป็นแถบผลที่มีปุ่ม "เลิกทำ" ในที่เดิม
   kept = การ์ดที่เพิ่งตรวจ ให้อยู่ที่เดิมในตัวกรองจนกว่าจะแตะตัวกรอง เปลี่ยนหน้า หรือกดรีเฟรช */
const kept=new Map(),tapsAfter=new Map();
/* กันแตะเบิ้ล: หลังปุ่มเปลี่ยน พักการ์ดใบนั้นครึ่งวินาที · หลังวาดรายการใหม่ พักทุกใบ (id ว่าง) */
const holdTaps=(id='')=>tapsAfter.set(id,performance.now()+500),tapsHeld=id=>['',id].some(k=>performance.now()<(tapsAfter.get(k)||0));
function dropKept(){for(const [id,col] of kept)if(!reviews.some(q=>q.id===id&&q.col===col&&q.hold))kept.delete(id)}
function drawReview(card,r){
 const old=card.querySelector('.qr-card'),c=myTurn(r),col=c||kept.get(r[2]);if(old)old.remove();if(!col)return;
 const box=document.createElement('div');box.className='qr-card';
 if(c)box.append(quickButtons(r[2],res=>sendReview(r,res,'',c)));
 else{
  const v=r[col],held=reviews.some(q=>q.id===r[2]&&q.col===col&&q.hold),line=document.createElement('div');line.className='qr-done '+verdictClass(v);
  line.innerHTML='<b role="status">'+icon(v)+' คุณให้'+esc(v)+(held?'':sending(r,col)?' · กำลังส่ง':' · ส่งแล้ว')+'</b>';
  if(held){const b=document.createElement('button');b.type='button';b.textContent='↩ เลิกทำ';b.onclick=()=>{if(!tapsHeld(r[2]))undoReview(r[2],col)};line.append(b)}
  box.append(line)
 }
 card.append(box)
}
function renderChips(){
 const box=$('#chips'),count={all:rows.length,mine:0,wait:0,pass:0,fail:0};
 for(const r of rows){count[overall(r)]++;if(myTurn(r))count.mine++}
 const list=[['all','ทั้งหมด'],['wait','รอตรวจ'],['pass','ผ่าน'],['fail','ไม่ผ่าน']];
 if(user&&user[2]!=='sales')list.unshift(['mine','รอฉันตรวจ']);
 if(!list.some(([k])=>k===chip))chip='all';
 box.innerHTML=list.map(([k,t])=>'<button type="button" data-k="'+k+'" class="'+(k==='mine'?'mine ':'')+(k===chip?'active':'')+'" aria-pressed="'+(k===chip)+'">'+t+'<b>'+count[k]+'</b></button>').join('');
 box.hidden=!rows.length;
 box.querySelectorAll('button').forEach(b=>b.onclick=()=>{chip=b.dataset.k;dropKept();renderList()});
}
function renderList(){
 renderChips();const list=$('#list');list.replaceChildren();
 const q=$('#query').value.trim().toLowerCase();
 const shown=rows.filter(r=>(chip==='all'||(chip==='mine'?myTurn(r):overall(r)===chip)||kept.has(r[2]))&&(!q||[r[5],r[6],r[7],r[4]].join(' ').toLowerCase().includes(q)));
 if(!rows.length){const s=$('#status');msg(mode==='today'?'ยังไม่มีรายการสาธิตวันนี้':'ยังไม่มีรายการสาธิต','empty');if(!admin){const b=document.createElement('button');b.type='button';b.textContent='＋ ส่งสาธิต';b.onclick=()=>page('new');s.append(b)}return}
 msg(shown.length?'':'ไม่พบรายการที่ตรงกับการค้นหา','empty');
 const groups=new Map(),seesStaff=user&&user[2]!=='sales';
 for(const r of shown){
  let g=groups.get(r[0]);if(!g){g=document.createElement('section');g.innerHTML='<h2><span>'+esc(dayLabel(r[0]))+'</span><small></small></h2>';list.append(g);groups.set(r[0],g)}
  const s=overall(r),card=document.createElement('article');card.className='record s-'+s;card.dataset.id=r[2];
  card.innerHTML='<button type="button" class="entry"><img alt="ภาพสาธิต"><span class="info"><strong>'+esc(r[5])+'</strong><span class="prod">'+esc(r[7])+'</span><span class="meta">'+esc(String(r[1]||'').slice(0,5))+' · '+esc(r[6])+(seesStaff?'<br>โดย '+esc(r[4])+' ('+esc(r[3])+')':'')+'</span></span><span class="tag t-'+s+'">'+overallText[s]+'</span></button>'
   +'<div class="checks">'+checksHtml(r)+'</div>'
   +'<div class="acts"><a href="tel:'+encodeURIComponent(r[6])+'">☎ โทร</a><a target="_blank" rel="noopener" href="'+mapUrl(r[9])+'">📍 แผนที่</a></div>';
  const img=card.querySelector('img');showPhoto(img,r[2]);card.querySelector('.entry').onclick=()=>detail(r,img);
  drawReview(card,r);
  g.append(card)
 }
 for(const g of groups.values())g.querySelector('small').textContent=g.querySelectorAll('.record').length+' รายการ'
}
function detail(r,img){
 const box=$('#body'),s=overall(r);
 box.innerHTML='<img class="hero" alt="ภาพสาธิต"><div class="d-title"><h2>'+esc(r[5])+'</h2><span class="tag t-'+s+'">'+overallText[s]+'</span></div>'
  +'<dl class="facts"><div><dt>สินค้า</dt><dd>'+esc(r[7])+'</dd></div><div><dt>เบอร์โทร</dt><dd><a href="tel:'+encodeURIComponent(r[6])+'">'+esc(r[6])+'</a></dd></div><div><dt>พนักงาน</dt><dd>'+esc(r[4])+' · '+esc(r[3])+'</dd></div><div><dt>วันเวลา</dt><dd>'+esc(dayLabel(r[0]))+' '+esc(String(r[1]||'').slice(0,5))+'</dd></div><div><dt>พิกัด</dt><dd><a target="_blank" rel="noopener" href="'+mapUrl(r[9])+'">เปิดแผนที่</a> <span class="hint">'+esc(r[9])+'</span></dd></div></dl>'
  +'<h3>ผลการตรวจ</h3>'+checks.map(c=>'<div class="verdict '+verdictClass(r[c.col])+'"><div class="vh2"><span>'+c.name+'</span><span>'+icon(r[c.col])+' '+esc(r[c.col]||'รอตรวจ')+'</span></div>'+(r[c.note]?'<p>'+esc(r[c.note])+'</p>':'')+(c.by&&r[c.by]?'<small>'+esc(r[c.by])+'</small>':'')+'</div>').join('');
 const photo=box.querySelector('img');photo.title='แตะเพื่อดูรูปเต็ม';photo.onclick=()=>{if(photo.getAttribute('src'))viewPhoto(photo.src)};if(img&&img.getAttribute('src'))photo.src=img.src;else loadPhoto(r[2]).then(v=>photo.src='data:image/jpeg;base64,'+v).catch(()=>photo.alt='โหลดภาพไม่สำเร็จ');
 const c=myTurn(r);
 if(c){const panel=document.createElement('div');panel.className='qr-panel';panel.innerHTML='<p class="qr-who">ตรวจในฐานะ'+roleName(c)+'</p><textarea maxlength="1500" placeholder="ความเห็น (ไม่บังคับ)" aria-label="ความเห็น"></textarea>';const note=panel.querySelector('textarea');panel.append(quickButtons(r[2],res=>sendReview(r,res,note.value.trim(),c)));box.append(panel)}
 $('#detail').showModal();$('#detail').scrollTop=0
}
function quickButtons(id,onPick){
 const wrap=document.createElement('div');wrap.className='qr';
 wrap.innerHTML='<button type="button" class="pass">✓ ผ่าน</button><button type="button" class="fail">✕ ไม่ผ่าน</button>';
 wrap.querySelectorAll('button').forEach(b=>b.onclick=()=>{if(!tapsHeld(id))onPick(b.classList.contains('pass')?'ผ่าน':'ไม่ผ่าน')});
 return wrap
}
/* ผลตรวจ: ขึ้นบนจอทันที รอ 5 วินาทีเผื่อกดเลิกทำ แล้วส่งไป Apps Script เบื้องหลังทีละรายการตามลำดับที่กด
   (q.hold = เวลาที่หมดช่วงเลิกทำ, 0 = ส่งได้ · ถ้าสลับไปแอปอื่นหรือปิดแอป ถือว่ายืนยันแล้ว ส่งเลย)
   คิวเก็บในเครื่อง (localStorage) ถ้าเน็ตหลุดหรือปิดแอป จะส่งต่อเมื่อกลับมาออนไลน์หรือเปิดแอปครั้งหน้า
   ถ้าเซิร์ฟเวอร์ไม่รับ จะดึงรายการใหม่มาเทียบ ถ้าในชีตบันทึกผลเดียวกันไว้แล้วถือว่าสำเร็จ ไม่อย่างนั้นคืนสถานะและแจ้งผู้ตรวจ */
const UNDO_MS=5000;let reviews=[],reviewErrors=[],pumping=false,retryTimer,syncTimer,holdTimer;
const reviewKey=()=>storageKey+':reviews:'+owner;
function saveReviews(){try{localStorage.setItem(reviewKey(),JSON.stringify(reviews))}catch{}}
function loadReviews(){try{reviews=JSON.parse(localStorage.getItem(reviewKey())||'[]')}catch{reviews=[]}}
const sending=(r,col)=>reviews.some(q=>q.id===r[2]&&q.col===col&&!q.sent);
const isOpen=v=>!v||v==='รอตรวจ';
function applyReview(r,q){r[q.col]=q.result;r[q.col+1]=q.note;r[q.col-1]=q.by}
function overlay(data){for(const r of data)for(const q of reviews)if(q.id===r[2]&&isOpen(r[q.col]))applyReview(r,q);return data}
function pruneReviews(data){
 const now=Date.now(),byId=new Map(data.map(r=>[r[2],r]));
 const keep=reviews.filter(q=>{if(!q.sent)return true;const r=byId.get(q.id);return r&&isOpen(r[q.col])&&now-q.sentAt<6e5});
 if(keep.length!==reviews.length){reviews=keep;saveReviews()}
}
function sendReview(r,result,note,col){
 const d=$('#detail');if(d.open)d.close();
 const q={id:r[2],col,result,note:note||'',by:user[0],name:r[5],at:Date.now(),tries:0,hold:Date.now()+UNDO_MS,prev:[r[col-1],r[col],r[col+1]]};
 reviews=reviews.filter(x=>!(x.id===q.id&&x.col===col));reviews.push(q);saveReviews();
 applyReview(r,q);kept.set(q.id,col);holdTaps(q.id);updateCard(q.id);renderChips();reviewBar();
 clearTimeout(syncTimer);pumpReviews()
}
function undoReview(id,col){
 const q=reviews.find(x=>x.id===id&&x.col===col);if(!q||!q.hold){toast('ส่งผลตรวจไปแล้ว เลิกทำไม่ได้');return}
 reviews=reviews.filter(x=>x!==q);saveReviews();kept.delete(id);
 const r=allRows&&allRows.find(x=>x[2]===id);if(r&&r[col]===q.result&&r[col-1]===q.by)[r[col-1],r[col],r[col+1]]=q.prev;
 holdTaps(id);updateCard(id);renderChips();reviewBar()
}
/* ปล่อยรายการที่หมดช่วงเลิกทำแล้วเข้าคิวส่ง และตั้งเวลารอบถัดไป */
function releaseHolds(all){
 let next=Infinity,freed=false;const now=Date.now();
 for(const q of reviews)if(q.hold){if(all||q.hold<=now||q.hold>now+UNDO_MS){q.hold=0;freed=true;updateCard(q.id)}else next=Math.min(next,q.hold)}
 if(freed)saveReviews();clearTimeout(holdTimer);if(next<Infinity)holdTimer=setTimeout(pumpReviews,next-now+20)
}
function reviewBar(){
 let bar=$('#reviewbar');if(!bar){bar=document.createElement('div');bar.id='reviewbar';bar.setAttribute('role','status');$('#list').before(bar)}
 const n=reviews.filter(q=>!q.sent).length;bar.replaceChildren();
 if(n){const b=document.createElement('b');b.textContent=navigator.onLine?'⏳ กำลังส่ง '+n+' รายการ อย่าเพิ่งปิดแอป':'📵 ไม่มีอินเทอร์เน็ต '+n+' รายการจะส่งเองเมื่อออนไลน์';bar.append(b)}
 for(const [i,e] of reviewErrors.entries()){const line=document.createElement('div');line.className='rb-err';line.textContent='✕ ส่งผล "'+e.result+'" ของ '+e.name+' ไม่สำเร็จ · '+e.msg+' · รายการนี้กลับเป็นรอตรวจแล้ว กรุณาตรวจใหม่';const x=document.createElement('button');x.type='button';x.textContent='ปิด';x.onclick=()=>{reviewErrors.splice(i,1);reviewBar()};line.append(x);bar.append(line)}
 bar.hidden=!n&&!reviewErrors.length;document.body.classList.toggle('has-bar',!bar.hidden)
}
/* เน็ตหลุด = ลองใหม่ไปเรื่อย ๆ, ต้องยืนยันตัวตน LINE ใหม่ = ลองใหม่ 3 ครั้งแล้วถือว่าไม่สำเร็จ */
const netError=e=>e instanceof TypeError||e instanceof SyntaxError||/timeout|Failed to fetch|Load failed|network/i.test(e&&e.message||'');
const authError=e=>/LINE|บัญชี|token/i.test(e&&e.message||'');
const retryable=(e,q)=>netError(e)||(authError(e)&&q.tries<3);
const ready=q=>!q.sent&&!q.hold;
async function pumpReviews(){
 if(!owner)return;releaseHolds();if(pumping)return;
 if(!navigator.onLine){reviewBar();return}
 pumping=true;let sent=0;
 try{
  if(!reviews.some(ready))return;
  if(!onlineSession){await authenticate();if(!onlineSession)return}
  for(let q;(q=reviews.find(ready));){
   try{await api('review',{id:q.id,result:q.result,note:q.note});q.sent=true;q.sentAt=Date.now();sent++}
   catch(e){
    if(retryable(e,q)){q.tries++;saveReviews();if(authError(e))onlineSession=false;clearTimeout(retryTimer);retryTimer=setTimeout(pumpReviews,Math.min(60,5*q.tries)*1000);break}
    let ok=false;try{const data=await api('list');const r=data.find(x=>x[2]===q.id);ok=!!r&&r[q.col]===q.result;
     if(!ok){reviews=reviews.filter(x=>x!==q);reviewErrors.push({name:q.name,result:q.result,msg:e.message||'เซิร์ฟเวอร์ไม่รับ'});saveList(data);allRows=overlay(data)}}
    catch(e2){if(netError(e2)){q.tries++;saveReviews();clearTimeout(retryTimer);retryTimer=setTimeout(pumpReviews,Math.min(60,5*q.tries)*1000);break}throw e2}
    if(ok){q.sent=true;q.sentAt=Date.now();sent++}else{saveReviews();showRows()}
   }
   saveReviews();updateCard(q.id)
  }
 }catch(e){toast('ส่งผลตรวจไม่สำเร็จ จะลองใหม่อัตโนมัติ')}
 finally{pumping=false;reviewBar()}
 if(sent&&!reviews.some(q=>!q.sent)){clearTimeout(syncTimer);syncTimer=setTimeout(()=>{if(!reviews.some(q=>!q.sent))refreshList()},15000)}
}


/* ขั้นต่ำสาธิตต่อพีเรียด
   - ตั้งค่า (แอดมินสาขา): เลือกสาขา ตั้งวันที่พีเรียดของสาขา และขั้นต่ำรายคน กดบันทึกแล้วจำไว้จนกว่าจะแก้
   - สาธิตที่ต้องส่ง (หัวหน้าทีม ผู้จัดการ แอดมิน): ยอดของพนักงานในทีม อ่านอย่างเดียว
   - การ์ดเป้าสาธิต (หน้าพนักงาน): ยอดของตัวเองในพีเรียดนี้
   ตัวเลขทั้งหมดมาจาก Apps Script (นับผ่าน 2 ใน 3) */
const tgEdits=new Map();let tgData=null,tgBranch='',tgPer=null;
const settingsDirty=()=>mode==='settings'&&(tgEdits.size>0||!!tgPer);
const BRANCH_ORDER=['ZH','TG','APT','SD','NT','JK','LS','OF'];
const branchRank=b=>{const i=BRANCH_ORDER.indexOf(b);return i<0?99:i};
function thaiDate(iso){const [Y,M,D]=String(iso).split('-').map(Number);return D?D+' '+months[M-1]+' '+(Y+543):''}
const periodText=p=>thaiDate(p.from)+' – '+thaiDate(p.to);
const oldBackend=e=>/คำสั่งไม่ถูกต้อง|ไม่มีสิทธิ์ดูรายการ/.test(e&&e.message||'');
const backendMsg='ระบบหลังบ้านยังไม่รองรับหน้านี้ กรุณาแจ้งผู้ดูแลระบบให้อัปเดต Apps Script';
function statsText(s){
 const t='ส่งแล้ว '+s.done+' · ผ่าน '+s.passed+(s.waiting?' · รอตรวจ '+s.waiting:'');
 return s.min==null?t:t+' · ต้องส่งเพิ่ม '+s.left
}
const stateClass=s=>s.min==null?'':s.passed>=s.min?' ok':' low';
function filterRows(){
 const q=$('#query').value.trim().toLowerCase();let shown=0;
 document.querySelectorAll('#list .tg-branch').forEach(g=>{let n=0;g.querySelectorAll('[data-find]').forEach(r=>{const on=!q||r.dataset.find.includes(q);r.hidden=!on;if(on)n++});g.hidden=!n;shown+=n});
 if(document.querySelector('#list [data-find]'))msg(shown?'':'ไม่พบพนักงานที่ตรงกับการค้นหา','empty')
}

/* ---------- ตั้งค่า (แอดมินสาขา) ---------- */
async function settingsPage(gen){
 msg('กำลังโหลดรายชื่อพนักงาน…','loading');
 let data;try{data=await api('targets')}
 catch(e){if(gen!==generation)return;msg(oldBackend(e)?backendMsg:(e.message||'โหลดไม่สำเร็จ ลองกดรีเฟรชอีกครั้ง'),'error');return}
 if(gen!==generation)return;msg('');drawSettings(data)
}
function drawSettings(data){
 tgData=data;tgEdits.clear();tgPer=null;
 const branches=data.branches.slice().sort((a,b)=>branchRank(a)-branchRank(b));
 let saved='';try{saved=localStorage.getItem(storageKey+':tgBranch:'+owner)||''}catch{}
 if(!branches.includes(tgBranch))tgBranch=branches.includes(saved)?saved:(branches.find(b=>data.staff.some(s=>s.branch===b))||branches[0]);
 const list=$('#list');list.replaceChildren();
 const top=document.createElement('div');top.className='tg-intro';
 const count=b=>data.staff.filter(s=>s.branch===b).length;
 top.innerHTML='<div class="tg-period"><b>พีเรียด (ใช้ทุกสาขา)</b><div class="tg-dates"><label>วันเริ่ม<input type="date" name="pfrom"></label><label>วันสิ้นสุด<input type="date" name="pto"></label></div><p class="hint tg-phint"></p><button type="button" class="tg-std" hidden>กลับไปใช้รอบปกติ</button></div>'
  +'<label class="tg-pick">ขั้นต่ำของสาขา<select aria-label="เลือกสาขา">'+branches.map(b=>'<option value="'+esc(b)+'"'+(b===tgBranch?' selected':'')+'>สาขา '+esc(b)+' ('+count(b)+' คน)</option>').join('')+'</select></label>';
 const sel=top.querySelector('select');
 sel.onchange=()=>{if(settingsDirty()&&!confirm('ค่าที่แก้ยังไม่ได้บันทึก ต้องการเปลี่ยนสาขาหรือไม่')){sel.value=tgBranch;return}
  tgBranch=sel.value;try{localStorage.setItem(storageKey+':tgBranch:'+owner,tgBranch)}catch{}drawSettings(tgData)};
 list.append(top);
 const p=data.period||data.periods[tgBranch]||{},pf=top.querySelector('[name=pfrom]'),pt=top.querySelector('[name=pto]'),std=top.querySelector('.tg-std');
 pf.value=p.savedFrom||p.from||'';pt.value=p.savedTo||p.to||'';pf.dataset.orig=pf.value;pt.dataset.orig=pt.value;
 top.querySelector('.tg-phint').textContent=p.custom?'ใช้ช่วงที่ตั้งไว้ · นับยอดตั้งแต่ '+periodText(p)
  :p.savedFrom?'ช่วงที่ตั้งไว้ไม่ครอบคลุมวันนี้ ตอนนี้นับตามรอบปกติ '+periodText(p)
  :'ยังไม่ได้ตั้งวันที่ ตอนนี้นับตามรอบปกติ (วันที่ 3–16 และ 17–2) คือ '+periodText(p);
 std.hidden=!p.savedFrom;
 const perEdit=()=>{tgPer=pf.value===pf.dataset.orig&&pt.value===pt.dataset.orig?null:{from:pf.value,to:pt.value};updateSaveBar()};
 pf.oninput=pt.oninput=pf.onchange=pt.onchange=perEdit;
 std.onclick=()=>{pf.value=p.stdFrom;pt.value=p.stdTo;tgPer={from:'',to:''};std.hidden=true;top.querySelector('.tg-phint').textContent='จะกลับไปใช้รอบปกติ '+thaiDate(p.stdFrom)+' – '+thaiDate(p.stdTo)+' เมื่อกดบันทึก';updateSaveBar()};
 const staff=data.staff.filter(s=>s.branch===tgBranch).sort((a,b)=>a.team.localeCompare(b.team)||a.name.localeCompare(b.name,'th'));
 const g=document.createElement('section');g.className='tg-branch';
 g.innerHTML='<h2><span>ขั้นต่ำต่อพีเรียด · สาขา '+esc(tgBranch)+'</span><small>'+staff.length+' คน</small></h2>'
  +(staff.length?'<div class="tg-fill"><input type="number" inputmode="numeric" min="0" max="999" step="1" placeholder="จำนวน" aria-label="ขั้นต่ำสำหรับทุกคนในสาขา"><button type="button">ใส่ให้ทุกคน</button></div>':'<p class="hint">ไม่พบพนักงานขายในสาขานี้</p>');
 list.append(g);
 if(staff.length){const fi=g.querySelector('.tg-fill input');g.querySelector('.tg-fill button').onclick=()=>{const v=fi.value.trim();if(!/^\d{1,3}$/.test(v)){toast('ใส่จำนวนเป็นตัวเลข 0–999 ก่อน');fi.focus();return}
  g.querySelectorAll('.tg-row:not([hidden]) .tg-in input').forEach(inp=>{inp.value=String(Number(v));markEdit(inp)});toast('ใส่ '+Number(v)+' ให้ทุกคนแล้ว กดบันทึกเพื่อยืนยัน')}}
 for(const s of staff){
  const row=document.createElement('div');row.className='tg-row';row.dataset.key=s.key;row.dataset.find=[s.name,s.real,s.code,s.team].join(' ').toLowerCase();
  const sub=[s.real,s.code?'รหัส '+s.code:'',s.team?'ทีม '+s.team:''].filter(Boolean).join(' · ');
  row.innerHTML='<div class="tg-who"><strong>'+esc(s.name)+'</strong><small>'+esc(sub)+'</small><span class="tg-prog'+stateClass(s)+'">'+esc(statsText(s))+'</span>'+(s.demoOn?'':'<span class="tg-off">ยังไม่เปิดสิทธิ์ PBD Demo</span>')+'</div>'
   +'<label class="tg-in"><span class="vh">ขั้นต่ำของ '+esc(s.name)+'</span><input type="number" inputmode="numeric" min="0" max="999" step="1" placeholder="—"><small>ต่อพีเรียด</small></label>';
  const inp=row.querySelector('input');inp.value=s.min==null?'':String(s.min);inp.dataset.orig=inp.value;inp.oninput=()=>markEdit(inp);
  g.append(row)
 }
 const bar=document.createElement('div');bar.id='tgSave';bar.innerHTML='<span></span><button type="button" class="primary">บันทึกข้อมูล</button>';
 bar.querySelector('button').onclick=saveSettings;list.append(bar);
 filterRows();updateSaveBar()
}
function markEdit(inp){
 const key=inp.closest('.tg-row').dataset.key,v=inp.value.trim(),bad=v!==''&&!/^\d{1,3}$/.test(v);
 inp.closest('.tg-in').classList.toggle('bad',bad);
 if(v===inp.dataset.orig)tgEdits.delete(key);else tgEdits.set(key,v);
 inp.closest('.tg-row').classList.toggle('edited',tgEdits.has(key));updateSaveBar()
}
function periodProblem(){
 if(!tgPer||(!tgPer.from&&!tgPer.to))return '';
 if(!tgPer.from||!tgPer.to)return 'ใส่วันเริ่มและวันสิ้นสุดให้ครบ';
 if(tgPer.from>tgPer.to)return 'วันเริ่มต้องไม่หลังวันสิ้นสุด';
 return ''
}
function updateSaveBar(){
 const bar=$('#tgSave');if(!bar)return;
 const n=tgEdits.size,bad=document.querySelectorAll('.tg-in.bad').length,pp=periodProblem(),parts=[];
 if(tgPer)parts.push('วันที่พีเรียด (ทุกสาขา)');if(n)parts.push('ขั้นต่ำ '+n+' คน');
 bar.querySelector('span').textContent=bad?'มีช่องที่ไม่ใช่ตัวเลข '+bad+' ช่อง':pp?pp:parts.length?'แก้ '+parts.join(' และ ')+' ยังไม่ได้บันทึก':'ยังไม่มีการแก้ไข';
 bar.classList.toggle('dirty',parts.length>0);bar.querySelector('button').disabled=!parts.length||!!bad||!!pp
}
async function saveSettings(){
 const btn=$('#tgSave button'),items=[...tgEdits].map(([key,min])=>({key,min}));if(!items.length&&!tgPer)return;
 btn.disabled=true;btn.textContent='กำลังบันทึก…';
 try{const data=await api('setTargets',{items,period:tgPer});drawSettings(data);toast('บันทึกข้อมูลแล้ว')}
 catch(e){toast('บันทึกไม่สำเร็จ · '+(e.message||'ลองใหม่อีกครั้ง'));btn.textContent='บันทึกข้อมูล';updateSaveBar()}
}
window.addEventListener('beforeunload',e=>{if(settingsDirty()){e.preventDefault();e.returnValue=''}});

/* ---------- สาธิตที่ต้องส่ง (หัวหน้าทีม ผู้จัดการ แอดมิน) ---------- */
async function teamPage(gen){
 msg('กำลังโหลดยอดของทีม…','loading');
 let data;try{data=await api('teamTargets')}
 catch(e){if(gen!==generation)return;msg(oldBackend(e)?backendMsg:(e.message||'โหลดไม่สำเร็จ ลองกดรีเฟรชอีกครั้ง'),'error');return}
 if(gen!==generation)return;msg('');
 const list=$('#list');list.replaceChildren();
 if(!data.staff.length){msg('ไม่พบพนักงานในทีมที่คุณดูแล','empty');return}
 const staff=data.staff.slice().sort((a,b)=>branchRank(a.branch)-branchRank(b.branch)||a.team.localeCompare(b.team)||a.name.localeCompare(b.name,'th'));
 const groups=new Map();
 for(const s of staff){
  const k=s.branch+'|'+s.team;let g=groups.get(k);
  if(!g){g=document.createElement('section');g.className='tg-branch';const p=data.periods[s.branch];
   g.innerHTML='<h2><span>'+(s.team?'ทีม '+esc(s.team):'สาขา '+esc(s.branch))+'</span><small>วันนี้ '+esc(thaiDate(data.today))+'</small></h2>';list.append(g);groups.set(k,g)}
  const card=document.createElement('div');card.className='tm-row';card.dataset.find=[s.name,s.real,s.code,s.team].join(' ').toLowerCase();
  const cell=(t,v,c)=>'<div class="'+(c||'')+'"><b>'+esc(v)+'</b><small>'+t+'</small></div>';
  const dt=s.dayTarget,tl=s.todayLeft,pct=dt?Math.min(100,Math.round(((s.todayPassed||0)/dt)*100)):0;
  const notes=[];
  if(s.todayWaiting)notes.push('วันนี้รอตรวจ '+s.todayWaiting);if(s.todayFailed)notes.push('วันนี้ไม่ผ่าน '+s.todayFailed);
  notes.push(s.min==null?'ยังไม่ได้ตั้งขั้นต่ำ':'ทั้งพีเรียด ผ่าน '+s.passed+' จาก '+s.min+' · เหลือ '+s.daysLeft+' วัน');
  card.innerHTML='<div class="tm-head"><strong>'+esc(s.name)+'</strong><small>'+esc([s.real,s.code?'รหัส '+s.code:''].filter(Boolean).join(' · '))+'</small></div>'
   +'<div class="tm-stats">'+cell('ต้องส่งวันนี้',dt==null?'—':dt)+cell('ส่งวันนี้',s.today||0)+cell('ผ่าน',s.todayPassed||0,'pass')+cell('ต้องส่งเพิ่ม',tl==null?'—':tl,tl>0?'need':'')+'</div>'
   +(dt?'<div class="tm-bar" role="progressbar" aria-valuemin="0" aria-valuemax="100" aria-valuenow="'+pct+'"><i style="width:'+pct+'%"></i></div>':'')
   +'<p class="hint">'+esc(notes.join(' · '))+'</p>';
  g.append(card)
 }
 for(const g of groups.values())g.querySelector('h2 span').textContent+=' · '+g.querySelectorAll('.tm-row').length+' คน';
 filterRows()
}

/* ---------- การ์ดเป้าสาธิต (หน้าพนักงาน) ---------- */
let goalSeq=0;
const goalKey=()=>storageKey+':goal:'+owner;
function drawGoal(d){
 let box=$('#goal');
 if(!box){box=document.createElement('div');box.id='goal';$('#list').before(box)}
 if(!d||d.none||!d.me||!['today','all'].includes(mode)){box.hidden=true;return}
 const s=d.me,cell=(t,v,c)=>'<div class="'+(c||'')+'"><b>'+esc(v)+'</b><small>'+t+'</small></div>';
 const pct=s.min?Math.min(100,Math.round(s.passed/s.min*100)):0;
 let foot;
 if(s.min==null)foot='ยังไม่ได้ตั้งขั้นต่ำ · วันนี้ส่งแล้ว '+s.today;
 else if(s.left===0&&s.passed>=s.min)foot='ครบขั้นต่ำแล้ว · วันนี้ส่งแล้ว '+s.today;
 else if(s.left===0)foot='ส่งครบแล้ว รอผลตรวจ '+s.waiting+' รายการ · วันนี้ส่งแล้ว '+s.today;
 else foot='วันนี้ต้องส่ง '+s.perDay+' · ส่งแล้ว '+s.today+(s.todayLeft>0?' · ต้องส่งเพิ่ม '+s.todayLeft:' · ครบของวันนี้แล้ว')+' (เหลือ '+s.daysLeft+' วัน)';
 box.innerHTML='<div class="goal-head"><b>เป้าสาธิตพีเรียดนี้</b><small>'+esc(periodText(d.period))+'</small></div>'
  +'<div class="tm-stats">'+cell('ต้องส่ง',s.min==null?'—':s.min)+cell('ส่งแล้ว',s.done)+cell('ผ่าน',s.passed,'pass')+cell('ต้องส่งเพิ่ม',s.min==null?'—':s.left,s.min!=null&&s.left>0?'need':'')+'</div>'
  +(s.min==null?'':'<div class="tm-bar"><i style="width:'+pct+'%"></i></div>')
  +'<p class="goal-foot">'+esc(foot)+'</p>';
 box.hidden=false
}
async function loadGoal(){
 if(admin||!owner)return;const seq=++goalSeq;
 try{drawGoal(JSON.parse(localStorage.getItem(goalKey())||'null'))}catch{}
 if(!navigator.onLine)return;
 try{const d=await api('myTarget');if(seq!==goalSeq)return;try{localStorage.setItem(goalKey(),JSON.stringify(d))}catch{}drawGoal(d)}
 catch(e){if(seq===goalSeq&&oldBackend(e))drawGoal(null)}
}

/* ---------- ดูรูปเต็ม ---------- */
function viewPhoto(src){
 let v=$('#viewer');
 if(!v){v=document.createElement('div');v.id='viewer';v.setAttribute('role','dialog');v.setAttribute('aria-label','รูปสาธิตขนาดเต็ม');
  v.innerHTML='<button type="button" class="icon" aria-label="ปิดรูป">✕</button><img alt="รูปสาธิตขนาดเต็ม">';
  v.onclick=e=>{if(e.target===v||e.target.tagName==='BUTTON')v.hidden=true};
  document.addEventListener('keydown',e=>{if(e.key==='Escape')v.hidden=true});
  ($('#detail').open?$('#detail'):document.body).append(v)}
 const d=$('#detail');if(d.open&&v.parentNode!==d)d.append(v);
 v.querySelector('img').src=src;v.hidden=false
}

$('#close').onclick=()=>$('#detail').close();
$('#detail').addEventListener('click',e=>{if(e.target===$('#detail'))$('#detail').close()});

/* ฟอร์มส่งสาธิต: ตรวจทีละช่องและบอกสิ่งที่ต้องแก้ใต้ช่องนั้น */
function setErr(name,text){const e=f.querySelector('.err[data-for="'+name+'"]');if(e)e.textContent=text||'';const holder=name==='photo'?$('#drop'):f[name]&&f[name].closest('label');if(holder)holder.classList.toggle('bad',!!text)}
function cleanPhone(){return f.phone.value.replace(/[\s-]/g,'')}
/* มือถือ (06 08 09) ต้อง 10 หลัก, เบอร์บ้าน (02-05 07) 9 หลัก · พิกัดต้องอยู่ในประเทศไทย หรือ 0, 0 เมื่อไม่มีสัญญาณ (ตรงกับที่ Apps Script ตรวจ) */
const PHONE_OK=/^(0[689]\d{8}|0[2-57]\d{7})$/;
const noPin=(lat,lng)=>lat===0&&lng===0;
const pinOk=(lat,lng)=>noPin(lat,lng)||lat>=5&&lat<=21&&lng>=97&&lng<=106;
function validate(){
 const out=[];
 const name=f.customer.value.trim();if(!name)out.push(['customer','กรุณาใส่ชื่อลูกค้า']);
 const phone=cleanPhone();if(!phone)out.push(['phone','กรุณาใส่เบอร์โทรลูกค้า']);else if(!PHONE_OK.test(phone))out.push(['phone',/^0[689]\d*$/.test(phone)?'เบอร์มือถือต้องมี 10 หลัก ตอนนี้มี '+phone.length+' หลัก':'เบอร์ไม่ถูกต้อง มือถือ 10 หลัก เบอร์บ้าน 9 หลัก']);
 if(!f.product.value)out.push(['product','กรุณาเลือกสินค้าที่สาธิต']);
 if(!f.photo.files[0])out.push(['photo','กรุณาแนบภาพสาธิต']);
 const lat=f.lat.value,lng=f.lng.value;
 if(lat===''||lng==='')out.push(['lat','กรุณาปักหมุดตำแหน่งบ้านลูกค้า']);else if(!pinOk(Number(lat),Number(lng)))out.push(['lat','พิกัดอยู่นอกประเทศไทย กรุณาปักหมุดใหม่ ถ้าไม่มีสัญญาณให้ใส่ 0 ทั้งสองช่อง']);
 return out
}
function stepState(){
 const done={customer:f.customer.value.trim()&&PHONE_OK.test(cleanPhone()),product:!!f.product.value,photo:!!f.photo.files[0],loc:f.lat.value!==''&&f.lng.value!==''&&pinOk(Number(f.lat.value),Number(f.lng.value))};
 for(const s of f.querySelectorAll('.step'))s.classList.toggle('done',!!done[s.dataset.step])
}
function showPin(text,warn){const p=$('#gpsState');p.hidden=!text;p.className='gps-state'+(warn?' warn':'');p.innerHTML=text||''}
function pinned(){if(f.lat.value!==''&&f.lng.value!==''&&noPin(Number(f.lat.value),Number(f.lng.value)))showPin('ไม่มีสัญญาณ ส่งแบบไม่มีพิกัดได้');else if(f.lat.value!==''&&f.lng.value!=='')showPin('✓ ปักหมุดแล้ว '+esc(Number(f.lat.value).toFixed(5)+', '+Number(f.lng.value).toFixed(5))+' · <a target="_blank" rel="noopener" href="'+mapUrl(f.lat.value+','+f.lng.value)+'">ดูบนแผนที่</a>');else showPin('')}
f.addEventListener('input',e=>{if(e.target.name)setErr(e.target.name==='lng'?'lat':e.target.name,'');if(e.target.name==='lat'||e.target.name==='lng')pinned();stepState()});
f.addEventListener('change',stepState);
f.photo.addEventListener('change',()=>{const file=f.photo.files[0],img=$('#preview');setErr('photo','');if(img.src)URL.revokeObjectURL(img.src);if(file){img.src=URL.createObjectURL(file);img.hidden=false}else{img.removeAttribute('src');img.hidden=true}$('#drop .empty').hidden=!!file;$('#drop .change').hidden=!file});
$('#gps').onclick=()=>{
 const b=$('#gps');if(!navigator.geolocation){showPin('เครื่องนี้อ่านตำแหน่งไม่ได้ กรุณากรอกพิกัดเอง',true);$('#manual').open=true;return}
 b.disabled=true;b.textContent='กำลังหาตำแหน่ง…';
 navigator.geolocation.getCurrentPosition(p=>{f.lat.value=p.coords.latitude;f.lng.value=p.coords.longitude;setErr('lat','');pinned();const acc=Math.round(p.coords.accuracy||0);if(acc)$('#gpsState').append(' (แม่นยำ ±'+acc+' ม.)');b.disabled=false;b.textContent='📍 ปักหมุดใหม่';stepState()},
  ()=>{showPin('อ่านตำแหน่งไม่ได้ กรุณาอนุญาตให้ LINE ใช้ตำแหน่ง แล้วกดอีกครั้ง ถ้าไม่มีสัญญาณให้ใส่ 0 ทั้งสองช่อง',true);$('#manual').open=true;b.disabled=false;b.textContent='📍 ปักหมุดตำแหน่งปัจจุบัน'},{enableHighAccuracy:true,timeout:15000})
};
function resetForm(){f.reset();$('#preview').hidden=true;$('#preview').removeAttribute('src');$('#drop .empty').hidden=false;$('#drop .change').hidden=true;showPin('');$('#gps').textContent='📍 ปักหมุดตำแหน่งปัจจุบัน';$('#manual').open=false;f.querySelectorAll('.err').forEach(e=>e.textContent='');f.querySelectorAll('.bad').forEach(e=>e.classList.remove('bad'));stepState()}
async function resize(file){const bitmap=await createImageBitmap(file);let scale=Math.min(1,1280/Math.max(bitmap.width,bitmap.height));const c=document.createElement('canvas');c.width=Math.max(1,Math.round(bitmap.width*scale));c.height=Math.max(1,Math.round(bitmap.height*scale));c.getContext('2d').drawImage(bitmap,0,0,c.width,c.height);bitmap.close();return c.toDataURL('image/jpeg',.8).split(',')[1]}

$('#query').oninput=()=>{if(mode==='settings'||mode==='team')filterRows();else if(rows)renderList()};if($('#settings'))$('#settings').onclick=()=>page('settings');if($('#teamBtn'))$('#teamBtn').onclick=()=>page('team');$('#refresh').onclick=()=>{if(!user)return location.reload();pumpReviews();if(['today','all'].includes(mode)){dropKept();if(allRows)renderList();refreshList();loadGoal()}else page(mode)};$('#newBtn').onclick=()=>page('new');$('#today').onclick=()=>page('today');$('#all').onclick=()=>page('all');

/* คิวส่งงานออฟไลน์ (IndexedDB) ใช้ชื่อฐานข้อมูลเดิม งานที่ค้างในเครื่องจะส่งต่อได้ */
const storageKey='pbd-demo:'+new URL('.',location.href).pathname+':'+CONFIG.liffId;
let owner='',onlineSession=false,busy=false,syncNote='',dbPromise;
function database(){
 if(!dbPromise)dbPromise=new Promise((resolve,reject)=>{
  const req=indexedDB.open(storageKey,1);
  req.onupgradeneeded=()=>req.result.createObjectStore('outbox',{keyPath:'id'});
  req.onsuccess=()=>resolve(req.result);req.onerror=()=>reject(req.error)
 });return dbPromise
}
async function stored(method,value){
 const db=await database();
 return new Promise((resolve,reject)=>{
  const tx=db.transaction('outbox',method==='getAll'?'readonly':'readwrite');
  const store=tx.objectStore('outbox'),req=method==='getAll'?store.getAll():store[method](value);
  tx.oncomplete=()=>resolve(req.result);tx.onabort=()=>reject(tx.error||Error('บันทึกในเครื่องไม่สำเร็จ'));
 })
}
async function pending(){return (await stored('getAll')).filter(x=>x.owner===owner).sort((a,b)=>a.capturedAt-b.capturedAt)}
async function displayQueue(){
 const jobs=await pending(),box=$('#outbox');box.replaceChildren();
 if(!jobs.length&&!syncNote)return;
 const title=document.createElement('b');title.textContent=jobs.length?'⏳ รอส่ง '+jobs.length+' รายการ ระบบจะส่งให้เองเมื่อมีอินเทอร์เน็ต':syncNote;box.append(title);
 for(const j of jobs){const line=document.createElement('div');line.textContent=j.name+' · '+j.product+' · '+new Date(j.capturedAt).toLocaleString('th-TH');box.append(line)}
 if(jobs.length&&syncNote){const note=document.createElement('div');note.textContent=syncNote;box.append(note)}
}
async function flush(){
 if(!owner||busy||!navigator.onLine)return;
 busy=true;let sent=0,dups=0;
 try{
  const jobs=await pending();if(!jobs.length)return;
  if(!onlineSession){await authenticate();if(!onlineSession)return}
  for(const job of jobs){
   if(job.owner!==owner)continue;
   try{const ack=await api('submit',job);
    const dup=!!(ack&&ack.dup);if((dup?ack.id:ack)!==job.id)throw Error('ยังไม่ได้รับการยืนยันจากเซิร์ฟเวอร์');
    await stored('delete',job.id);if(dup)dups++;else sent++;syncNote=''
   }catch(e){syncNote='ส่งไม่สำเร็จ จะลองใหม่อัตโนมัติ · '+e.message;if(/LINE|บัญชี/.test(e.message))onlineSession=false}
  }
  if(dups)toast('รูปนี้ของลูกค้าคนนี้ส่งไปแล้ว ระบบไม่บันทึกซ้ำ');
  if(sent){if(!dups)toast('ส่งสาธิตสำเร็จ '+sent+' รายการ');if(['all','today'].includes(mode))await page(mode)}
 }catch(e){syncNote=e.message}finally{busy=false;await displayQueue().catch(showError)}
}
async function authenticate(){
 if(!window.liff){await new Promise((ok,no)=>{const script=document.createElement('script');script.src='https://static.line-scdn.net/liff/edge/2/sdk.js';script.onload=ok;script.onerror=()=>no(Error('โหลด LINE ไม่สำเร็จ'));document.head.append(script)})}
 await liff.init({liffId:CONFIG.liffId,withLoginOnExternalBrowser:true});
 if(!liff.isLoggedIn()){liff.login();return}
 const data=await api('init');if(!data.owner)throw Error('กรุณาอัปเดต Code.gs และ Deploy เวอร์ชันใหม่');
 applyProfile(data);onlineSession=true;localStorage.setItem(storageKey,JSON.stringify(data))
}
function applyProfile(data){
 if(admin&&data.user[2]==='sales')throw Error('หน้านี้สำหรับผู้ตรวจ');
 if(owner&&owner!==data.owner){resetForm();id=crypto.randomUUID();$('#outbox').replaceChildren()}
 if(owner!==data.owner){allRows=null;photoData.clear();reviewErrors=[];kept.clear()}
 const changed=owner!==data.owner;owner=data.owner;user=data.user;if(changed)loadReviews();$('#staff').textContent=user[0];$('#team').textContent=user[4]||'—';$('#who').textContent=user[0]+' · สาขา '+(user[3]||user[1]);
 f.product.replaceChildren();for(const p of ['',...data.products])f.product.add(new Option(p||'เลือกสินค้า',p));
 $('#app').hidden=false;$('#newBtn').hidden=admin;
 if($('#settings'))$('#settings').hidden=!(admin&&user[2]==='admin');
 if($('#teamBtn'))$('#teamBtn').hidden=!(admin&&(user[2]==='admin'||user[2]==='lead'))
}
f.onsubmit=async e=>{
 e.preventDefault();
 const bad=validate();f.querySelectorAll('.err').forEach(x=>x.textContent='');f.querySelectorAll('.bad').forEach(x=>x.classList.remove('bad'));
 if(bad.length){for(const [n,t] of bad)setErr(n,t);const first=bad[0][0]==='photo'?$('#drop'):f[bad[0][0]];first.scrollIntoView({behavior:'smooth',block:'center'});if(first.focus&&bad[0][0]!=='photo'&&bad[0][0]!=='lat')first.focus({preventScroll:true});toast('ยังกรอกไม่ครบ '+bad.length+' จุด');return}
 const btn=f.querySelector('.primary');btn.disabled=true;btn.textContent='กำลังบันทึก…';
 try{
 const job={v:2,id,owner,capturedAt:Date.now(),name:f.customer.value.trim(),phone:cleanPhone(),product:f.product.value,loc:[Number(f.lat.value),Number(f.lng.value)],photo:await resize(f.photo.files[0])};
 await stored('put',job);id=crypto.randomUUID();resetForm();syncNote='';msg('');window.scrollTo(0,0);
 toast(navigator.onLine?'บันทึกแล้ว กำลังส่ง…':'บันทึกในเครื่องแล้ว จะส่งเมื่อมีอินเทอร์เน็ต');await displayQueue();await flush()
 }catch(e){msg('บันทึกรายการไม่สำเร็จ · '+e.message,'error')}finally{btn.disabled=false;btn.textContent='ส่งรายการสาธิต'}
};
(async()=>{
 try{
 if(!CONFIG.api||!CONFIG.liffId)throw Error('กรุณาตั้งค่า config.js');
 if(navigator.onLine){
  try{await authenticate()}catch(err){if(navigator.onLine&&!(err instanceof TypeError))throw err}
 }
 if(!onlineSession){const saved=JSON.parse(localStorage.getItem(storageKey)||'null');if(!saved||!saved.owner||admin)throw Error('กรุณาเปิดแอปและเข้าสู่ระบบขณะออนไลน์ก่อน');applyProfile(saved)}
 await page(onlineSession?'all':'new');reviewBar();pumpReviews();await displayQueue();await flush()
 }catch(e){showError(e)}
})();
const syncAll=()=>{flush();pumpReviews()};
window.addEventListener('online',syncAll);window.addEventListener('offline',reviewBar);document.addEventListener('visibilitychange',()=>{if(document.hidden){releaseHolds(true);pumpReviews()}else syncAll()});setInterval(syncAll,30000);
if('serviceWorker' in navigator)navigator.serviceWorker.register('./sw.js').catch(()=>{});
