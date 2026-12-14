(function(root){
  'use strict';const M=root.LabMath,S=root.LabScenes,$=id=>document.getElementById(id);
  const catalog=[['basis','기저 바꾸기','Change of Basis'],['multiply','행렬 곱셈','Matrix Multiplication'],['eigen','고유벡터 · 대각화','Eigenbasis'],['svd','특이벡터 · SVD','Singular Bases'],['qr','직교화 · QR','Gram–Schmidt']];
  const presets={basis:{basis:[1,0,1,1],x:[2,3]},comparison:{a:[2,1,0,1],x:[1,1]},eigen_demo:{a:[2,1,1,2],x:[4,2],P:[1,1,-1,1]},qr_demo:{a:[1,1,1,0],x:[2,1]},shear:{a:[1.5,.7,.3,1.1]},rotation90:{a:[0,-1,1,0]},rotation45:{a:M.rotation(Math.PI/4)},symmetric:{a:[2,1,1,2]},reflection:{a:[-1,0,0,1]},rank1:{a:[1,2,2,4]},projection:{a:[1,0,0,0]},defective:{a:[1,1,0,1]},zero:{a:[0,0,0,0]}};
  const state={mode:'basis',matrices:[[2,1,0,1]],A:[2,1,0,1],basis:[1,0,1,1],x:[2,3],preferredP:null,probe:[1,0],highlight:-1,computeView:'geometric',invalid:false,options:{grid:true,originalBasis:true,newBasis:true,components:true,circle:true,square:false,labels:true,eigen:false,singular:false}};
  const planes=new Map();let frame=null,fitPending=true,structureKey='';const timeline=new root.LabTimeline(render);
  const steps=()=>root.LabModes[state.mode].getSteps?.(state)||root.LabModes[state.mode].steps;
  function editorMarkup(matrix,label,kind,index=0){return `<div class="matrix-editor"><span class="matrix-symbol">${label}</span><div><div class="matrix-inputs">${matrix.map((n,i)=>`<input type="number" min="-20" max="20" step="any" value="${n}" data-kind="${kind}" data-matrix="${index}" data-entry="${i}" aria-label="${label} ${Math.floor(i/2)+1}행 ${i%2+1}열">`).join('')}</div>${kind==='A'?'<div class="column-buttons"><button data-column="0" aria-pressed="false">첫째 열</button><button data-column="1" aria-pressed="false">둘째 열</button></div>':''}</div>${kind==='A'&&state.matrices.length>1?`<button class="remove-matrix" data-remove="${index}" aria-label="행렬 ${label} 삭제">×</button>`:''}</div>`;}
  function renderEditors(){
    $('lab-matrix-editors').innerHTML=state.matrices.map((a,i)=>editorMarkup(a,String.fromCharCode(65+i),'A',i)).join('');$('lab-matrix-editors').hidden=state.mode==='basis';
    $('lab-basis-editor').innerHTML=editorMarkup(state.basis,'B','B');$('lab-basis-editor').hidden=state.mode!=='basis';
    $('lab-add-matrix').hidden=state.mode!=='multiply';$('lab-add-matrix').disabled=state.matrices.length>=6;
    $('lab-x').value=state.x[0];$('lab-y').value=state.x[1];
  }
  function resetError(){state.invalid=false;$('lab-input-error').hidden=true;document.querySelectorAll('[aria-invalid=true]').forEach(e=>e.setAttribute('aria-invalid','false'));}
  function error(message){timeline.pause(false);state.invalid=true;$('lab-input-error').textContent=message;$('lab-input-error').hidden=false;render();}
  function changeMode(mode){if(!root.LabModes[mode])return;timeline.pause(false);state.mode=mode;resetError();timeline.configure(steps().length-1);fitPending=true;structureKey='';renderEditors();render();}
  function usePreset(name){
    const p=presets[name];if(!p)return;timeline.pause(false);resetError();
    if(p.a){state.matrices=[[...p.a]];state.A=[...p.a];state.preferredP=p.P?[...p.P]:null;}
    if(p.basis)state.basis=[...p.basis];if(p.x)state.x=[...p.x];
    timeline.configure(steps().length-1);fitPending=true;structureKey='';renderEditors();$('lab-preset').value=name;render();
  }
  function readInputs(){
    timeline.pause(false);const inputs=[...document.querySelectorAll('.matrix-inputs input'),$('lab-x'),$('lab-y')];
    const bad=inputs.filter(e=>e.value.trim()===''||!Number.isFinite(e.valueAsNumber)||Math.abs(e.valueAsNumber)>20);
    inputs.forEach(e=>e.setAttribute('aria-invalid',String(bad.includes(e))));if(bad.length){error('각 성분에 −20에서 20 사이의 유한한 숫자를 입력하세요. 마지막 유효한 결과를 유지합니다.');return;}
    const b=[...document.querySelectorAll('[data-kind=B]')].map(e=>e.valueAsNumber),info=M.basisInfo(b);
    if(!info.ok){document.querySelectorAll('[data-kind=B]').forEach(e=>e.setAttribute('aria-invalid','true'));error(info.message);return;}
    const previousA=state.A;state.basis=b;state.matrices=state.matrices.map((_,i)=>[...document.querySelectorAll(`[data-kind=A][data-matrix="${i}"]`)].map(e=>e.valueAsNumber));state.A=M.compose(state.matrices);state.x=[$('lab-x').valueAsNumber,$('lab-y').valueAsNumber];if(!M.close(previousA,state.A,1e-14))state.preferredP=null;resetError();$('lab-preset').value='custom';structureKey='';render();
  }
  function drag(id,vector){
    timeline.pause(false);
    if(id.startsWith('basis-')){const index=Number(id.slice(-1)),candidate=[...state.basis],v=vector.map(n=>M.clamp(n,-20,20));candidate[index]=v[0];candidate[index+2]=v[1];const info=M.basisInfo(candidate);if(!info.ok){error(info.message);return;}state.basis=candidate;timeline.progress=4;resetError();renderEditors();structureKey='';}
    if(id==='probe'){const length=M.norm(vector);if(length>1e-12)state.probe=M.scale(vector,1/length);}
    if(id.startsWith('matrix-')&&state.matrices.length===1){const i=Number(id.slice(-1)),v=vector.map(n=>M.clamp(n,-20,20));state.matrices[0][i]=v[0];state.matrices[0][i+2]=v[1];state.A=[...state.matrices[0]];state.preferredP=null;resetError();renderEditors();structureKey='';}
    render();
  }
  function render(){
    const mode=root.LabModes[state.mode];if(!mode)return;
    frame=mode.build(state,timeline.progress);$('lab-mode-title').textContent=mode.title;
    document.querySelectorAll('[data-mode]').forEach(button=>button.setAttribute('aria-pressed',String(button.dataset.mode===state.mode)));
    $('lab-kind').textContent=frame.kind;$('lab-story-title').textContent=frame.title;$('lab-story').textContent=frame.description;$('lab-story-formula').textContent=frame.formula;
    $('lab-step-label').textContent=`STEP ${frame.step.index} / ${steps().length-1}`;$('lab-notice').hidden=!frame.notice;$('lab-notice').textContent=frame.notice||'';
    $('lab-values').innerHTML=(frame.rows||[]).map(([label,value])=>`<div><dt>${label}</dt><dd>${value}</dd></div>`).join('');
    $('lab-checks').innerHTML=(frame.checks||[]).map(c=>`<div class="${c.ok?'':'failed'}">${c.ok?'✓':'!'} ${c.label}</div>`).join('');$('lab-computation').innerHTML=frame.computation||'';
    $('lab-relation').innerHTML=frame.relation?`<div class="relation-grid">${['A','B','C','M'].map(name=>`<div><span>${name}</span>${S.matrixHTML(frame.relation[name])}</div>`).join('')}</div>`:'';
    const key=JSON.stringify([state.mode,state.A,state.basis,state.preferredP,state.matrices]);
    if(key!==structureKey){
      structureKey=key;$('lab-steps').innerHTML=steps().map((name,i)=>`<button data-step="${i}" aria-label="${i}단계 ${name} 완료 지점">${i} · ${name}</button>`).join('');
      $('lab-factors').innerHTML=(frame.factors||[]).map(f=>`<button class="factor-button" data-step="${f.step}" aria-label="${f.label} 역할 보기"><strong>${f.label}</strong>${S.matrixHTML(f.matrix)}</button>`).join('');
    }
    $('lab-factor-label').textContent=frame.factorLabel||(state.mode==='basis'?'x = Bc':state.mode==='svd'?'A = UΣVᵀ':state.mode==='eigen'?'A = PDP⁻¹':state.mode==='qr'?'A = QR':state.matrices.map((_,i)=>String.fromCharCode(65+i)).reverse().join('')+' · x');
    const ids=frame.planes.map(p=>p.id);for(const [id,view] of planes)if(!ids.includes(id))view.host.remove();
    for(const [position,scene] of frame.planes.entries()){
      if(scene.kind!=='COORDINATE SPACE'){
        if(state.options.eigen)M.eigenDirections(state.A).vectors.forEach((v,i)=>S.arrow(scene,'reference-eigen-'+i,v,`p${i?'₂':'₁'}`,'#b78033',{dash:true,width:1.6,offset:[-20,25],category:'eigen'}));
        if(state.options.singular){const svd=M.svd(state.A),isInput=scene.id==='original',b=isInput?M.transpose(svd.Vt):svd.U;[0,1].forEach(i=>S.arrow(scene,'reference-singular-'+i,M.col(b,i),`${isInput?'v':'u'}${i?'₂':'₁'} · 단위`,S.channel(i),{dash:true,width:1.5,offset:[-30,35],category:'singular'}));}
      }
      let view=planes.get(scene.id);if(!view){const host=document.createElement('article');host.className='plane-card';host.dataset.plane=scene.id;$('lab-planes').appendChild(host);view=new root.LabPlane(host,{onDrag:drag});planes.set(scene.id,view);}
      view.host.hidden=false;const container=$('lab-planes');if(container.children[position]!==view.host)container.insertBefore(view.host,container.children[position]||null);view.setScene(scene,state.options,state.mode,fitPending);
    }fitPending=false;
    $('lab-progress').value=timeline.progress/timeline.count*1000;$('lab-progress-label').textContent=`${Math.round(timeline.progress/timeline.count*100)}%`;
    $('lab-play').textContent=timeline.playing?'일시정지':'재생';$('lab-play').setAttribute('aria-label',timeline.playing?'일시정지':'재생');
    const disabled=state.invalid||frame.unavailable;['lab-play','lab-progress','lab-next','lab-prev','lab-play-step','lab-reset'].forEach(id=>$(id).disabled=!!disabled);
    document.querySelectorAll('[data-step]').forEach(button=>{button.disabled=!!disabled;button.setAttribute('aria-pressed',String(Number(button.dataset.step)===frame.step.index));});$('lab-play-step').disabled=!!disabled||frame.step.index===0;
    $('lab-multiply-views').hidden=state.mode!=='multiply';document.querySelectorAll('[data-compute-view]').forEach(b=>b.setAttribute('aria-pressed',String(b.dataset.computeView===state.computeView)));
    $('lab-discovery').hidden=state.mode!=='svd'||frame.step.index!==0;if(state.mode==='svd')$('lab-probe-length').textContent=`|w| = ${M.fmt(M.norm(state.probe))} · |Aw| = ${M.fmt(M.norm(M.apply(state.A,state.probe)))}`;
    renderEigenPicker();document.querySelectorAll('[data-column]').forEach(b=>b.setAttribute('aria-pressed',String(Number(b.dataset.column)===state.highlight)));
  }
  function renderEigenPicker(){
    const host=$('lab-eigen-picker');host.hidden=state.mode!=='multiply';if(host.hidden)return;const e=M.eigenDirections(state.A);
    host.innerHTML='<span>x를 고유벡터로</span>'+e.vectors.map((v,i)=>`<button data-eigen-pick="${i}" ${state.invalid?'disabled':''} aria-pressed="${M.close(v,state.x)}">p${i?'₂':'₁'} · λ = ${M.fmt(e.values[i])}</button>`).join('')+`<small>${e.note}</small>`;
  }
  $('lab-modes').innerHTML=catalog.map(([id,label,en])=>`<button data-mode="${id}" ${root.LabModes[id]?'':'disabled'} aria-pressed="${id===state.mode}"><strong>${label}</strong><span>${en}</span></button>`).join('');
  $('lab-modes').addEventListener('click',e=>{const b=e.target.closest('[data-mode]');if(b&&!b.disabled)changeMode(b.dataset.mode);});
  document.querySelector('.input-deck').addEventListener('input',event=>{if(event.target.matches('input[type=number]'))readInputs();});
  document.addEventListener('click',event=>{
    const step=event.target.closest('[data-step]');if(step&&!step.disabled)timeline.seek(Number(step.dataset.step));
    const column=event.target.closest('[data-column]');if(column){const i=Number(column.dataset.column);state.highlight=state.highlight===i?-1:i;render();}
    const remove=event.target.closest('[data-remove]');if(remove){state.matrices.splice(Number(remove.dataset.remove),1);state.A=M.compose(state.matrices);state.preferredP=null;timeline.configure(steps().length-1);resetError();renderEditors();structureKey='';render();}
    const picker=event.target.closest('[data-eigen-pick]');if(picker&&!picker.disabled){state.x=[...M.eigenDirections(state.A).vectors[Number(picker.dataset.eigenPick)]];resetError();renderEditors();render();}
    const compute=event.target.closest('[data-compute-view]');if(compute){state.computeView=compute.dataset.computeView;render();}
  });
  $('lab-add-matrix').addEventListener('click',()=>{if(state.matrices.length>=6)return;state.matrices.push([...M.I]);state.A=M.compose(state.matrices);timeline.configure(steps().length-1);resetError();renderEditors();structureKey='';render();});
  $('lab-preset').addEventListener('change',event=>usePreset(event.target.value));$('lab-default-example').addEventListener('click',()=>usePreset({basis:'basis',multiply:'shear',eigen:'eigen_demo',svd:'comparison',qr:'qr_demo'}[state.mode]));
  $('lab-options').addEventListener('change',event=>{state.options[event.target.dataset.option]=event.target.checked;render();});$('lab-fit').addEventListener('click',()=>{for(const view of planes.values())view.fit();});
  $('lab-probe-max').addEventListener('click',()=>{state.probe=M.col(M.transpose(M.svd(state.A).Vt),0);render();});
  $('lab-play').addEventListener('click',()=>timeline.toggle());$('lab-reset').addEventListener('click',()=>timeline.seek(0));$('lab-prev').addEventListener('click',()=>timeline.previous());$('lab-next').addEventListener('click',()=>timeline.next());$('lab-play-step').addEventListener('click',()=>timeline.playStep(frame.step.index));
  $('lab-progress').addEventListener('input',e=>timeline.seek(Number(e.target.value)/1000*timeline.count));$('lab-speed').addEventListener('change',e=>timeline.speed=Number(e.target.value));$('lab-help-open').addEventListener('click',()=>$('lab-help').showModal());
  document.addEventListener('visibilitychange',()=>{if(document.hidden)timeline.pause();});document.addEventListener('keydown',event=>{if(event.code==='Space'&&!event.repeat&&!event.target.closest('input,select,button,a,textarea,summary')&&!$('lab-help').open&&!state.invalid&&!frame.unavailable){event.preventDefault();timeline.toggle();}});
  root.LinearAlgebraLab={snapshot:()=>JSON.parse(JSON.stringify({state,frame,progress:timeline.progress,playing:timeline.playing})),fit:()=>{fitPending=true;render();}};
  timeline.configure(steps().length-1);renderEditors();render();
})(window);
