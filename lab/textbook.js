(function(root){
  'use strict';const M=root.LabMath,T=root.TextbookScenes,Apps=root.LabApplications,AP=root.ApplicationLessons,$=id=>document.getElementById(id),clone=v=>JSON.parse(JSON.stringify(v));
  const names={basis:'기저변환',multiply:'선형변환',eigen:'대각화',svd:'SVD',qr:'QR'};
  const lessons=Object.fromEntries(Object.entries(T.configs).map(([key,c])=>[key,clone(c.example)]));
  const applicationPage=document.body.dataset.page==='applications';
  const freshApplication=AP?.fresh;
  const applications=applicationPage?Object.fromEntries(['pca','least','pseudo','compression'].map(tab=>[tab,freshApplication(tab)])):null;
  let mode=applicationPage?'applications':Object.keys(names).find(key=>location.hash===('#'+key))||'basis',tab='pca',invalid=false,fitPending=true,frame=null,equationKey='',cameraScope=0;
  let matrixSelection=null;
  const views=new Map(),timeline=new root.LabTimeline(render,{stepInReducedMotion:applicationPage,stepHoldMs:applicationPage?0:600}),options={grid:true,originalBasis:false,newBasis:true,components:true,circle:true,square:true,labels:true,lessonPlot:!applicationPage};
  const current=()=>mode==='applications'?{...applications[tab],tab,inspectA:matrixSelection==='A'}:lessons[mode];
  const config=()=>mode==='applications'?AP.configs[tab]:T.configs[mode];
  const controller=applicationPage?new root.ApplicationController(applications,{
    refresh:()=>{if(mode==='applications')render();},
    navigate:key=>{if(key.startsWith('app:'))changeTab(key.slice(4));else location.href='index.html#'+key;},
    seek:(p,expectedTab)=>{if(mode==='applications'&&(!expectedTab||tab===expectedTab)){clearError();timeline.seek(p);}},
    error:message=>{if(mode==='applications'&&tab==='compression'){$('book-error').textContent=message;$('book-error').hidden=false;}}
  }):null;
  const appView=applicationPage?new root.ApplicationView($('book-figure'),(key,value)=>controller.action(tab,key,value)):null;
  function orbit([dx,dy]){const s=applications.least;s.camera=[s.camera[0]+dx*.012,M.clamp(s.camera[1]+dy*.012,-1.5,1.5)];render();}
  function selectPoint(id){applications.pca.selected=Number(id.slice(13));render();}
  const matrixHTML=(a,rows=false)=>`<span class="number-matrix">${a.map((n,i)=>`<span class="c${rows?Math.floor(i/2):i%2}">${T.f(n)}</span>`).join('')}</span>`;
  const vectorHTML=(v,colored=false)=>`<span class="number-vector">${v.map((n,i)=>`<span${colored?` class="c${i}"`:''}>${T.f(n)}</span>`).join('')}</span>`;
  function clearError(){invalid=false;$('book-error').hidden=true;document.querySelectorAll('[aria-invalid=true]').forEach(e=>e.setAttribute('aria-invalid','false'));}
  function showError(message){invalid=true;timeline.pause(false);$('book-error').textContent=message;$('book-error').hidden=false;render();}
  function fitInput(field){
    field.style.setProperty('--number-length',Math.max(1,field.value.length));
    field.title=field.value;
  }
  function renderInputs(){
    const s=current(),matrix=s.A,vector=s.x,showVector=['basis','multiply','eigen','svd','qr'].includes(mode)||mode==='applications'&&tab==='pseudo';
    $('book-equation').hidden=!matrix;$('vector-entry').hidden=!showVector;$('matrix-name').textContent='A';$('vector-name').textContent=mode==='applications'?'b':'x';
    const action=mode==='basis'?'A의 열을 기저로 좌표 읽기':mode==='applications'?'행렬 A의 열 보기':'A 전체 변환 결과 보기';
    $('matrix-name').setAttribute('aria-label',action);$('matrix-name').title=action;
    $('matrix-inputs').innerHTML=matrix?matrix.map((n,i)=>`<input type="number" min="-20" max="20" step="any" value="${n}" data-entry="${i}" aria-label="${mode==='basis'?'기저 행렬 A':'행렬 A'} ${Math.floor(i/2)+1}행 ${i%2+1}열">`).join(''):'';
    if(vector){$('vector-0').value=vector[0];$('vector-1').value=vector[1];}
    if(!applicationPage)$('book-equation').querySelectorAll('input').forEach(fitInput);
    equationKey='';
  }
  function changeMode(next){timeline.pause(false);mode=next;matrixSelection=null;clearError();controller?.cancel();timeline.configure(Math.max(1,config().steps.length-1));timeline.speed=mode==='applications'?.48:1;timeline.progress=config().start;fitPending=true;cameraScope++;renderInputs();render();}
  function changeTab(next){controller?.cancel();timeline.pause(false);tab=next;timeline.configure(config().steps.length-1);matrixSelection=null;clearError();fitPending=true;cameraScope++;renderInputs();render();}
  function inputChanged(){
    timeline.pause(false);matrixSelection=null;const fields=[...document.querySelectorAll('#matrix-inputs input'),...(!$('vector-entry').hidden?[$('vector-0'),$('vector-1')]:[])];
    const bad=fields.filter(e=>e.value.trim()===''||!Number.isFinite(e.valueAsNumber)||Math.abs(e.valueAsNumber)>20);fields.forEach(e=>e.setAttribute('aria-invalid',String(bad.includes(e))));
    if(bad.length){showError('−20에서 20 사이의 숫자를 입력해 주세요. 마지막 유효한 그림을 유지합니다.');return;}
    const matrix=[...document.querySelectorAll('#matrix-inputs input')].map(e=>e.valueAsNumber),target=mode==='applications'?applications[tab]:lessons[mode];
    if(mode==='basis'&&!M.basisInfo(matrix).ok){document.querySelectorAll('#matrix-inputs input').forEach(e=>e.setAttribute('aria-invalid','true'));showError('두 기저벡터가 평행합니다. 서로 다른 두 방향이 필요합니다.');return;}
    const matrixChanged=!M.close(target.A,matrix,1e-14);target.A=matrix;if(matrixChanged)target.P=null;
    if(!$('vector-entry').hidden)target.x=[$('vector-0').valueAsNumber,$('vector-1').valueAsNumber];
    if(mode==='multiply')timeline.progress=T.configs[mode].steps.length-1;else if(matrixChanged)timeline.progress=0;
    clearError();equationKey='';render();
  }
  function dragApplication(id,value){
    timeline.pause(false);matrixSelection=null;const target=applications[tab];
    if(id.startsWith('point-'))target.points[Number(id.slice(6))]=value.map(n=>M.clamp(n,tab==='pca'?0:-8,tab==='pca'?10:8));
    else if(id==='rhs')target.x=value.map(n=>M.clamp(n,-20,20));
    else if(id==='probe')target.probe=value.map(n=>M.clamp(n,-20,20));
    else if(id==='solution'){
      const d=Apps.pseudoinverse(target.A),v=M.col(M.transpose(d.svd.Vt),1);
      if(d.rank===0)target.freeSolution=value;
      if(d.rank===1)target.solutionT=M.dot(M.sub(value,M.apply(d.matrix,target.x)),v);
    }
    clearError();renderInputs();render();
  }
  function factor(label,matrix,step,description=''){
    // Suppress roundoff in unit directions, while preserving even tiny singular values.
    const displayMatrix=matrix&&['U','Vᵀ','Q'].includes(label)?matrix.map(n=>Math.abs(n)<8*Number.EPSILON?0:n):matrix;
    return `<button class="factor${matrix?'':' symbol'}" data-step="${step}" aria-label="${label}${description?': '+description:''} 단계 보기">${matrix?matrixHTML(displayMatrix,label==='R'):''}<span class="factor-label">${label}</span>${description?`<small>${description}</small>`:''}</button>`;
  }
  function renderEquation(){
    const key=JSON.stringify([mode,current().A,frame.decomposition?.P]);if(equationKey===key)return;equationKey=key;
    const d=frame.decomposition;let html='';
    if(mode==='eigen'&&d)html='<span>=</span>'+factor('P',d.P,4,'고유벡터 기저')+factor('D',d.D,3,'고유값에 따른 확대·축소')+factor('P⁻¹',d.Pinv,2,'고유벡터 기저로 좌표 표현');
    if(mode==='svd'&&d)html='<span>=</span>'+factor('U',d.U,5,'출력 방향의 직교기저')+factor('Σ',d.S,4,'특이값에 따른 확대·축소')+factor('Vᵀ',d.Vt,3,'입력 기저로 좌표 표현');
    if(mode==='qr'&&d)html='<span>=</span>'+factor('Q',d.Q,4,'정규직교 기저')+factor('R',d.R,5,'Q 기저에서의 열 좌표');
    $('book-factors').innerHTML=html;
    $('book-equation').setAttribute('aria-label',mode==='eigen'?'A = P D P⁻¹':mode==='svd'?'A = U Σ Vᵀ':mode==='qr'?'A = Q R':'행렬과 벡터');
  }
  function render(){
    const cfg=config(),s=current(),previous=frame;frame=mode==='applications'?AP.build(s,timeline.progress):T.build[mode](s,timeline.progress);
    if(mode==='applications'){$('app-tabs').after($('book-goal'));$('book-figure').before($('book-formula'));appView.tools.after($('book-caption'));}else{$('book-readouts').after($('book-formula'));}
    document.querySelector('.book-page').dataset.mode=mode;document.querySelector('.book-page').dataset.app=tab;document.querySelector('.book-page').dataset.column=frame.activeColumn??'';document.title=cfg.title+' · basis';$('book-title').textContent=cfg.title;$('book-goal').textContent=cfg.goal;
    document.querySelectorAll('[data-mode]').forEach(b=>{if(b.dataset.mode===mode)b.setAttribute('aria-current','page');else b.removeAttribute('aria-current');});
    document.querySelectorAll('[data-app]').forEach(b=>b.setAttribute('aria-pressed',String(b.dataset.app===tab)));
    renderEquation();
    const ids=frame.planes.map(p=>p.id);for(const [id,view] of views)if(!ids.includes(id))view.host.remove();
    $('book-planes').classList.toggle('pair',ids.length===2);$('space-connector').hidden=ids.length!==2;
    for(const [i,p] of frame.planes.entries()){
      let view=views.get(p.id);if(!view){const host=document.createElement('div');host.className='plane-card';host.dataset.plane=p.id;view=new root.LabPlane(host,applicationPage?{onDrag:dragApplication,onOrbit:orbit,onSelect:selectPoint}:undefined);views.set(p.id,view);}
      const container=$('book-planes');if(container.children[i]!==view.host)container.insertBefore(view.host,container.children[i]||null);
      view.setScene(p,options,mode+':'+tab+':'+cameraScope,fitPending||mode==='applications'&&previous?.step?.index!==frame.step.index);
    }fitPending=false;
    appView?.render(true,s,frame);
    $('book-readouts').classList.toggle('chain',!!frame.chain);
    $('book-readouts').innerHTML=frame.chain?frame.chain.map((v,i)=>`${i?'<span aria-hidden="true">→</span>':''}<div class="coordinate-value ${(frame.chainIndex??frame.step.index)===i?'active':''}" aria-label="${frame.expressions?.[i]||cfg.steps[i]}: ${v.map(T.f).join(', ')}"><span>${frame.expressions?.[i]||cfg.steps[i]}</span>${vectorHTML(v)}</div>`).join(''):(frame.readouts||[]).map(r=>`<div class="coordinate-value"><span>${r.label}</span>${vectorHTML(r.value,r.colored)}</div>`).join('');
    $('book-formula').innerHTML=frame.correspondences?'<span class="singular-meaning">vᵢ: 변환 전 주축 · uᵢ: 변환 후 주축</span><span class="singular-relation">Avᵢ = σᵢuᵢ</span>':'';
    if(frame.formulaHTML)$('book-formula').innerHTML=frame.formulaHTML;else if(!frame.correspondences)$('book-formula').textContent=frame.formula||'';
    $('book-caption').textContent=frame.caption||'';if(applicationPage){$('book-tagline').textContent=frame.next||'';$('book-tagline').hidden=!frame.next;}
    $('book-notice').hidden=!frame.notice;$('book-notice').textContent=frame.notice||'';
    $('book-timeline').hidden=false;const active=frame.step?.index||0;
    if($('book-steps').dataset.mode!==mode+':'+tab){$('book-steps').dataset.mode=mode+':'+tab;$('book-steps').innerHTML=cfg.steps.map((label,i)=>`<button data-step="${i}">${label}${cfg.stepDescriptions?`<small>${cfg.stepDescriptions[i]}</small>`:''}</button>`).join('');}
    const disabled=invalid||frame.unavailable||frame.busy;document.querySelectorAll('[data-step]').forEach(b=>{b.disabled=!!disabled;b.setAttribute('aria-pressed',String(Number(b.dataset.step)===active&&(!b.classList.contains('factor')||matrixSelection!=='A')));});
    $('matrix-name').disabled=!!disabled;$('matrix-name').setAttribute('aria-pressed',String(matrixSelection==='A'));
    for(const id of ['book-play','book-prev','book-next','book-progress'])$(id).disabled=!!disabled;
    $('book-progress').value=timeline.progress/timeline.count*1000;$('book-progress').setAttribute('aria-valuetext',cfg.steps[active]||'');const play=$('book-play');
    const playLabel=timeline.playing?'일시정지':timeline.progress>0&&timeline.progress<timeline.count?'이어서 재생':'재생';
    if(play.dataset.playing!==String(timeline.playing)||play.getAttribute('aria-label')!==playLabel){
      play.dataset.playing=String(timeline.playing);
      play.title=timeline.playing?'현재 장면에서 일시정지':playLabel;
      play.setAttribute('aria-label',playLabel);
      const icon=timeline.playing?'M6 5h4v14H6zm8 0h4v14h-4z':'m8 5 11 7-11 7Z';
      play.innerHTML=`<svg viewBox="0 0 24 24" aria-hidden="true"><path d="${icon}"/></svg>${applicationPage?'':`<span>${playLabel}</span>`}`;
    }

  }
  if(applicationPage){
    $('app-tabs').hidden=false;
    $('app-tabs').addEventListener('click',e=>{const b=e.target.closest('[data-app]');if(b)changeTab(b.dataset.app);});
  }else{
    $('book-nav').innerHTML=Object.entries(names).map(([key,name])=>`<button data-mode="${key}">${name}</button>`).join('');
    $('book-nav').addEventListener('click',e=>{const b=e.target.closest('[data-mode]');if(b)changeMode(b.dataset.mode);});
  }
  $('book-equation').addEventListener('input',e=>{if(e.target.matches('input')){if(!applicationPage)fitInput(e.target);inputChanged();}});
  document.addEventListener('click',e=>{const b=e.target.closest('[data-step]');if(!b||b.disabled)return;matrixSelection=null;timeline.seek(Number(b.dataset.step));});
  $('matrix-name').addEventListener('click',()=>{matrixSelection='A';fitPending=true;timeline.seek(mode==='applications'?1:timeline.count);});
  $('book-reset').addEventListener('click',()=>{controller?.cancel();timeline.pause(false);matrixSelection=null;if(mode==='applications'){applications[tab]=freshApplication(tab);if(tab==='compression')controller.defaultImage();}else lessons[mode]=clone(T.configs[mode].example);clearError();timeline.progress=config().start;fitPending=true;renderInputs();render();});
  $('book-fit').addEventListener('click',()=>{for(const view of views.values())view.fit();});
  $('book-prev').addEventListener('click',()=>{matrixSelection=null;timeline.previous();});$('book-next').addEventListener('click',()=>{matrixSelection=null;timeline.next();});$('book-play').addEventListener('click',()=>{matrixSelection=null;timeline.toggle();});$('book-progress').addEventListener('input',e=>{matrixSelection=null;timeline.seek(Number(e.target.value)/1000*timeline.count);});

  document.addEventListener('visibilitychange',()=>{if(document.hidden)timeline.pause();});document.addEventListener('keydown',e=>{if(e.code==='Space'&&!e.repeat&&!e.target.closest('input,button,a,select,textarea')&&!invalid&&!frame.unavailable&&!frame.busy){e.preventDefault();matrixSelection=null;timeline.toggle();}});
  root.LinearAlgebraTextbook={snapshot:()=>clone({mode,tab,state:current(),frame,invalid,matrixSelection,progress:timeline.progress,playing:timeline.playing})};
  changeMode(mode);
  controller?.defaultImage();
})(window);
