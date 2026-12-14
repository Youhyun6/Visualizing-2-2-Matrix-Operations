(async function () {
  const M = window.MatrixMath, L = window.LessonMath, results = [];
  let assertions = 0;
  function assert(condition,message) {assertions++;if(!condition)throw new Error(message);}
  function equal(actual,expected,message,tolerance=1e-8) {assert(M.close(actual,expected,tolerance),`${message}: ${JSON.stringify(actual)} != ${JSON.stringify(expected)}`);}
  async function test(name,fn) {try{await fn();results.push(`PASS ${name}`);}catch(error){results.push(`FAIL ${name}: ${error.message}`);}}
  let seed=7249;
  const random=()=>{seed=(1664525*seed+1013904223)>>>0;return seed/4294967296;};

  await test('Multiplication order is left composition on column vectors',()=>{
    const a=[1,1,0,1],b=[2,0,0,3];
    equal(M.sample([a,b],2),[2,2,0,3],'B after A must be BA');
    equal(M.apply(M.mul(b,a),[2,1]),[6,3],'composed vector');
    assert(!M.close(M.mul(a,b),M.mul(b,a)),'noncommuting matrices must differ');
    equal(M.sample([a,b],1),a,'first checkpoint');equal(M.sample([a,b],0),M.I,'initial identity');
  });
  function checkSVD(a) {
    const {U,S,Vt,values}=M.svd(a);
    assert([...U,...S,...Vt].every(Number.isFinite),'finite SVD');
    equal(M.mul(M.mul(U,S),Vt),a,'SVD reconstruction',1e-8);
    equal(M.mul(M.transpose(U),U),M.I,'orthogonal U');
    equal(M.mul(Vt,M.transpose(Vt)),M.I,'orthogonal V');
    assert(values[0]>=values[1]-1e-10&&values[1]>=0,'ordered nonnegative singular values');
  }
  await test('SVD: zero, rank one, reflection, rotations, repeated and tiny singular values',()=>{
    [[0,0,0,0],[1,2,2,4],[0,0,3,4],[-1,0,0,1],[0,1,1,0],[2,0,0,2],M.rotation(1.3),[1e-14,0,0,1e-14],[1,0,0,1e-12],[-20,19,17,-20]].forEach(checkSVD);
  });
  await test('SVD: 2,000 deterministic random reconstruction and orthogonality checks',()=>{
    for(let i=0;i<2000;i++)checkSVD(Array.from({length:4},()=>random()*40-20));
  });
  await test('Diagonalization: valid, scalar, zero and negative eigenvalues',()=>{
    [[2,1,1,2],[3,2,0,-1],[0,0,0,0],[2,0,0,2],[-2,0,0,3],[1,0,3,2]].forEach(a=>{
      const d=M.diagonalize(a);assert(d.ok,'must be diagonalizable');
      equal(M.mul(M.mul(d.P,d.D),d.Pinv),a,'PDP⁻¹ reconstruction');
      equal(M.mul(d.P,d.Pinv),M.I,'inverse of P');
      equal(M.mul(a,d.P),M.mul(d.P,d.D),'eigenvector equation AP=PD');
      const directions=M.eigenDirections(a);equal(directions.vectors[0],[d.P[0],d.P[2]],'eigenvector overlay uses the same first basis vector');equal(directions.vectors[1],[d.P[1],d.P[3]],'eigenvector overlay uses the same second basis vector');
    });
  });
  await test('Diagonalization rejects complex eigenvalues and defective matrices',()=>{
    assert(M.diagonalize([0,-1,1,0]).reason==='complex','rotation has non-real eigenvalues');
    assert(M.diagonalize([1,1,0,1]).reason==='defective','Jordan block is defective');
    assert(M.diagonalize([0,1,0,0]).reason==='defective','nilpotent is defective');
  });
  await test('Diagonalization: 1,000 random real matrices preserve AP=PD',()=>{
    let successes=0;
    for(let i=0;i<1000;i++){
      const a=Array.from({length:4},()=>random()*40-20),d=M.diagonalize(a);
      if(d.ok){successes++;equal(M.mul(M.mul(d.P,d.D),d.Pinv),a,'random PDP⁻¹',1e-7);equal(M.mul(a,d.P),M.mul(d.P,d.D),'random AP=PD');}
    }
    assert(successes>500,'exercise enough real decompositions');
  });
  await test('Interpolation preserves rotation length and handles reflection continuously',()=>{
    const rotation=M.rotation(Math.PI*.8);
    for(let i=0;i<=20;i++)equal(M.mul(M.transpose(M.interpolate(rotation,i/20)),M.interpolate(rotation,i/20)),M.I,'rotation stays orthogonal');
    const reflection=[1,0,0,-1];
    equal(M.interpolate(reflection,.5),[1,0,0,0],'reflection passes through a singular map');
    equal(M.interpolate(reflection,1),reflection,'reflection endpoint');
    const factors=[M.rotation(.4),[2,0,0,.5],M.rotation(-.6)];
    for(let i=1;i<3;i++)equal(M.sample(factors,i-1e-9),M.sample(factors,i+1e-9),'continuous stage boundaries');
  });
  await test('Learning: moving bases stay invertible, including a skew basis and a reflected U',()=>{
    const rad=x=>x*Math.PI/180;
    const skew=[Math.cos(rad(89)),Math.cos(rad(260)),Math.sin(rad(89)),Math.sin(rad(260))];
    [skew,[-1,0,0,1],[1,0,0,-1]].forEach(b=>{
      for(let i=0;i<=100;i++){
        const frame=L.basisAt(b,i/100);assert(Math.abs(M.det(frame))>1e-8,'coordinate frame cannot collapse');
        equal(M.apply(frame,L.coordinates(frame,[1,2])),[1,2],'same physical vector in moving basis');
      }
      equal(L.basisAt(b,0),M.I,'starts in standard basis');equal(L.basisAt(b,1),b,'ends in target basis');
    });
  });
  await test('Learning: input/output coordinates obey the displayed map and scaling ends at Ax',()=>{
    const matrices=[[2,1,0,1],[-1,0,0,1],[1,0,0,0],[0,0,0,0],[1,0,3,2],M.rotation(.8)];
    for(const a of matrices)for(const mode of ['eigen','svd']){
      const d=L.decomposition(a,mode);if(!d.ok)continue;
      for(let i=0;i<=20;i++){
        const f=L.coordinateFrame(a,d,[1,1],i/20);
        equal(f.vector,[1,1],'input vector fixed');equal(f.result,M.apply(a,[1,1]),'output vector fixed');
        equal(M.apply(f.map,f.c),f.out,'coordinate map connects displayed coordinates');
        assert(Math.abs(M.det(f.input))>1e-8&&Math.abs(M.det(f.output))>1e-8,'invertible frames');
      }
      equal(L.coordinateFrame(a,d,[1,1],1).map,d.diagonal,'selected bases diagonalize coordinate map');
      equal(L.scaleFrame(d,[1,1],1).result,M.apply(a,[1,1]),'scaling endpoint equals Ax');
      if(mode==='eigen')equal(L.scaleFrame(d,[1,1],0).result,[1,1],'same P reconstructs original vector before scaling');
    }
  });

  await test('Journey: selected bases become axes, scale independently, and rebuild Ax',()=>{
    const matrices=[[2,1,0,1],[-2,1,0,1],[0,0,0,0],[1,0,0,0],[-1,0,0,1],[1,0,3,2]];
    for(const a of matrices)for(const mode of ['svd','eigen']){
      const d=L.decomposition(a,mode);if(!d.ok)continue;const x=[1.2,-.7];
      equal(L.journeyFrame(d,x,0).tracked,d.input,'start with chosen singular/eigen basis');
      equal(L.journeyFrame(d,x,1).tracked,M.I,'chosen basis becomes coordinate axes');
      equal(L.journeyFrame(d,x,1).vector,M.apply(d.read,x),'first step reads coordinates');
      equal(L.journeyFrame(d,x,2).tracked,d.diagonal,'axis lengths equal diagonal entries');
      equal(L.journeyFrame(d,x,2).vector,M.apply(d.diagonal,M.apply(d.read,x)),'second step scales coordinates');
      equal(L.journeyFrame(d,x,3).vector,M.apply(a,x),'final vector equals Ax');
      equal(L.journeyFrame(d,x,3).tracked,M.mul(a,d.input),'follow images of chosen basis');
      for(const p of [1,2])equal(L.journeyFrame(d,x,p-1e-9).total,L.journeyFrame(d,x,p+1e-9).total,'no jumps at stage boundary');
      for(let n=0;n<=60;n++){
        const p=n/20,f=L.journeyFrame(d,x,p);assert([...f.total,...f.tracked,...f.vector].every(Number.isFinite),'finite journey including collapsed axes');
        equal(M.apply(f.tracked,f.c),f.vector,'same component weights throughout journey');
        if(p<1)assert(Math.abs(M.det(f.total))>1e-8,'reading a basis cannot collapse');
        if(p>1&&p<=2)equal([f.tracked[1],f.tracked[2]],[0,0],'diagonal stage stays along coordinate axes');
      }
    }
  });

  const iframe=document.getElementById('app');
  if(!iframe.contentDocument?.getElementById('plane') || iframe.contentDocument.readyState!=='complete')await new Promise(resolve=>iframe.addEventListener('load',resolve,{once:true}));
  const w=iframe.contentWindow,d=w.document,$=id=>d.getElementById(id);
  const click=selector=>d.querySelector(selector).click();
  const change=(id,value)=>{const e=$(id);e.value=value;e.dispatchEvent(new w.Event('change',{bubbles:true}));};
  const input=(el,value)=>{el.value=value;el.dispatchEvent(new w.Event('input',{bubbles:true}));};
  const entries=()=>[...d.querySelectorAll('.matrix-inputs input')];
  const hasText=(id,text)=>assert($(id).textContent.includes(text),`${id} should contain ${text}, got ${$(id).textContent}`);

  await test('UI: initial basis comparison, matrix, determinant, canvas and no overflow',async()=>{
    assert(!$('lesson-panel').hidden,'standard basis comparison opens by default');
    click('[data-view="operations"]');await new Promise(resolve=>setTimeout(resolve,50));
    assert(entries().length===4,'four matrix fields');hasText('basis-one','1.5');hasText('basis-two','0.7');hasText('area-value','1.44');
    assert($('plane').width>100&&$('plane').height>100,'canvas initialized');
    assert(d.documentElement.scrollWidth<=w.innerWidth,'desktop overflow');
  });
  await test('UI: input updates basis; invalid edits are rejected without replacing the last valid matrix',()=>{
    input(entries()[0],'2');hasText('basis-one','2');
    input(entries()[0],'');assert(!$('input-error').hidden,'error is visible');assert($('play').disabled,'invalid input disables play');hasText('basis-one','2');
    input(entries()[0],'21');assert($('play').disabled,'out of range input rejected');
    input(entries()[0],'1.5');assert($('input-error').hidden,'error clears');assert(!$('play').disabled,'play restored');
  });
  await test('UI: adding a second matrix composes on the left and supports removing it',()=>{
    $('add-matrix').click();assert(entries().length===8,'second editor');
    input(entries()[4],'2');hasText('basis-one','3');hasText('composition','BA');
    click('[data-remove="1"]');assert(entries().length===4,'second editor removed');hasText('basis-one','1.5');
  });
  await test('UI: a small invertible scale is not described as a collapsed space',()=>{
    change('preset','zero');input(entries()[0],'0.000001');input(entries()[3],'0.000001');
    hasText('area-value','1.00e-12');hasText('det-description','방향을 유지');hasText('basis-one','1.00e-6');
    change('preset','shear');
  });
  await test('UI: presets, SVD checkpoint navigation, scrubbing and vector display',()=>{
    change('preset','symmetric');hasText('area-value','3');
    click('[data-mode="svd"]');assert(d.querySelectorAll('.factor-card').length===3,'three SVD factors');hasText('progress-label','0%');
    click('.timeline-stage[data-step="3"]');hasText('basis-one','(2, 1)');hasText('basis-two','(1, 2)');
    input($('progress'),'500');hasText('progress-label','50%');
    $('show-vector').click();assert(!$('vector-readout').hidden,'vector readout visible');
    $('restart').click();hasText('basis-one','(1, 0)');$('next-step').click();hasText('stage-badge','Vᵀ');
  });
  await test('UI: real diagonalization and unavailable cases cannot play a misleading decomposition',()=>{
    click('[data-mode="eigen"]');assert(!$('decomposition-section').hidden,'real decomposition available');
    click('.timeline-stage[data-step="3"]');hasText('basis-one','(2, 1)');
    change('preset','rotation');assert(!$('input-error').hidden,'complex spectrum message');assert($('play').disabled,'unsupported playback disabled');assert($('decomposition-section').hidden,'invalid factors hidden');
    change('preset','defective');assert(!$('input-error').hidden,'defective message');
    change('preset','zero');assert($('input-error').hidden,'zero matrix diagonalizes');click('.timeline-stage[data-step="3"]');hasText('area-value','0');hasText('det-description','한 점');
    click('[data-mode="svd"]');click('.timeline-stage[data-step="3"]');hasText('basis-one','(0, 0)');
  });
  await test('UI: six-matrix limit, removing, and restoring a one-matrix preset',()=>{
    click('[data-mode="multiply"]');for(let i=0;i<5;i++)$('add-matrix').click();
    assert(entries().length===24,'six matrices');assert($('add-matrix').disabled,'limit enforced');
    click('[data-remove="0"]');assert(!$('add-matrix').disabled,'removing restores add');
    change('preset','shear');assert(entries().length===4,'preset resets chain');
  });
  await test('UI: basis endpoint drag changes matrix entries',()=>{
    const rect=$('plane').getBoundingClientRect(),zoom=66;
    function pointer(type,x,y,buttons){$('plane').dispatchEvent(new w.PointerEvent(type,{bubbles:true,clientX:rect.left+rect.width/2+x*zoom,clientY:rect.top+rect.height/2-y*zoom,pointerId:1,button:0,buttons}));}
    // Synthetic pointer events cannot acquire native capture; native drag is checked separately.
    const original=$('plane').setPointerCapture;$('plane').setPointerCapture=()=>{};
    pointer('pointerdown',1.5,.3,1);pointer('pointermove',2,.5,1);pointer('pointerup',2,.5,0);$('plane').setPointerCapture=original;
    assert(Number(entries()[0].value)===2&&Number(entries()[2].value)===.5,'dragged first column');
  });
  await test('UI: guide opens and closes, play/pause toggles, reset reaches identity',()=>{
    $('help-open').click();assert($('help-dialog').open,'dialog open');$('help-dialog').close();
    $('play').click();assert($('play').getAttribute('aria-label')==='일시정지','play starts');
    $('play').click();assert($('play').getAttribute('aria-label')==='재생','play pauses');
    $('restart').click();hasText('basis-one','(1, 0)');
  });
  await test('Basis UI: the same x and Ax stay fixed across standard, singular, and eigenvector bases',()=>{
    click('[data-mode="multiply"]');click('[data-view="learn"]');$('comparison-example').click();
    assert(!$('lesson-panel').hidden&&$('operation-plot').hidden,'integrated comparison replaces operation view');
    const heads=()=>[...d.querySelectorAll('#lesson-panel [data-physical-head]')].map(e=>[e.getAttribute('cx'),e.getAttribute('cy')]);
    const fixed=heads();equal([...d.querySelectorAll('#lesson-map-matrix .matrix-mini span')].map(e=>Number(e.textContent)),[2,1,0,1],'standard matrix is A');
    click('[data-mode="svd"]');$('lesson-coordinate-details').open=true;input($('lesson-slider'),'0');assert(JSON.stringify(heads())===JSON.stringify(fixed),'changing the perspective must not move physical vectors');
    input($('lesson-slider'),'50');equal(JSON.parse($('lesson-input-plane').dataset.vector),[1,1],'fixed input');equal(JSON.parse($('lesson-output-plane').dataset.vector),[3,1],'fixed output');
    assert(JSON.stringify(heads())===JSON.stringify(fixed),'passive coordinate change must not move pixels');
    input($('lesson-slider'),'100');assert(JSON.stringify(heads())===JSON.stringify(fixed),'endpoint remains fixed');
    const displayed=[...d.querySelectorAll('#lesson-map-matrix .off-diagonal')].map(e=>Number(e.textContent));equal(displayed,[0,0],'off-diagonal entries vanish');
    hasText('lesson-input-basis','V');hasText('lesson-output-basis','U');
    click('[data-mode="eigen"]');$('lesson-coordinate-details').open=true;input($('lesson-slider'),'0');assert(JSON.stringify(heads())===JSON.stringify(fixed),'eigenbasis preserves physical positions');hasText('lesson-input-basis','P');hasText('lesson-output-basis','P');hasText('lesson-input-coordinates','2, 1.414');hasText('lesson-output-coordinates','4, 1.414');
    equal([...d.querySelectorAll('#lesson-map-matrix .matrix-mini span')].map(e=>Number(e.textContent)),[2,0,0,1],'eigenbasis represents A as D');hasText('lesson-formula','P⁻¹');
  });
  await test('Basis UI: arbitrary vectors, invalid input recovery, and unavailable eigenbasis',()=>{
    input($('lesson-x'),'2');input($('lesson-y'),'-1');input($('lesson-slider'),'100');equal(JSON.parse($('lesson-output-plane').dataset.vector),[3,-1],'custom vector mapped by A');
    input($('lesson-x'),'');assert($('lesson-play').disabled,'invalid vector prevents playback');
    change('preset','rotation');assert(!$('lesson-sample').hidden,'invalid sample remains editable');
    input($('lesson-x'),'1');
    assert(!$('lesson-unavailable').hidden,'unavailable basis explained');assert($('lesson-visuals').hidden,'nonexistent eigenbasis is not rendered');
    $('lesson-use-svd').click();assert($('lesson-unavailable').hidden,'same matrix works in SVD');
    input(entries()[0],'');assert($('lesson-play').disabled,'invalid matrix disables lesson');input(entries()[0],'0.707106781187');assert(!$('lesson-play').disabled,'valid matrix restores lesson');
  });
  await test('Basis UI: reflection and singular matrices retain valid coordinate frames',()=>{
    change('preset','reflection');assert(!$('lesson-orientation-note').hidden,'reflection relabeling explained');
    input($('lesson-slider'),'50');assert(Math.abs(M.det(JSON.parse($('lesson-output-plane').dataset.basis)))>.99,'no collapsed frame during reflection');
    input($('lesson-slider'),'100');assert(M.det(JSON.parse($('lesson-output-plane').dataset.basis))<0,'reflected output basis at endpoint');
    change('preset','projection');equal([...d.querySelectorAll('#lesson-map-matrix .matrix-mini span')].map(e=>Number(e.textContent)),[1,0,0,0],'rank-one Sigma');
    change('preset','zero');equal(JSON.parse($('lesson-output-plane').dataset.vector),[0,0],'zero matrix output');
    change('preset','comparison');
  });
  await test('Basis UI: overlays show unit singular vectors and the single eigenvector of a Jordan block',()=>{
    $('lesson-show-singular').click();assert($('show-singular').checked,'overlay controls synchronize');
    const markers=[...d.querySelectorAll('[data-singular-vector]')];assert(markers.length===4,'two input v and two output u vectors');
    markers.forEach(e=>assert(Math.abs(Number(e.dataset.vectorLength)-1)<1e-10,'singular vectors have unit length, not sigma length'));
    $('lesson-show-eigen').click();assert($('show-eigen').checked,'eigen controls synchronize');
    change('preset','defective');assert(d.querySelectorAll('[data-eigen-direction]').length===2,'one eigen-direction in each plane');
    assert(!d.querySelector('[data-principal-axis]')&&!$('show-principal'),'ellipse axes removed');
    change('preset','comparison');$('lesson-show-singular').click();$('lesson-show-eigen').click();
  });
  await test('Basis UI: switching basis preserves the same composed matrix and input vector',()=>{
    click('[data-mode="multiply"]');$('add-matrix').click();input(entries()[4],'2');
    const expected=JSON.parse($('lesson-output-plane').dataset.vector);
    click('[data-mode="svd"]');equal(JSON.parse($('lesson-output-plane').dataset.vector),expected,'SVD of same composition');assert(entries().length===8,'composition editors retained');
    click('[data-mode="eigen"]');equal(JSON.parse($('lesson-output-plane').dataset.vector),expected,'diagonalization of same composition');
    change('preset','comparison');
  });
  await test('Multiplication: choose x as either eigenvector, including one direction, negative and zero eigenvalues',()=>{
    click('[data-mode="multiply"]');change('preset','comparison');
    const verify=index=>{
      click(`[data-pick-eigen="${index}"]`);
      const values=entries().map(e=>Number(e.value));let a=[...M.I];for(let j=0;j<values.length;j+=4)a=M.mul(values.slice(j,j+4),a);
      const e=M.eigenDirections(a),x=JSON.parse($('lesson-input-plane').dataset.vector),y=JSON.parse($('lesson-output-plane').dataset.vector);
      equal(x,e.vectors[index],'button sets x to eigenvector');equal(y,x.map(n=>n*e.values[index]),'Ax equals lambda x');
      assert(d.querySelector(`[data-pick-eigen="${index}"]`).getAttribute('aria-pressed')==='true','selection marked');
    };
    verify(0);verify(1);
    change('preset','reflection');verify(1);hasText('lesson-eigen-pick-note','반대쪽');
    change('preset','zero');verify(0);hasText('lesson-eigen-pick-note','영벡터');
    change('preset','defective');assert(d.querySelectorAll('[data-pick-eigen="1"]').length===0,'no fabricated second eigenvector');verify(0);
    change('preset','rotation');assert(d.querySelectorAll('[data-pick-eigen="0"]').length===0,'no real eigenvector offered for rotation');hasText('lesson-eigen-pick-note','실수 고유벡터가 없습니다');
    change('preset','comparison');input($('lesson-x'),'');verify(1);assert($('lesson-vector-error').hidden,'choice recovers invalid x');
    $('add-matrix').click();input(entries()[4],'2');verify(0);equal(JSON.parse($('lesson-output-plane').dataset.vector),[4,0],'uses composed matrix');
    change('preset','comparison');click('[data-pick-eigen="-1"]');
  });
  await test('Journey UI: checkpoints, scrubbing, reset and unsupported eigenbasis',()=>{
    for(const mode of ['svd','eigen']){
      click(`[data-mode="${mode}"]`);assert(!$('factor-journey').hidden,'journey visible');assert(!$('lesson-coordinate-details').open,'static comparison is optional');
      equal(JSON.parse($('journey-plane').dataset.vector),[1,1],'starts at x');
      click('[data-journey-step="1"]');equal(JSON.parse($('journey-plane').dataset.tracked),M.I,'chosen basis aligned');
      click('[data-journey-step="2"]');const selected=L.decomposition([2,1,0,1],mode);equal(JSON.parse($('journey-plane').dataset.tracked),selected.diagonal,'diagonal scaling shown');
      click('[data-journey-step="3"]');equal(JSON.parse($('journey-plane').dataset.vector),[3,1],'ends at Ax');
      assert(d.querySelectorAll('[data-journey-unit]').length===2,'unit output references distinguish scaled arrows');
      input($('lesson-slider'),'50');assert($('journey-plane').dataset.stage==='1','middle phase is diagonal scaling');
      $('lesson-restart').click();equal(JSON.parse($('journey-plane').dataset.vector),[1,1],'reset returns to x');
      input(entries()[0],'');assert(d.querySelector('[data-journey-step]').disabled,'invalid matrix disables checkpoint buttons');input(entries()[0],'2');
    }
    change('preset','rotation');assert($('factor-journey').hidden,'no nonexistent eigenbasis animation');
    $('lesson-use-svd').click();assert(!$('factor-journey').hidden,'rotation still supports SVD');
    change('preset','reflection');click('[data-journey-step="3"]');equal(JSON.parse($('journey-plane').dataset.vector),[-1,1],'reflected final result');hasText('journey-note','반사');
    change('preset','zero');click('[data-journey-step="2"]');equal(JSON.parse($('journey-plane').dataset.vector),[0,0],'zero scaling visible');
    change('preset','comparison');
  });
  await test('UI: mobile layout has no horizontal overflow',async()=>{
    iframe.style.width='390px';await new Promise(resolve=>setTimeout(resolve,150));
    assert(d.documentElement.scrollWidth<=w.innerWidth,`mobile overflow ${d.documentElement.scrollWidth} > ${w.innerWidth}`);
    assert($('journey-plane').getBoundingClientRect().width>200,'mobile journey visible');
    click('[data-view="operations"]');assert($('plane').getBoundingClientRect().width>200,'mobile operation canvas visible');
  });
  const failures=results.filter(x=>x.startsWith('FAIL'));
  const summary=`${results.length-failures.length}/${results.length} groups passed; ${assertions} assertions; ${failures.length} failures.`;
  document.getElementById('results').textContent=[summary,...results].join('\n');
  document.body.dataset.testStatus=failures.length?'failed':'passed';
  document.title=`${failures.length?'FAIL':'PASS'} basis tests`;
})().catch(error=>{document.getElementById('results').textContent=error.stack;document.body.dataset.testStatus='failed';});
