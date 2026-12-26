import {initializeApp} from 'https://www.gstatic.com/firebasejs/10.12.2/firebase-app.js';
import {getAuth,onAuthStateChanged,GoogleAuthProvider,signInWithPopup,signInWithRedirect,getRedirectResult,signOut} from 'https://www.gstatic.com/firebasejs/10.12.2/firebase-auth.js';
import {getFirestore,initializeFirestore,persistentLocalCache,persistentMultipleTabManager,doc,collection,onSnapshot,setDoc,getDoc} from 'https://www.gstatic.com/firebasejs/10.12.2/firebase-firestore.js';
import {getDatabase,ref,onValue,remove} from 'https://www.gstatic.com/firebasejs/10.12.2/firebase-database.js';
import {firebaseConfig} from './config.js';

const $=i=>document.getElementById(i);
const esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const gate=$('fbGate'),gateBody=$('fbGateBody');
const show=html=>{gateBody.innerHTML=html;gate.hidden=false};
if(!firebaseConfig||!firebaseConfig.apiKey){show('<h2>還沒設定 Firebase</h2><p>這個網站還沒填 Firebase 設定。</p>');throw new Error('no config')}
const app=initializeApp(firebaseConfig);const auth=getAuth(app);let fs;try{fs=initializeFirestore(app,{localCache:persistentLocalCache({tabManager:persistentMultipleTabManager()})})}catch(_){fs=getFirestore(app)}const rdb=firebaseConfig.databaseURL?getDatabase(app):null;
const clean=v=>JSON.parse(JSON.stringify(v));
const snapC=s=>({docs:s.docs.map(d=>({id:d.id,data:()=>d.data()})),metadata:{fromCache:s.metadata.fromCache}});
const snapD=s=>({exists:s.exists(),data:()=>s.data(),metadata:{fromCache:s.metadata.fromCache}});
const adapter={
 collection:name=>({onSnapshot:(cb,err)=>onSnapshot(collection(fs,name),s=>cb(snapC(s)),err)}),
 doc:path=>({set:v=>setDoc(doc(fs,path),clean(v)),onSnapshot:(cb,err)=>onSnapshot(doc(fs,path),s=>cb(snapD(s)),err)})
};
function token(){let t=null;try{t=localStorage.getItem('ledgerToken')}catch(_){}if(!t){const a=new Uint8Array(24);crypto.getRandomValues(a);t=[...a].map(b=>b.toString(16).padStart(2,'0')).join('');try{localStorage.setItem('ledgerToken',t)}catch(_){}}return t}
function rulesFor(uid,tok){
 const f=`rules_version = '2';
service cloud.firestore {
  match /databases/{database}/documents {
    match /{document=**} {
      allow read, write: if request.auth != null && request.auth.uid == '${uid}';
    }
  }
}`;
 const r=JSON.stringify({rules:{'.read':false,'.write':false,inbox:{'.read':`auth != null && auth.uid === '${uid}'`,'$id':{'.write':`(auth != null && auth.uid === '${uid}') || (!data.exists() && newData.child('k').val() === '${tok}')`,'.validate':"!newData.exists() || (newData.hasChildren(['line','k']) && newData.child('line').isString() && newData.child('line').val().length < 4000)",line:{'.validate':true},k:{'.validate':true},'$other':{'.validate':false}}}}},null,2);
 return {f,r};
}
const copyBtn=(id,label)=>'<button class="btn gh sm" type="button" data-copy="'+id+'" style="background:var(--bg)">'+label+'</button>';
document.addEventListener('click',async ev=>{const b=ev.target.closest('[data-copy]');if(!b)return;const el=$(b.dataset.copy);try{await navigator.clipboard.writeText(el.value||el.textContent);b.textContent='已複製'}catch(_){el.select&&el.select()}});
let started=false;
const standalone=matchMedia('(display-mode: standalone)').matches||navigator.standalone===true;
async function login(redirect){
 const p=new GoogleAuthProvider();p.setCustomParameters({prompt:'select_account'});
 if(redirect){try{sessionStorage.setItem('ledgerRedirect','1')}catch(_){}await signInWithRedirect(auth,p);return}
 try{await signInWithPopup(auth,p)}
 catch(e){const c=e.code||'';if(c==='auth/popup-closed-by-user'||c==='auth/cancelled-popup-request'){show(loginHtml('登入視窗關掉了，再試一次就好。'));return}
  show(loginHtml('登入視窗沒有回來'+(standalone?'（從主畫面打開時偶爾會這樣）':'')+'。可以改用跳轉登入，或先用 Safari 打開網站登入。',true))}
}
const loginHtml=(msg,alt)=>'<h2>記帳</h2><p>用你的 Google 帳號登入。資料只存在你自己的 Firebase，只有這個帳號讀得到。</p>'+(msg?'<p class="msg">'+esc(msg)+'</p>':'')+'<button class="btn sig" id="fbLogin">用 Google 登入</button>'+(alt?'<button class="btn gh" id="fbLoginR" style="background:var(--tile)">改用跳轉登入</button>':'');
let redirErr='';const redirP=getRedirectResult(auth).catch(e=>{redirErr=e.code||e.message||'redirect';});
onAuthStateChanged(auth,async user=>{
 if(!user){window.ledgerWait=true;let back=false;try{back=sessionStorage.getItem('ledgerRedirect')==='1'}catch(_){}
  if(back){show('<p>登入中…</p>');await redirP;try{sessionStorage.removeItem('ledgerRedirect')}catch(_){}if(auth.currentUser)return}
  show(loginHtml(back||redirErr?'跳轉登入沒有成功'+(standalone?'，從主畫面打開的 App 有時會擋住。請先用 Safari 打開網站登入，或再按一次登入試試。':'，請再試一次。'):'',back||!!redirErr));return}
 let ok=true;try{await getDoc(doc(fs,'meta/cards'))}catch(e){ok=!/permission/i.test(e.code||e.message||'')}
 if(!ok){
  const tok=token();const {f,r}=rulesFor(user.uid,tok);
  show('<h2>最後一步：鎖上資料庫</h2><p>把下面兩段規則貼進 Firebase，資料就只有你這個帳號能讀寫，捷徑只能新增、不能讀。</p>'
   +'<ol><li>Firebase 主控台 → Firestore Database → 規則，全部換成第一段，按「發布」。</li><li>Realtime Database → 規則，全部換成第二段，按「發布」。</li><li>回來按「我貼好了」。</li></ol>'
   +'<p class="lab">Firestore 規則</p><textarea id="fbRF" class="json" readonly>'+esc(f)+'</textarea>'+copyBtn('fbRF','複製第一段')
   +'<p class="lab">Realtime Database 規則</p><textarea id="fbRR" class="json" readonly>'+esc(r)+'</textarea>'+copyBtn('fbRR','複製第二段')
   +'<p class="meta">規則裡的金鑰只存在這支手機和你的 Firebase，不要傳給別人。</p><div class="row"><button class="btn inv" id="fbRecheck">我貼好了</button><button class="btn gh sm" id="fbOut" style="background:var(--bg)">登出</button></div>');
  return;
 }
 gate.hidden=true;
 if(started)return;started=true;
 window.claude={use:async n=>n==='db'?adapter:null};window.ledgerWait=false;
 // keep the shortcut key in Firestore so other devices can show it
 let tok=null;try{const s=await getDoc(doc(fs,'meta/shortcut'));tok=s.exists()?s.data().token:null}catch(_){}
 if(!tok){try{tok=localStorage.getItem('ledgerToken')}catch(_){}if(tok)await setDoc(doc(fs,'meta/shortcut'),{token:tok,at:new Date().toISOString()})}
 renderCloud(user,tok);
 if(rdb)startInbox();
});
function renderCloud(user,tok){
 const box=$('cloudBox');if(!box)return;const url=(firebaseConfig.databaseURL||'').replace(/\/$/,'')+'/inbox.json';
 box.innerHTML='<p>登入中：'+esc(user.displayName||'你的 Google 帳號')+'</p>'
  +'<p class="lab">捷徑用的網址</p><textarea id="cbUrl" class="json" readonly>'+esc(url)+'</textarea>'+copyBtn('cbUrl','複製網址')
  +(tok?'<p class="lab">捷徑用的金鑰（k）</p><textarea id="cbTok" class="json" readonly>'+esc(tok)+'</textarea>'+copyBtn('cbTok','複製金鑰')+'<p class="meta">金鑰只能新增紀錄，不能讀也不能刪。還是不要把捷徑分享給別人。</p>':'<p class="meta">這台裝置沒有金鑰，請在當初設定規則的那支手機打開這頁。</p>')
  +'<p class="lab">匯入備份或紀錄檔</p><label class="btn inv sm" for="cbFile">選檔案</label><input type="file" id="cbFile" accept=".json,application/json" hidden><div id="cbOut" class="msg"></div>'
  +'<div class="row"><button class="btn gh sm" id="fbOut" style="background:var(--bg)">登出</button></div>';
 $('cbFile').onchange=async ev=>{const f=ev.target.files[0];if(!f)return;const out=$('cbOut');
  try{const obj=JSON.parse(await f.text());const isAdd=obj.kind==='ledger-add';if(!confirm(isAdd?'要加入 '+((obj.accounts||[]).length?(obj.accounts||[]).length+' 個帳戶和 ':'')+Object.keys(obj.entries||{}).length+' 筆紀錄'+(obj.paid?'，並把帳單標成已繳':'')+'嗎？現在的資料不會被蓋掉。':'要把備份裡的 '+Object.keys(obj.docs||{}).length+' 份資料寫進來嗎？同名的會被蓋過。'))return;
   out.textContent='搬資料中…';const r=await window.ledgerApi.restore(obj);const c=r.check;
   out.textContent=isAdd?'加入 '+r.accounts+' 個帳戶、'+r.entries+' 筆紀錄'+(r.paid?'，'+r.paid+' 期帳單標成已繳':'')+(r.moved?'，'+r.moved+' 筆移到銀行入帳的那一期':'')+(r.dups&&r.dups.length?'。這幾筆已經有了，沒重加：'+r.dups.join('、'):'')+(r.miss&&r.miss.length?'。找不到這些帳戶：'+r.miss.join('、'):'')+(r.held&&r.held.length?'，所以先沒加：'+r.held.join('、'):'')+(r.skipped?'，'+r.skipped+' 個帳戶已經有了沒重加':'')+'。':'寫入 '+r.n+' 份。'+(c&&c.bad?(c.bad.length?'有數字對不上：'+c.bad.join('、'):'核對過了：筆數、總金額和各卡本期應繳都和備份一樣。'):'');
  }catch(e){out.textContent='搬資料失敗：'+(e.message||e)}finally{ev.target.value=''}};
}
document.addEventListener('click',ev=>{const t=ev.target;if(t.id==='fbLogin')login(false);if(t.id==='fbLoginR')login(true);if(t.id==='fbRecheck')location.reload();if(t.id==='fbOut')signOut(auth).then(()=>location.reload())});
let busy=false,pending=null;
function startInbox(){
 onValue(ref(rdb,'inbox'),async snap=>{pending=snap.val()||{};if(busy)return;busy=true;
  try{while(pending){const items=pending;pending=null;
   for(let i=0;i<300&&!window.ledgerApi?.isReady();i++)await new Promise(r=>setTimeout(r,100));
   const ids=Object.keys(items).filter(id=>items[id]);if(!ids.length)continue;
   const ln=id=>{const it=items[id];if(typeof it.line==='string')return it.line.replace(/\r?\n/g,' ');let r='';try{r=JSON.stringify(it)}catch(_){r=String(it)}return r.replace(/"k":"[^"]*"/,'"k":"…"').slice(0,400)};
   const okk=await (window.ledgerApi.importInbox||window.ledgerApi.importText)(ids.map(ln).join('\n'));
   if(okk)for(const id of ids)await remove(ref(rdb,'inbox/'+id));
  }}catch(e){window.ledgerApi?.say('捷徑紀錄讀取失敗：'+(e.message||e))}finally{busy=false}
 },()=>{});
}
