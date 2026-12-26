// ==UserScript==
// @name         크랙 페어 리캡 · Pair Recap
// @namespace    crack-pair-recap
// @version      2.0.0
// @description  내 채팅방을 한국 시간 기준 연도별 또는 전체 기간으로 백업하고 중단한 쪽부터 이어갑니다.
// @match        https://crack.wrtn.ai/*
// @run-at       document-idle
// @grant        GM.getValue
// @grant        GM.setValue
// @grant        GM.deleteValue
// @grant        GM.listValues
// @homepageURL  https://github.com/anjuhan/crack_pair_Re
// @updateURL    https://raw.githubusercontent.com/anjuhan/crack_pair_Re/main/PairRecap.user.js
// @downloadURL  https://raw.githubusercontent.com/anjuhan/crack_pair_Re/main/PairRecap.user.js
// @noframes
// ==/UserScript==

(() => {
'use strict';
if (location.origin !== 'https://crack.wrtn.ai' || document.getElementById('pair-recap-local')) return;
const host = document.createElement('div');
host.id = 'pair-recap-local';
host.style.cssText = 'position:fixed;bottom:92px;right:14px;z-index:2147483646';
document.documentElement.append(host);
const root = host.attachShadow({mode:'closed'});
root.innerHTML = `<style>
*{box-sizing:border-box;font:14px/1.55 system-ui,sans-serif}
section{padding:18px;background:#fffefa;border:1px solid #ded5ed;width:min(390px,93vw);max-height:74vh;overflow:auto;color:#322749;border-radius:21px;box-shadow:0 12px 60px #30203d30}
button,input,select{width:100%;border:1px solid #dfddea;background:white;color:#473954;border-radius:10px;padding:9px;margin:4px 0}
button{cursor:pointer;font-weight:650}button:disabled{opacity:.46;cursor:default}
#open,#save,#resume{background:#58418d;color:white;border:none}#open{width:auto;border-radius:20px;padding:9px 16px}
#close{float:right;width:auto;border:0;margin:0;padding:0 5px;font-size:18px}
b{font:italic bold 23px Georgia,serif}p{font-size:13px;color:#70667c;margin:8px 0}
output{display:block;font-size:13px;margin:8px 0;white-space:pre-wrap;color:#664188;overflow-wrap:anywhere}
select{padding:5px}option{padding:6px}label{font-size:13px}input[type=checkbox]{width:auto;vertical-align:middle}
.box{background:#f5f1fa;border-radius:12px;padding:10px;margin:8px 0}.row{display:flex;gap:6px}.row button{font-size:13px;padding:8px 2px}
#clear{color:#9c3153}[hidden]{display:none!important}
</style>
<button id="open">♡ 페어 리캡</button>
<section hidden>
<button id="close" aria-label="닫기">×</button><b>Pair Recap</b>　v2.0.0
<p>본인 계정의 대화를 한 방씩 저장해요. 이 브라우저의 Tampermonkey에 원문이 남아요.</p>
<div class="row"><button id="list">내 채팅방 불러오기</button><button id="check">저장 기록 확인</button></div>
<label><input id="folders" type="checkbox" checked> 채팅방 목록에 보관함 포함</label>
<div id="pick" class="box" hidden>
<input id="q" type="search" placeholder="작품명 또는 방 제목 검색">
<select id="rooms" size="4" aria-label="채팅방"></select>
<output id="choice"></output>
<label>추출 기간 · 한국 시간<select id="year"></select></label>
<label><input type="checkbox" id="branch"> 분기 전 기록도 포함 (함께 조회되는 경우)</label>
<button id="save" disabled>선택한 방 새로 추출</button></div>
<div id="history" hidden class="box">
<label>기기에 저장한 기록<select id="jobs"></select></label>
<output id="description"></output>
<button id="resume">이어하기</button>
<div class="row"><button id="export">이어하기 파일 저장</button><button id="clear">이 기록 삭제</button></div>
</div>
<output id="status" role="status"></output>
<button id="cancel" hidden>일시정지</button>
<button id="import">이어하기 JSON 불러오기</button>
<input id="file" hidden type="file" accept=".json,application/json">
<p>완료된 대화 JSON은 페어 기록장에서 열어요. 이어하기 파일은 여기에서만 사용해요. 둘 다 원문이 들어 있으니 공개하지 마세요.</p>
</section>`;
const $ = id => root.getElementById(id);
const panel = root.querySelector('section');
const fail = message => { throw new Error(message) };
const status = t => { $('status').textContent = t };
const valid = x => typeof x === 'string' && /^[\w-]{1,180}$/.test(x);
const kstYear = ms => new Date(ms + 9 * 3600000).getUTCFullYear();
const nowYear = kstYear(Date.now());
for(let y = nowYear; y >= 2000; y--) $('year').add(new Option(y+'년',String(y)));
$('year').add(new Option('전체 기간','all'));
$('year').value = String(nowYear);
let ctl, session, owner='', rooms=[], jobs=[], pendingId='';
const prefix = () => 'pair.v2.' + owner + '.';
const key = id => prefix() + id;
const chunkKey = (id,n) => key(id) + '.' + n;
const label = job => (job.year==='all'?'전체':job.year+'년')+' · '+job.room.title+(job.branch?' · 분기 포함':'');
const selected = () => $('rooms').selectedIndex < 0 ? null : rooms[+$('rooms').value];
const focused = () => jobs.find(j => j.id === $('jobs').value);
const controls = ['list','check','rooms','q','folders','close','year','branch','save','jobs','resume','clear','export','import'];
function choose(){
 const item = selected();
 $('choice').textContent = item ? item.label : '목록에서 방을 선택하세요.';
 $('save').disabled = !!ctl || !item;
 const j = focused();
 $('description').textContent = j ? label(j)+'\n'+j.pages+'쪽 · '+j.count+'개 · '+(j.done?'추출 완료':'중간 저장')+'\n'+new Date(j.updated).toLocaleString('ko-KR',{timeZone:'Asia/Seoul'})+' KST' : '';
 $('resume').textContent = j?.done ? '완료본 다시 받기' : '저장한 다음 쪽부터 이어하기';
}
function filter(){
 const q=$('q').value.trim().toLowerCase(), s=$('rooms');
 s.replaceChildren();
 rooms.forEach((r,i)=>{if(r.label.toLowerCase().includes(q))s.add(new Option(r.label,String(i)))});
 s.selectedIndex=-1;choose();
}
function wipe(){
 owner='';session=undefined;rooms=[];jobs=[];
 $('q').value='';$('jobs').replaceChildren();filter();
 $('history').hidden=$('pick').hidden=true;
}
function current(){
 const item=document.cookie.split(';').map(p=>p.trim()).find(p=>p.startsWith('access_token='));
 try{return item?decodeURIComponent(item.slice('access_token='.length)):''}catch{return ''}
}
function verify(){
 if(ctl.signal.aborted)fail('일시정지했어요.');
 if(session!==current())fail('로그인이 변경됐어요. 저장 기록을 다시 확인해 주세요.');
}
async function request(path, params={}){
 if(!/^(?:crack-api\/profiles|crack-gen\/(?:chat-folders|v3\/chats(?:\/[\w-]{1,180}\/messages)?))$/.test(path))fail('지원하지 않는 요청이에요.');
 await new Promise(r=>setTimeout(r,350));verify();
 const url=new URL('/'+path,'https://crack-api.wrtn.ai');
 url.search=new URLSearchParams(params);
 const headers={Accept:'application/json',platform:'web','wrtn-locale':'ko-KR'};
 if(session)headers.Authorization='Bearer '+session;
 const timeout=setTimeout(()=>ctl.abort('timeout'),30000);
 try{
  const res=await fetch(url.href,{method:'GET',headers,credentials:'include',cache:'no-store',redirect:'error',signal:ctl.signal});
  if(!res.ok)fail('HTTP '+res.status+' · '+(res.status===429?'잠시 후 이어해 주세요.':res.status===401||res.status===403?'크랙 로그인과 접근 권한을 확인해 주세요.':'요청에 실패했어요. 잠시 후 다시 시도해 주세요.'));
  const obj=await res.json();verify();return obj?.data??obj;
 }finally{clearTimeout(timeout)}
}
async function authenticate(){
 session=current();
 const me=await request('crack-api/profiles');
 if(!valid(me?._id))fail('크랙 로그인 계정을 확인할 수 없어요.');
 if(owner && owner!==me._id){wipe();fail('계정이 달라요. 새 계정에서 목록을 다시 불러와 주세요.')}
 owner=me._id;
}
async function write(k,value){
 const text=JSON.stringify(value);
 try{
  await GM.setValue(k,text);
  if(await GM.getValue(k)!==text)throw Error();
 }catch{fail('기기 저장을 확인하지 못했어요. 저장 공간을 확인한 뒤 저장 기록에서 이어해 주세요.')}
}
async function read(k){
 const s=await GM.getValue(k);
 if(typeof s!=='string')fail('저장한 쪽이 없어요. 이어하기 파일을 불러오거나 다시 추출해 주세요.');
 return JSON.parse(s);
}
async function refresh(id){
 const old=id||focused()?.id;
 const keys=(await GM.listValues()).filter(k=>k.startsWith(prefix())&&valid(k.slice(prefix().length)));
 jobs=(await Promise.all(keys.map(read))).sort((a,b)=>b.updated-a.updated);
 $('jobs').replaceChildren();
 for(const j of jobs)$('jobs').add(new Option((j.done?'완료':'진행')+' · '+label(j)+' · '+j.pages+'쪽',j.id));
 $('jobs').value=jobs.find(j=>j.id===old)?.id||jobs[0]?.id||'';
 $('history').hidden=!jobs.length;choose();
}
async function run(action){
 if(ctl)return;
 ctl=new AbortController();pendingId='';
 for(const id of controls)$(id).disabled=true;
 $('cancel').hidden=false;status('계정을 확인하고 있어요…');
 try{
  const perform=async lock=>{
   if(!lock)fail('다른 탭에서 작업 중이에요. 한 탭에서만 실행해 주세요.');
   await authenticate();
   await action();
  };
  if(navigator.locks)await navigator.locks.request('pair-recap-local-v2',{ifAvailable:true},perform);
  else await perform(true);
 }catch(e){
  let msg=ctl.signal.aborted?(ctl.signal.reason==='timeout'?'응답 시간이 초과됐어요.':'일시정지했어요.'):(e.name==='TypeError'||e.name==='SyntaxError'?'응답을 읽지 못했어요. 연결 또는 응답 형식을 확인해 주세요.':e.message);
  if(owner && session===current()){
   try{await refresh(pendingId);if(jobs.length)msg+='\n저장 기록에서 방과 연도를 확인해 주세요.'}catch{msg+='\n저장 목록을 다시 확인해 주세요.'}
  }else wipe();
  status(msg);
 }finally{
  session=undefined;ctl=null;$('cancel').hidden=true;
  for(const id of controls)$(id).disabled=false;
  choose();
 }
}
function nextCursor(data,seen){
 if(data.hasNext===false||(!data.nextCursor&&!data.hasNext))return '';
 const c=data.nextCursor;
 if(typeof c!=='string'||!c||c.length>8192||seen.has(c))fail('다음 쪽을 확인할 수 없어 멈췄어요. 잠시 후 이어해 주세요.');
 seen.add(c);return c;
}
async function enumerate(path,field,collect,extra={}){
 let cursor='';const seen=new Set();
 for(let i=0;i<3000;i++){
  const data=await request(path,{limit:40,...extra,...(cursor?{cursor}:{})});
  if(!Array.isArray(data?.[field]))fail('채팅방 목록 형식을 확인할 수 없어요.');
  collect(data[field]);cursor=nextCursor(data,seen);if(!cursor)return;
 }
 fail('한 번에 조회 가능한 목록 범위를 넘었어요.');
}
$('open').onclick=()=>{panel.hidden=false;$('open').hidden=true};
$('close').onclick=()=>{if(!ctl){wipe();panel.hidden=true;$('open').hidden=false;status('')}};
$('cancel').onclick=()=>ctl?.abort();
$('q').oninput=filter;$('rooms').onchange=$('jobs').onchange=choose;
$('check').onclick=()=>run(async()=>{
 await refresh();status(jobs.length?'저장 기록을 선택하세요.':'이 계정의 기기 저장 기록이 없어요.');
});
$('list').onclick=()=>run(async()=>{
 await refresh();rooms=[];$('pick').hidden=true;$('q').value='';filter();
 const found=new Map(),folders=new Set();
 const collect=rows=>{
  for(const c of rows)if(valid(c?._id)){
   const title=[c.story?.name||c.story?.title,c.title].filter(x=>typeof x==='string'&&x.trim()).join(' · ').slice(0,400)||'제목 없는 방';
   const stamp=String(c.messagedAt||c.updatedAt||c.createdAt||'').slice(0,16).replace('T',' ');
   found.set(c._id,{id:c._id,title,label:title+' / '+stamp+' #'+c._id.slice(-5)});
  }
  status('채팅방 '+found.size+'개 확인 중…');
 };
 const path='crack-gen/v3/chats';
 try{
  await enumerate(path,'chats',collect);
  if($('folders').checked){
   await enumerate('crack-gen/chat-folders','folders',rows=>rows.forEach(f=>{if(valid(f?._id))folders.add(f._id)}));
   for(const folderId of folders)await enumerate(path,'chats',collect,{folderId});
  }
 }finally{rooms=[...found.values()];filter();$('pick').hidden=!rooms.length}
 status('채팅방 '+rooms.length+'개를 찾았어요.');
});
function body(m){
 for(const v of [m.content,m.text,m.message,m.body,m.contents,m.answer]){
 const t=typeof v==='string'?v:Array.isArray(v)?v.map(x=>typeof x==='string'?x:typeof x?.text==='string'?x.text:typeof x?.content==='string'?x.content:'').filter(Boolean).join('\n'):v?.text;
 if(typeof t==='string'&&t.trim())return t;
 }return '';
}
function dateOf(m){
 const t=m.createdAt??m.created_at??m.date;
 if(typeof t==='number')return t<1e11?t*1000:t;
 if(typeof t==='string'&&/(?:Z|[+-]\d\d:?\d\d)$/i.test(t.trim()))return Date.parse(t);
 return NaN;
}
function emptyStats(){return {otherRoom:0,otherRole:0,empty:0,duplicate:0,deleted:0,otherYear:0,undated:0}}
function pack(rows,job,seen){
 const messages=[],skipped=emptyStats();
 for(const m of rows){
  if(!m||m.isDeleted===true||m.deletedAt){skipped.deleted++;continue}
  const room=typeof m.chatId==='string'?m.chatId:m.chatId?._id;
  if(!job.branch&&room&&room!==job.room.id){skipped.otherRoom++;continue}
  let role=String(m.role||'').toLowerCase();
  if(['assistant','ai','bot','character','model'].includes(role))role='assistant';
  else if(role!=='user'){skipped.otherRole++;continue}
  const ms=dateOf(m),at=Number.isFinite(new Date(ms).getTime())?new Date(ms).toISOString():null;
  if(job.year!=='all'){
   if(!at){skipped.undated++;continue}
   if(kstYear(ms)!==Number(job.year)){skipped.otherYear++;continue}
  }
  const text=body(m);if(!text){skipped.empty++;continue}
  const mid=m._id||m.id||m.turnId,id=mid?role+'-'+mid:'';
  if(id&&seen.has(id)){skipped.duplicate++;continue}
  if(id)seen.add(id);
  messages.push({id,role,at,text});
 }
 return {messages,skipped};
}
function download(data,filename){
 const a=document.createElement('a');
 a.href=URL.createObjectURL(new Blob([JSON.stringify(data)],{type:'application/json'}));
 a.download=filename+'.json';a.click();
 setTimeout(()=>URL.revokeObjectURL(a.href),60000);
}
function newJob(room,year,branch){
 return {id:crypto.randomUUID(),room:{id:room.id,title:room.title},year,branch,pages:0,count:0,done:false,updated:Date.now()};
}
// Write and check the page before advancing the durable page count.
// On interruption only the uncommitted page may need to be requested again.
async function appendPage(job,part){
 const n=job.pages+1;
 await write(chunkKey(job.id,n),part);
 const updated={...job,pages:n,count:job.count+part.messages.length,done:!part.next,updated:Date.now()};
 await write(key(job.id),updated);
 Object.assign(job,updated);
}
async function loadParts(job){
 const parts=[];
 for(let i=1;i<=job.pages;i++){verify();parts.push(await read(chunkKey(job.id,i)))}
 return parts;
}
async function activeJob(){
 const item=focused();if(!item||!valid(item.id))fail('저장 기록을 다시 선택해 주세요.');
 return read(key(item.id));
}
function finish(job,parts){
 verify();
 const messages=[],skipped=emptyStats();
 for(const part of parts){
  for(const k of Object.keys(skipped))skipped[k]+=part.skipped[k];
  for(const {role,at,text} of part.messages)messages.push({role,at,text});
 }
 const info='\n다른 연도 '+skipped.otherYear+' · 시각 불명 제외 '+skipped.undated+' · 그 외 제외 '+(Object.values(skipped).reduce((a,b)=>a+b,0)-skipped.otherYear-skipped.undated);
 if(!messages.length){status('이 조건에 맞는 대화가 없어요. 전체 기간으로 다시 확인해 보세요.'+info);return}
 const dated=messages.filter(m=>m.at);
 if(!dated.length||dated[0].at>=dated.at(-1).at)messages.reverse();
 if(dated.length===messages.length)messages.sort((a,b)=>a.at.localeCompare(b.at));
 const users=messages.filter(m=>m.role==='user').length;
 const data={format:'pairnote.log.v1',room:job.room.title,year:job.year,timeZone:'Asia/Seoul',savedAt:new Date(job.updated).toISOString(),includeBranch:job.branch,skipped,messages};
 download(data,'PairRecap-'+job.year+'-private-'+Date.now());
 status('완료 · 내 입력 '+users+' / AI '+(messages.length-users)+info+(dated.length<messages.length?'\n일부 시간 미상, 순서를 확인해 주세요.':'')+(!users||users===messages.length?'\n한쪽 대화만 확인돼요. 본문 형식을 확인하세요.':'')+'\n파일을 확인한 뒤 기기 저장 기록을 삭제할 수 있어요.');
}
async function scan(job){
 pendingId=job.id;
 const parts=await loadParts(job),ids=new Set(),cursors=new Set();
 for(const p of parts){
  for(const m of p.messages)if(m.id)ids.add(m.id);
  if(p.next)cursors.add(p.next);
 }
 let cursor=parts.at(-1)?.next||'';
 if(job.pages&&!job.done&&!cursor)fail('중간 기록의 다음 위치가 없어요.');
 while(!job.done){
  if(job.pages>=3000)fail('조회 상한에 도달했어요. 이어하기 파일을 보관해 주세요.');
  status(label(job)+'\n'+job.pages+'쪽 저장 · '+job.count+'개 · 다음 쪽 조회 중…');
  const data=await request('crack-gen/v3/chats/'+job.room.id+'/messages',{limit:100,...(cursor?{cursor}:{})});
  if(!Array.isArray(data?.messages))fail('대화 응답 형식이 달라서 멈췄어요.');
  const next=nextCursor(data,cursors);
  const part={...pack(data.messages,job,ids),next};
  await appendPage(job,part);
  parts.push(part);cursor=next;
  verify();
 }
 await refresh(job.id);finish(job,parts);
}
$('save').onclick=()=>run(async()=>{
 const room=selected();if(!room)return;
 const job=newJob(room,$('year').value,$('branch').checked);
 await write(key(job.id),job);
 await scan(job);
});
$('resume').onclick=()=>run(async()=>scan(await activeJob()));
$('clear').onclick=()=>run(async()=>{
 const job=await activeJob();
 if(!confirm(label(job)+' 기기 저장 기록만 지울까요? 내려받은 파일은 남아요.')){status('기록을 유지했어요.');return}
 for(const k of await GM.listValues())if(k.startsWith(key(job.id)+'.'))await GM.deleteValue(k);
 await GM.deleteValue(key(job.id));await refresh();status('선택한 기기 저장 기록을 지웠어요.');
});
$('export').onclick=()=>run(async()=>{
 const job=await activeJob(),parts=await loadParts(job);verify();
 download({format:'pairrecap.resume.v2',owner,job,parts},'PairRecap-'+job.year+'-PRIVATE-resume-'+Date.now());
 status('이어하기 파일을 저장했어요. 원문과 식별자가 담겨 있으니 개인 보관해 주세요.');
});
function parseBackup(value){
 const {format,owner:account,job,parts}=value||{};
 if(format!=='pairrecap.resume.v2'||account!==owner)fail('같은 크랙 계정의 이어하기 JSON이 필요해요.');
 const bad=()=>fail('이어하기 파일 형식이 올바르지 않아요.');
 if(!valid(job?.room?.id)||typeof job.room.title!=='string'||job.room.title.length>400||
   !(job.year==='all'||/^20\d\d$/.test(job.year))||typeof job.branch!=='boolean'||
   !Array.isArray(parts)||parts.length>3000||job.pages!==parts.length)bad();
 const cursors=new Set(),ids=new Set();let count=0;
 for(const [i,p] of parts.entries()){
  if(!p||!Array.isArray(p.messages)||typeof p.next!=='string'||p.next.length>8192||
     (i<parts.length-1&&!p.next)||cursors.has(p.next))bad();
  cursors.add(p.next);
  for(const k of Object.keys(emptyStats()))if(!Number.isSafeInteger(p.skipped?.[k])||p.skipped[k]<0)bad();
  for(const m of p.messages){
   if(!m||!['assistant','user'].includes(m.role)||typeof m.id!=='string'||(m.id&&ids.has(m.id))||
     typeof m.text!=='string'||!m.text.trim()||
     (m.at!==null&&(typeof m.at!=='string'||!Number.isFinite(Date.parse(m.at))))||
     (job.year!=='all'&&(!m.at||kstYear(Date.parse(m.at))!==+job.year)))bad();
   if(m.id)ids.add(m.id);count++;
  }
 }
 if(count!==job.count||job.done!==(parts.length>0&&!parts.at(-1).next))bad();
 return {copy:newJob(job.room,String(job.year),job.branch),parts};
}
$('import').onclick=()=>$('file').click();
$('file').onchange=e=>{
 const file=e.target.files[0];e.target.value='';if(!file)return;
 return run(async()=>{
  const {copy,parts}=parseBackup(JSON.parse(await file.text()));
  if(!confirm(label(copy)+' 기록을 추가할까요? 직접 저장한 파일만 사용해 주세요.')){status('불러오기를 취소했어요.');return}
  pendingId=copy.id;await write(key(copy.id),copy);
  for(const part of parts){verify();await appendPage(copy,part)}
  await refresh(copy.id);status('기록을 추가했어요. 이어하기 또는 완료본 다시 받기를 눌러 주세요.');
 });
};
})();
