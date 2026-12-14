(function(root){
  'use strict';const M=root.LabMath,S=root.LabScenes;
  root.LabModes.basis={
    title:'Change of Basis',label:'기저 바꾸기',steps:['표준기저','기저벡터 변경','새 격자','성분 분해','좌표 읽기'],
    build(state,progress){
      const st=M.stage(progress,4),target=state.basis,t=st.index===0?0:st.index===1?st.t:1;
      const f=M.passiveFrame(target,state.x,t),c=f.coordinates,b=f.basis;
      const original=S.plane('original','움직이지 않는 벡터 x','ORIGINAL SPACE','기저와 격자가 바뀌어도 물리적 x는 그대로입니다.');
      S.shapes(original);S.axes(original,b,'b');
      original.arrows.filter(a=>a.id.startsWith('b-')).forEach((a,i)=>a.drag=`basis-${i}`);
      if(st.index>=2)S.grid(original,b,st.index===2?st.t*.55:.55);
      if(st.index>=3)S.components(original,b,c,'b',st.index===3?st.t:1);
      S.arrow(original,'input-x',state.x,'x',S.colors.x,{width:3});original.readout=`x = ${M.pair(state.x)} · Bc = ${M.pair(f.world)}`;
      const coordinate=S.plane('coordinate','같은 벡터의 좌표 성분','COORDINATE SPACE','이 화살표는 실제 공간의 x가 아니라 좌표값 c입니다.');
      S.shapes(coordinate);S.arrow(coordinate,'coordinate-c',c,'c = B⁻¹x',S.colors.x);S.components(coordinate,M.I,c,'e');coordinate.readout=`표준 좌표 ${M.pair(state.x)} · B 좌표 ${M.pair(c)}`;
      const extent=S.passiveBounds(target,state.x);original.extent=extent;coordinate.extent=S.bounds([state.x,M.coords(target,state.x)]);
      const texts=[
        ['표준기저에서 시작합니다.','e₁과 e₂를 기준으로 x를 읽습니다. 기저벡터 끝점을 끌거나 위의 B를 입력할 수 있습니다.'],
        ['벡터를 옮기지 않고, 기저를 바꿉니다.','새 기저 B(t)의 역행렬로 좌표 c(t)를 다시 계산합니다. 매 프레임 B(t)c(t) = x를 확인합니다.'],
        ['s b₁ + t b₂가 새 격자를 만듭니다.','가로·세로 선을 단순히 회전시키지 않습니다. 비직교 기저의 모든 격자점도 B(s,t)로 계산합니다.'],
        ['두 성분을 더하면 같은 x가 됩니다.','초록 성분 c₁b₁과 보라 성분 c₂b₂를 머리와 꼬리가 이어지게 더합니다. 점선과 평행사변형은 같은 합을 보여줍니다.'],
        ['기하학적 벡터는 같고, 좌표값만 다릅니다.','오른쪽은 좌표 성분을 그리는 별도 공간입니다. 그 안에서 c가 달라지는 것을 실제 x의 이동과 구분하세요.']
      ][st.index];
      return {planes:[original,coordinate],step:st,...{title:texts[0],description:texts[1]},kind:'PASSIVE · 기저변환',formula:'x = Bc, c = B⁻¹x',relation:S.relation(M.I,M.I,b,state.x),
        rows:[['표준 좌표 x',M.pair(state.x)],['새 좌표 c',M.pair(c)],['재구성 Bc',M.pair(f.world)]],notice:M.basisInfo(target).message,
        checks:[{label:'Bc = x',ok:M.close(f.world,state.x,1e-8)}],factors:[{label:'B',matrix:target,step:2},{label:'B⁻¹',matrix:M.basisInfo(target).inverse,step:4}]};
    }
  };
})(window);
