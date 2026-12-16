/* PBD DEMO · หน้าผู้ตรวจ (admin.html)
   ปุ่มตรวจด่วนย้ายไปอยู่ใน app.js แล้ว ไฟล์นี้เหลือปุ่ม "ติดตั้งแอป" (PWA) */
(()=>{
let installEvt=null;
window.addEventListener('beforeinstallprompt',e=>{
  e.preventDefault();installEvt=e;
  if(document.querySelector('.qr-install'))return;
  const b=document.createElement('button');b.type='button';b.className='qr-install';b.textContent='⤓ ติดตั้งแอป';
  b.onclick=async()=>{if(!installEvt)return;installEvt.prompt();await installEvt.userChoice.catch(()=>{});installEvt=null;b.remove()};
  const bar=document.querySelector('#refresh');if(bar)bar.before(b);
});
window.addEventListener('appinstalled',()=>{const b=document.querySelector('.qr-install');if(b)b.remove()});
})();
