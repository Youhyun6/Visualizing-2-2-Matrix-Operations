(function(root){
  'use strict';const Apps=root.LabApplications,M=root.LabMath;
  const dot=(a,b)=>a.reduce((s,n,i)=>s+n*b[i],0),norm=a=>Math.hypot(...a),scale=(a,k)=>a.map(n=>n*k),sub=(a,b)=>a.map((n,i)=>n-b[i]);
  function regression(points,m,c){
    const a1=points.map(p=>p[0]),a2=points.map(()=>1),b=points.map(p=>p[1]),r11=norm(a1);
    const q1=r11>1e-12?scale(a1,1/r11):scale(a2,1/norm(a2)),r12=dot(q1,a2),u2=sub(a2,scale(q1,r12)),r22=norm(u2),full=r11>1e-12&&r22>1e-10*norm(a2),q2=full?scale(u2,1/r22):a2.map(()=>0);
    const qt=[dot(q1,b),dot(q2,b)],meanX=dot(a1,a2)/a1.length,meanY=dot(b,a2)/b.length;
    const beta=full?[(qt[0]-r12*qt[1]/r22)/r11,qt[1]/r22]:[meanX*meanY/(1+meanX*meanX),meanY/(1+meanX*meanX)];
    const prediction=a1.map(x=>beta[0]*x+beta[1]),candidate=a1.map(x=>m*x+c),residual=sub(b,prediction);
    return {a1,a2,b,q1,q2,u2,R:[r11,r12,0,r22],qt,beta,prediction,candidate,residual,sse:dot(residual,residual),candidateSSE:dot(sub(b,candidate),sub(b,candidate)),full};
  }
  // One-sided Jacobi SVD: avoid squaring the condition number through AᵀA.
  // Yield after every sweep; uploaded images are capped at 64 pixels per side.
  async function imageSVDAsync(a){
    const m=a.length,n=a[0].length,cols=Array.from({length:n},(_,j)=>a.map(row=>row[j])),v=Array.from({length:n},(_,j)=>Array.from({length:n},(_,i)=>+(i===j)));
    for(let sweep=0;sweep<50;sweep++){
      let changed=false;
      for(let p=0;p<n;p++)for(let q=p+1;q<n;q++){
        const alpha=dot(cols[p],cols[p]),beta=dot(cols[q],cols[q]),gamma=dot(cols[p],cols[q]);
        if(!alpha||!beta||Math.abs(gamma)<=1e-12*Math.sqrt(alpha*beta))continue;
        changed=true;const tau=(beta-alpha)/(2*gamma),t=(tau>=0?1:-1)/(Math.abs(tau)+Math.hypot(1,tau)),c=1/Math.hypot(1,t),s=c*t;
        for(let i=0;i<m;i++){const x=cols[p][i],y=cols[q][i];cols[p][i]=c*x-s*y;cols[q][i]=s*x+c*y;}
        for(let i=0;i<n;i++){const x=v[p][i],y=v[q][i];v[p][i]=c*x-s*y;v[q][i]=s*x+c*y;}
      }
      await new Promise(resolve=>setTimeout(resolve,0));if(!changed)break;
    }
    const order=cols.map((c,i)=>({i,value:norm(c)})).sort((a,b)=>b.value-a.value).slice(0,Math.min(m,n));
    return {original:a,values:order.map(o=>o.value),directions:order.map(o=>v[o.i])};
  }
  const cache=new WeakMap();
  function imageRanks(d){
    if(cache.has(d))return cache.get(d);
    const matrices=[d.original.map(row=>row.map(()=>0))],terms=[];
    for(const v of d.directions){const av=d.original.map(row=>dot(row,v)),term=av.map(x=>v.map(y=>x*y));terms.push(term);const prev=matrices.at(-1);matrices.push(prev.map((row,i)=>row.map((x,j)=>x+term[i][j])));}
    const result={matrices,terms,total:dot(d.original.flat(),d.original.flat())};cache.set(d,result);return result;
  }
  Object.assign(Apps,{regression,imageSVDAsync,imageRanks,dotN:dot,normN:norm,scaleN:scale,subN:sub});
})(window);
