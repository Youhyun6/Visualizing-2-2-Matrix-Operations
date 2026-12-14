(function () {
  'use strict';
  const M = window.MatrixMath;
  const $ = id => document.getElementById(id);
  const COLORS = ['#178b74', '#8a70c5', '#c58a36', '#4687b6', '#bd7296', '#7b9454'];
  const PRESETS = {
    shear: [1.5,0.7,0.3,1.1], rotation: M.rotation(Math.PI/4), stretch: [2,0,0,1],
    reflection: [-1,0,0,1], projection: [1,0,0,0], symmetric: [2,1,1,2],
    defective: [1,1,0,1], zero: [0,0,0,0], comparison: [2,1,0,1]
  };
  const state = {
    mode: 'multiply', matrices: [[...PRESETS.shear]], factors: [], progress: 1,
    playing: false, speed: 1, invalid: false, error: '', decomposition: null, view:'learn',
    vector: [1,1], zoom: 66, pan: [0,0], width: 800, height: 560
  };
  const canvas = $('plane'), ctx = canvas.getContext('2d');
  const lesson = new window.BasisLesson({onOverlay:(kind,value)=>{
    $(kind==='eigen'?'show-eigen':'show-singular').checked=value;updateReadout();invalidate();
  },onVector:vector=>{state.vector=[...vector];$('show-vector').checked=true;updateReadout();invalidate();}});
  let dirty = true, lastTime = 0, frameId = 0, drag = null;
  const fmt = (n, digits = 2) => {
    if (n === 0) return '0';
    if (Math.abs(n) >= 10000 || Math.abs(n) < 0.001) return n.toExponential(2);
    return String(Number(n.toFixed(digits)));
  };
  const coord = v => `(${fmt(v[0])}, ${fmt(v[1])})`;
  const inputValue = n => String(Number(n.toPrecision(12)));
  const letter = i => String.fromCharCode(65+i);
  const allFactors = () => state.factors.map(f => f.matrix);
  const currentMatrix = () => M.sample(allFactors(),state.progress);
  const currentIndex = () => Math.max(0, Math.min(state.factors.length-1,Math.ceil(state.progress-1e-9)-1));
  function matrixMarkup(matrix) {
    return `<span class="matrix-mini" aria-label="${matrix.map(x=>fmt(x,4)).join(', ')}">${matrix.map(n=>`<span>${fmt(n,3)}</span>`).join('')}</span>`;
  }
  function invalidate() {
    dirty = true;
    if (!frameId) frameId = requestAnimationFrame(frame);
  }

  function buildFactors() {
    const a = state.matrices.reduce((acc,m)=>M.mul(m,acc),M.I);
    state.finalMatrix=a;state.eigenReference=M.eigenDirections(a);state.singularReference=M.svd(a);
    state.error = ''; state.decomposition = null;
    if (state.mode === 'multiply') {
      state.factors = state.matrices.map((matrix,i) => ({
        matrix, symbol: letter(i), title: `${letter(i)} 적용`, color: COLORS[i],
        description: i === 0 ? '행렬 A의 첫째 열과 둘째 열이 두 기저벡터의 도착점입니다. 모든 격자점도 같은 규칙으로 움직입니다.' : `이미 변형된 공간에 ${letter(i)}를 곱합니다. 누적 결과는 ${state.matrices.slice(0,i+1).map((_,j)=>letter(j)).reverse().join('')}입니다.`
      }));
    } else if (state.mode === 'svd') {
      const d = M.svd(a); state.decomposition = d;
      state.factors = [
        {matrix:d.Vt,symbol:'Vᵀ',title:'입력 방향 정렬',color:COLORS[1],description:'Vᵀ로 입력 방향을 정렬합니다. 직교변환은 길이와 각도를 보존합니다.'},
        {matrix:d.S,symbol:'Σ',title:'축별로 늘이기',color:COLORS[2],description:`정렬된 두 축을 특이값 σ₁ = ${fmt(d.values[0],3)}, σ₂ = ${fmt(d.values[1],3)}배 늘이거나 줄입니다. 특이값은 항상 0 이상입니다.`},
        {matrix:d.U,symbol:'U',title:'출력 방향 정렬',color:COLORS[0],description:M.det(d.U)<0 ? 'U로 출력 방향을 정렬합니다. 이 행렬은 반사를 포함하므로 방향이 뒤집힙니다. 최종 결과는 원래 A와 같습니다.' : 'U로 출력 방향을 정렬합니다. 세 단계의 최종 결과 UΣVᵀ는 원래 행렬 A와 같습니다.'}
      ];
    } else {
      const d = M.diagonalize(a); state.decomposition = d;
      if (!d.ok) { state.error = d.message; state.factors = []; return; }
      state.factors = [
        {matrix:d.Pinv,symbol:'P⁻¹',title:'고유기저로 바꾸기',color:COLORS[1],description:'P⁻¹는 벡터를 고유벡터 기저의 좌표로 바꿉니다. 중간 화면은 바뀐 좌표 성분을 같은 화면에 그린 것입니다.'},
        {matrix:d.D,symbol:'D',title:'고유값으로 늘이기',color:COLORS[2],description:`각 고유방향을 λ₁ = ${fmt(d.values[0],3)}, λ₂ = ${fmt(d.values[1],3)}배 변환합니다. 음의 고유값은 그 방향을 뒤집습니다.`},
        {matrix:d.P,symbol:'P',title:'원래 좌표로 돌아오기',color:COLORS[0],description:'P의 두 열은 고유벡터입니다. 원래 좌표계로 되돌리면 PDP⁻¹ = A의 변환이 완성됩니다.'}
      ];
    }
  }

  function renderEditors() {
    const matrices = state.matrices;
    $('matrix-editors').innerHTML = matrices.map((matrix,i) => `
      <div class="matrix-editor" style="--matrix-color:${COLORS[i]}">
        <span class="matrix-symbol">${letter(i)}</span><span class="matrix-equals">=</span>
        <div class="matrix-bracket"><div class="matrix-inputs">${matrix.map((n,j)=>`<input type="number" step="any" min="-20" max="20" inputmode="decimal" value="${inputValue(n)}" data-matrix="${i}" data-entry="${j}" aria-label="행렬 ${letter(i)} ${Math.floor(j/2)+1}행 ${j%2+1}열" aria-describedby="input-error">`).join('')}</div></div>
        ${matrices.length>1 ? `<button class="remove-matrix" data-remove="${i}" aria-label="행렬 ${letter(i)} 삭제" title="행렬 ${letter(i)} 삭제">×</button>` : ''}
      </div>`).join('');
    $('add-matrix').hidden = state.mode !== 'multiply';
    $('add-matrix').disabled = state.matrices.length >= 6;
    $('add-matrix').innerHTML = state.matrices.length >= 6 ? '최대 6개까지 연결할 수 있습니다' : '<span aria-hidden="true">＋</span> 행렬 추가';
  }

  function renderStructure() {
    const valid = state.factors.length > 0;
    $('order-hint').textContent = state.mode === 'multiply' ? '위에서 아래로 적용' : state.matrices.length>1?'같은 합성결과를 분해':'같은 행렬 A를 분해';
    $('operation-label').textContent = state.mode === 'multiply' ? '적용할 행렬' : '분해할 행렬';
    $('eigen-option').hidden = false;
    $('decomposition-section').hidden = state.mode === 'multiply' || !valid;
    const symbols = state.factors.map(f=>f.symbol).reverse().join('');
    const total=state.finalMatrix,sourceName=state.matrices.map((_,i)=>letter(i)).reverse().join('');
    $('composition').innerHTML = `${state.mode === 'multiply' ? symbols : state.mode === 'svd' ? sourceName+' = UΣVᵀ' : valid ? sourceName+' = PDP⁻¹' : sourceName} <span>=</span> ${matrixMarkup(total)}`;
    $('composition-note').textContent = state.mode === 'multiply' ? `적용 순서: ${state.factors.map(f=>f.symbol).join(' → ')}. 식은 오른쪽부터 읽습니다.` : state.mode === 'svd' ? 'Vᵀ → Σ → U 순서로 적용합니다.' : valid ? 'P⁻¹ → D → P 순서로 적용합니다.' : '이 행렬의 실수 대각화는 표시할 수 없습니다.';
    $('timeline-stages').innerHTML = state.factors.map((f,i)=>`<button class="timeline-stage" data-step="${i+1}" style="--stage-color:${f.color}" aria-label="${f.symbol} 단계 완료 지점으로 이동"><span class="stage-number">${i+1}</span><span>${f.symbol} ${state.mode==='multiply'?'적용':f.title}</span></button>`).join('');
    if (state.mode !== 'multiply' && valid) {
      $('decomposition-factors').innerHTML = state.factors.map((f,i)=>`<button class="factor-card" data-step="${i+1}" style="--factor-color:${f.color}"><span class="factor-heading"><strong>${f.symbol}</strong><span>${f.title}</span></span><span class="factor-matrix">${matrixMarkup(f.matrix)}</span><span class="factor-description">${f.description}</span></button>`).join('');
      $('decomposition-note').textContent = state.mode === 'svd' ? 'Vᵀ가 입력 singular vectors를 좌표축에 맞추고, Σ가 축별 배율을 적용하며, U가 출력 singular vectors 방향에 놓습니다. U에는 반사가 포함될 수 있습니다.' : '고유벡터는 A를 적용해도 같은 직선 위에 남는 방향입니다. P가 직교행렬이 아닐 수 있으므로 좌표 변경은 일반적으로 회전만으로 표현되지 않습니다.';
    }
    const insights = {
      multiply:['READ THE MATRIX','행렬의 열은 기저의 도착점이에요.','첫째 열은 e₁이, 둘째 열은 e₂가 도착하는 곳입니다. 두 벡터가 움직이면 그 사이의 모든 점도 함께 움직입니다.','Av = x · Ae₁ + y · Ae₂'],
      svd:['SINGULAR VALUE DECOMPOSITION','입력 vᵢ가 출력 uᵢ 방향으로.','입력과 출력에 각각 직교 단위기저를 고릅니다. vᵢ의 성분은 uᵢ의 성분으로 이어지고, 그 사이에 특이값 σᵢ의 배율만 남습니다.','Avᵢ = σᵢuᵢ'],
      eigen:['EIGENVALUES & EIGENVECTORS','같은 기저로 읽고, 같은 기저로 조립.','고유벡터 pᵢ는 변환 뒤에도 같은 직선에 남습니다. 입력과 출력에 같은 P를 쓰면 첫째·둘째 성분이 서로 섞이지 않습니다.','Apᵢ = λᵢpᵢ']
    };
    ['insight-label','insight-title','insight-body','insight-equation'].forEach((id,i)=>$(id).textContent=insights[state.mode][i]);
    $('timeline-title').textContent = {multiply:'기저가 움직이는 순간',svd:'방향을 맞추고, 늘이고, 다시 맞추기',eigen:'고유기저에서 바라보는 변환'}[state.mode];
    updateErrors(); updateReadout();
  }

  function updateErrors() {
    const error = state.invalid ? '각 칸에 −20에서 20 사이의 숫자를 입력해 주세요. 수정하는 동안 화면은 마지막 유효한 행렬을 유지합니다.' : state.error;
    $('input-error').textContent = error;
    $('input-error').hidden = !error;
    ['play','restart','next-step','progress'].forEach(id=>$(id).disabled=state.invalid || !state.factors.length);
    updatePresentation();
  }

  function updatePresentation() {
    const decomposition=state.mode!=='multiply',learning=state.view==='learn';
    $('view-switcher').hidden=false;
    $('operation-plot').hidden=learning;
    $('operation-playback').hidden=learning;
    $('space-readout').hidden=learning;
    $('lesson-comparison').hidden=!learning;
    $('decomposition-section').hidden=learning||!decomposition||!state.factors.length;
    document.querySelectorAll('[data-view]').forEach(button=>button.setAttribute('aria-pressed',String(button.dataset.view===state.view)));
    lesson.update({matrix:state.finalMatrix,mode:state.mode,invalid:state.invalid,sourceName:state.matrices.map((_,i)=>letter(i)).reverse().join('')});
    lesson.setOverlays({eigen:$('show-eigen').checked,singular:$('show-singular').checked});
    lesson.setActive(learning);
  }

  function rebuild({editors=true,position='end'} = {}) {
    setPlaying(false); state.invalid = false;
    buildFactors();
    state.progress = position === 'start' ? 0 : state.factors.length;
    if (editors) renderEditors();
    renderStructure(); invalidate();
  }

  function updateReadout() {
    const matrix = currentMatrix(), d = M.det(matrix), i = currentIndex(), f = state.factors[i];
    const end = state.progress >= state.factors.length-1e-9;
    $('basis-one').textContent = coord([matrix[0],matrix[2]]);
    $('basis-two').textContent = coord([matrix[1],matrix[3]]);
    $('area-value').textContent = `${fmt(Math.abs(d))}×`;
    const scale = Math.max(...matrix.map(Math.abs));
    const relativeDet = scale ? M.det(matrix.map(x=>x/scale)) : 0;
    $('det-description').textContent = !scale ? '공간이 한 점으로 모입니다. det = 0' : relativeDet===0 ? '공간이 한 직선으로 납작해집니다. det = 0' : Math.abs(relativeDet)<1e-12 ? `면적이 0에 가깝습니다. det = ${fmt(d)}` : relativeDet<0 ? `방향이 뒤집혔습니다. det = ${fmt(d)}` : `방향을 유지합니다. det = ${fmt(d)}`;
    $('current-phase').textContent = !f ? '원래 공간' : state.progress===0 ? '변환 전' : end ? '최종 결과' : '변환 중';
    $('stage-badge').textContent = !f ? '대각화 불가' : state.progress===0 ? '시작 · I' : `${f.symbol} ${Math.abs(state.progress-Math.round(state.progress))<1e-9 ? '적용 완료' : '변환 중'}`;
    $('stage-badge').style.color = f ? f.color : '#ad5938';
    $('step-description').textContent = !f ? state.error : state.progress===0 ? '원래 공간에서 시작합니다. 재생하거나 슬라이더를 움직여 각 단계의 기저 변화를 살펴보세요.' : f.description;
    $('progress').value = state.factors.length ? Math.round(state.progress/state.factors.length*1000) : 0;
    $('progress-label').textContent = `${Math.round(Number($('progress').value)/10)}%`;
    $('progress').setAttribute('aria-valuetext',`${$('progress-label').textContent}, ${$('stage-badge').textContent}`);
    $('plot-caption').textContent = canDragBasis() ? '기저벡터의 끝점을 끌어 행렬을 바꿔보세요.' : '단계별로 변하는 격자와 두 기저벡터를 비교해 보세요.';
    document.querySelectorAll('[data-step]').forEach(el=>{
      const step = Number(el.dataset.step);
      el.classList.toggle('complete',state.progress >= step-1e-9);
      el.classList.toggle('active',state.progress>0 && i===step-1);
      el.setAttribute('aria-pressed',String(Math.abs(state.progress-step)<1e-9));
    });
    $('vector-readout').hidden = !$('show-vector').checked;
    $('vector-source').textContent = coord(state.vector);
    $('vector-result').textContent = coord(M.apply(matrix,state.vector));
    document.querySelector('.legend-line.current').style.borderColor = f?.color || COLORS[0];
    const overlays=[];
    if($('show-eigen').checked)overlays.push(`금색 점선 · 고유벡터는 최종 행렬 기준. ${state.eigenReference.note}`);
    if($('show-singular').checked)overlays.push('청록 점선 vᵢ: 입력 singular vectors · 파란 점선 uᵢ: 출력 singular vectors. 모두 길이 1이며, 최종 행렬 기준입니다.');
    $('overlay-note').hidden=!overlays.length;$('overlay-note').textContent=overlays.join(' ');
  }

  function setPlaying(value) {
    state.playing = value;
    $('play').setAttribute('aria-label',value?'일시정지':'재생');
    $('play').querySelector('span').textContent = value?'일시정지':'재생';
    $('play').querySelector('path').setAttribute('d',value?'M4 3h4v14H4zM12 3h4v14h-4z':'M6 3l11 7-11 7z');
    lastTime = 0;
    if (value) invalidate();
  }
  function togglePlay() {
    if (state.invalid || !state.factors.length) return;
    if (!state.playing && state.progress>=state.factors.length) state.progress=0;
    setPlaying(!state.playing); updateReadout(); invalidate();
  }
  function seek(value) {
    setPlaying(false); state.progress=Math.max(0,Math.min(state.factors.length,value));
    updateReadout(); invalidate();
  }
  function frame(time) {
    frameId=0;
    if (state.playing) {
      if (lastTime) state.progress=Math.min(state.factors.length,state.progress+Math.min(80,time-lastTime)/2600*state.speed);
      lastTime=time; dirty=true; updateReadout();
      if (state.progress>=state.factors.length) setPlaying(false);
    }
    if (dirty) { draw(); dirty=false; }
    if (state.playing) frameId=requestAnimationFrame(frame);
  }

  function toScreen(v) { return [state.width/2+state.pan[0]+v[0]*state.zoom,state.height/2+state.pan[1]-v[1]*state.zoom]; }
  function toWorld(p) { return [(p[0]-state.width/2-state.pan[0])/state.zoom,-(p[1]-state.height/2-state.pan[1])/state.zoom]; }
  function line(a,b,color,width=1,dash=[]) {
    ctx.beginPath(); ctx.strokeStyle=color; ctx.lineWidth=width; ctx.setLineDash(dash);
    ctx.moveTo(a[0],a[1]); ctx.lineTo(b[0],b[1]); ctx.stroke(); ctx.setLineDash([]);
  }
  function worldLine(a,b,color,width=1,dash=[]) { line(toScreen(a),toScreen(b),color,width,dash); }
  function label(text,point,color='#74877b',dx=10,dy=-10) {
    const p=toScreen(point); ctx.font='12px "Malgun Gothic", sans-serif';
    const width=ctx.measureText(text).width;
    const x=Math.max(8,Math.min(state.width-width-10,p[0]+dx));
    const y=Math.max(65,Math.min(state.height-47,p[1]+dy));
    ctx.fillStyle='#ffffffea'; ctx.fillRect(x-4,y-12,width+8,19);
    ctx.fillStyle=color; ctx.fillText(text,x,y+2);
  }
  function arrow(v,color,{width=2.5,dash=[],handle=false,text=''}={}) {
    const a=toScreen([0,0]),b=toScreen(v),dist=Math.hypot(b[0]-a[0],b[1]-a[1]);
    line(a,b,color,width,dash);
    if(dist>10) {
      const angle=Math.atan2(b[1]-a[1],b[0]-a[0]);
      ctx.beginPath(); ctx.moveTo(...b);
      ctx.lineTo(b[0]-11*Math.cos(angle-.4),b[1]-11*Math.sin(angle-.4));
      ctx.lineTo(b[0]-11*Math.cos(angle+.4),b[1]-11*Math.sin(angle+.4));
      ctx.closePath(); ctx.fillStyle=color; ctx.fill();
    }
    if(handle) {ctx.beginPath();ctx.arc(...b,6,0,Math.PI*2);ctx.fillStyle='white';ctx.fill();ctx.strokeStyle=color;ctx.lineWidth=2;ctx.stroke();}
    if(text) label(text,v,color,12,v[1]>0?-12:20);
  }
  function square(matrix,color,alpha) {
    const pts=[[0,0],[1,0],[1,1],[0,1]].map(p=>toScreen(M.apply(matrix,p)));
    ctx.save(); ctx.globalAlpha=alpha;ctx.beginPath();ctx.moveTo(...pts[0]);pts.slice(1).forEach(p=>ctx.lineTo(...p));ctx.closePath();ctx.fillStyle=color;ctx.fill();ctx.restore();
  }
  function circle(matrix,color,alpha,dash=[]) {
    ctx.save();ctx.globalAlpha=alpha;ctx.strokeStyle=color;ctx.lineWidth=1.5;ctx.setLineDash(dash);ctx.beginPath();
    for(let i=0;i<=128;i++){const t=i/128*2*Math.PI,p=toScreen(M.apply(matrix,[Math.cos(t),Math.sin(t)]));if(i===0)ctx.moveTo(...p);else ctx.lineTo(...p);}
    ctx.stroke();ctx.restore();
  }

  // Draw a bounded number of lines from a finite source grid. Clipping is handled by Canvas.
  function transformedGrid(matrix,color,alpha) {
    const extent=Math.max(10,Math.min(45,Math.ceil(Math.max(state.width,state.height)/state.zoom)));
    ctx.save();ctx.globalAlpha=alpha;
    for(let i=-extent;i<=extent;i++) {
      worldLine(M.apply(matrix,[i,-extent]),M.apply(matrix,[i,extent]),color,i===0?1.5:1);
      worldLine(M.apply(matrix,[-extent,i]),M.apply(matrix,[extent,i]),color,i===0?1.5:1);
    }
    ctx.restore();
  }
  function baseGrid() {
    const topLeft=toWorld([0,0]),bottomRight=toWorld([state.width,state.height]);
    const raw=42/state.zoom,power=10**Math.floor(Math.log10(raw));
    const step=([1,2,5,10].find(n=>n*power>=raw)||10)*power;
    if($('show-original').checked) {
      for(let x=Math.ceil(topLeft[0]/step)*step;x<=bottomRight[0]+step/100;x+=step)worldLine([x,topLeft[1]],[x,bottomRight[1]],'#e1e7e1');
      for(let y=Math.ceil(bottomRight[1]/step)*step;y<=topLeft[1]+step/100;y+=step)worldLine([topLeft[0],y],[bottomRight[0],y],'#e1e7e1');
    }
    const origin=toScreen([0,0]);
    line([0,origin[1]],[state.width,origin[1]],'#9aada0',1.2);
    line([origin[0],0],[origin[0],state.height],'#9aada0',1.2);
    ctx.font='11px Consolas, monospace';ctx.fillStyle='#8b9c8e';
    const xLabelY=Math.max(65,Math.min(state.height-50,origin[1]+18));
    const yLabelX=Math.max(8,Math.min(state.width-35,origin[0]+9));
    for(let x=Math.ceil(topLeft[0]/step)*step;x<=bottomRight[0];x+=step){if(Math.abs(x)>step/100){const p=toScreen([x,0]);ctx.fillText(fmt(x),p[0]-4,xLabelY);}}
    for(let y=Math.ceil(bottomRight[1]/step)*step;y<=topLeft[1];y+=step){if(Math.abs(y)>step/100){const p=toScreen([0,y]);if(p[1]>65&&p[1]<state.height-45)ctx.fillText(fmt(y),yLabelX,p[1]+4);}}
    ctx.fillText('0',origin[0]-15,origin[1]+18);
    ctx.font='italic 15px Georgia, serif';ctx.fillStyle='#7a8f80';
    ctx.fillText('x',state.width-20,Math.min(state.height-50,Math.max(70,origin[1]-10)));
    ctx.fillText('y',Math.min(state.width-25,Math.max(10,origin[0]+13)),77);
  }
  function traces() {
    if(!$('show-history').checked || state.progress<=0)return;
    const factors=allFactors(),samples=Math.ceil(state.progress*28);
    [[1,0],[0,1]].forEach((basis,j)=>{
      ctx.beginPath();ctx.strokeStyle=j===0?'#178b7460':'#8a70c560';ctx.lineWidth=1.6;ctx.setLineDash([3,4]);
      for(let i=0;i<=samples;i++){const p=toScreen(M.apply(M.sample(factors,state.progress*i/samples),basis));if(i===0)ctx.moveTo(...p);else ctx.lineTo(...p);}
      ctx.stroke();ctx.setLineDash([]);
    });
  }
  function draw() {
    ctx.clearRect(0,0,state.width,state.height);baseGrid();
    const matrix=currentMatrix(),color=state.factors[currentIndex()]?.color||COLORS[0];
    if($('show-history').checked) {
      let cumulative=[...M.I];
      state.factors.forEach((f,i)=>{
        cumulative=M.mul(f.matrix,cumulative);
        if(i+1<state.progress-1e-8){transformedGrid(cumulative,f.color,.17);square(cumulative,f.color,.045);if($('show-circle').checked)circle(cumulative,f.color,.3,[4,4]);}
      });
    }
    if($('show-original').checked){square(M.I,'#9aad9e',.08);worldLine([0,0],[1,0],'#9eb3a4',2,[3,3]);worldLine([0,0],[0,1],'#9eb3a4',2,[3,3]);}
    if(state.progress>0){transformedGrid(matrix,color,.28);square(matrix,color,.11);}
    if($('show-circle').checked){circle(M.I,'#a2b0a4',.7,[4,5]);if(state.progress>0)circle(matrix,color,.8);}
    traces();
    if($('show-eigen').checked){
      state.eigenReference.vectors.forEach((v,i)=>{const extent=Math.max(state.width,state.height)/state.zoom;worldLine(v.map(x=>-x*extent),v.map(x=>x*extent),'#bf8b4590',1.8,[7,5]);arrow(v,'#b78033',{width:2});label(`p${i===0?'₁':'₂'} · λ = ${fmt(state.eigenReference.values[i])}`,v.map(x=>x*2.5),'#a17333');});
    }
    if($('show-singular').checked){
      const d=state.singularReference,v=M.transpose(d.Vt);
      [0,1].forEach(i=>{const source=[v[i],v[i+2]],target=[d.U[i],d.U[i+2]];worldLine([0,0],source,'#369b99',2,[5,4]);worldLine([0,0],target,'#428bb6',2,[2,3]);label(`v${i===0?'₁':'₂'}`,source,'#368f8b',-20,25);label(`u${i===0?'₁':'₂'}`,target,'#377c9f',12,28);});
    }
    if($('show-vector').checked){
      const v=state.vector,result=M.apply(matrix,v);
      const first=[matrix[0]*v[0],matrix[2]*v[0]],second=[matrix[1]*v[1],matrix[3]*v[1]];
      worldLine(first,result,'#c6a56a',1.2,[4,4]);worldLine(second,result,'#c6a56a',1.2,[4,4]);
      arrow(v,'#c49443',{width:1.8,dash:[4,4],handle:true,text:'v'});
      if(state.progress>0)arrow(result,'#a77425',{width:2,text:'Mv'});
    }
    arrow([matrix[0],matrix[2]],COLORS[0],{handle:canDragBasis(),text:`${state.progress>0?'Me₁':'e₁'} ${coord([matrix[0],matrix[2]])}`});
    arrow([matrix[1],matrix[3]],COLORS[1],{handle:canDragBasis(),text:`${state.progress>0?'Me₂':'e₂'} ${coord([matrix[1],matrix[3]])}`});
    const origin=toScreen([0,0]);ctx.beginPath();ctx.arc(...origin,3,0,Math.PI*2);ctx.fillStyle='#6d8775';ctx.fill();
  }

  function resize() {
    const rect=canvas.getBoundingClientRect(),dpr=Math.min(window.devicePixelRatio||1,2);
    if(!rect.width||!rect.height)return;
    state.width=rect.width;state.height=rect.height;
    canvas.width=Math.round(rect.width*dpr);canvas.height=Math.round(rect.height*dpr);
    ctx.setTransform(dpr,0,0,dpr,0,0);invalidate();
  }
  function canDragBasis() {return state.mode==='multiply'&&state.matrices.length===1&&state.progress>=1&&!state.playing&&!state.invalid;}
  function pointer(e) {const rect=canvas.getBoundingClientRect();return[e.clientX-rect.left,e.clientY-rect.top];}
  function hit(p,v) {const s=toScreen(v);return Math.hypot(p[0]-s[0],p[1]-s[1])<15;}
  function setZoom(value,anchor=[state.width/2,state.height/2]) {
    const world=toWorld(anchor);state.zoom=Math.max(1e-9,Math.min(250,value));
    state.pan=[anchor[0]-state.width/2-world[0]*state.zoom,anchor[1]-state.height/2+world[1]*state.zoom];invalidate();
  }
  function fitView() {
    let maxX=2,maxY=2,cumulative=[...M.I];
    const matrices=[M.I];state.factors.forEach(f=>{cumulative=M.mul(f.matrix,cumulative);matrices.push(cumulative);});
    matrices.forEach(m=>{[[1,0],[0,1],[1,1],state.vector].forEach(v=>{const p=M.apply(m,v);maxX=Math.max(maxX,Math.abs(p[0]));maxY=Math.max(maxY,Math.abs(p[1]));});});
    state.pan=[0,0];state.zoom=Math.max(1e-9,Math.min(100,(state.width-110)/(maxX*2.5),(state.height-140)/(maxY*2.5)));invalidate();
  }

  $('matrix-editors').addEventListener('input',()=>{
    setPlaying(false);
    const inputs=[...document.querySelectorAll('.matrix-inputs input')];
    state.invalid=false;
    inputs.forEach(input=>{
      const valid=input.value.trim()!==''&&Number.isFinite(input.valueAsNumber)&&Math.abs(input.valueAsNumber)<=20;
      input.setAttribute('aria-invalid',String(!valid));if(!valid)state.invalid=true;
    });
    if(state.invalid){updateErrors();return;}
    inputs.forEach(input=>state.matrices[Number(input.dataset.matrix)][Number(input.dataset.entry)]=input.valueAsNumber);
    $('preset').value='custom';rebuild({editors:false});
  });
  $('matrix-editors').addEventListener('click',e=>{const button=e.target.closest('[data-remove]');if(button){state.matrices.splice(Number(button.dataset.remove),1);$('preset').value='custom';rebuild();}});
  $('add-matrix').addEventListener('click',()=>{if(state.matrices.length<6){state.matrices.push([1,0,0,1]);rebuild();$('matrix-editors').lastElementChild.querySelector('input').focus();}});
  $('preset').addEventListener('change',e=>{if(PRESETS[e.target.value]){state.matrices=[[...PRESETS[e.target.value]]];rebuild();}});
  document.querySelectorAll('[data-mode]').forEach(button=>button.addEventListener('click',()=>{
    if(state.mode===button.dataset.mode)return;
    state.mode=button.dataset.mode;
    document.querySelectorAll('[data-mode]').forEach(el=>{el.classList.toggle('active',el===button);el.setAttribute('aria-pressed',String(el===button));});
    rebuild({position:'start'});
  }));
  document.querySelectorAll('[data-view]').forEach(button=>button.addEventListener('click',()=>{
    setPlaying(false);lesson.pause();state.view=button.dataset.view;updatePresentation();invalidate();
  }));
  $('comparison-example').addEventListener('click',()=>{
    state.matrices=[[...PRESETS.comparison]];$('preset').value='comparison';rebuild({position:'start'});
  });
  $('lesson-use-svd').addEventListener('click',()=>document.querySelector('[data-mode="svd"]').click());
  document.addEventListener('click',e=>{const button=e.target.closest('[data-step]');if(button&&!state.invalid)seek(Number(button.dataset.step));});
  $('play').addEventListener('click',togglePlay);
  $('restart').addEventListener('click',()=>seek(0));
  $('next-step').addEventListener('click',()=>seek(Math.min(state.factors.length,Math.floor(state.progress+1e-8)+1)));
  $('progress').addEventListener('input',e=>seek(Number(e.target.value)/1000*state.factors.length));
  $('speed').addEventListener('change',e=>state.speed=Number(e.target.value));
  document.querySelectorAll('.view-options input').forEach(input=>input.addEventListener('change',()=>{lesson.setOverlays({eigen:$('show-eigen').checked,singular:$('show-singular').checked});updateReadout();invalidate();}));
  $('zoom-in').addEventListener('click',()=>setZoom(state.zoom*1.25));
  $('zoom-out').addEventListener('click',()=>setZoom(state.zoom/1.25));
  $('reset-view').addEventListener('click',()=>{state.zoom=state.width<500?52:66;state.pan=[0,0];invalidate();});
  $('fit-view').addEventListener('click',fitView);
  $('help-open').addEventListener('click',()=>$('help-dialog').showModal());
  document.addEventListener('keydown',e=>{if(e.code==='Space'&&!e.repeat&&!e.target.closest('input,select,textarea,button,a,[contenteditable]')&&!$('help-dialog').open){e.preventDefault();if(state.view==='learn')lesson.togglePlay();else togglePlay();}});
  document.addEventListener('visibilitychange',()=>{if(document.hidden){setPlaying(false);lesson.pause();}});
  canvas.addEventListener('wheel',e=>{e.preventDefault();setZoom(state.zoom*Math.exp(-e.deltaY*.001),pointer(e));},{passive:false});
  canvas.addEventListener('pointerdown',e=>{
    if(e.button!==0||drag)return;
    const p=pointer(e),m=currentMatrix();let kind='pan';
    if($('show-vector').checked&&hit(p,state.vector))kind='vector';
    else if(canDragBasis()&&hit(p,[m[0],m[2]]))kind='e1';
    else if(canDragBasis()&&hit(p,[m[1],m[3]]))kind='e2';
    drag={kind,start:p,pan:[...state.pan],id:e.pointerId};canvas.setPointerCapture(e.pointerId);canvas.classList.add('dragging');
  });
  canvas.addEventListener('pointermove',e=>{
    if(!drag||drag.id!==e.pointerId)return;
    const p=pointer(e);
    if(drag.kind==='pan')state.pan=[drag.pan[0]+p[0]-drag.start[0],drag.pan[1]+p[1]-drag.start[1]];
    else {
      const world=toWorld(p).map(n=>Math.round(Math.max(-20,Math.min(20,n))*100)/100);
      if(drag.kind==='vector'){state.vector=world;updateReadout();}
      else {
        const col=drag.kind==='e1'?0:1;state.matrices[0][col]=world[0];state.matrices[0][col+2]=world[1];
        $('preset').value='custom';buildFactors();renderEditors();renderStructure();
      }
    }
    invalidate();
  });
  function endDrag(e){if(drag&&drag.id===e.pointerId){drag=null;canvas.classList.remove('dragging');}}
  canvas.addEventListener('pointerup',endDrag);canvas.addEventListener('pointercancel',endDrag);canvas.addEventListener('lostpointercapture',endDrag);
  new ResizeObserver(resize).observe($('canvas-wrap'));
  rebuild();resize();if(state.width<500){state.zoom=52;invalidate();}
})();
