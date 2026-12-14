(function(root){
  'use strict';const M=root.LabMath,S=root.LabScenes;
  root.LabModes.multiply={title:'Matrix Multiplication',label:'행렬 곱셈',getSteps:state=>['원래 공간',...state.matrices.map((_,i)=>String.fromCharCode(65+i)+' 적용')],
    build(state,progress){
      const count=state.matrices.length,st=M.stage(progress,count),current=M.sample(state.matrices,progress),y=M.apply(current,state.x),final=M.apply(state.A,state.x);
      const original=S.plane('original','입력 벡터와 표준기저','ORIGINAL SPACE','x = x₁e₁ + x₂e₂. 이 좌표계는 고정됩니다.');S.shapes(original);S.components(original,M.I,state.x,'e');S.arrow(original,'input-x',state.x,'x',S.colors.x,{width:3});
      const output=S.plane('output','같은 행렬로 모두 변환','TRANSFORMED SPACE','격자·단위원·정사각형에도 현재 행렬 T(t)를 적용합니다.');S.grid(output,current,.45);S.shapes(output,current);S.shapes(output,M.I,{dash:true,opacity:.25,color:'#8195a5'});
      for(let i=0;i<2;i++)S.arrow(output,'image-'+i,M.col(current,i),`T e${i?'₂':'₁'}`,S.channel(i),{category:'newBasis',width:state.highlight===i?4.7:2.4,opacity:state.highlight<0||state.highlight===i?1:.35,drag:count===1&&progress===count?'matrix-'+i:null});
      S.components(output,current,state.x,'Te');S.arrow(output,'original-x',state.x,'원래 x',S.colors.x,{dash:true,opacity:.4});S.arrow(output,'output-y',y,progress===count?'Ax':'T(t)x',S.colors.output,{width:3.3});
      const points=[state.x,final,[1,0],[0,1]];for(let i=0;i<=count*10;i++){const t=M.sample(state.matrices,i/10);points.push(M.apply(t,state.x),...S.shapeExtent(t),M.scale(M.col(t,0),state.x[0]),M.scale(M.col(t,1),state.x[1]));}original.extent=output.extent=S.bounds(points);
      original.readout=`x = ${M.pair(state.x)}`;output.readout=`T(t)x = ${M.pair(y)} · 최종 Ax = ${M.pair(final)}`;
      const sum=M.add(M.scale(M.col(current,0),state.x[0]),M.scale(M.col(current,1),state.x[1]));
      const computational=state.computeView==='computational';
      const computation=computational?[0,1].map(i=>`<div class="computation-row">y${i?'₂':'₁'} = <span class="channel-0">${M.fmt(current[i*2])} × (${M.fmt(state.x[0])})</span> + <span class="channel-1">${M.fmt(current[i*2+1])} × (${M.fmt(state.x[1])})</span> = ${M.fmt(y[i])}</div>`).join(''):'';
      const rank=state.A.every(n=>n===0)?0:M.det(state.A)===0?1:2;
      return {planes:[original,output],step:st,kind:'ACTIVE · 선형변환',title:computational?'행과 열의 계산이 같은 벡터를 만듭니다.':'행렬의 열은 기저벡터의 도착점입니다.',description:computational?'첫째 행은 출력의 첫째 성분을, 둘째 행은 둘째 성분을 계산합니다. 색은 각 입력 성분과 해당 행렬 열을 연결합니다.':'상단 첫째·둘째 열 버튼으로 해당 방향을 강조하세요. 두 열의 상을 입력 성분만큼 곱해 더하면 전체 벡터의 상이 됩니다.',formula:'Ax = x₁Ae₁ + x₂Ae₂',computation,currentMatrix:current,relation:S.relation(state.A,M.I,M.I,state.x),
        rows:[['현재 첫째 열',M.pair(M.col(current,0))],['현재 둘째 열',M.pair(M.col(current,1))],['현재 T(t)x',M.pair(y)],['직접 계산한 Ax',M.pair(final)]],
        notice:rank<2?(rank===0?'최종 변환은 모든 벡터를 원점으로 보냅니다. 변환된 두 열은 기저가 아닙니다.':'최종 변환은 평면을 직선으로 압축합니다. 변환된 두 열은 일차독립이 아니므로 기저가 아닙니다.'):state.matrices.length>1?'A, B, C를 차례로 적용하면 최종 행렬은 CBA입니다. 오른쪽부터 적용합니다.':'',
        checks:[{label:'두 열의 선형결합 = 현재 T(t)x',ok:M.close(sum,y) },...(progress===count?[{label:'최종 벡터 = Ax',ok:M.close(y,final)}]:[])],factors:state.matrices.map((a,i)=>({label:String.fromCharCode(65+i),matrix:a,step:i+1}))};
    }
  };
})(window);
