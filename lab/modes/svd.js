(function(root){
  'use strict';const M=root.LabMath,S=root.LabScenes;
  root.LabModes.svd={title:'Singular Value Decomposition',steps:['특이방향 탐색','Vᵀ · 좌표 읽기','Σ · 성분 배율','U · 재구성'],
    build(state,progress){
      const svd=M.svd(state.A),V=M.transpose(svd.Vt),d={input:V,output:svd.U,read:svd.Vt,diagonal:svd.S,values:svd.values};
      const f=root.LabDecomposition.build(state,progress,d,false),i=f.step.index;
      if(i===0){
        const original=f.planes[0],output=f.planes[1],w=state.probe,aw=M.apply(state.A,w);
        S.arrow(original,'probe-w',w,'w · 드래그',S.colors.probe,{drag:'probe',width:3,offset:[10,25]});S.arrow(output,'probe-Aw',aw,'Aw',S.colors.probe,{width:3,offset:[9,24]});
        for(let j=0;j<2;j++){
          const axis=M.scale(M.col(svd.U,j),svd.values[j]);output.lines.push({from:M.scale(axis,-1),to:axis,color:S.channel(j),dash:true,opacity:.7,category:'circle'});
          S.arrow(output,'semiaxis-'+j,axis,`σ${j?'₂':'₁'}u${j?'₂':'₁'} · 반축`,S.channel(j),{category:'circle',dash:true,width:1.4,opacity:.7,offset:[9,29+j*12]});
        }
        original.readout=`|w| = ${M.fmt(M.norm(w))} · 최대 방향 v₁ = ${M.pair(M.col(V,0))}`;
        output.readout=`|Aw| = ${M.fmt(M.norm(aw))} · 최대 σ₁ = ${M.fmt(svd.values[0])}`;
      }
      const texts=[
        ['어느 입력 방향이 가장 크게 늘어날까요?','단위원의 금색 점 w를 드래그하면 Aw가 실시간으로 움직입니다. v₁이 최대 확대 방향입니다. 출력의 단위벡터 uᵢ와 타원 반축 σᵢuᵢ를 구분해 보세요.','Avᵢ = σᵢuᵢ'],
        ['입력 x를 V 기저에서 읽습니다.','실제 x를 회전시키지 않습니다. v₁과 v₂ 방향의 성분을 읽은 c = Vᵀx를 아래 좌표 도표에 표시합니다. 입력 V와 출력 U는 서로 다른 기저입니다.','x = c₁v₁ + c₂v₂, c = Vᵀx'],
        ['성분을 섞지 않고 각각 늘이거나 줄입니다.','Σ는 좌표 도표의 가로·세로 성분에 σ₁, σ₂를 곱합니다. 단위원은 타원으로 변하고, 특이값이 0인 방향은 선 또는 점으로 눌립니다.','d = Σc, dᵢ = σᵢcᵢ'],
        ['출력 기저 U로 같은 성분을 재구성합니다.','d₁u₁과 d₂u₂를 더한 실제 출력 Ax를 고정한 채 표준 좌표로 다시 읽습니다. 입력 vᵢ와 출력 uᵢ를 같은 색으로 연결합니다.','Ax = Ud = d₁u₁ + d₂u₂ = UΣVᵀx']
      ][i];
      let notice=M.det(svd.U)<0?'U는 반사를 포함합니다. 좌표를 읽는 도중 기저가 납작해지지 않도록 축의 부호를 바꾸며, 실제 벡터는 고정합니다.':'';
      if(svd.values.some(n=>n===0))notice+=(notice?' ':'')+'특이값이 0인 방향의 출력은 영벡터입니다. 대응하는 uᵢ는 직교기저를 완성하기 위한 선택이며 유일하지 않습니다.';
      else if(svd.rank<2)notice+=(notice?' ':'')+'한 특이값이 매우 작아 수치적으로 rank 1에 가깝지만, 0은 아닙니다. 작은 배율을 그대로 표시합니다.';
      else if(Math.abs(svd.values[0]-svd.values[1])<=1e-10*Math.max(1,svd.values[0]))notice+=(notice?' ':'')+'두 특이값이 같습니다. 모든 단위 방향의 확대율이 같아 최대 방향이 유일하지 않습니다.';
      return {...f,kind:i===2?'ACTIVE · 특이성분 배율':i===0?'DISCOVERY · 입력 / 출력 대응':'PASSIVE · 서로 다른 두 기저',title:texts[0],description:texts[1],formula:texts[2],notice,
        rows:[['Vᵀx',M.pair(f.detail.c)],['ΣVᵀx',M.pair(f.detail.scaled)],['UΣVᵀx = Ax',M.pair(f.detail.result)],['<span class="channel-0">σ₁ · 최대 배율</span>',M.fmt(svd.values[0])],['<span class="channel-1">σ₂ · 최소 배율</span>',M.fmt(svd.values[1])]],
        checks:[...f.checks,{label:'UᵀU = I, VᵀV = I',ok:M.close(M.mul(M.transpose(svd.U),svd.U),M.I)&&M.close(M.mul(svd.Vt,V),M.I)},...[0,1].map(j=>({label:`Av${j?'₂':'₁'} = σ${j?'₂':'₁'}u${j?'₂':'₁'}`,ok:M.close(M.apply(state.A,M.col(V,j)),M.scale(M.col(svd.U,j),svd.values[j]))}))]};
    }
  };
})(window);
