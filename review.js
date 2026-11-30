/* PBD DEMO · ปุ่มตรวจด่วน (Quick review) สำหรับหัวหน้าทีมและบัญชี
   โหลดไฟล์นี้ต่อจาก app.js:  <script src="review.js"></script>  */
(()=>{
const rowsById=new Map();
const style=document.createElement('style');
style.textContent=`
[hidden]{display:none!important}
.qr-install{border:0;border-radius:999px;padding:6px 12px;background:#fff;color:#681e22;font:inherit;font-weight:700;font-size:13px;cursor:pointer}
.qr{display:flex;gap:8px;margin-top:8px;flex-wrap:wrap}
.qr button{flex:1;min-width:96px;border:0;border-radius:999px;padding:10px 14px;font:inherit;font-weight:700;font-size:15px;color:#fff;cursor:pointer;transition:transform .08s,filter .15s}
.qr button:active{transform:scale(.97)}
.qr button:disabled{opacity:.55;cursor:default}
.qr .pass{background:#1f9d55}.qr .fail{background:#c62828}
.qr .confirm{filter:brightness(.85);box-shadow:0 0 0 3px rgba(0,0,0,.12) inset}
.qr-card{padding:0 12px 12px}
.qr-card .qr{margin-top:0}
.qr-card .qr button{padding:7px 10px;font-size:13px}
.qr-who{font-size:12px;opacity:.7;margin:0 0 6px}
.qr-panel{margin-top:12px;padding:14px;border-radius:14px;background:#fff;box-shadow:0 1px 6px rgba(0,0,0,.08)}
.qr-panel textarea{width:100%;box-sizing:border-box;min-height:64px;border:1px solid #ddd;border-radius:10px;padding:8px;font:inherit}
.qr-msg{margin:6px 0 0;font-size:13px;color:#c62828}`;
document.head.append(style);

/* ปุ่ม "ติดตั้งแอป" (PWA) แสดงเมื่อเบราว์เซอร์อนุญาตให้ติดตั้ง */
let installEvt=null;
window.addEventListener('beforeinstallprompt',e=>{
  e.preventDefault();installEvt=e;
  if(document.querySelector('.qr-install'))return;
  const b=document.createElement('button');b.type='button';b.className='qr-install';b.textContent='⤓ ติดตั้งแอป';
  b.onclick=async()=>{if(!installEvt)return;installEvt.prompt();await installEvt.userChoice.catch(()=>{});installEvt=null;b.remove()};
  const bar=document.querySelector('#refresh');if(bar)bar.before(b);
});
window.addEventListener('appinstalled',()=>{const b=document.querySelector('.qr-install');if(b)b.remove()});

const reviewColOf=r=>r.length>18?Number(r[18])||0:(user[2]==='admin'?14:user[2]==='lead'&&r[3]===user[1]?11:0);
const canQuick=r=>{const c=reviewColOf(r);return c&&r[c]==='รอตรวจ'?c:0};
const roleName=c=>c===14?'บัญชี':'หัวหน้าทีม';

async function send(r,result,note,buttons,msgEl){
  buttons.forEach(b=>b.disabled=true);
  try{
    await api('review',{id:r[2],result,note:note||''});
    const d=document.querySelector('#detail');if(d&&d.open)d.close();
    await page(mode);
  }catch(err){
    if(msgEl)msgEl.textContent=err.message;else msg(err.message);
    buttons.forEach(b=>b.disabled=false);
  }
}
function quickButtons(onPick,{confirm}={}){
  const wrap=document.createElement('div');wrap.className='qr';
  wrap.innerHTML='<button type="button" class="pass">✓ ผ่าน</button><button type="button" class="fail">✕ ไม่ผ่าน</button>';
  const btns=[...wrap.querySelectorAll('button')];
  btns.forEach(b=>{
    const label=b.textContent,result=b.classList.contains('pass')?'ผ่าน':'ไม่ผ่าน';let timer;
    b.onclick=e=>{
      e.stopPropagation();
      if(confirm&&!b.classList.contains('confirm')){
        btns.forEach(x=>{x.classList.remove('confirm');x.textContent=x.classList.contains('pass')?'✓ ผ่าน':'✕ ไม่ผ่าน'});
        b.classList.add('confirm');b.textContent='แตะอีกครั้งเพื่อยืนยัน';
        clearTimeout(timer);timer=setTimeout(()=>{b.classList.remove('confirm');b.textContent=label},3000);
        return;
      }
      clearTimeout(timer);onPick(result,btns);
    };
  });
  return wrap;
}

/* เก็บข้อมูลรายการจาก api('list') เพื่อใช้วางปุ่มบนการ์ด */
const baseApi=api;
api=async(op,data)=>{const out=await baseApi(op,data);if(op==='list'&&Array.isArray(out))for(const r of out)rowsById.set(r[2],r);return out};

/* ปุ่มด่วนบนการ์ดในรายการ (แตะ 2 ครั้งเพื่อยืนยัน) */
const basePage=page;
page=async m=>{
  await basePage(m);
  if(!user||user[2]==='sales')return;
  for(const img of document.querySelectorAll('#list .record img[data-id]')){
    const card=img.closest('.record'),r=rowsById.get(img.dataset.id);
    if(!r||card.querySelector('.qr-card'))continue;
    const c=canQuick(r);if(!c)continue;
    const box=document.createElement('div');box.className='qr-card';
    box.append(quickButtons((result,btns)=>send(r,result,'',btns),{confirm:true}));
    box.querySelector('.qr').title='ตรวจในฐานะ'+roleName(c);
    card.append(box);
  }
};

/* หน้ารายละเอียด: แทนฟอร์มเลือกผลด้วยปุ่มด่วน + ช่องความเห็น */
const baseDetail=detail;
detail=(r,img)=>{
  baseDetail(r,img);
  const body=document.querySelector('#body');
  body.querySelectorAll('form').forEach(f=>f.remove());
  const c=canQuick(r);if(!c)return;
  const panel=document.createElement('div');panel.className='qr-panel';
  panel.innerHTML='<p class="qr-who">ตรวจในฐานะ'+roleName(c)+'</p><textarea maxlength="1500" placeholder="ความเห็น (ไม่บังคับ)"></textarea>';
  const note=panel.querySelector('textarea'),m=document.createElement('p');m.className='qr-msg';
  panel.append(quickButtons((result,btns)=>send(r,result,note.value.trim(),btns,m)),m);
  body.append(panel);
};
})();
