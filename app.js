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

/* ผลตรวจ: คอลัมน์ในแถวที่ Apps Script ส่งมา */
const checks=[{name:'หัวหน้าทีม',col:11,note:12,by:10},{name:'บัญชี',col:14,note:15,by:13},{name:'AI',col:16,note:17}];
const verdictClass=v=>v==='ผ่าน'?'c-pass':v==='ไม่ผ่าน'?'c-fail':'';
const icon=v=>v==='ผ่าน'?'✓':v==='ไม่ผ่าน'?'✕':'⏳';
function overall(r){const v=checks.map(c=>r[c.col]);if(v.includes('ไม่ผ่าน'))return 'fail';if(v.every(x=>x==='ผ่าน'))return 'pass';return 'wait'}
const overallText={pass:'ผ่านครบ',fail:'ไม่ผ่าน',wait:'รอตรวจ'};
const reviewColOf=r=>r.length>18?Number(r[18])||0:(user[2]==='admin'?14:user[2]==='lead'&&r[3]===user[1]?11:0);
const myTurn=r=>{if(!user||user[2]==='sales')return 0;const c=reviewColOf(r);return c&&r[c]==='รอตรวจ'?c:0};
const roleName=c=>c===14?'บัญชี':'หัวหน้าทีม';
const months=['ม.ค.','ก.พ.','มี.ค.','เม.ย.','พ.ค.','มิ.ย.','ก.ค.','ส.ค.','ก.ย.','ต.ค.','พ.ย.','ธ.ค.'];
const bkkDay=d=>new Intl.DateTimeFormat('sv-SE',{timeZone:'Asia/Bangkok'}).format(d);
function dayLabel(iso){const t=bkkDay(new Date()),y=bkkDay(new Date(Date.now()-864e5)),[Y,M,D]=String(iso).split('-');const plain=D?Number(D)+' '+months[Number(M)-1]+' '+Y:iso;return iso===t?'วันนี้ · '+plain:iso===y?'เมื่อวาน · '+plain:plain}
const mapUrl=loc=>'https://maps.google.com/?q='+encodeURIComponent(loc);

const titles={today:'สาธิตวันนี้',all:'สาธิตรวม',new:'ส่งสาธิต',news:'ประชาสัมพันธ์'};
async function page(m){
 const gen=++generation;if(m!==mode){$('#query').value='';chip='all'}mode=m;document.body.dataset.page=m;$('#bottomNav').hidden=false;
 $('#pageTitle').textContent=titles[m];
 for(const [k,b] of Object.entries({new:'newBtn',today:'today',all:'all',news:'news'}))$('#'+b).classList.toggle('active',m===k);
 const listPage=m==='today'||m==='all';$('#filter').hidden=!listPage;$('#chips').hidden=true;
 f.hidden=m!=='new';const list=$('#list');list.replaceChildren();msg('');window.scrollTo(0,0);
 if(m==='new')return;
 if(m==='news'){msg('กำลังโหลดประกาศ…','loading');try{const news=await api('news');if(gen!==generation)return;msg(news.length?'':'ยังไม่มีประกาศ');for(const [title,body] of news){const a=document.createElement('article');a.className='news';a.innerHTML='<h2>'+esc(title)+'</h2><p>'+esc(body)+'</p>';list.append(a)}}catch(e){if(gen===generation)showError(e)}return}
 msg('กำลังโหลดรายการ…','loading');
 try{let data=await api('list');if(gen!==generation)return;
  const today=bkkDay(new Date());if(m==='today')data=data.filter(r=>r[0]===today);
  rows=data;msg('');renderList()
 }catch(e){if(gen===generation)showError(e)}
}
const observer=new IntersectionObserver(entries=>entries.forEach(async entry=>{if(!entry.isIntersecting)return;const img=entry.target;observer.unobserve(img);try{img.src='data:image/jpeg;base64,'+await api('photo',{id:img.dataset.id})}catch{img.alt='โหลดภาพไม่สำเร็จ'}}),{rootMargin:'200px'});
function renderChips(){
 const box=$('#chips'),count={all:rows.length,mine:0,wait:0,pass:0,fail:0};
 for(const r of rows){count[overall(r)]++;if(myTurn(r))count.mine++}
 const list=[['all','ทั้งหมด'],['wait','รอตรวจ'],['pass','ผ่านครบ'],['fail','ไม่ผ่าน']];
 if(user&&user[2]!=='sales')list.unshift(['mine','รอฉันตรวจ']);
 if(!list.some(([k])=>k===chip))chip='all';
 box.innerHTML=list.map(([k,t])=>'<button type="button" data-k="'+k+'" class="'+(k==='mine'?'mine ':'')+(k===chip?'active':'')+'" aria-pressed="'+(k===chip)+'">'+t+'<b>'+count[k]+'</b></button>').join('');
 box.hidden=!rows.length;
 box.querySelectorAll('button').forEach(b=>b.onclick=()=>{chip=b.dataset.k;renderList()});
}
function renderList(){
 renderChips();const list=$('#list');list.replaceChildren();
 const q=$('#query').value.trim().toLowerCase();
 const shown=rows.filter(r=>(chip==='all'||(chip==='mine'?myTurn(r):overall(r)===chip))&&(!q||[r[5],r[6],r[7],r[4]].join(' ').toLowerCase().includes(q)));
 if(!rows.length){const s=$('#status');msg(mode==='today'?'ยังไม่มีรายการสาธิตวันนี้':'ยังไม่มีรายการสาธิต','empty');if(!admin){const b=document.createElement('button');b.type='button';b.textContent='＋ ส่งสาธิต';b.onclick=()=>page('new');s.append(b)}return}
 msg(shown.length?'':'ไม่พบรายการที่ตรงกับการค้นหา','empty');
 const groups=new Map(),seesStaff=user&&user[2]!=='sales';
 for(const r of shown){
  let g=groups.get(r[0]);if(!g){g=document.createElement('section');g.innerHTML='<h2><span>'+esc(dayLabel(r[0]))+'</span><small></small></h2>';list.append(g);groups.set(r[0],g)}
  const s=overall(r),card=document.createElement('article');card.className='record s-'+s;
  card.innerHTML='<button type="button" class="entry"><img alt="ภาพสาธิต"><span class="info"><strong>'+esc(r[5])+'</strong><span class="prod">'+esc(r[7])+'</span><span class="meta">'+esc(String(r[1]||'').slice(0,5))+' · '+esc(r[6])+(seesStaff?'<br>โดย '+esc(r[4])+' ('+esc(r[3])+')':'')+'</span></span><span class="tag t-'+s+'">'+overallText[s]+'</span></button>'
   +'<div class="checks">'+checks.map(c=>'<span class="ck '+verdictClass(r[c.col])+'">'+icon(r[c.col])+' '+c.name+'</span>').join('')+'</div>'
   +'<div class="acts"><a href="tel:'+encodeURIComponent(r[6])+'">☎ โทร</a><a target="_blank" rel="noopener" href="'+mapUrl(r[9])+'">📍 แผนที่</a></div>';
  const img=card.querySelector('img');img.dataset.id=r[2];observer.observe(img);card.querySelector('.entry').onclick=()=>detail(r,img);
  const c=myTurn(r);if(c&&admin){const box=document.createElement('div');box.className='qr-card';box.innerHTML='<p class="qr-who">ตรวจในฐานะ'+roleName(c)+' · แตะ 2 ครั้งเพื่อยืนยัน</p>';const m=document.createElement('p');m.className='qr-msg';box.append(quickButtons((res,btns)=>sendReview(r,res,'',btns,m),{confirm:true}),m);card.append(box)}
  g.append(card)
 }
 for(const g of groups.values())g.querySelector('small').textContent=g.querySelectorAll('.record').length+' รายการ'
}
function detail(r,img){
 const box=$('#body'),s=overall(r);
 box.innerHTML='<img class="hero" alt="ภาพสาธิต"><div class="d-title"><h2>'+esc(r[5])+'</h2><span class="tag t-'+s+'">'+overallText[s]+'</span></div>'
  +'<dl class="facts"><div><dt>สินค้า</dt><dd>'+esc(r[7])+'</dd></div><div><dt>เบอร์โทร</dt><dd><a href="tel:'+encodeURIComponent(r[6])+'">'+esc(r[6])+'</a></dd></div><div><dt>พนักงาน</dt><dd>'+esc(r[4])+' · '+esc(r[3])+'</dd></div><div><dt>วันเวลา</dt><dd>'+esc(dayLabel(r[0]))+' '+esc(String(r[1]||'').slice(0,5))+'</dd></div><div><dt>พิกัด</dt><dd><a target="_blank" rel="noopener" href="'+mapUrl(r[9])+'">เปิดแผนที่</a> <span class="hint">'+esc(r[9])+'</span></dd></div></dl>'
  +'<h3>ผลการตรวจ</h3>'+checks.map(c=>'<div class="verdict '+verdictClass(r[c.col])+'"><div class="vh2"><span>'+c.name+'</span><span>'+icon(r[c.col])+' '+esc(r[c.col]||'รอตรวจ')+'</span></div>'+(r[c.note]?'<p>'+esc(r[c.note])+'</p>':'')+(c.by&&r[c.by]?'<small>'+esc(r[c.by])+'</small>':'')+'</div>').join('');
 const photo=box.querySelector('img');if(img&&img.getAttribute('src'))photo.src=img.src;else api('photo',{id:r[2]}).then(v=>photo.src='data:image/jpeg;base64,'+v).catch(()=>photo.alt='โหลดภาพไม่สำเร็จ');
 const c=myTurn(r);
 if(c){const panel=document.createElement('div');panel.className='qr-panel';panel.innerHTML='<p class="qr-who">ตรวจในฐานะ'+roleName(c)+'</p><textarea maxlength="1500" placeholder="ความเห็น (ไม่บังคับ)" aria-label="ความเห็น"></textarea>';const note=panel.querySelector('textarea'),m=document.createElement('p');m.className='qr-msg';panel.append(quickButtons((res,btns)=>sendReview(r,res,note.value.trim(),btns,m)),m);box.append(panel)}
 $('#detail').showModal();$('#detail').scrollTop=0
}
function quickButtons(onPick,{confirm}={}){
 const wrap=document.createElement('div');wrap.className='qr';
 wrap.innerHTML='<button type="button" class="pass">✓ ผ่าน</button><button type="button" class="fail">✕ ไม่ผ่าน</button>';
 const btns=[...wrap.querySelectorAll('button')],label=b=>b.classList.contains('pass')?'✓ ผ่าน':'✕ ไม่ผ่าน';let timer;
 btns.forEach(b=>b.onclick=e=>{e.stopPropagation();const result=b.classList.contains('pass')?'ผ่าน':'ไม่ผ่าน';
  if(confirm&&!b.classList.contains('confirm')){btns.forEach(x=>{x.classList.remove('confirm');x.textContent=label(x)});b.classList.add('confirm');b.textContent='แตะอีกครั้งเพื่อยืนยัน';clearTimeout(timer);timer=setTimeout(()=>{b.classList.remove('confirm');b.textContent=label(b)},3000);return}
  clearTimeout(timer);onPick(result,btns)});
 return wrap
}
async function sendReview(r,result,note,buttons,msgEl){
 buttons.forEach(b=>b.disabled=true);
 try{await api('review',{id:r[2],result,note:note||''});const d=$('#detail');if(d.open)d.close();toast('บันทึกผล "'+result+'" แล้ว');await page(mode)}
 catch(err){msgEl.textContent=err.message;buttons.forEach(b=>b.disabled=false)}
}
$('#close').onclick=()=>$('#detail').close();
$('#detail').addEventListener('click',e=>{if(e.target===$('#detail'))$('#detail').close()});

/* ฟอร์มส่งสาธิต: ตรวจทีละช่องและบอกสิ่งที่ต้องแก้ใต้ช่องนั้น */
function setErr(name,text){const e=f.querySelector('.err[data-for="'+name+'"]');if(e)e.textContent=text||'';const holder=name==='photo'?$('#drop'):f[name]&&f[name].closest('label');if(holder)holder.classList.toggle('bad',!!text)}
function cleanPhone(){return f.phone.value.replace(/[\s-]/g,'')}
function validate(){
 const out=[];
 const name=f.customer.value.trim();if(!name)out.push(['customer','กรุณาใส่ชื่อลูกค้า']);
 const phone=cleanPhone();if(!phone)out.push(['phone','กรุณาใส่เบอร์โทรลูกค้า']);else if(!/^0[0-9]{8,9}$/.test(phone))out.push(['phone','เบอร์โทรต้องเป็นตัวเลข 9–10 หลัก ขึ้นต้นด้วย 0']);
 if(!f.product.value)out.push(['product','กรุณาเลือกสินค้าที่สาธิต']);
 if(!f.photo.files[0])out.push(['photo','กรุณาแนบภาพสาธิต']);
 const lat=f.lat.value,lng=f.lng.value;
 if(lat===''||lng==='')out.push(['lat','กรุณาปักหมุดตำแหน่งบ้านลูกค้า']);else if(!(Math.abs(lat)<=90&&Math.abs(lng)<=180))out.push(['lat','พิกัดไม่ถูกต้อง ตรวจละติจูดและลองจิจูดอีกครั้ง']);
 return out
}
function stepState(){
 const done={customer:f.customer.value.trim()&&/^0[0-9]{8,9}$/.test(cleanPhone()),product:!!f.product.value,photo:!!f.photo.files[0],loc:f.lat.value!==''&&f.lng.value!==''};
 for(const s of f.querySelectorAll('.step'))s.classList.toggle('done',!!done[s.dataset.step])
}
function showPin(text,warn){const p=$('#gpsState');p.hidden=!text;p.className='gps-state'+(warn?' warn':'');p.innerHTML=text||''}
function pinned(){if(f.lat.value!==''&&f.lng.value!=='')showPin('✓ ปักหมุดแล้ว '+esc(Number(f.lat.value).toFixed(5)+', '+Number(f.lng.value).toFixed(5))+' · <a target="_blank" rel="noopener" href="'+mapUrl(f.lat.value+','+f.lng.value)+'">ดูบนแผนที่</a>');else showPin('')}
f.addEventListener('input',e=>{if(e.target.name)setErr(e.target.name==='lng'?'lat':e.target.name,'');if(e.target.name==='lat'||e.target.name==='lng')pinned();stepState()});
f.addEventListener('change',stepState);
f.photo.addEventListener('change',()=>{const file=f.photo.files[0],img=$('#preview');setErr('photo','');if(img.src)URL.revokeObjectURL(img.src);if(file){img.src=URL.createObjectURL(file);img.hidden=false}else{img.removeAttribute('src');img.hidden=true}$('#drop .empty').hidden=!!file;$('#drop .change').hidden=!file});
$('#gps').onclick=()=>{
 const b=$('#gps');if(!navigator.geolocation){showPin('เครื่องนี้อ่านตำแหน่งไม่ได้ กรุณากรอกพิกัดเอง',true);$('#manual').open=true;return}
 b.disabled=true;b.textContent='กำลังหาตำแหน่ง…';
 navigator.geolocation.getCurrentPosition(p=>{f.lat.value=p.coords.latitude;f.lng.value=p.coords.longitude;setErr('lat','');pinned();const acc=Math.round(p.coords.accuracy||0);if(acc)$('#gpsState').append(' (แม่นยำ ±'+acc+' ม.)');b.disabled=false;b.textContent='📍 ปักหมุดใหม่';stepState()},
  ()=>{showPin('อ่านตำแหน่งไม่ได้ กรุณาอนุญาตให้ LINE ใช้ตำแหน่ง แล้วกดอีกครั้ง หรือกรอกพิกัดเอง',true);$('#manual').open=true;b.disabled=false;b.textContent='📍 ปักหมุดตำแหน่งปัจจุบัน'},{enableHighAccuracy:true,timeout:15000})
};
function resetForm(){f.reset();$('#preview').hidden=true;$('#preview').removeAttribute('src');$('#drop .empty').hidden=false;$('#drop .change').hidden=true;showPin('');$('#gps').textContent='📍 ปักหมุดตำแหน่งปัจจุบัน';$('#manual').open=false;f.querySelectorAll('.err').forEach(e=>e.textContent='');f.querySelectorAll('.bad').forEach(e=>e.classList.remove('bad'));stepState()}
async function resize(file){const bitmap=await createImageBitmap(file);let scale=Math.min(1,1280/Math.max(bitmap.width,bitmap.height));const c=document.createElement('canvas');c.width=Math.max(1,Math.round(bitmap.width*scale));c.height=Math.max(1,Math.round(bitmap.height*scale));c.getContext('2d').drawImage(bitmap,0,0,c.width,c.height);bitmap.close();return c.toDataURL('image/jpeg',.8).split(',')[1]}

$('#query').oninput=()=>{if(rows)renderList()};$('#news').onclick=()=>page('news');$('#refresh').onclick=()=>{if(user)page(mode);else location.reload()};$('#newBtn').onclick=()=>page('new');$('#today').onclick=()=>page('today');$('#all').onclick=()=>page('all');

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
 busy=true;let sent=0;
 try{
  const jobs=await pending();if(!jobs.length)return;
  if(!onlineSession){await authenticate();if(!onlineSession)return}
  for(const job of jobs){
   if(job.owner!==owner)continue;
   try{const ack=await api('submit',job);
    if(ack!==job.id)throw Error('ยังไม่ได้รับการยืนยันจากเซิร์ฟเวอร์');
    await stored('delete',job.id);sent++;syncNote=''
   }catch(e){syncNote='ส่งไม่สำเร็จ จะลองใหม่อัตโนมัติ · '+e.message;if(/LINE|บัญชี/.test(e.message))onlineSession=false}
  }
  if(sent){toast('ส่งสาธิตสำเร็จ '+sent+' รายการ');if(['all','today'].includes(mode))await page(mode)}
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
 owner=data.owner;user=data.user;$('#staff').textContent=user[0];$('#team').textContent=user[4]||'—';$('#who').textContent=user[0]+' · สาขา '+(user[3]||user[1]);
 f.product.replaceChildren();for(const p of ['',...data.products])f.product.add(new Option(p||'เลือกสินค้า',p));
 $('#app').hidden=false;$('#newBtn').hidden=admin
}
f.onsubmit=async e=>{
 e.preventDefault();
 const bad=validate();f.querySelectorAll('.err').forEach(x=>x.textContent='');f.querySelectorAll('.bad').forEach(x=>x.classList.remove('bad'));
 if(bad.length){for(const [n,t] of bad)setErr(n,t);const first=bad[0][0]==='photo'?$('#drop'):f[bad[0][0]];first.scrollIntoView({behavior:'smooth',block:'center'});if(first.focus&&bad[0][0]!=='photo'&&bad[0][0]!=='lat')first.focus({preventScroll:true});toast('ยังกรอกไม่ครบ '+bad.length+' จุด');return}
 const btn=f.querySelector('.primary');btn.disabled=true;btn.textContent='กำลังบันทึก…';
 try{
 const job={id,owner,capturedAt:Date.now(),name:f.customer.value.trim(),phone:cleanPhone(),product:f.product.value,loc:[Number(f.lat.value),Number(f.lng.value)],photo:await resize(f.photo.files[0])};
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
 await page(onlineSession?'all':'new');await displayQueue();await flush()
 }catch(e){showError(e)}
})();
window.addEventListener('online',flush);document.addEventListener('visibilitychange',()=>{if(!document.hidden)flush()});setInterval(flush,30000);
if('serviceWorker' in navigator)navigator.serviceWorker.register('./sw.js').catch(()=>{});
