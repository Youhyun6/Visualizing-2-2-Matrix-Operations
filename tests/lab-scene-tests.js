window.runLabSceneTests=async function({test,assert,equal,M}){
  const state={basis:[1,0,1,1],x:[2,3],A:[2,1,0,1],matrices:[[2,1,0,1]],options:{},probe:[1,0]};
  await test('Basis scenes keep world x fixed through all five stages',()=>{
    for(let i=0;i<=40;i++){const f=LabModes.basis.build(state,i/10),p=f.planes[0],x=p.arrows.find(a=>a.id==='input-x');equal(M.toWorld(x.ref),state.x,'physical x');equal(M.apply(f.relation.C,M.apply(f.relation.M,state.x)),state.x,'passive relation');assert(f.checks.every(c=>c.ok),'frame invariant');}
  });
  const iframe=document.getElementById('lab-app');if(iframe.contentDocument.readyState!=='complete'||!iframe.contentWindow.LinearAlgebraLab)await new Promise(resolve=>iframe.addEventListener('load',resolve,{once:true}));
  const w=iframe.contentWindow,d=w.document,$=id=>d.getElementById(id),snap=()=>w.LinearAlgebraLab.snapshot();
  const input=(e,v)=>{e.value=v;e.dispatchEvent(new w.Event('input',{bubbles:true}));};
  await test('Basis UI: fixed pixels, invalid basis rejection and equal axis scale',()=>{
    assert(!!w.LinearAlgebraLab,'app initialized');const svg=d.querySelector('[data-plane=original] svg');const initial=JSON.parse(svg.dataset.endpoints)['input-x'].pixel;
    for(const n of [0,125,250,500,750,1000]){input($('lab-progress'),n);equal(JSON.parse(svg.dataset.endpoints)['input-x'].pixel,initial,'no physical pixel movement');const unit=JSON.parse(svg.dataset.scale);equal([unit[0]],[unit[1]],'equal x/y scales');}
    equal(snap().frame.relation.output,[2,1],'specified basis example');
    const entries=[...d.querySelectorAll('[data-kind=B]')];input(entries[3],0);assert(!$('lab-input-error').hidden&&$('lab-play').disabled,'singular basis blocked');equal(snap().state.basis,[1,0,1,1],'last valid basis retained');input(entries[3],1);assert($('lab-input-error').hidden,'recovery');
  });
  await test('Multiplication: column sum, shared shape transforms, rank loss and chain order',()=>{
    for(const a of [[2,1,0,1],[1,2,2,4],[0,0,0,0]]){
      const s={...state,A:a,matrices:[a],highlight:1,computeView:'computational'};
      for(let n=0;n<=10;n++){const f=LabModes.multiply.build(s,n/10),output=f.planes[1];assert(f.checks.every(c=>c.ok),'column identity');equal(output.circles[0].matrix,f.currentMatrix,'circle uses current map');equal(output.squares[0].matrix,f.currentMatrix,'square uses current map');}
      equal(M.toWorld(LabModes.multiply.build(s,1).planes[1].arrows.find(v=>v.id==='output-y').ref),M.apply(a,s.x),'final Ax');
    }
    d.querySelector('[data-mode=multiply]').click();$('lab-add-matrix').click();assert(snap().state.matrices.length===2,'chain added');const second=d.querySelector('[data-kind=A][data-matrix="1"][data-entry="0"]');input(second,2);input($('lab-progress'),1000);equal(snap().state.A,[4,2,0,1],'BA order');
    d.querySelector('[data-column="0"]').click();assert(snap().state.highlight===0,'column selected');d.querySelector('[data-compute-view=computational]').click();assert($('lab-computation').textContent.includes('×'),'dot products shown');
    d.querySelector('[data-eigen-pick="0"]').click();const ss=snap();equal(M.apply(ss.state.A,ss.state.x),M.scale(ss.state.x,4),'eigenvector chosen for composition');
    d.querySelector('[data-remove="1"]').click();assert(snap().state.matrices.length===1,'chain removed');
  });
  await test('Eigen scenes: passive reading, independent scaling and exact requested example',()=>{
    const s={...state,A:[2,1,1,2],matrices:[[2,1,1,2]],x:[4,2],preferredP:[1,1,-1,1]};
    for(let n=0;n<=30;n++){const f=LabModes.eigen.build(s,n/10);equal(M.toWorld(f.planes[0].arrows.find(v=>v.id==='input-x').ref),s.x,'world input never rotates');assert(f.checks.every(c=>c.ok),'all reconstruction checks');if(n>=20)equal(f.detail.currentOutput,[10,8],'output fixed during passive reconstruction');}
    equal(LabModes.eigen.build(s,1).detail.coordinate,[1,3],'P inverse x');equal(LabModes.eigen.build(s,2).detail.coordinate,[1,9],'D coordinates');equal(LabModes.eigen.build(s,3).detail.coordinate,[10,8],'standard output coordinates');
    assert(LabModes.eigen.build({...s,A:[0,-1,1,0],matrices:[[0,-1,1,0]],preferredP:null},0).unavailable,'rotation rejected');
    d.querySelector('[data-mode=eigen]').click();$('lab-default-example').click();input($('lab-progress'),1000);equal(snap().frame.detail.result,[10,8],'UI exact example');
  });
  await test('SVD: physical input fixed, sigma scaling, reflected output and unit-circle discovery',()=>{
    for(const a of [[2,1,0,1],[0,-1,1,0],[-1,0,0,1],[1,2,2,4],[0,0,0,0]]){
      const s={...state,A:a,matrices:[a],x:[1,1]};for(let n=0;n<=30;n++){const f=LabModes.svd.build(s,n/10);assert(f.checks.every(c=>c.ok),'SVD reconstruction checks');equal(M.toWorld(f.planes[0].arrows.find(v=>v.id==='input-x').ref),[1,1],'input x fixed');assert(M.basisInfo(f.detail.inputBasis).ok&&M.basisInfo(f.detail.outputBasis).ok,'coordinate frames never collapse');}
      equal(LabModes.svd.build(s,3).detail.result,M.apply(a,s.x),'final Ax');
      const discovery=LabModes.svd.build(s,0);equal(M.toWorld(discovery.planes[1].arrows.find(v=>v.id==='probe-Aw').ref),M.apply(a,s.probe),'probe mapped by A');
    }
    d.querySelector('[data-mode=svd]').click();$('lab-default-example').click();assert(!$('lab-discovery').hidden,'discovery controls');$('lab-probe-max').click();const s=snap();equal([M.norm(M.apply(s.state.A,s.state.probe))],[M.svd(s.state.A).values[0]],'maximum direction button');
    input($('lab-progress'),1000);equal(snap().frame.detail.result,[3,1],'default SVD endpoint');
  });
  await test('QR: projections, zero first column, rank loss and reconstruction',()=>{
    for(const a of [[1,1,1,0],[1,2,2,4],[0,3,0,4],[0,0,0,0],[1,1,0,1e-12]]){
      const s={...state,A:a,matrices:[a]};for(let i=0;i<=5;i++){const f=LabModes.qr.build(s,i);assert(f.checks.every(c=>c.ok),'QR frame checks');equal(M.add(f.qr.projection,f.qr.residual),f.qr.a2,'projection + residual = second column');equal([M.dot(f.qr.q1,f.qr.residual)],[0],'perpendicular residual');}
      const f=LabModes.qr.build(s,5);equal(M.toWorld(f.planes[0].arrows.find(v=>v.id==='output-y').ref),M.apply(a,state.x),'QR final Ax');
    }
    d.querySelector('[data-mode=qr]').click();$('lab-default-example').click();input($('lab-progress'),1000);assert(snap().frame.checks.every(c=>c.ok),'QR UI endpoint');
    $('lab-prev').click();assert(snap().progress===4,'previous step');$('lab-next').click();assert(snap().progress===5,'next step');$('lab-reset').click();assert(snap().progress===0,'reset');
  });
  await test('Tiny nonzero directions are not reported as collapsed or fabricated',()=>{
    const a=[1,0,0,1e-13],s={...state,A:a,matrices:[a]};
    assert(!LabModes.multiply.build(s,1).notice.includes('직선'),'small invertible map is not collapsed');
    assert(LabModes.svd.build(s,0).notice.includes('0은 아닙니다'),'small singular value distinguished from zero');
    const q=M.qr([1,1,0,1e-13]);assert(!q.dependent&&q.nearDependent&&q.rank===2,'near dependence distinguished from rank loss');
    const zeroFirst={...state,A:[0,3,0,4],matrices:[[0,3,0,4]]};assert(LabModes.qr.build(zeroFirst,4).formula.includes('a₂⊥ /'),'nonzero residual normalized even when first column is zero');
  });
};
