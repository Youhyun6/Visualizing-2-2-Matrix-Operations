/* Row-major 2×2 matrices acting on column vectors. Dependency-free. */
(function (root) {
  'use strict';
  const I = [1, 0, 0, 1];
  const mul = (a, b) => [a[0]*b[0]+a[1]*b[2], a[0]*b[1]+a[1]*b[3], a[2]*b[0]+a[3]*b[2], a[2]*b[1]+a[3]*b[3]];
  const apply = (a, v) => [a[0]*v[0]+a[1]*v[1], a[2]*v[0]+a[3]*v[1]];
  const det = a => a[0]*a[3]-a[1]*a[2];
  const transpose = a => [a[0], a[2], a[1], a[3]];
  const inverse = a => { const d = det(a); return Math.abs(d) < 1e-14 ? null : [a[3]/d,-a[1]/d,-a[2]/d,a[0]/d]; };
  const norm = v => Math.hypot(...v);
  const normalized = v => { const n = norm(v); return v.map(x => x/n); };
  const rotation = t => [Math.cos(t),-Math.sin(t),Math.sin(t),Math.cos(t)];
  const close = (a, b, tolerance = 1e-9) => a.every((x,i) => Math.abs(x-b[i]) <= tolerance*Math.max(1,...a.map(Math.abs),...b.map(Math.abs)));

  function svd(a) {
    const scale = Math.max(...a.map(Math.abs));
    if (scale === 0) return { U: [...I], S: [0,0,0,0], Vt: [...I], values: [0,0], rank: 0 };
    const b = a.map(x => x/scale);
    const p = b[0]*b[0]+b[2]*b[2], q = b[0]*b[1]+b[2]*b[3], r = b[1]*b[1]+b[3]*b[3];
    const theta = 0.5*Math.atan2(2*q,p-r), c = Math.cos(theta), s = Math.sin(theta);
    const V = [c,-s,s,c];
    const s1 = Math.sqrt(Math.max(0,(p+r+Math.hypot(p-r,2*q))/2));
    // Using the determinant avoids cancellation in the smaller eigenvalue of BᵀB.
    const s2 = Math.abs(det(b))/s1;
    const u1 = normalized(apply(b,[c,s]));
    const orientation = det(b) < 0 ? -1 : 1;
    const U = [u1[0],-orientation*u1[1],u1[1],orientation*u1[0]];
    return { U, S: [s1*scale,0,0,s2*scale], Vt: transpose(V), values: [s1*scale,s2*scale], rank: s2 > 1e-12*s1 ? 2 : 1 };
  }

  function diagonalize(a) {
    const scale = Math.max(...a.map(Math.abs));
    if (!scale) return { ok: true, P: [...I], D: [0,0,0,0], Pinv: [...I], values: [0,0] };
    const b = a.map(x=>x/scale);
    const trace = b[0]+b[3], disc = (b[0]-b[3])**2+4*b[1]*b[2];
    if (disc < -1e-12) return { ok:false, reason:'complex', message:'실수 고유값이 없는 행렬입니다. 이 2차원 실수 격자에서는 실수 대각화로 표현할 수 없습니다. SVD로 변환을 살펴보세요.' };
    if (Math.abs(disc) <= 1e-12) {
      const lambda = trace/2;
      if (Math.max(Math.abs(b[1]),Math.abs(b[2]),Math.abs(b[0]-lambda),Math.abs(b[3]-lambda)) < 1e-12) {
        return { ok:true, P:[...I], D:[lambda*scale,0,0,lambda*scale], Pinv:[...I], values:[lambda*scale,lambda*scale] };
      }
      return { ok:false, reason:'defective', message:'독립적인 실수 고유벡터 두 개를 얻을 수 없거나 수치적으로 구분하기 어렵습니다. 이 행렬의 대각화는 표시하지 않습니다. SVD는 사용할 수 있습니다.' };
    }
    const d = Math.sqrt(disc), values = [(trace+d)/2,(trace-d)/2];
    function eigenvector(lambda) {
      const first = [b[1],lambda-b[0]], second = [lambda-b[3],b[2]];
      let v = normalized(norm(first) >= norm(second) ? first : second);
      if (v[0] < -1e-12 || (Math.abs(v[0]) < 1e-12 && v[1] < 0)) v = v.map(x=>-x);
      return v;
    }
    const v1 = eigenvector(values[0]); let v2 = eigenvector(values[1]);
    if (v1[0]*v2[1]-v1[1]*v2[0] < 0) v2 = v2.map(x=>-x);
    const P = [v1[0],v2[0],v1[1],v2[1]], Pinv = inverse(P);
    if (!Pinv || Math.abs(det(P)) < 1e-7) return { ok:false, reason:'unstable', message:'두 고유벡터가 거의 평행하여 안정적인 대각화를 표시하기 어렵습니다. SVD 모드를 사용해 주세요.' };
    const scaled = values.map(x=>x*scale);
    return { ok:true, P, Pinv, D:[scaled[0],0,0,scaled[1]], values:scaled };
  }

  function interpolate(a, t) {
    if (t <= 0) return [...I];
    if (t >= 1) return [...a];
    if (close(mul(transpose(a),a),I,1e-9)) {
      const angle = Math.atan2(a[2],a[0]);
      return mul(rotation(angle*t),[1,0,0,det(a) < 0 ? 1-2*t : 1]);
    }
    return a.map((x,i)=>I[i]+(x-I[i])*t);
  }

  // Eigen-directions can exist even when two independent eigenvectors do not.
  // A defective matrix still has one direction worth displaying.
  function eigenDirections(a) {
    const magnitude=Math.max(...a.map(Math.abs));
    if(!magnitude)return {kind:'all',vectors:[[1,0],[0,1]],values:[0,0],note:'모든 방향이 고유방향입니다. 대표 두 방향을 표시합니다.'};
    const b=a.map(x=>x/magnitude),disc=(b[0]-b[3])**2+4*b[1]*b[2],half=(b[0]+b[3])/2;
    if(disc < -1e-12)return {kind:'complex',vectors:[],values:[],note:'실수 고유벡터가 없습니다.'};
    if(Math.max(Math.abs(b[1]),Math.abs(b[2]),Math.abs(b[0]-b[3]))<1e-12)return {kind:'all',vectors:[[1,0],[0,1]],values:[half*magnitude,half*magnitude],note:'모든 방향이 고유방향입니다. 대표 두 방향을 표시합니다.'};
    const gap=Math.sqrt(Math.max(0,disc))/2,values=Math.abs(disc)<=1e-12?[half]:[half+gap,half-gap];
    const vectors=values.map(value=>{
      const candidates=[[b[1],value-b[0]],[value-b[3],b[2]]];
      let v=normalized(norm(candidates[0])>=norm(candidates[1])?candidates[0]:candidates[1]);
      if(v[0]<-1e-12||(Math.abs(v[0])<1e-12&&v[1]<0))v=v.map(x=>-x);
      return v;
    });
    if(vectors.length===2&&vectors[0][0]*vectors[1][1]-vectors[0][1]*vectors[1][0]<0)vectors[1]=vectors[1].map(x=>-x);
    return {kind:values.length===1?'single':'distinct',vectors,values:values.map(x=>x*magnitude),note:values.length===1?'구분되는 실수 고유방향 하나를 표시합니다. 이것만으로는 대각화할 수 없습니다.':'최종 행렬의 고유방향을 표시합니다.'};
  }

  function sample(factors, progress) {
    const p = Math.max(0,Math.min(factors.length,progress));
    let total = [...I];
    for (let i=0;i<factors.length;i++) {
      if (p >= i+1) total = mul(factors[i],total);
      else { if (p > i) total = mul(interpolate(factors[i],p-i),total); break; }
    }
    return total;
  }
  root.MatrixMath = { I,mul,apply,det,transpose,inverse,rotation,close,svd,diagonalize,eigenDirections,interpolate,sample };
})(typeof window !== 'undefined' ? window : globalThis);
