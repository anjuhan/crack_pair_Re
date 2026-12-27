// ==UserScript==
// @name         크랙 로그 확인 · Pair Log
// @namespace    crack-pair-log
// @version      1.0.0
// @description  열린 방 또는 이어하기 파일의 첫 방을 한 쪽만 확인하고 대화 전문을 연도별 TXT·JSON·JSONL·HTML·CSV·MD로 내보냅니다.
// @match        https://crack.wrtn.ai/*
// @run-at       document-idle
// @grant        GM.getValue
// @grant        GM.setValue
// @grant        GM.deleteValue
// @grant        GM.listValues
// @homepageURL  https://github.com/anjuhan/crack_pair_Re
// @updateURL    https://raw.githubusercontent.com/anjuhan/crack_pair_Re/main/PairLog.user.js
// @downloadURL  https://raw.githubusercontent.com/anjuhan/crack_pair_Re/main/PairLog.user.js
// @noframes
// ==/UserScript==

(() => {
'use strict';
if(location.origin!=='https://crack.wrtn.ai')return;
if(document.getElementById('pair-log-reader-v1'))return;
const host=document.createElement('div');
host.id='pair-log-reader-v1';
host.style.cssText='position:fixed;bottom:78px;left:12px;z-index:2147483647;';
document.documentElement.append(host);
const root=host.attachShadow({mode:'closed'});
root.innerHTML=`<style>
*{box-sizing:border-box;font:14px/1.5 system-ui,sans-serif}
section{padding:17px;color:#173b34;background:#fbfffe;box-shadow:0 10px 42px #143f3933;border:1px solid #beddd4;border-radius:20px;width:min(394px,94vw);max-height:min(790px,calc(100dvh - 94px));overflow:auto;overscroll-behavior:contain}
p,output{display:block;margin:8px 0;color:#506b66;font-size:13px;white-space:pre-line;overflow-wrap:anywhere}
button,select{width:100%;min-width:0;padding:10px;border-radius:12px;border:1px solid #c1ded6;color:#165c4b;background:white;margin:4px 0}
button{font-weight:650;cursor:pointer}button:hover{filter:brightness(.94)}button:disabled{opacity:.5;cursor:default}
#open,#story,#go,#resume{background:#08765b;color:white;border-color:#08765b}
#open{padding:11px 18px;border-radius:28px;width:auto;box-shadow:0 3px 15px #093d3833}
#close{float:right;width:auto;padding:2px 9px;border:0;margin:0}
h1{font:bold italic 23px Georgia,serif;margin:0;color:#135449}
#box,#history{background:#e8f6f1;border-radius:14px;padding:12px;margin-top:10px}
#status,#result{color:#124d40;font-weight:600}
#clear{color:#963750}#progress{position:sticky;top:-17px;background:#fbfffe;padding:4px 0;z-index:3}
.row{display:flex;gap:5px}.row button{padding:8px 4px;font-size:13px}
[hidden]{display:none!important}
</style>
<button id="open">로그 확인</button><section hidden>
<button id="close" aria-label="닫기">✕</button><h1>Pair Log　1.0</h1>
<p>기존 기록은 그대로 두고, 대화가 읽히는지 먼저 확인해요.</p>
<div id="progress"><output id="status" role="status"></output>
<button id="cancel" hidden>일시정지</button><button id="export" hidden>이어하기 JSON 저장</button>
<output id="snapshot"></output></div>
<button id="story">지금 열린 작품의 모든 방 찾기</button>
<button id="import">이어하기 JSON으로 한 쪽 확인</button>
<input type="file" id="file" accept=".json,application/json" hidden>
<button id="here">지금 열린 방 한 쪽 확인</button>
<p>작품별로 찾으면 보관함도 확인해요. 기존 PRIVATE-resume 파일을 쓰면 파일 속 방 목록을 사용해요. 어느 쪽이든 먼저 한 방에서 최대 100개만 읽어요.</p>
<label>저장할 연도 · 한국 시간<select id="year"><option value="all">모든 연도</option><option value="unknown">날짜 미상만</option></select></label>
<div id="box" hidden><output id="result"></output>
<output id="selectedCount"></output><button id="sampleTXT">한 쪽 TXT 저장</button>
<button id="go">전체 기간 백업</button>
<button id="next">다음 방 한 쪽 확인</button></div>
<button id="check">여기서 저장한 기록 확인</button>
<div id="history" hidden>
<select id="jobs" aria-label="로그 확인에서 백업한 기록"></select>
<output id="description"></output>
<button id="resume">이어하기</button>
<div id="formats">
<p>다른 사이트에 넣을 대화 전문 · 연도를 바꿔 다시 저장할 수 있어요.</p>
<div class="row"><button id="txt">TXT</button><button id="json">JSON</button><button id="jsonl">JSONL</button></div>
<div class="row"><button id="html">HTML</button><button id="csv">CSV</button><button id="md">MD</button></div>
<button id="paired">페어 기록장용 JSON</button>
</div>
<button id="clear">이 기록 삭제</button>
</div>
<p>추출하면 모든 연도 원문을 이 기기의 Tampermonkey에 저장하고, 선택한 연도의 TXT를 내려받아요. 다른 형식도 저장할 수 있어요. 외부 사이트에 올리기 전 민감한 내용을 확인하세요.</p>
</section>`;
const $=id=>root.getElementById(id),panel=root.querySelector('section');
const fail=message=>{throw new Error(message)};
const status=message=>{$('status').textContent=message};
const valid=x=>typeof x==='string'&&/^[\w-]{1,180}$/.test(x);
let owner='',session,verifiedSession='',pendingId='',ctl=null,live=null,jobs=[],sample=null,plan=null;
const prefix=()=>'plog.v1.'+owner+'.';
const key=id=>prefix()+id;
const chunkKey=(id,n)=>key(id)+'.'+n;
const label=j=>j.room.title+' · '+(j.group||1)+'개 방';
const focused=()=>jobs.find(j=>j.id===$('jobs').value);
const controls=['story','here','import','close','sampleTXT','year','json','jsonl','md','csv','paired','go','next','check','jobs','resume','html','txt','clear','export'];
const thisYear=new Date(Date.now()+9*3600000).getUTCFullYear();
for(let y=thisYear;y>=2000;y--)$('year').add(new Option(y+'년',String(y)));
setYear(thisYear);
$('year').onchange=()=>{showChoice();if(sample)status('저장할 연도를 바꿨어요. 아래에서 대화 수를 확인하세요.')};
function choose(){
 showChoice();
 const j=focused();
 $('history').hidden=!j;
 $('formats').hidden=!j?.done||!j.count;
 $('resume').hidden=!j||j.done;
 $('resume').textContent=j?.done?'대화 TXT 저장':'저장한 다음 쪽부터 이어하기';
 $('description').textContent=j?label(j)+'\n'+j.completed+'개 방 완료 · '+j.pages+'쪽 · 본문 '+j.count+'개':'';
 $('export').hidden=!live&&!j;
}
function resetTest(){
 plan=null;sample=null;$('selectedCount').textContent='';$('box').hidden=true;$('result').textContent='';
}
function wipe(){
 resetTest();owner='';session=undefined;verifiedSession='';jobs=[];
 $('jobs').replaceChildren();choose();$('snapshot').textContent='';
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
   try{await refresh(pendingId);if(jobs.length)msg+='\n저장 기록에서 이어할 수 있어요.'}catch{msg+='\n저장 목록을 다시 확인해 주세요.'}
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

$('open').onclick=()=>{panel.hidden=false;$('open').hidden=true};
$('close').onclick=()=>{if(ctl)return;wipe();panel.hidden=true;$('open').hidden=false;status('')};
$('cancel').onclick=()=>ctl?.abort();
$('jobs').onchange=choose;
$('check').onclick=()=>run(async()=>{await refresh();status(jobs.length?'로그 확인에서 저장한 기록이에요.':'여기서 시작한 백업이 없어요. 예전 파일은 위에서 열어 주세요.')});
function body(m){
 // Only traverse text-bearing fields of the visible message body.
 function readText(v,depth=0){
  if(depth>5||!v)return '';
  if(typeof v==='string')return v;
  if(Array.isArray(v))return v.map(x=>readText(x,depth+1)).filter(Boolean).join('\n');
  if(typeof v!=='object')return '';
  for(const k of ['text','content','parts','children','value','body','message','blocks']){
   const t=readText(v[k],depth+1);
   if(t.trim())return t;
  }
  return '';
 }
 for(const field of ['content','text','message','body','contents','answer','messageText','dialogue','parts','blocks']){
  const t=readText(m[field]);if(t.trim())return t;
 }
 return '';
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
  const origin=typeof m.chatId==='string'?m.chatId:m.chatId?._id;
  if(!job.branch&&origin&&origin!==roomId){skipped.otherRoom++;continue}
  let role=String(m.role||'').trim().toLowerCase();
  if(['assistant','ai','bot','character','model'].includes(role))role='assistant';
  else if(role!=='user'){skipped.otherRole++;continue}
  const text=body(m);
  if(!text){skipped.empty++;continue}
  const mid=[m._id,m.id,m.turnId].find(v=>typeof v==='string'&&v||Number.isSafeInteger(v));
  const id=mid!=null?role+'-'+mid:'';
  if(id&&seen.has(id)){skipped.duplicate++;continue}
  if(id)seen.add(id);
  const {ms,estimated}=dateOf(m);
  messages.push({id,role,text,at:Number.isFinite(ms)?new Date(ms).toISOString():null,...(estimated?{estimated:true}:{})});
 }
 return {messages,skipped};
}
function download(data,filename,ext='json'){
 const a=document.createElement('a');
 a.href=URL.createObjectURL(data instanceof Blob?data:new Blob([JSON.stringify(data)],{type:'application/json'}));
 a.download=filename+'.'+ext;a.click();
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
// The reader is a standalone document. All chat strings enter the DOM via textContent.
function readArchive(){
 'use strict';
 const by=id=>document.getElementById(id);
 const data=JSON.parse(by('pair-data').textContent);
 by('pair-data').remove();
 const rows=data.messages,rooms=data.rooms||[{roomNo:1,title:data.room,count:rows.length}];
 by('heading').textContent=data.room;
 document.title=data.room+' · Pair Recap';
 by('summary').textContent=(data.sample?'한 쪽 테스트 · ':'')+(data.year==='all'?'전체 기간':data.year==='unknown'?'날짜 미상':data.year+'년')+' · '+rooms.length+'개 방 · 대화 '+rows.length.toLocaleString()+'개';
 const pick=by('pick'),q=by('q'),output=by('messages'),pageSize=50;
 for(const r of rooms)pick.add(new Option('방 '+r.roomNo+' · '+r.title+' ('+r.count+')',r.roomNo));
 let page=0,hits=[],searchTimer;
 const node=(parent,tag,text,cls)=>{const e=document.createElement(tag);e.textContent=text;e.className=cls||'';parent.append(e);return e};
 const fmt=new Intl.DateTimeFormat('ko-KR',{timeZone:'Asia/Seoul',dateStyle:'medium',timeStyle:'short'});
 function render(){
  output.replaceChildren();
  let prev=0;
  const n=hits.length,pages=Math.max(1,Math.ceil(n/pageSize));
  by('position').textContent=n.toLocaleString()+'개 · '+(page+1)+' / '+pages+'쪽';
  by('prev').disabled=!page;by('next').disabled=page>=pages-1;
  for(const i of hits.slice(page*pageSize,page*pageSize+pageSize)){
   const m=rows[i],no=m.roomNo||1;
   if(no!==prev){node(output,'h2','방 '+no+' · '+rooms[no-1].title);prev=no}
   const item=node(output,'article','',m.role==='user'?'me':'ai');
   const time=m.at&&Number.isFinite(Date.parse(m.at))?' · '+fmt.format(new Date(m.at))+(m.estimated?' (추정)':''):'';
   node(item,'small',(m.role==='user'?'내 입력':'AI 답변')+' · #'+(i+1)+time);
   node(item,'div',m.text);
  }
  if(!n)node(output,'h2','조건에 맞는 대화가 없어요.');
 }
 function filter(){
  const word=q.value.trim().toLowerCase(),room=Number(pick.value);
  hits=[];page=0;
  for(let i=0;i<rows.length;i++){
   const m=rows[i],no=m.roomNo||1;
   if(room&&room!==no)continue;
   if(word&&!m.text.toLowerCase().includes(word)&&!rooms[no-1].title.toLowerCase().includes(word))continue;
   hits.push(i);
  }
  render();window.scrollTo(0,0);
 }
 q.oninput=()=>{clearTimeout(searchTimer);searchTimer=setTimeout(filter,200)};
 pick.onchange=filter;
 by('prev').onclick=()=>{if(page>0)page--;render();window.scrollTo(0,0)};
 by('next').onclick=()=>{if((page+1)*pageSize<hits.length)page++;render();window.scrollTo(0,0)};
 filter();
}
function htmlArchive(jsonBlob){
 const start=`<!doctype html><html lang="ko"><head><meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1">
<meta http-equiv="Content-Security-Policy" content="default-src 'none';style-src 'unsafe-inline';script-src 'unsafe-inline';connect-src 'none';base-uri 'none';form-action 'none'">
<title>Pair Recap</title><style>
*{box-sizing:border-box}body{margin:auto;max-width:870px;padding:24px 15px;color:#392f4e;background:#faf8fd;font:15px/1.75 system-ui,sans-serif;overflow-wrap:anywhere}
header{padding:10px 5px}b{font:italic bold 24px Georgia;color:#6c4e99}h1{font-size:21px;margin:10px 0 0}p{margin:3px 0;color:#766986;font-size:13px}
nav{position:sticky;top:0;background:#faf8fd;padding:9px 0 13px;border-bottom:1px solid #ded5ee;z-index:1}
input,select,button{font:inherit;color:inherit;padding:7px 10px;border-radius:12px;background:white;border:1px solid #ddd4e9;width:100%;min-width:0}select{margin-bottom:7px}
button{width:auto;cursor:pointer;font-size:13px}button:disabled{opacity:.42}
section{display:flex;align-items:center;justify-content:space-between;margin-top:8px}span{color:#6c4e99;font-size:13px}
h2{font-size:14px;color:#76658d;text-align:center;margin:27px auto}article{width:fit-content;max-width:90%;margin:15px 0}small{font-size:12px;color:#766987;display:block;padding:0 5px 4px}
article div{background:#fff;border:1px solid #e7e1f0;padding:14px 17px;border-radius:4px 18px 18px 18px;white-space:pre-wrap}
.me{margin-left:auto}.me small{text-align:right}.me div{background:#ede5ff;border-radius:18px 4px 18px 18px}
</style></head><body><header><b>Pair Recap ♡</b><h1 id="heading"></h1><p id="summary"></p></header>
<nav><select id="pick" aria-label="방 선택"><option value="0">모든 방</option></select><input type="search" id="q" placeholder="제목 또는 대사 검색" aria-label="검색">
<section><button id="prev">← 이전</button><span id="position"></span><button id="next">다음 →</button></section></nav>
<main id="messages"></main><p>개인용 원문 · 한국 시간 기준 · 이미지와 링크는 텍스트로 표시합니다.</p>
<script id="pair-data" type="application/json">`;
 return new Blob([start,jsonBlob,'</script><script>(',readArchive.toString(),')();</script></body></html>'],{type:'text/html;charset=utf-8'});
}
function encodeForPage(value){
 return JSON.stringify(value).replace(/</g,'\\u003c');
}

function orderRoom(entries){
 const dated=entries.filter(m=>m.at);
 if(!dated.length||dated[0].at>=dated.at(-1).at)entries.reverse();
 if(dated.length===entries.length)entries.sort((a,b)=>a.at.localeCompare(b.at));
 return entries;
}
function* byRoom(parts){
 let rows=[];
 for(const p of parts){
  for(const m of p.messages)rows.push(m);
  if(p.next)continue;
  yield orderRoom(rows);
  rows=[];
 }
 if(rows.length)fail('마지막 방의 이어지는 대화가 있어요. 먼저 추출을 완료하세요.');
}
function finish(job,parts,targets,format='json',isSample=false){
 verify();
 const skipped=emptyStats(),rooms=[],chunks=[];
 let count=0,approx=0,entries=[];
 // Never interleave different storylines. Serialize one room at a time.
 for(const part of parts){
  for(const k of Object.keys(skipped))skipped[k]+=part.skipped[k];
  for(const {role,at,text,estimated} of part.messages){
   const entry={role,at,text};
   if(estimated===true){entry.estimated=true;approx++}
   if(job.group)entry.roomNo=rooms.length+1;
   entries.push(entry);
  }
  if(part.next)continue;
  orderRoom(entries);
  rooms.push({roomNo:rooms.length+1,title:targets[rooms.length].title,count:entries.length});
  if(entries.length){
   if(count)chunks.push(',');
   for(let i=0;i<entries.length;i+=500){
    const segment=entries.slice(i,i+500);
    if(i)chunks.push(',');
    chunks.push(new Blob([segment.map(encodeForPage).join(',')]));
   }
   count+=entries.length;
  }
  entries=[];
 }
 if(rooms.length!==targets.length||entries.length||count!==job.count)fail('완료 기록에서 일부 대화를 확인할 수 없어요.');
 const data={format:'pairnote.log.v1',room:job.room.title,year:job.year,timeZone:'Asia/Seoul',savedAt:new Date(job.updated).toISOString(),includeBranch:job.branch,estimatedCount:approx,skipped};
 if(job.group)data.rooms=rooms;
 if(isSample)data.sample=true;
 const stem='PairRecap-'+(isSample?'sample-':'')+job.year+(job.group?'-'+job.group+'rooms':'')+'-private-'+Date.now();
 const blob=new Blob([encodeForPage(data).slice(0,-1),',"messages":[',...chunks,']}'],{type:'application/json'});
 download(format==='html'?htmlArchive(blob):blob,stem,format);
}

function yearOf(message){
 if(!message.at)return 'unknown';
 const ms=Date.parse(message.at);
 return Number.isFinite(ms)?String(new Date(ms+32400000).getUTCFullYear()):'unknown';
}
function chosen(parts,year){
 return parts.map(p=>{
  if(year==='all')return p;
  const skipped={...p.skipped};
  const messages=p.messages.filter(m=>{
   const y=yearOf(m);
   if(y===year)return true;
   if(y==='unknown')skipped.undated++;
   else skipped.otherYear++;
   return false;
  });
  return {...p,skipped,messages};
 });
}
function setYear(year){
 const value=String(year);
 if(value==='all'||value==='unknown'||/^20\d\d$/.test(value))$('year').value=value;
 if(!$('year').value)$('year').value='all';
}
function showChoice(){
 if(!sample)return;
 const y=$('year').value;
 const n=chosen([sample.part],y)[0].messages.length;
 $('sampleTXT').disabled=!!ctl||!n;
 $('go').disabled=!!ctl||(!n&&sample.part.messages.every(m=>!m.at));
 $('selectedCount').textContent=(y==='all'?'모든 연도':y==='unknown'?'날짜 미상':y+'년')+' · 이 쪽에서 '+n+'개'+(!n?'\n다른 연도나 모든 연도로 먼저 확인해 보세요.':'');
}
function csvCell(v){
 const text=String(v);
 return '"'+(/^[\s]*[=+@-]/.test(text)?"'":'')+text.replace(/"/g,'""')+'"';
}
// General-purpose transcripts contain only role and content. The reader keeps the room boundaries.
function transcript(parts,fmt,filename){
 const chunks=[fmt==='json'?'[':fmt==='csv'?'\ufeffrole,content\r\n':''];
 let first=true;
 for(const rows of byRoom(parts)){
  const batch=[];
  for(const m of rows){
   const entry={role:m.role,content:m.text};
   if(fmt==='json')batch.push((first?'':',\n')+JSON.stringify(entry));
   else if(fmt==='jsonl')batch.push(JSON.stringify(entry)+'\n');
   else if(fmt==='csv')batch.push(entry.role+','+csvCell(entry.content)+'\r\n');
   else if(fmt==='md')batch.push('## '+entry.role+'\n\n'+entry.content+'\n\n');
   else batch.push((first?'':'\n\n===\n\n')+'['+entry.role+' message]\n\n'+entry.content);
   first=false;
  }
  if(batch.length)chunks.push(new Blob(batch));
 }
 if(first)fail('이 조건에 맞는 대화가 없어요.');
 if(fmt==='json')chunks.push(']');
 const mime={json:'application/json',jsonl:'application/x-ndjson',txt:'text/plain',md:'text/markdown',csv:'text/csv'};
 download(new Blob(chunks,{type:mime[fmt]+';charset=utf-8'}),filename,fmt);
}
function sendLog(job,parts,targets,fmt='txt',one=false){
 verify();
 const year=$('year').value||'all',selected=chosen(parts,year);
 let count=0,unknown=0,estimated=0;
 for(const p of parts)for(const m of p.messages)if(!m.at)unknown++;
 for(const p of selected)for(const m of p.messages){count++;if(m.estimated)estimated++}
 if(!count){
  status('본문 '+job.count+'개를 읽었지만 이 연도에 해당하는 대화가 없어요. 날짜 미상 '+unknown+'개. 모든 연도로 바꾼 뒤 다시 저장하세요.');
  return;
 }
 if(fmt==='html'||fmt==='paired'){
  finish({...job,year,count},selected,targets,fmt==='paired'?'json':'html',one);
 }else{
  transcript(selected,fmt,'PairLog-'+year+(one?'-sample':'')+'-'+Date.now());
 }
 status((one?'한 쪽 시험용 · ':'')+(fmt==='paired'?'페어 기록장 JSON':fmt.toUpperCase())+' 다운로드 요청 · '+count+'개\nID로 시각 추정 '+estimated+'개 · 전체 중 날짜 미상 '+unknown+'개');
}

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
   job.year!=='all'||typeof job.branch!=='boolean'||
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
     job.year!=='all')bad();
   if(m.id)ids.add(m.id);count++;
  }
 }
 if(count!==job.count||job.done!==(completed===total)||(multi&&job.completed!==completed))bad();
 return {copy:newJob(job.room,String(job.year),job.branch),parts,targets};
}
function fromCheckpoint(value){
 const {format,owner:account,job,targets}=value||{};
 if(!['pairrecap.resume.v2','pairrecap.resume.v3'].includes(format)||account!==owner)
  fail('같은 크랙 계정에서 직접 내보낸 이어하기 JSON을 선택해 주세요.');
 const multi=format==='pairrecap.resume.v3',list=multi?targets:[job?.room];
 const isRoom=r=>valid(r?.id)&&typeof r.title==='string'&&r.title.length<=400;
 if(!isRoom(job?.room)||!Array.isArray(list)||!list.length||list.some(r=>!isRoom(r))||
  (multi&&job.group!==list.length)||new Set(list.map(r=>r.id)).size!==list.length||typeof job.branch!=='boolean')
  fail('방 목록을 읽을 수 없어요. 기존 파일을 확인해 주세요.');
 // Ignore saved counts, cursors and old messages. These may belong to a failed run.
 return {room:{id:job.room.id,title:job.room.title},targets:list.map(({id,title})=>({id,title})),branch:job.branch,index:0};
}
function describe(rows,part){
 const n=part.messages.length,u=part.messages.filter(m=>m.role==='user').length;
 const a=part.skipped;
 const clean=['조회 '+rows.length+'개 · 본문 '+n+'개','내 입력 '+u+'개 · AI 답변 '+(n-u)+'개','날짜 미상도 포함 · '+part.messages.filter(m=>!m.at).length+'개'];
 if(!n){
  const types={string:0,object:0,array:0,other:0};
  for(const m of rows){
   const v=m?.content;
   types[typeof v==='string'?'string':Array.isArray(v)?'array':v&&typeof v==='object'?'object':'other']++;
  }
  clean.push('빈 본문 '+a.empty+' · 역할 제외 '+a.otherRole+' · 분기 제외 '+a.otherRoom+' · 삭제 '+a.deleted,
   'content 문자열 '+types.string+' · 배열 '+types.array+' · 객체 '+types.object+' · 기타 '+types.other);
 }
 return clean.join('\n');
}
async function readPage(room,cursor){
 const data=await request('crack-gen/v3/chats/'+room.id+'/messages',{limit:100,...(cursor?{cursor}:{})});
 if(!Array.isArray(data?.messages))fail('크랙의 메시지 목록 형식을 확인하지 못했어요.');
 return data;
}
async function probe(){
 sample=null;$('selectedCount').textContent='';$('box').hidden=true;
 const target=plan.targets[plan.index];
 status('한 쪽만 읽는 중…');
 const data=await readPage(target,'');
 const job=newJob(target,'all',plan.branch);
 const part={...pack(data.messages,job,new Set(),target.id),index:0,next:nextCursor(data,new Set())};
 job.count=part.messages.length;
 $('result').textContent=plan.targets.length+'개 방 중 '+(plan.index+1)+'번째 방\n'+describe(data.messages,part);
 $('box').hidden=false;$('next').hidden=plan.index+1>=plan.targets.length;
 $('sampleTXT').hidden=$('go').hidden=!job.count;
 if(!job.count){status('본문 0개 · 전체 백업을 시작하지 않았어요.');return}
 sample={target,job,part};showChoice();
 $('go').textContent=plan.targets.length+'개 방 대화 추출';
 status(!part.messages.some(m=>m.at)&&$('year').value!=='all'&&$('year').value!=='unknown'
  ?'본문이 있어요. 날짜를 확인할 수 없어 연도를 ‘모든 연도’로 바꾸면 TXT를 받을 수 있어요.'
  :'한 쪽 확인 성공 · TXT로 내용을 먼저 확인하세요.');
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

$('story').onclick=()=>run(async()=>{
 resetTest();
 const match=/\/stories\/([\w-]{1,180})\/episodes\/([\w-]{1,180})(?:\/|$)/.exec(location.pathname||'');
 if(!match)fail('원하는 작품의 채팅방을 먼저 열어 주세요.');
 const [,story,roomId]=match;
 const found=new Map(),folders=new Set();
 let title='';
 function collect(rows){
  for(const c of rows){
   if(!valid(c?._id))continue;
   const key=[c.story?._id,c.story?.id,c.storyId?._id,c.storyId?.id,c.storyId,c.story].find(valid);
   if(key!==story)continue;
   const text=v=>typeof v==='string'?v.trim().slice(0,400):'';
   title=title||text(c.story?.name)||text(c.story?.title)||text(c.storyId?.name);
   found.set(c._id,{id:c._id,title:text(c.title)||found.get(c._id)?.title||title||'제목 없는 방'});
  }
  status('같은 작품의 방 '+found.size+'개 확인 중…');
 }
 const path='crack-gen/v3/chats';
 await enumerate(path,'chats',collect);
 await enumerate('crack-gen/chat-folders','folders',rows=>rows.forEach(f=>{if(valid(f?._id))folders.add(f._id)}));
 for(const folderId of folders)await enumerate(path,'chats',collect,{folderId});
 if(!found.has(roomId))fail('목록에서 현재 방의 작품을 확인할 수 없어요. 지금 열린 방만 확인하거나 이어하기 JSON을 선택해 주세요.');
 const targets=[found.get(roomId),...[...found.values()].filter(t=>t.id!==roomId)];
 plan={room:{id:story,title:title||'현재 작품'},targets,index:0,branch:true};
 await probe();
});
$('here').onclick=()=>run(async()=>{
 resetTest();
 const match=/\/stories\/[\w-]+\/episodes\/([\w-]{1,180})(?:\/|$)/.exec(location.pathname||'');
 if(!match)fail('크랙에서 대화가 보이는 방을 열거나 이어하기 JSON을 선택해 주세요.');
 const room={id:match[1],title:'열린 채팅방'};
 plan={room,targets:[room],index:0,branch:true};
 await probe();
});
$('next').onclick=()=>run(async()=>{
 if(!plan||plan.index+1>=plan.targets.length)fail('다음 방이 없어요.');
 plan.index++;await probe();
});
$('sampleTXT').onclick=()=>run(async()=>{
 if(!sample)fail('먼저 한 쪽을 확인해 주세요.');
 sendLog({...sample.job,pages:1},[{...sample.part,next:''}],[sample.target],'txt',true);
},true);
async function scan(job){
 pendingId=job.id;
 const targets=await roster(job),parts=await loadParts(job),ids=new Set(),cursors=new Set();
 let i=0;
 for(const page of parts){
  if(page.index!==i)fail('저장한 방 순서를 확인하지 못했어요.');
  for(const m of page.messages)if(m.id)ids.add(m.id);
  if(page.next)cursors.add(page.next);
  else{i++;cursors.clear()}
 }
 if(i!==(job.completed||0)||job.done!==(i===targets.length))fail('저장 위치를 확인할 수 없어요.');
 let cursor=parts.at(-1)?.next||'';
 live={job,parts,targets:job.group?targets:undefined};
 $('export').hidden=false;$('export').disabled=false;
 while(!job.done){
  if(cursors.size>=3000)fail('한 방에서 조회 가능한 쪽 수를 넘었어요.');
  const target=targets[i];
  status((i+1)+' / '+targets.length+'번째 방 · '+job.pages+'쪽 저장 · 본문 '+job.count+'개');
  const data=await readPage(target,cursor);
  const page={...pack(data.messages,job,ids,target.id),index:i,next:nextCursor(data,cursors)};
  if(!page.messages.length&&page.skipped.empty>0&&!page.skipped.duplicate)
   fail('본문을 인식하지 못해 이 쪽 앞에서 멈췄어요. '+describe(data.messages,page));
  await appendPage(job,page);
  parts.push(page);cursor=page.next;
  if(!cursor){i++;cursors.clear()}
  verify();
 }
 await refresh(job.id);sendLog(job,parts,targets);
}
$('go').onclick=()=>run(async()=>{
 if(!sample?.job.count||!plan)fail('본문이 있는 한 쪽을 먼저 확인해 주세요.');
 const ordered=[plan.targets[plan.index],...plan.targets.filter((r,i)=>i!==plan.index)];
 const job=newJob(plan.room,'all',plan.branch);
 await start(job,ordered.length===1&&plan.room.id===ordered[0].id?undefined:ordered);
 await appendPage(job,sample.part);
 resetTest();await scan(job);
});
$('resume').onclick=()=>run(async()=>{
 const job=await activeJob();
 if(job.done){sendLog(job,await loadParts(job),await roster(job));return}
 await scan(job);
});
for(const fmt of ['html','txt','json','jsonl','csv','md','paired'])$(fmt).onclick=()=>run(async()=>{
 const job=await activeJob();
 if(!job.done||!job.count)fail('본문이 들어 있는 완료 기록을 선택해 주세요.');
 status(fmt.toUpperCase()+' 파일을 만들고 있어요…');
 sendLog(job,await loadParts(job),await roster(job),fmt);
},true);
$('clear').onclick=()=>run(async()=>{
 const job=await activeJob();
 if(!confirm(label(job)+' 기기 저장 기록만 지울까요? 내려받은 파일은 남아요.')){status('기록을 유지했어요.');return}
 for(const k of await GM.listValues())if(k.startsWith(key(job.id)+'.'))await GM.deleteValue(k);
 await GM.deleteValue(key(job.id));await refresh();status('선택한 기기 저장 기록을 지웠어요.');
});
function snapshot(job,parts,targets){
 if(session!==current()||!owner)fail('로그인이 바뀌었어요. 저장 기록을 다시 확인해 주세요.');
 if(parts.length!==job.pages)fail('기기 저장을 마치는 중이에요. 잠시 후 다시 눌러 주세요.');
 const meta={source:'pair-log-v1',format:job.group?'pairrecap.resume.v3':'pairrecap.resume.v2',owner,job,targets};
 const chunks=[JSON.stringify(meta).slice(0,-1),',"parts":['];
 for(let i=0;i<parts.length;i++){
  if(i)chunks.push(',');
  chunks.push(new Blob([JSON.stringify(parts[i])]));
 }
 chunks.push(']}');
 download(new Blob(chunks,{type:'application/json'}),'PairLog-'+job.year+'-PRIVATE-resume-'+Date.now());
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
   if(!jobs.length){status('아직 저장할 대화가 없어요. 먼저 한 쪽을 확인해 주세요.');return}
   if(jobs.length>1){status('기기에 저장한 기록에서 원하는 항목을 고른 다음 이어하기 JSON 저장을 눌러 주세요.');return}
  }
  const job=await activeJob(),parts=await loadParts(job);
  const targets=job.group?await roster(job):undefined;
  verify();snapshot(job,parts,targets);
  status(label(job)+' · 개인 보관용이에요.');
 },true);
};

$('import').onclick=()=>$('file').click();
$('file').onchange=e=>{
 const file=e.target.files[0];e.target.value='';if(!file)return;
 return run(async()=>{
  resetTest();
  const input=JSON.parse(await file.text());
  plan=fromCheckpoint(input);
  if(input.job.year!=='all')setYear(input.job.year);
  if(input.source==='pair-log-v1'&&input.job.count>0){
   const {copy,parts,targets}=parseBackup(input);
   if(confirm('이 파일에 대화 '+input.job.count+'개가 있어요. 새로 조회하지 않고 저장한 기록을 불러올까요?')){
    resetTest();await start(copy,targets);
    for(const part of parts){verify();await appendPage(copy,part)}
    await refresh(copy.id);status('기록을 불러왔어요. 아래에서 저장하거나 이어할 수 있어요.');return;
   }
  }
  await probe();
 });
};
})();
