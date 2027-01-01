(function(){
  'use strict';
  const archiveCore=window.SamBArchive;
  const panel=document.getElementById('samb-panel'), hud=document.querySelector('.samb-v2-hud'),
    launcher=document.getElementById('samb-greet'), close=document.getElementById('samb-close'),
    form=document.getElementById('samb-form'), input=document.getElementById('samb-input'),
    send=document.getElementById('samb-send'), transcript=document.getElementById('samb-transcript'),
    live=document.getElementById('samb-live'), status=document.getElementById('samb-chat-status'),
    beam=document.getElementById('samb-projection'), wedge=beam.querySelector('polygon'),
    rays=beam.querySelector('polyline'), reduce=matchMedia('(prefers-reduced-motion: reduce)'),
    nodes=[...document.querySelectorAll('[data-samb-sprite]')];
  const base=new URL('.',document.currentScript.src);
  const states={
    idle:{name:'idle',cols:1,rows:1,n:1,d:0},
    blink:{name:'blink',cols:7,rows:1,n:7,d:.26},
    attention:{name:'attention',cols:8,rows:4,n:26,d:1.04},
    thinking:{name:'thinking',cols:8,rows:8,n:62,d:2.6,loop:true},
    responding:{name:'responding',cols:8,rows:9,n:72,d:3,loop:true},
    success:{name:'success',cols:8,rows:4,n:28,d:1.13},
    error:{name:'error',cols:1,rows:1,n:1,d:0}
  };
  const loaded=new Set(), pending={}; let active='idle',started=0,anim=0,blinkTimer=0,last='',open=false,busy=false,request=0,typingTimer=0;
  let archiveSignature=null;
  const asset=name=>new URL(name+'.png',base).href;
  function preload(name){
    if(pending[name])return pending[name];
    pending[name]=new Promise(resolve=>{
      const im=new Image();
      im.onload=()=>{loaded.add(name);resolve(true);};
      im.onerror=()=>{delete pending[name];resolve(false);};
      im.src=asset(name);
    });return pending[name];
  }
  function draw(name,frame){
    if(reduce.matches||!loaded.has(name)){name='idle';frame=0;}
    const s=states[name], key=name+':'+frame;
    if(key===last)return;last=key;
    const x=frame%s.cols,y=Math.floor(frame/s.cols);
    for(const node of nodes){
      node.style.backgroundImage='url("'+asset(name)+'")';
      node.style.backgroundSize=(s.cols*100)+'% '+(s.rows*100)+'%';
      node.style.backgroundPosition=(s.cols>1?x*100/(s.cols-1):0)+'% '+(s.rows>1?y*100/(s.rows-1):0)+'%';
    }
  }
  function idleBlink(){
    clearTimeout(blinkTimer);
    if(!reduce.matches&&!document.hidden&&active==='idle'){
      blinkTimer=setTimeout(()=>setState('blink'),3000+Math.random()*2000);
    }
  }
  function render(now){
    if(document.hidden||reduce.matches){draw('idle',0);anim=0;return;}
    const s=states[active],elapsed=(now-started)/1000;
    if(s.d&&!s.loop&&elapsed>=s.d){setState('idle');return;}
    draw(active,s.d?Math.min(s.n-1,Math.floor(((s.loop?elapsed%s.d:elapsed)/s.d)*s.n)):0);
    if(s.d)anim=requestAnimationFrame(render);else anim=0;
  }
  function setState(name){
    clearTimeout(blinkTimer);if(anim)cancelAnimationFrame(anim);anim=0;
    active=reduce.matches?'idle':name;started=performance.now();last='';
    draw(active,0);if(states[active].d&&!document.hidden)anim=requestAnimationFrame(render);else idleBlink();
  }
  preload('idle').then(()=>{last='';draw('idle',0);idleBlink();});
  preload('blink');
  const warmAssets=()=>Promise.all(['attention','thinking','responding','success','error'].map(preload));
  let geometryFrame=0;
  function beamGeometry(){
    geometryFrame=0;if(!open)return;
    const a=launcher.getBoundingClientRect(),b=panel.getBoundingClientRect();
    const x=a.left+a.width*.613266129, y=a.top+a.height*.134471718;
    const mobile=matchMedia('(max-width:700px)').matches;
    const p1=mobile?[b.left,b.bottom]:[b.left,b.top];
    const p2=mobile?[b.right,b.bottom]:[b.left,b.bottom];
    beam.setAttribute('viewBox','0 0 '+innerWidth+' '+innerHeight);
    wedge.setAttribute('points', x+','+y+' '+p1.join(',')+' '+p2.join(','));
    rays.setAttribute('points',p1.join(',')+' '+x+','+y+' '+p2.join(','));
    const gradient=beam.querySelector('#samb-beam-gradient');gradient.setAttribute('x1',x);gradient.setAttribute('y1',y);
    gradient.setAttribute('x2',(p1[0]+p2[0])/2);gradient.setAttribute('y2',(p1[1]+p2[1])/2);
  }
  function queueGeometry(){if(open&&!geometryFrame)geometryFrame=requestAnimationFrame(beamGeometry);}
  function setStatus(s){status.textContent=s;}
  function openPanel(){
    if(open)return;open=true;panel.hidden=false;hud.classList.add('is-projecting');beam.classList.add('is-projecting');
    launcher.setAttribute('aria-expanded','true');beamGeometry();warmAssets();
    if(!transcript.children.length)addBot('Public archive online. Ask me about released records, or select a suggested topic.',[],false);
    if(!busy)setState('attention');
    setTimeout(()=>{if(open)input.focus({preventScroll:true});},0);
  }
  function closePanel(){
    if(!open)return;open=false;panel.hidden=true;hud.classList.remove('is-projecting');beam.classList.remove('is-projecting');
    launcher.setAttribute('aria-expanded','false');setState('idle');launcher.focus({preventScroll:true});
  }
  launcher.addEventListener('click',()=>open?closePanel():openPanel());close.addEventListener('click',closePanel);
  document.addEventListener('keydown',e=>{if(e.key==='Escape'&&open){e.stopPropagation();closePanel();}});
  addEventListener('resize',queueGeometry,{passive:true});if(window.visualViewport)visualViewport.addEventListener('resize',queueGeometry,{passive:true});
  if(window.ResizeObserver)new ResizeObserver(queueGeometry).observe(panel);
  document.addEventListener('visibilitychange',()=>{if(document.hidden){clearTimeout(blinkTimer);if(anim)cancelAnimationFrame(anim);anim=0;}else{if(busy&&open)setState('responding');else setState('idle');}});
  reduce.addEventListener?.('change',()=>{last='';setState('idle');if(reduce.matches)finishTyping?.();});
  document.getElementById('nav-trigger')?.addEventListener('click',()=>{if(open)closePanel();setState('attention');});
  async function getRecords(){
    const mod=await import(new URL('public-canon.mjs',base));
    const archive=archiveCore.validate(await mod.loadPublished());
    const sig=JSON.stringify(archive.records);
    if(archiveSignature!==null&&sig!==archiveSignature&&aiReady)stopLocalAI('Archive updated. Re-enable local AI to refresh its index.');
    archiveSignature=sig;
    return archive;
  }
  const aiButton=document.getElementById('samb-enable-ai'),aiNote=document.getElementById('samb-ai-note');
  let aiWorker=null,aiReady=false,aiGeneration=0,aiSeq=0,aiPending=new Map();
  function aiState(state,label,note){
    aiButton.dataset.state=state;aiButton.textContent=label;aiButton.setAttribute('aria-pressed',state==='ready'?'true':'false');aiNote.textContent=note;
  }
  function stopLocalAI(message='Optional ~44 MB once; answers stay approved.'){
    aiGeneration++;aiReady=false;if(aiWorker){aiWorker.terminate();aiWorker=null;}
    for(const p of aiPending.values()){clearTimeout(p.timer);p.reject(new Error('Local model stopped'))}aiPending.clear();
    aiState('off','Enable local AI',message);
  }
  function aiAsk(type,data,timeout){
    if(!aiWorker)return Promise.reject(new Error('No local model'));
    const id=++aiSeq;
    return new Promise((resolve,reject)=>{
      const timer=setTimeout(()=>{aiPending.delete(id);reject(new Error('Local AI timed out'));},timeout);
      aiPending.set(id,{resolve,reject,timer});aiWorker.postMessage({id,type,...data});
    });
  }
  async function enableLocalAI(){
    if(aiWorker||aiButton.dataset.state==='loading'){stopLocalAI();return;}
    const gen=++aiGeneration;aiState('loading','Cancel local AI','Preparing on-device model (~44 MB)…');
    try{
      const archive=await getRecords();if(gen!==aiGeneration)return;
      aiWorker=new Worker(new URL('local-ai/sam-b-local-worker.mjs',base),{type:'module'});
      aiWorker.onmessage=e=>{
        if(gen!==aiGeneration)return;const m=e.data,p=aiPending.get(m.id);if(!p)return;
        if(m.type==='progress'){aiNote.textContent='Loading local model '+(m.progress??0)+'% (per file)…';return;}
        aiPending.delete(m.id);clearTimeout(p.timer);if(m.type==='error')p.reject(new Error(m.message));else p.resolve(m.result??m.type);
      };
      aiWorker.onerror=()=>{if(gen===aiGeneration)stopLocalAI('Local AI unavailable. Exact archive lookup still works.');};
      await aiAsk('init',{records:archive.records},90000);if(gen!==aiGeneration)return;
      aiReady=true;aiState('ready','Local AI on','On-device semantic matching; click to turn off.');
    }catch(e){if(gen===aiGeneration)stopLocalAI('Local AI unavailable. Exact archive lookup still works.');}
  }
  aiButton.addEventListener('click',enableLocalAI);
    function trimTranscript(){while(transcript.children.length>30)transcript.firstElementChild.remove();}
  function message(role){
    trimTranscript();transcript.querySelectorAll('.samb-caret').forEach(el=>el.remove());const row=document.createElement('div'),who=document.createElement('span'),body=document.createElement('span');
    row.className='samb-message '+role;who.className='samb-speaker';who.textContent=role==='user'?'YOU //':'SAM-B //';
    body.className='samb-message-text';row.append(who,body);transcript.append(row);return body;
  }
  function scroll(){transcript.scrollTop=transcript.scrollHeight;}
  function appendLinks(body, links){
    for(const info of links){
      if(!Object.hasOwn(archiveCore.destinations,info.link))continue;
      const a=document.createElement('a');a.href=info.link;a.textContent=info.label+' ↗';
      a.addEventListener('click',()=>{closePanel();});
      body.append(a);
    }
  }
  let finishTyping=null;
  function addBot(answer,links=[],animate=true,token=request){
    const body=message('bot'),text=document.createTextNode(''),caret=document.createElement('span');
    caret.className='samb-caret';caret.textContent='▌';body.append(text,caret);scroll();
    let pos=0,done=false;
    function finish(){
      if(done)return;done=true;clearTimeout(typingTimer);finishTyping=null;
      text.nodeValue=answer;appendLinks(body,links);
      if(token===request){busy=false;send.disabled=false;setStatus('PUBLIC ARCHIVE');live.textContent=answer;setState(open?'success':'idle');}
      scroll();
      return body;
    }
    finishTyping=finish;
    if(!animate||reduce.matches){finish();return;}
    if(open)setState('responding');setStatus('TRANSMITTING');
    function step(){
      if(token!==request){clearTimeout(typingTimer);return;}
      pos+=3;text.nodeValue=answer.slice(0,pos);scroll();
      if(pos>=answer.length){finish();return;}
      typingTimer=setTimeout(step,24);
    }
    step();
  }
  async function ask(question){
    question=String(question).trim().slice(0,500);if(!question||busy)return;
    if(!open)openPanel();
    const token=++request;busy=true;send.disabled=true;input.value='';message('user').textContent=question;
    scroll();setStatus('LOOKING UP RECORD');if(open)setState('thinking');
    try{
      const archive=await getRecords();if(token!==request)return;
      let result=archiveCore.lookup(question,archive);let method='trigger';
      if(result.kind==='unknown'&&aiReady){
        try{
          setStatus('LOCAL AI MATCHING');
          const matched=await aiAsk('match',{query:question},15000);if(token!==request)return;
          if(matched?.id){const r=archive.records.find(item=>item.id===matched.id);
            if(r){result={kind:'record',record:r};method=matched.method==='local-semantic'?'local-semantic':'trigger';}
          }
        }catch(e){if(token!==request)return;stopLocalAI('Local AI paused; exact archive lookup still works.');}
      }
      if(result.kind==='record'){
        const r=result.record;addBot(r.answer,[{link:r.link,label:r.linkLabel}],true,token);
        const body=transcript.lastElementChild;if(body)body.dataset.lookupMethod=method;
      }else if(result.kind==='ambiguous'){
        addBot('Multiple public records match. Which topic would you like to inspect?',result.records.map(r=>({link:r.link,label:r.title})),true,token);
      }else addBot('No matching public record is restored. I can direct you to released records only; unreleased lore and private files remain sealed.',[{link:'#chronicle',label:'Browse the public Chronicle'},{link:'#world',label:'Explore Telluria'}],true,token);
    }catch(e){
      if(token!==request)return;
      busy=false;send.disabled=false;setStatus('RECORDS UNAVAILABLE');if(open)setState('error');
      message('bot').textContent='Archive lookup is temporarily unavailable. No private record was accessed.';scroll();live.textContent='Archive lookup unavailable';
    }
  }
  form.addEventListener('submit',e=>{e.preventDefault();ask(input.value);});
  document.querySelectorAll('[data-samb-question]').forEach(b=>b.addEventListener('click',()=>ask(b.dataset.sambQuestion)));
  document.getElementById('samb-clear').addEventListener('click',()=>{request++;clearTimeout(typingTimer);finishTyping=null;busy=false;send.disabled=false;transcript.replaceChildren();setStatus('PUBLIC ARCHIVE');setState('idle');addBot('Public archive online. Ask me about released records.',[],false);});
})();
