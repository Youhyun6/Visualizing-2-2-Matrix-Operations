(function(root){
  'use strict';const M=root.LabMath,S=root.LabScenes;
  function frame(d,x,progress){
    const st=M.stage(progress,3),c=M.apply(d.read,x),scaled=M.apply(d.diagonal,c),result=M.apply(d.output,scaled);
    const inputBasis=st.index===1?M.basisAt(d.input,st.t):d.input;
    const outputBasis=st.index===3?M.basisAt(d.output,1-st.t):d.output;
    const diagonal=st.index===2?M.lerp(M.I,d.diagonal,st.t):d.diagonal;
    const coordinate=st.index===0?[...x]:st.index===1?M.coords(inputBasis,x):st.index===2?M.apply(diagonal,c):M.coords(outputBasis,result);
    const currentOutput=st.index===2?M.apply(d.output,coordinate):result;
    return {st,c,scaled,result,inputBasis,outputBasis,diagonal,coordinate,currentOutput};
  }
  function build(state,progress,d,eigen){
    const f=frame(d,state.x,progress),st=f.st,prefix=eigen?'p':'v',outPrefix=eigen?'p':'u';
    const original=S.plane('original',eigen?'입력 x와 고유기저 P':'입력 x와 특이기저 V','ORIGINAL SPACE','실제 x는 고정. 변화하는 것은 읽는 기저와 좌표값입니다.');
    S.shapes(original);S.axes(original,f.inputBasis,st.index===1&&st.t<1?'b':prefix,{dash:st.index===0});S.grid(original,f.inputBasis,.35);
    const inputCoordinates=M.coords(f.inputBasis,state.x);S.components(original,f.inputBasis,inputCoordinates,st.index===1&&st.t<1?'b':prefix);S.arrow(original,'input-x',state.x,'x',S.colors.x,{width:3});original.readout=`x = ${M.pair(state.x)} · 현재 기저 좌표 ${M.pair(inputCoordinates)}`;
    const output=S.plane('output',eigen?'같은 고유기저로 재구성':'출력 특이기저 U로 재구성','TRANSFORMED SPACE',st.index===2?'y(t)는 현재 배율로 재구성한 벡터입니다. 점선 Ax는 최종 결과입니다.':'실제 출력 Ax. 좌표 표현을 바꾸어도 이 벡터는 움직이지 않습니다.');
    const outputMap=st.index===2?M.mul(M.mul(d.output,f.diagonal),d.read):state.A;
    const outputLabel=st.index===3&&st.t>0?(st.t===1?'e':'b'):outPrefix;
    S.shapes(output,outputMap);S.grid(output,f.outputBasis,.3);S.axes(output,f.outputBasis,outputLabel);
    if(st.index===2){S.arrow(output,'target-Ax',f.result,'최종 Ax',S.colors.output,{dash:true,opacity:.45});S.components(output,d.output,f.coordinate,outPrefix);}
    else S.components(output,f.outputBasis,M.coords(f.outputBasis,f.result),outputLabel);
    S.arrow(output,'output-y',f.currentOutput,st.index===2?'y(t)':'Ax',S.colors.output,{width:3});
    output.readout=`${st.index===2?'y(t)':'Ax'} = ${M.pair(f.currentOutput)} · 직접 Ax = ${M.pair(M.apply(state.A,state.x))}`;
    const coordinate=S.plane('coordinate',st.index<=1?'기저에서 읽은 좌표 c':st.index===2?'대각행렬로 바꾸는 좌표 d':'표준 좌표로 다시 읽기','COORDINATE SPACE','좌표 성분을 직교축 위에 그린 도표입니다. 실제 x의 회전이 아닙니다.');
    const coordinateShape=st.index<2?M.I:st.index===2?f.diagonal:M.mul(M.mul(M.basisInfo(f.outputBasis).inverse,d.output),d.diagonal);
    S.shapes(coordinate,coordinateShape);S.components(coordinate,M.I,f.coordinate,'e');S.arrow(coordinate,'coordinate-c',f.coordinate,st.index<=1?'c':st.index===2?'d(t)':'현재 출력 좌표',S.colors.x,{width:3});
    coordinate.readout=`c = ${M.pair(f.c)} · ${eigen?'D':'Σ'}c = ${M.pair(f.scaled)} · 최종 Ax = ${M.pair(f.result)}`;
    original.extent=S.passiveBounds(d.input,state.x);output.extent=S.passiveBounds(d.output,f.result,[M.apply(d.output,f.c),...f.c.map((n,i)=>M.scale(M.col(d.output,i),n)),...S.shapeExtent(state.A)]);
    const coordinatePoints=[state.x,f.c,f.scaled,f.result,...S.shapeExtent(d.diagonal),...S.shapeExtent(M.mul(d.output,d.diagonal))];for(let i=0;i<=24;i++)coordinatePoints.push(M.coords(M.basisAt(d.output,i/24),f.result));coordinate.extent=S.bounds(coordinatePoints);
    return {planes:[original,output,coordinate],step:st,detail:f,relation:S.relation(state.A,d.input,d.output,state.x),
      checks:[{label:'입력 기저 × 현재 좌표 = 고정된 x',ok:M.close(M.apply(f.inputBasis,inputCoordinates),state.x)},
        {label:`${eigen?'PDP⁻¹':'UΣVᵀ'} = A`,ok:M.close(M.mul(M.mul(d.output,d.diagonal),d.read),state.A)},
        {label:'재구성한 최종 벡터 = Ax',ok:M.close(f.result,M.apply(state.A,state.x))}],
      factors:[{label:eigen?'P⁻¹':'Vᵀ',matrix:d.read,step:1},{label:eigen?'D':'Σ',matrix:d.diagonal,step:2},{label:eigen?'P':'U',matrix:d.output,step:3}]};
  }
  root.LabDecomposition={frame,build};
})(window);
