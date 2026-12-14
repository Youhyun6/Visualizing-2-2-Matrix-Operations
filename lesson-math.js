(function (root) {
  'use strict';
  const M = root.MatrixMath;
  function decomposition(a, mode) {
    if (mode === 'multiply') return {ok:true,input:[...M.I],output:[...M.I],read:[...M.I],diagonal:[...a],inputName:'E',outputName:'E',readName:'I',diagonalName:'A'};
    if (mode === 'eigen') {
      const d = M.diagonalize(a);
      return d.ok ? {...d, input:d.P, output:d.P, read:d.Pinv, diagonal:d.D, inputName:'P', outputName:'P', readName:'P⁻¹', diagonalName:'D'} : d;
    }
    const d = M.svd(a);
    return {...d, ok:true, input:M.transpose(d.Vt), output:d.U, read:d.Vt, diagonal:d.S, inputName:'V', outputName:'U', readName:'Vᵀ', diagonalName:'Σ'};
  }
  // A moving coordinate frame must stay invertible. QR interpolation keeps its
  // diagonal positive. An orientation reversal is a discrete axis relabeling
  // at the endpoint, never an interpolation through a collapsed coordinate frame.
  function basisAt(b, t) {
    t = Math.max(0,Math.min(1,t));
    if (t === 0) return [...M.I];
    if (t === 1) return [...b];
    const r11 = Math.hypot(b[0],b[2]);
    const angle = Math.atan2(b[2],b[0]);
    const r12 = (b[0]*b[1]+b[2]*b[3])/r11;
    const r22 = Math.abs(M.det(b)/r11);
    return M.mul(M.rotation(angle*t),[1+(r11-1)*t,r12*t,0,1+(r22-1)*t]);
  }
  function coordinates(b, vector) { return M.apply(M.inverse(b),vector); }
  function coordinateFrame(a, d, vector, t) {
    const input = basisAt(d.input,t), output = basisAt(d.output,t);
    const result = M.apply(a,vector);
    return {input,output,vector,result,c:coordinates(input,vector),out:coordinates(output,result),map:M.mul(M.mul(M.inverse(output),a),input)};
  }
  function scaleFrame(d, vector, t) {
    const c = M.apply(d.read,vector), factors = d.values.map(n=>1+(n-1)*t);
    const out = c.map((n,i)=>n*factors[i]);
    return {input:d.input,output:d.output,vector,result:M.apply(d.output,out),c,out,factors,map:[factors[0],0,0,factors[1]]};
  }
  // The read/rebuild stages are changes of coordinates, so their interpolation
  // must stay invertible. Only diagonal scaling (zero/negative values) and an
  // explicitly illustrated output reflection may flatten the animated grid.
  function journeyFrame(d, vector, progress) {
    const p=Math.max(0,Math.min(3,progress)),stage=Math.max(0,Math.min(2,Math.ceil(p)-1)),t=p-stage;
    const c=M.apply(d.read,vector),scaled=M.apply(d.diagonal,c);
    let partial,total,before,after;
    if(stage===0){
      partial=M.inverse(basisAt(d.input,t));total=partial;before=vector;after=c;
    }else if(stage===1){
      partial=d.diagonal.map((n,i)=>M.I[i]+(n-M.I[i])*t);
      total=M.mul(partial,d.read);before=c;after=scaled;
    }else{
      // Unlike a coordinate frame, this is the displayed output map. Reflecting
      // its second axis through zero is intentional and explained in the UI.
      partial=M.det(d.output)<0?M.interpolate(d.output,t):basisAt(d.output,t);
      total=M.mul(M.mul(partial,d.diagonal),d.read);before=scaled;after=M.apply(d.output,scaled);
    }
    return {stage,t,total,partial,before,after,c,scaled,vector:M.apply(total,vector),
      tracked:M.mul(total,d.input),result:M.apply(d.output,scaled)};
  }
  root.LessonMath = {decomposition,basisAt,coordinates,coordinateFrame,scaleFrame,journeyFrame};
})(typeof window !== 'undefined' ? window : globalThis);
