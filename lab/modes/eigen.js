(function(root){
  'use strict';const M=root.LabMath,S=root.LabScenes;
  root.LabModes.eigen={title:'Eigenvectors & Diagonalization',steps:['원래 공간','P⁻¹ · 좌표 읽기','D · 성분 배율','P · 재구성'],
    build(state,progress){
      const e=M.eigen(state.A,state.preferredP);
      if(!e.ok){const fallback=root.LabModes.multiply.build(state,state.matrices.length);return {...fallback,step:{index:0,t:0,p:0},kind:'실수 대각화 불가',factorLabel:'실수 대각화 불가',title:'이 행렬에는 실수 고유기저가 없습니다.',description:e.message,formula:'A는 표시하지만, 존재하지 않는 P와 D는 만들지 않습니다.',notice:'곱셈이나 SVD 모드에서 같은 행렬을 살펴보세요.',unavailable:true,factors:[],computation:''};}
      const d={input:e.P,output:e.P,read:e.Pinv,diagonal:e.D,values:e.values},f=root.LabDecomposition.build(state,progress,d,true),i=f.step.index;
      const texts=[
        ['고유벡터가 왜 기저가 될까요?','서로 독립인 두 고유벡터 p₁, p₂는 모든 x를 표현합니다. A를 곱해도 각 벡터는 같은 직선 위에 남아 성분끼리 섞이지 않습니다.','Apᵢ = λᵢpᵢ'],
        ['P⁻¹는 x를 옮기지 않고 좌표를 읽습니다.','실제 공간의 x는 같은 위치에 고정합니다. p₁과 p₂를 몇 배씩 더해야 x가 되는지 읽은 c를 별도의 좌표 도표에 표시합니다.','c = P⁻¹x, x = c₁p₁ + c₂p₂'],
        ['고유방향별로 배율만 바꿉니다.','D는 c₁에 λ₁, c₂에 λ₂를 곱합니다. 음의 고유값은 방향을 뒤집고, 0이면 그 방향을 없앱니다. 출력 패널은 그 두 성분의 합 y(t)를 보여줍니다.','d = Dc, y = d₁p₁ + d₂p₂'],
        ['같은 P로 만든 벡터를 표준 좌표로 읽습니다.','출력 벡터 Ax는 이미 두 성분의 합입니다. 그 벡터를 고정한 채 출력 기저를 표준기저로 바꾸어 읽습니다. P는 보통 회전행렬이 아니며 비직교 기저도 가능합니다.','Ax = Pd = PDP⁻¹x']
      ][i];
      return {...f,kind:i===2?'ACTIVE · 고유성분 배율':'PASSIVE · 좌표 읽기 / 재구성',title:texts[0],description:texts[1],formula:texts[2],
        rows:[['P⁻¹x',M.pair(f.detail.c)],['DP⁻¹x',M.pair(f.detail.scaled)],['PDP⁻¹x = Ax',M.pair(f.detail.result)],['<span class="channel-0">λ₁</span>',M.fmt(e.values[0])],['<span class="channel-1">λ₂</span>',M.fmt(e.values[1])]],
        notice:e.prescribed?'요청 예제의 P = [(1, −1), (1, 1)]을 사용합니다. 고유벡터를 단위벡터로 정규화하지 않아 좌표가 정확히 (1, 3), (1, 9)가 됩니다.':Math.abs(M.dot(M.col(e.P,0),M.col(e.P,1)))>1e-8?'고유벡터가 직각이 아닌 비직교 기저입니다. 기저변환을 실제 벡터의 회전으로 표현하지 않습니다.':''};
    }
  };
})(window);
