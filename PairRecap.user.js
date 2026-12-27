// ==UserScript==
// @name         크랙 페어 리캡 · Pair Recap
// @namespace    crack-pair-recap
// @version      2.2.0
// @description  같은 작품의 모든 방 또는 채팅방 한 개를 연도별로 백업합니다. 방과 페이지 단위로 이어할 수 있습니다.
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
#open,#save,#resume,#retry{background:#58418d;color:white;border:none}#open{width:auto;border-radius:20px;padding:9px 16px}
#close{float:right;width:auto;border:0;margin:0;padding:0 5px;font-size:18px}
b{font:italic bold 23px Georgia,serif}p{font-size:13px;color:#70667c;margin:8px 0}
output{display:block;font-size:13px;margin:8px 0;white-space:pre-wrap;color:#664188;overflow-wrap:anywhere}
select{padding:5px}option{padding:6px}label{font-size:13px}input[type=checkbox]{width:auto;vertical-align:middle}
.box{background:#f5f1fa;border-radius:12px;padding:10px;margin:8px 0}.row{display:flex;gap:6px}.row button{font-size:13px;padding:8px 2px}
.pin{position:sticky;top:-18px;z-index:2;background:#fffefa;padding:8px 0 5px;border-bottom:1px solid #ded5ed}
#export{background:#594291;color:white;font-size:14px;flex:1.2}
#import{background:#eee7fb;color:#4c3576}
#snapshot{font-size:12px;margin:2px 0;max-height:65px;overflow:auto}
#status{max-height:90px;overflow:auto;margin:4px 0;font-size:12px}
#cancel{margin:0;color:#735487;padding:6px}
#clear{color:#9c3153}[hidden]{display:none!important}
</style>
<button id="open">♡ 페어 리캡</button>
<section hidden>
<button id="close" aria-label="닫기">×</button><b>Pair Recap</b>　v2.2.0
<div class="pin">
<div class="row"><button id="export">이어하기 JSON 저장</button><button id="import">이어하기 JSON 불러오기</button></div>
<output id="snapshot" role="status">추출 중에도 마지막으로 저장된 쪽까지 받을 수 있어요.</output>
<output id="status" role="status"></output>
<button id="cancel" hidden>일시정지</button>
</div>
<p>같은 작품의 채팅방을 한 파일로 모아요. 이 브라우저의 Tampermonkey에 원문이 남아요.</p>
<div class="row"><button id="list">내 채팅방 불러오기</button><button id="check">저장 기록 확인</button></div>
<label><input id="folders" type="checkbox" checked> 채팅방 목록에 보관함 포함</label>
<div id="pick" class="box" hidden>
<label>추출 범위<select id="scope"><option value="work">같은 작품의 모든 방</option><option value="single">채팅방 한 개</option></select></label>
<input id="q" type="search" placeholder="작품명 또는 방 제목 검색">
<select id="rooms" size="4" aria-label="채팅방"></select>
<output id="choice"></output>
<details id="members" hidden><summary>포함되는 방 확인</summary><output id="preview" style="max-height:130px;overflow:auto"></output></details>
<label>추출 기간 · 한국 시간<select id="year"></select></label>
<label><input type="checkbox" id="branch"> 분기 전 기록도 포함 (함께 조회되는 경우)</label>
<button id="save" disabled>선택한 방 새로 추출</button></div>
<div id="history" hidden class="box">
<label>기기에 저장한 기록<select id="jobs"></select></label>
<output id="description"></output>
<button id="resume">이어하기</button>
<div id="redo" hidden>
<p id="why"></p>
<button id="retry">같은 방 다시 추출</button>
<button id="retryAll">전체 기간으로 다시 추출</button>
</div>
<button id="clear">이 기록 삭제</button>
</div>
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
let live=null, verifiedSession='';
let ctl, session, owner='', rooms=[], groups=[], jobs=[], pendingId='';
const prefix = () => 'pair.v2.' + owner + '.';
const key = id => prefix() + id;
const chunkKey = (id,n) => key(id) + '.' + n;
const clustered = () => $('scope').value!=='single';
const label = job => (job.year==='all'?'전체':job.year+'년')+' · '+job.room.title+(job.group?' · '+job.group+'개 방':'')+(job.branch?' · 분기 포함':'');
const selected = () => $('rooms').selectedIndex < 0 ? null : (clustered()?groups:rooms)[+$('rooms').value];
const focused = () => jobs.find(j => j.id === $('jobs').value);
const controls = ['list','check','scope','rooms','q','folders','close','year','branch','save','jobs','resume','retry','retryAll','clear','export','import'];
function choose(){
 const item = selected();
 $('choice').textContent = item ? item.label : (clustered()?'작품 하나를 고르면 검색어와 관계없이 해당 작품의 모든 방이 포함돼요.':'목록에서 방을 선택하세요.');
 $('members').hidden=!item?.targets;
 $('preview').textContent=item?.targets?.map((r,i)=>(i+1)+'. '+r.label).join('\n')||'';
 $('save').textContent=item?.targets ? '이 작품의 '+item.targets.length+'개 방 새로 추출' : '선택한 방 새로 추출';
 $('save').disabled = !!ctl || !item;
 const j = focused();
 if(!ctl)$('snapshot').textContent=j?'저장 대상 · '+label(j)+' · '+j.pages+'쪽':'추출 중에도 마지막으로 저장된 쪽까지 받을 수 있어요.';
 $('description').textContent = j ? label(j)+'\n'+(j.group?j.completed+'/'+j.group+'개 방 완료 · ':'')+j.pages+'쪽 · '+j.count+'개 · '+(j.done?(j.count?'추출 완료':'저장된 대화 없음'):'중간 저장')+'\n'+new Date(j.updated).toLocaleString('ko-KR',{timeZone:'Asia/Seoul'})+' KST' : '';
 $('resume').hidden=!!j?.done&&!j.count;
 $('redo').hidden=!j||!!j.count;
 if(j&&!j.count){
  $('why').textContent='저장된 본문이 없어요. 방 목록과 분기 설정을 복사해 새로 조회할 수 있어요. 기존 기록은 유지돼요.';
  $('retry').textContent=j.year==='all'?'같은 방 다시 추출':j.year+'년 다시 추출';
  $('retryAll').hidden=j.year==='all';
 }
 $('resume').textContent = j?.done ? '완료본 다시 받기' : '저장한 다음 쪽부터 이어하기';
}
function filter(){
 const q=$('q').value.trim().toLowerCase(), s=$('rooms');
 s.replaceChildren();
 (clustered()?groups:rooms).forEach((r,i)=>{if(r.label.toLowerCase().includes(q)||r.targets?.some(t=>t.label.toLowerCase().includes(q)))s.add(new Option(r.label,String(i)))});
 s.selectedIndex=-1;choose();
}
function wipe(){
 owner='';session=undefined;verifiedSession='';live=null;
 $('snapshot').textContent='추출 중에도 저장할 수 있어요.';rooms=[];groups=[];jobs=[];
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
 owner=me._id;verifiedSession=session;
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
 for(const j of jobs)$('jobs').add(new Option((j.done?(j.count?'완료':'0개'):'진행')+' · '+label(j)+' · '+j.pages+'쪽',j.id));
 $('jobs').value=jobs.find(j=>j.id===old)?.id||jobs[0]?.id||'';
 $('history').hidden=!jobs.length;choose();
}
async function run(action,reuseSession=false){
 if(ctl)return;
 ctl=new AbortController();pendingId='';
 for(const id of controls)$(id).disabled=true;
 $('cancel').hidden=false;$('snapshot').textContent='';status('계정을 확인하고 있어요…');
 try{
  const perform=async lock=>{
   if(!lock)fail('다른 탭에서 작업 중이에요. 한 탭에서만 실행해 주세요.');
   // A known, unchanged sign-in can export local pages even after a network failure.
   if(reuseSession&&owner&&verifiedSession&&current()===verifiedSession)session=verifiedSession;
   else await authenticate();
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
  live=null;session=undefined;ctl=null;$('cancel').hidden=true;
  for(const id of controls)$(id).disabled=false;
  const notice=$('snapshot').textContent;
  choose();
  if(notice.startsWith('이어하기 JSON 다운로드 요청'))$('snapshot').textContent=notice.split(' · 추출은 계속돼요.')[0];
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
$('q').oninput=$('scope').onchange=filter;$('rooms').onchange=$('jobs').onchange=choose;
$('check').onclick=()=>run(async()=>{
 await refresh();status(jobs.length?'저장 기록을 선택하세요.':'이 계정의 기기 저장 기록이 없어요.');
});
$('list').onclick=()=>run(async()=>{
 await refresh();rooms=[];groups=[];$('pick').hidden=true;$('q').value='';filter();
 const found=new Map(),folders=new Set();
 const collect=rows=>{
  for(const c of rows)if(valid(c?._id)){
   // A room may occur both at the top level and in a folder with fewer fields.
   const old=found.get(c._id);
   const text=x=>typeof x==='string'?x.trim().slice(0,400):'';
   const story=[c.story?._id,c.story?.id,c.storyId?._id,c.storyId?.id,c.storyId,c.story].find(valid)||old?.story;
   const work=text(c.story?.name)||text(c.story?.title)||text(c.storyId?.name)||old?.work;
   const name=text(c.title)||old?.name;
   const title=([work,name].filter(Boolean).join(' · ')||'제목 없는 방').slice(0,400);
   const stamp=String(c.messagedAt||c.updatedAt||c.createdAt||old?.stamp||'').slice(0,16).replace('T',' ');
   found.set(c._id,{id:c._id,title,story,work,name,stamp,label:title+' / '+stamp+' #'+c._id.slice(-5)});
  }
  status('채팅방 '+found.size+'개 확인 중…');
 };
 const path='crack-gen/v3/chats';
 await enumerate(path,'chats',collect);
 if($('folders').checked){
  await enumerate('crack-gen/chat-folders','folders',rows=>rows.forEach(f=>{if(valid(f?._id))folders.add(f._id)}));
  for(const folderId of folders)await enumerate(path,'chats',collect,{folderId});
 }
 // Only offer a combined export after the entire requested list was read.
 rooms=[...found.values()];
 const byStory=new Map();let unknown=0;
 for(const r of rooms){
  const k=r.story?'work/'+r.story:'room/'+r.id;
  if(!r.story)unknown++;
  if(!byStory.has(k))byStory.set(k,[]);
  byStory.get(k).push(r);
 }
 groups=[...byStory.values()].map(targets=>{
  const first=targets[0],id=first.story||first.id;
  const title=targets.find(t=>t.work)?.work||first.title;
  const label=targets.length+'개 방 · '+title+' #'+id.slice(-6)+(first.story?'':' · 작품 ID 미확인');
  return {id,title,targets,label};
 }).sort((a,b)=>b.targets.length-a.targets.length);
 filter();$('pick').hidden=!rooms.length;
 status('채팅방 '+rooms.length+'개를 찾았어요.'+($('folders').checked?'':' 보관함 별도 조회 제외.')+(unknown?'\n작품 ID가 없는 '+unknown+'개 방은 따로 표시해요.':''));
});
function body(m){
 for(const v of [m.content,m.text,m.message,m.body,m.contents,m.answer,m.messageText,m.dialogue,m.message?.content,m.content?.parts,m.parts]){
 const t=typeof v==='string'?v:Array.isArray(v)?v.map(x=>typeof x==='string'?x:typeof x?.text==='string'?x.text:typeof x?.content==='string'?x.content:'').filter(Boolean).join('\n'):v?.text;
 if(typeof t==='string'&&t.trim())return t;
 }return '';
}
function dateOf(m){
 const usable=ms=>Number.isFinite(ms)&&ms>=Date.UTC(2000,0,1)&&ms<Date.UTC(2100,0,1);
 for(let t of [m.createdAt,m.created_at,m.date,m.createdTime,m.timestamp,m.sentAt]){
  if(typeof t==='string')t=t.trim();
  if(typeof t==='string'&&/^\d{10}(?:\d{3})?$/.test(t))t=Number(t);
  let ms=NaN;
  if(typeof t==='number')ms=t<1e11?t*1000:t;
  else if(typeof t==='string'&&/(?:Z|[+-]\d\d:?\d\d)$/i.test(t))ms=Date.parse(t);
  if(usable(ms))return {ms,estimated:false};
 }
 // As in Yearbook, never use the room creation date as a message date.
 for(const id of [m._id,m.id,m.turnId]){
  if(typeof id!=='string')continue;
  let ms=NaN;
  if(/^[0-9a-f]{24}$/i.test(id))ms=parseInt(id.slice(0,8),16)*1000;
  else if(/^[0-9a-f]{8}-[0-9a-f]{4}-7[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(id))
   ms=parseInt(id.slice(0,13).replace('-',''),16);
  if(usable(ms))return {ms,estimated:true};
 }
 return {ms:NaN,estimated:false};
}
function emptyStats(){return {otherRoom:0,otherRole:0,empty:0,duplicate:0,deleted:0,otherYear:0,undated:0}}
function pack(rows,job,seen,roomId){
 const messages=[],skipped=emptyStats();
 for(const m of rows){
  if(!m||m.isDeleted===true||m.deletedAt){skipped.deleted++;continue}
  const room=typeof m.chatId==='string'?m.chatId:m.chatId?._id;
  if(!job.branch&&room&&room!==roomId){skipped.otherRoom++;continue}
  let role=String(m.role||'').toLowerCase();
  if(['assistant','ai','bot','character','model'].includes(role))role='assistant';
  else if(role!=='user'){skipped.otherRole++;continue}
  const {ms,estimated}=dateOf(m),at=Number.isFinite(ms)?new Date(ms).toISOString():null;
  if(job.year!=='all'){
   if(!at){skipped.undated++;continue}
   if(kstYear(ms)!==Number(job.year)){skipped.otherYear++;continue}
  }
  const text=body(m);if(!text){skipped.empty++;continue}
  const mid=m._id||m.id||m.turnId,id=mid?role+'-'+mid:'';
  if(id&&seen.has(id)){skipped.duplicate++;continue}
  if(id)seen.add(id);
  messages.push({id,role,at,text,...(estimated?{estimated:true}:{})});
 }
 return {messages,skipped};
}
function download(data,filename){
 const a=document.createElement('a');
 a.href=URL.createObjectURL(data instanceof Blob?data:new Blob([JSON.stringify(data)],{type:'application/json'}));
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
 const completed=(job.completed||0)+(part.next?0:1);
 const updated={...job,pages:n,count:job.count+part.messages.length,completed,done:completed===(job.group||1),updated:Date.now()};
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
// Keep the ordered roster fixed across restarts, even if the live room list changes.
async function start(job,targets){
 pendingId=job.id;
 if(targets){
  job.group=targets.length;job.completed=0;
  await write(chunkKey(job.id,'rooms'),targets.map(({id,title})=>({id,title})));
 }
 await write(key(job.id),job);
}
async function roster(job){
 if(!job.group)return [job.room];
 const list=await read(chunkKey(job.id,'rooms'));
 if(list.length!==job.group||list.some(t=>!valid(t.id)))fail('저장한 방 목록을 확인해 주세요.');
 return list;
}
function finish(job,parts,targets){
 verify();
 const skipped=emptyStats(),rooms=[],chunks=[];
 let count=0,users=0,approx=0,undated=false,entries=[];
 // Never interleave different storylines. Serialize one room at a time.
 for(const part of parts){
  for(const k of Object.keys(skipped))skipped[k]+=part.skipped[k];
  for(const {role,at,text,estimated} of part.messages){
   if(role==='user')users++;
   if(!at)undated=true;
   const entry={role,at,text};
   if(estimated===true){entry.estimated=true;approx++}
   if(job.group)entry.roomNo=rooms.length+1;
   entries.push(entry);
  }
  if(part.next)continue;
  const dated=entries.filter(m=>m.at);
  if(!dated.length||dated[0].at>=dated.at(-1).at)entries.reverse();
  if(dated.length===entries.length)entries.sort((a,b)=>a.at.localeCompare(b.at));
  rooms.push({roomNo:rooms.length+1,title:targets[rooms.length].title,count:entries.length});
  if(entries.length){
   if(count)chunks.push(',');
   for(let i=0;i<entries.length;i+=500){
    if(i)chunks.push(',');
    chunks.push(new Blob([entries.slice(i,i+500).map(m=>JSON.stringify(m)).join(',')]));
   }
   count+=entries.length;
  }
  entries=[];
 }
 if(rooms.length!==targets.length||entries.length||count!==job.count)fail('완료 기록에서 일부 대화를 확인할 수 없어요.');
 const info='\nID로 시각 추정 '+approx+' · 다른 연도 '+skipped.otherYear+' · 시각 불명 제외 '+skipped.undated+' · 중복 제외 '+skipped.duplicate+' · 그 외 제외 '+(skipped.deleted+skipped.empty+skipped.otherRole+skipped.otherRoom);
 if(!count){status('이 조건에 맞는 대화가 없어요. 전체 기간으로 다시 확인해 보세요.'+info);return}
 const data={format:'pairnote.log.v1',room:job.room.title,year:job.year,timeZone:'Asia/Seoul',savedAt:new Date(job.updated).toISOString(),includeBranch:job.branch,estimatedCount:approx,skipped};
 if(job.group)data.rooms=rooms;
 const blob=new Blob([JSON.stringify(data).slice(0,-1),',"messages":[',...chunks,']}'],{type:'application/json'});
 download(blob,'PairRecap-'+job.year+(job.group?'-'+job.group+'rooms':'')+'-private-'+Date.now());
 status('완료 · '+(job.group?rooms.length+'개 방 중 대화 포함 '+rooms.filter(r=>r.count).length+'개\n':'')+'내 입력 '+users+' / AI '+(count-users)+info+(undated?'\n일부 시간 미상, 순서를 확인해 주세요.':'')+(!users||users===count?'\n한쪽 대화만 확인돼요. 본문 형식을 확인하세요.':'')+'\n파일을 확인한 뒤 기기 저장 기록을 삭제할 수 있어요.');
}
async function scan(job){
 pendingId=job.id;
 const targets=await roster(job),parts=await loadParts(job),ids=new Set(),cursors=new Set();
 let roomIndex=0;
 for(const p of parts){
  if((p.index??0)!==roomIndex)fail('저장된 방 순서가 맞지 않아요.');
  for(const m of p.messages)if(m.id)ids.add(m.id);
  if(p.next)cursors.add(p.next);
  else{roomIndex++;cursors.clear()}
 }
 if(roomIndex!==(job.completed??(job.done?1:0))||job.done!==(roomIndex===targets.length))fail('저장한 방 위치를 다시 확인해 주세요.');
 let cursor=parts.at(-1)?.next||'';
 // Publish only the in-memory view of committed pages. No extra API call on a manual save.
 live={job,parts,targets:job.group?targets:undefined};
 $('export').disabled=false;
 while(!job.done){
  if(cursors.size>=3000)fail('한 방의 조회 상한에 도달했어요. 이어하기 파일을 보관해 주세요.');
  const currentRoom=targets[roomIndex];
  status(label(job)+'\n'+(roomIndex+1)+' / '+targets.length+'번째 방 · '+currentRoom.title+'\n'+job.pages+'쪽 저장 · '+job.count+'개 · 다음 쪽 조회 중…');
  const data=await request('crack-gen/v3/chats/'+currentRoom.id+'/messages',{limit:100,...(cursor?{cursor}:{})});
  if(!Array.isArray(data?.messages))fail('대화 응답 형식이 달라서 멈췄어요.');
  const next=nextCursor(data,cursors);
  const part={...pack(data.messages,job,ids,currentRoom.id),index:roomIndex,next};
  // A failed recognition check must not advance the saved cursor.
  if(!job.count&&!part.messages.length){
   const skips=part.skipped;
   if(skips.undated&&!skips.otherYear&&!skips.empty)
    fail('메시지 날짜를 판별할 수 없어 멈췄어요. 아래 전체 기간으로 다시 추출을 누르면 날짜가 없어도 저장돼요.');
   if(skips.empty&&!skips.otherYear&&!skips.undated&&skips.empty>=2)
    fail('대화 본문을 읽을 수 없어 멈췄어요. 이 쪽의 빈 본문 '+skips.empty+'개 · 로그인과 원본 방을 확인해 주세요.');
  }
  await appendPage(job,part);
  parts.push(part);cursor=next;
  if(!next){roomIndex++;cursors.clear()}
  verify();
 }
 await refresh(job.id);finish(job,parts,targets);
}
$('save').onclick=()=>run(async()=>{
 const room=selected();if(!room)return;
 const job=newJob(room,$('year').value,$('branch').checked);
 await start(job,room.targets);
 await scan(job);
});
$('resume').onclick=()=>run(async()=>scan(await activeJob()));
function retryEmpty(all){
 return run(async()=>{
  const old=await activeJob();
  if(old.count)fail('저장된 대화가 있는 기록이에요. 이어하기를 사용해 주세요.');
  const targets=old.group?await roster(old):undefined;
  const fresh=newJob(old.room,all?'all':old.year,old.branch);
  await start(fresh,targets);
  await scan(fresh);
 });
}
$('retry').onclick=()=>retryEmpty(false);
$('retryAll').onclick=()=>retryEmpty(true);
$('clear').onclick=()=>run(async()=>{
 const job=await activeJob();
 if(!confirm(label(job)+' 기기 저장 기록만 지울까요? 내려받은 파일은 남아요.')){status('기록을 유지했어요.');return}
 for(const k of await GM.listValues())if(k.startsWith(key(job.id)+'.'))await GM.deleteValue(k);
 await GM.deleteValue(key(job.id));await refresh();status('선택한 기기 저장 기록을 지웠어요.');
});
function snapshot(job,parts,targets){
 if(session!==current()||!owner)fail('로그인이 바뀌었어요. 저장 기록을 다시 확인해 주세요.');
 if(parts.length!==job.pages)fail('기기 저장을 마치는 중이에요. 잠시 후 다시 눌러 주세요.');
 const meta={format:job.group?'pairrecap.resume.v3':'pairrecap.resume.v2',owner,job,targets};
 const chunks=[JSON.stringify(meta).slice(0,-1),',"parts":['];
 for(let i=0;i<parts.length;i++){
  if(i)chunks.push(',');
  chunks.push(new Blob([JSON.stringify(parts[i])]));
 }
 chunks.push(']}');
 download(new Blob(chunks,{type:'application/json'}),'PairRecap-'+job.year+'-PRIVATE-resume-'+Date.now());
 $('snapshot').textContent='이어하기 JSON 다운로드 요청 · '+job.pages+'쪽, 대화 '+job.count+'개'+(live?' · 추출은 계속돼요.':'');
}
$('export').onclick=()=>{
 if(live){
  try{snapshot(live.job,live.parts,live.targets)}catch(e){$('snapshot').textContent=e.message}
  return;
 }
 return run(async()=>{
  if(!focused()){
   await refresh();
   if(!jobs.length){status('아직 저장할 대화가 없어요. 내 채팅방 불러오기부터 시작해 주세요.');return}
   if(jobs.length>1){status('기기에 저장한 기록에서 원하는 항목을 고른 다음 이어하기 JSON 저장을 눌러 주세요.');return}
  }
  const job=await activeJob(),parts=await loadParts(job);
  const targets=job.group?await roster(job):undefined;
  verify();snapshot(job,parts,targets);
  status(label(job)+' · 개인 보관용이에요.');
 },true);
};
function parseBackup(value){
 const {format,owner:account,job,parts,targets}=value||{};
 const multi=format==='pairrecap.resume.v3';
 if((!multi&&format!=='pairrecap.resume.v2')||account!==owner)fail('같은 크랙 계정의 이어하기 JSON이 필요해요.');
 const bad=()=>fail('이어하기 파일 형식이 올바르지 않아요.');
 if(multi){
  if(!Array.isArray(targets)||!targets.length||targets.length!==job?.group||
     targets.some(r=>!valid(r?.id)||typeof r.title!=='string'||r.title.length>400)||
     new Set(targets.map(r=>r.id)).size!==targets.length)bad();
 }else if(targets!==undefined||job?.group)bad();
 const total=multi?targets.length:1;
 if(!valid(job?.room?.id)||typeof job.room.title!=='string'||job.room.title.length>400||
   !(job.year==='all'||/^20\d\d$/.test(job.year))||typeof job.branch!=='boolean'||
   !Array.isArray(parts)||parts.length>3000*total||job.pages!==parts.length)bad();
 const cursors=new Set(),ids=new Set();let count=0,completed=0;
 for(const p of parts){
  if(!p||!Array.isArray(p.messages)||typeof p.next!=='string'||p.next.length>8192||
     completed>=total||(multi?p.index:(p.index??0))!==completed||cursors.has(p.next)||cursors.size>=3000)bad();
  if(p.next)cursors.add(p.next);
  else{completed++;cursors.clear()}
  for(const k of Object.keys(emptyStats()))if(!Number.isSafeInteger(p.skipped?.[k])||p.skipped[k]<0)bad();
  for(const m of p.messages){
   if(!m||!['assistant','user'].includes(m.role)||typeof m.id!=='string'||(m.id&&ids.has(m.id))||
     typeof m.text!=='string'||!m.text.trim()||
     (m.at!==null&&(typeof m.at!=='string'||!Number.isFinite(Date.parse(m.at))))||
     (job.year!=='all'&&(!m.at||kstYear(Date.parse(m.at))!==+job.year)))bad();
   if(m.id)ids.add(m.id);count++;
  }
 }
 if(count!==job.count||job.done!==(completed===total)||(multi&&job.completed!==completed))bad();
 return {copy:newJob(job.room,String(job.year),job.branch),parts,targets};
}
$('import').onclick=()=>$('file').click();
$('file').onchange=e=>{
 const file=e.target.files[0];e.target.value='';if(!file)return;
 return run(async()=>{
  const {copy,parts,targets}=parseBackup(JSON.parse(await file.text()));
  if(!confirm(label(copy)+(targets?' · '+targets.length+'개 방':'')+' 기록을 추가할까요? 직접 저장한 파일만 사용해 주세요.')){status('불러오기를 취소했어요.');return}
  await start(copy,targets);
  for(const part of parts){verify();await appendPage(copy,part)}
  await refresh(copy.id);status(copy.done&&!copy.count?'대화 본문이 없는 기록이에요. 저장한 방 목록으로 다시 추출해 주세요.':'기록을 추가했어요. 이어하기 또는 완료본 다시 받기를 눌러 주세요.');
 });
};
})();
