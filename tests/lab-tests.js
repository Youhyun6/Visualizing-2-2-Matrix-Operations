(async function(){
  const M=window.LabMath,results=[];let assertions=0;
  const assert=(condition,message)=>{assertions++;if(!condition)throw new Error(message);};
  const equal=(a,b,message,tol=1e-8)=>assert(M.close(a,b,tol),`${message}: ${JSON.stringify(a)} != ${JSON.stringify(b)}`);
  const test=async(name,fn)=>{try{await fn();results.push('PASS '+name);}catch(e){results.push('FAIL '+name+': '+e.message);}};
  await test('Typed coordinates and passive reconstruction',()=>{
    const b=[1,0,1,1],x=[2,3];equal(M.coords(b,x),[2,1],'specified coordinates');
    equal(M.toWorld({space:'basis',basis:b,value:[2,1]}),x,'Bc=x');
    for(const basis of [b,[2,-1,.5,3],[-1,0,0,1],[1e-12,0,0,1e-12]]){
      assert(M.basisInfo(basis).ok,'valid independent basis');for(let i=0;i<=100;i++){const f=M.passiveFrame(basis,x,i/100);equal(f.world,x,'physical vector fixed',1e-7);assert(M.basisInfo(f.basis).ok,'no singular passive frame');}
    }
    for(const basis of [[1,2,2,4],[0,0,0,0],[1,1,0,1e-10]])assert(!M.basisInfo(basis).ok,'reject dependent coordinate basis');
    let rejected=false;try{M.toWorld({value:[1,2]});}catch{rejected=true;}assert(rejected,'implicit coordinate-space interpretation rejected');
  });
  await test('General represented map C inverse A B',()=>{
    const a=[2,1,0,1],b=[1,0,1,1],c=[2,1,0,1],x=[2,3],map=M.represented(a,b,c);
    equal(M.apply(c,M.apply(map,M.coords(b,x))),M.apply(a,x),'coordinate representation preserves map');
  });
  await test('Exact requested eigen example and invalid real diagonalization',()=>{
    const a=[2,1,1,2],p=[1,1,-1,1],d=M.eigen(a,p),x=[4,2];assert(d.ok,'preferred basis valid');
    equal(d.D,[1,0,0,3],'preferred eigenvalue order');equal(M.mul(d.Pinv,d.P),M.I,'P inverse P');equal(M.mul(M.mul(d.P,d.D),d.Pinv),a,'PDP inverse');
    const c=M.apply(d.Pinv,x),scaled=M.apply(d.D,c);equal(c,[1,3],'read');equal(scaled,[1,9],'scale');equal(M.apply(d.P,scaled),[10,8],'rebuild');
    assert(!M.eigen([1,1,0,1]).ok&&!M.eigen([0,-1,1,0]).ok,'do not fabricate eigenbasis');
  });
  await test('SVD and QR identities, including zero, rank loss and nearly dependent columns',()=>{
    let seed=713;const random=()=>((seed=(1664525*seed+1013904223)>>>0)/4294967296)*40-20;
    const matrices=[[0,0,0,0],[0,3,0,4],[1,2,2,4],[1,1,0,1e-12],[-1,0,0,1],[0,-1,1,0],[2,1,0,1],[1e-12,0,0,2e-12]];
    for(let i=0;i<300;i++)matrices.push(Array.from({length:4},random));
    for(const a of matrices){
      const q=M.qr(a),s=M.svd(a);equal(M.mul(q.Q,q.R),a,'QR=A');equal(M.mul(M.transpose(q.Q),q.Q),M.I,'Q orthogonal');equal(q.R,M.mul(M.transpose(q.Q),a),'R=Q transpose A');
      equal(M.mul(M.mul(s.U,s.S),s.Vt),a,'U Sigma V transpose');equal(M.mul(M.transpose(s.U),s.U),M.I,'U orthogonal');equal(M.mul(s.Vt,M.transpose(s.Vt)),M.I,'V orthogonal');
      for(let j=0;j<2;j++)equal(M.apply(a,M.col(M.transpose(s.Vt),j)),M.scale(M.col(s.U,j),s.values[j]),'Av=sigma u');
    }
    assert(M.qr([1,1,0,1e-12]).R[3]>0,'small residual not rounded to zero');
  });
  if(window.runLabSceneTests)await window.runLabSceneTests({test,assert,equal,M});
  const failures=results.filter(x=>x.startsWith('FAIL'));document.getElementById('results').textContent=[`${results.length-failures.length}/${results.length} groups passed; ${assertions} assertions; ${failures.length} failures.`,...results].join('\n');document.body.dataset.testStatus=failures.length?'failed':'passed';
})().catch(e=>{document.body.dataset.testStatus='failed';document.getElementById('results').textContent=e.stack;});
