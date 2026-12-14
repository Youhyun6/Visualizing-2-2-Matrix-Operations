(function(root){
  'use strict';const M=root.LabMath,S=root.LabScenes;
  root.LabModes.qr={title:'QR · Gram–Schmidt',steps:['A의 열','q₁ 정규화','투영','직교 성분','q₂ 정규화','QR 재구성'],
    build(state,progress){
      const q=M.qr(state.A),st=M.stage(progress,5),i=st.index,t=st.t,x=state.x,rx=M.apply(q.R,x),ax=M.apply(state.A,x),completion=q.firstZero?M.norm(q.a2)===0:q.dependent;
      const world=S.plane('original','A의 열에서 정규직교 기저 만들기','ORIGINAL SPACE','열벡터는 고정하고 투영, 잔차, 정규화 벡터를 따로 표시합니다.');S.shapes(world);
      S.arrow(world,'column-a1',q.a1,'a₁',S.colors.first,{width:2,opacity:.65});S.arrow(world,'column-a2',q.a2,'a₂',S.colors.second,{width:2,opacity:.65});S.arrow(world,'input-x',x,'x',S.colors.x,{dash:true,opacity:.45});
      if(i>=1){const current=i===1?(q.firstZero?M.scale(q.q1,t):M.lerp(q.a1,q.q1,t)):q.q1;S.arrow(world,'qr-q1',current,'q₁',S.colors.first,{category:'newBasis',width:3.5,offset:[8,23]});}
      if(i>=2){const projection=i===2?M.scale(q.projection,t):q.projection;S.arrow(world,'qr-projection',projection,'proj a₂',S.colors.first,{category:'components',dash:true,width:2.4,offset:[8,35]});world.lines.push({from:q.projection,to:q.a2,color:S.colors.second,dash:true,category:'components'});}
      if(i>=3){const residual=i===3?M.scale(q.residual,t):q.residual;S.arrow(world,'qr-residual',residual,'a₂⊥',S.colors.second,{category:'components',width:3.1});}
      if(i>=4){const current=i===4?(completion?M.scale(q.q2,t):M.lerp(q.residual,q.q2,t)):q.q2;S.arrow(world,'qr-q2',current,'q₂',S.colors.second,{category:'newBasis',width:3.5,offset:[8,23]});S.grid(world,q.Q,.25);world.basis=q.Q;}
      if(i===5){S.components(world,q.Q,rx,'q');S.arrow(world,'output-y',M.apply(q.Q,rx),'Ax = Q(Rx)',S.colors.output,{width:3.3});}
      world.readout=`|q₁| = ${M.fmt(M.norm(q.q1))}, |q₂| = ${M.fmt(M.norm(q.q2))} · q₁ᵀq₂ = ${M.fmt(M.dot(q.q1,q.q2))}`;
      const coordinate=S.plane('coordinate','Q 기저로 읽은 열벡터의 좌표','COORDINATE SPACE','R의 첫째·둘째 열은 각각 a₁과 a₂를 Q에서 읽은 좌표입니다.');S.shapes(coordinate);S.arrow(coordinate,'r-column-1',M.col(q.R,0),'[a₁]Q',S.colors.first);S.arrow(coordinate,'r-column-2',M.col(q.R,1),'[a₂]Q',S.colors.second);
      if(i===5){S.components(coordinate,M.I,rx,'e');S.arrow(coordinate,'coordinate-c',rx,'Rx',S.colors.x,{width:3});}coordinate.readout=`R = QᵀA · Rx = ${M.pair(rx)} · Q(Rx) = ${M.pair(M.apply(q.Q,rx))}`;
      world.extent=S.bounds([q.a1,q.a2,q.projection,q.residual,q.q1,q.q2,x,ax,M.scale(q.q1,rx[0]),M.scale(q.q2,rx[1])]);coordinate.extent=S.bounds([M.col(q.R,0),M.col(q.R,1),rx]);
      const titles=['A의 두 열을 출발점으로 삼습니다.',q.firstZero?'첫 열이 0이므로 직교 방향을 보충합니다.':'첫째 열의 길이를 1로 만듭니다.','둘째 열에서 q₁ 방향 성분을 찾습니다.','투영을 빼면 수직 성분이 남습니다.',completion?'사라진 방향을 직교기저로 보충합니다.':'남은 수직 성분의 길이를 1로 만듭니다.','Q는 방향, R은 그 방향에서 읽은 좌표입니다.'];
      const descriptions=['a₁과 a₂가 기울어져 있어도 그 성분을 정규직교 기저 Q에서 읽을 수 있습니다. Gram–Schmidt는 그 기저를 만드는 과정입니다.',q.firstZero?q.note:'q₁ = a₁ / |a₁|. 원래 열 a₁은 그대로 남기고 길이만 정규화하는 별도 벡터를 표시합니다.','q₁ᵀa₂는 q₁ 방향의 좌표입니다. 이 좌표에 q₁을 곱한 벡터가 둘째 열의 투영입니다.','a₂⊥ = a₂ − (q₁ᵀa₂)q₁. 투영 성분을 빼면 q₁과 수직인 방향만 남습니다.',completion?q.note:'q₂ = a₂⊥ / |a₂⊥|. 두 방향은 서로 수직이고 각각 길이 1이 됩니다.','각 열을 Q로 읽으면 R = QᵀA입니다. R의 좌표를 Q로 다시 조립하면 원래 A이며, Q(Rx)는 Ax와 같습니다.'];
      const formulas=['A = [a₁ a₂]',q.firstZero?'q₁ ⟂ a₂, |q₁| = 1':'q₁ = a₁ / |a₁|','proj = (q₁ᵀa₂)q₁','a₂⊥ = a₂ − proj',completion?'q₂ ⟂ q₁, |q₂| = 1':'q₂ = a₂⊥ / |a₂⊥|','R = QᵀA, A = QR'];
      return {planes:[world,coordinate],step:st,kind:i===5?'BASIS · 열벡터의 좌표':'VECTOR OPERATIONS · 투영 / 정규화',title:titles[i],description:descriptions[i],formula:formulas[i],notice:q.note,qr:q,relation:S.relation(state.A,M.I,q.Q,x),
        rows:[['q₁ᵀa₂',M.fmt(q.R[1])],['투영 벡터',M.pair(q.projection)],['직교 성분 a₂⊥',M.pair(q.residual)],['|a₂⊥|',M.fmt(M.norm(q.residual))],['Q(Rx) = Ax',M.pair(ax)]],
        checks:[{label:'QᵀQ = I',ok:M.close(M.mul(M.transpose(q.Q),q.Q),M.I)},{label:'QR = A',ok:M.close(M.mul(q.Q,q.R),state.A)},{label:'Q(Rx) = Ax',ok:M.close(M.apply(q.Q,rx),ax)}],factors:[{label:'Q',matrix:q.Q,step:4},{label:'R',matrix:q.R,step:5}]};
    }
  };
})(window);
