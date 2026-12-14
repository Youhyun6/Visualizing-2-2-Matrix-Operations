(function(root){
  'use strict';
  const T=root.TextbookScenes,M=root.LabMath,S=root.LabScenes,base={...T.build},f=T.f;
  const pair=v=>'('+v.map(f).join(', ')+')',colors=[T.blue,T.green],sub=['₁','₂'];
  const definitions={
    basis:['같은 벡터의 좌표를 두 기저에서 비교합니다.',['I','A','A⁻¹x','비교'],['표준기저','새로운 기저','새로운 좌표','같은 벡터']],
    multiply:['A의 두 열을 따라 평면이 어떻게 바뀌는지 살펴봅니다.',['I','Ae₁','Ae₂','A','Ax'],['표준기저','첫 번째 열','두 번째 열','공간 전체','임의의 벡터']],
    eigen:['고유벡터를 축으로 삼으면 A는 축별 배율로 표현됩니다.',['A','Av = λv','P⁻¹','D','P','비교'],['변환 관찰','고유벡터 발견','고유기저 좌표','축별 스케일링','표준기저로 표현','결과 비교']],
    svd:['단위원이 타원으로 바뀔 때 입력 방향과 배율, 출력 방향을 살펴봅니다.',['A','σ₁, σ₂','vᵢ → uᵢ','Vᵀ','Σ','U'],['원에서 타원','타원의 주축','입력과 출력','입력기저 좌표','축별 스케일링','출력 방향으로']],
    qr:['두 열에서 수직인 단위벡터를 만들고, 그 기저에서 A의 열을 읽습니다.',['A','q₁','proj','u₂','Q','R','QR'],['열벡터','첫째 정규화','정사영','수직 성분','정규직교기저','기저에서의 좌표','분해 완성']]
  };
  for(const [key,[goal,steps,stepDescriptions]] of Object.entries(definitions))Object.assign(T.configs[key],{goal,steps,stepDescriptions,tagline:'',start:key==='multiply'?4:0});
  const plane=(id='world',title='')=>{const p=S.plane(id,title,'ORIGINAL SPACE');p.hideAxisLabels=true;p.anchor=[.5,.5];return p;};
  function finish(frame,st){frame.step=st;return frame;}
  function basis(s,progress){
    const st=M.stage(progress,3),t=st.index===0?0:st.index===1?st.t:1,frame=base.basis(s,t),c=M.coords(s.A,s.x),p=frame.planes[0];
    frame.caption=st.index===0?`파란 e₁ 방향으로 ${f(s.x[0])}, 초록 e₂ 방향으로 ${f(s.x[1])}만큼 가면 검은 벡터 x의 끝점에 도착합니다.`:st.index===1?'파란색과 초록색 화살표가 A의 두 열 a₁, a₂로 바뀝니다. 색이 있는 격자는 이 두 방향을 따릅니다.':st.index===2?`파란 점선은 a₁의 ${f(c[0])}배, 초록 점선은 a₂의 ${f(c[1])}배입니다. 두 성분을 이어 붙이면 x에 도착합니다.`:'두 좌표는 같은 끝점을 가리킵니다. 위 입력란에서 A의 열을 바꾸면 새 기저의 좌표를 비교할 수 있습니다.';
    frame.formula=st.index===0?`x = ${f(s.x[0])}e₁ + (${f(s.x[1])})e₂`:st.index===1?'A = [ a₁  a₂ ] · 실제 x는 고정':`x = ${f(c[0])}a₁ + (${f(c[1])})a₂ · [x]ₐ = A⁻¹x = ${pair(c)}`;
    if(st.index===1){p.arrows.filter(a=>a.category==='components').forEach(a=>a.opacity=.2);}
    if(st.index===2){const arrows=p.arrows.filter(a=>a.category==='components'),first=M.scale(M.col(s.A,0),c[0]),second=M.scale(M.col(s.A,1),c[1]);arrows[0].ref=S.world(M.scale(first,Math.min(1,st.t*2)));arrows[1].from=first;arrows[1].ref=S.world(M.add(first,M.scale(second,Math.max(0,st.t*2-1))));arrows[1].opacity=st.t<.5?0:.8;}
    frame.readouts=[{label:'표준기저 좌표',value:s.x},{label:'A 기저 좌표',value:c,colored:true}];
    return finish(frame,st);
  }
  function multiply(s,progress){
    const st=M.stage(progress,4),frame=base.multiply(s,st.index>=3?(st.index===3?st.t:1):0),p=frame.planes[1];
    frame.planes[0].title='Before';p.title='After';
    if(st.index===1||st.index===2){const column=st.index-1;for(let i=0;i<2;i++){const a=p.arrows[i];a.ref=S.world(M.lerp(M.col(M.I,i),M.col(s.A,i),i<column?1:i===column?st.t:0));a.label='Ae'+sub[i];a.opacity=i===column?1:.25;}p.grids=[];p.squares=[];p.circles=[];frame.activeColumn=column;}
    if(st.index===4){for(const [p,b] of [[frame.planes[0],M.I],[frame.planes[1],s.A]]){S.components(p,b,s.x,p===frame.planes[0]?'e':'Ae',.7);p.arrows.filter(a=>a.category==='components').forEach(a=>a.dash=true);S.arrow(p,'input-x',M.apply(b,s.x),p===frame.planes[0]?'x':'Ax',T.black,{width:4});}}
    const bounds=S.bounds([...S.shapeExtent(s.A),s.x,M.apply(s.A,s.x)]);frame.planes.forEach(p=>p.extent=bounds);
    frame.caption=['왼쪽과 오른쪽 모두 표준기저에서 시작합니다. 두 기저벡터가 움직이면 격자도 함께 변형됩니다.',`첫 번째 열은 e₁의 도착점 ${pair(M.col(s.A,0))}입니다.`,`두 번째 열은 e₂의 도착점 ${pair(M.col(s.A,1))}입니다.`,'오른쪽 격자의 두 방향은 Ae₁과 Ae₂를 따릅니다. 단위 정사각형의 두 변도 같은 방향으로 변합니다.','왼쪽 검은 벡터는 x, 오른쪽은 Ax입니다. A가 바꾼 두 방향에 x의 성분을 그대로 곱해 더하면 Ax를 얻습니다.'][st.index];
    frame.formula=st.index===1?`Ae₁ = ${pair(M.col(s.A,0))}`:st.index===2?`Ae₂ = ${pair(M.col(s.A,1))}`:st.index===4?`Ax = ${f(s.x[0])}Ae₁ + (${f(s.x[1])})Ae₂ = ${pair(M.apply(s.A,s.x))}`:'A = [ Ae₁  Ae₂ ]';
    return finish(frame,st);
  }
  function eigen(s,progress){
    const st=M.stage(progress,5),d=M.eigen(s.A,s.P),mapped=st.index<2?0:st.index===5?3:st.index-2+st.t,frame=base.eigen(s,mapped);
    if(!d.ok)return finish(frame,st);
    frame.chainIndex=st.index<2?0:Math.min(3,st.index-1);
    if(st.index<2){const p=plane(),a=M.interpolate(s.A,st.index===0?0:st.t);for(const [i,v] of [[0,[1,0]],[1,[0,1]],[2,[1,.4]],[3,[-.4,1]]])S.arrow(p,'sample-'+i,M.apply(a,v),'',T.gray,{opacity:st.index===1?.2:.7});
      for(let i=0;i<2&&st.index===1;i++){const v=M.col(d.P,i);p.lines.push({from:M.scale(v,-8),to:M.scale(v,8),color:colors[i],dash:true,opacity:.4});S.arrow(p,'eigen-'+i,M.apply(a,v),`p${sub[i]} 방향`,colors[i],{width:3.4});}
      S.arrow(p,'input-x',s.x,'x',T.black,{width:4});p.extent=frame.planes[0].extent;frame.planes=[p];frame.caption=st.index===0?'검은 화살표는 입력 x입니다. 다음 단계에서 회색 예시 벡터와 두 고유벡터가 A에 따라 어떻게 움직이는지 비교합니다.':'색 화살표는 각 점선 위에서 움직입니다. 고유값의 절댓값은 길이의 배율이고, 음수이면 방향이 뒤집힙니다.';frame.formula=`Ap₁ = ${f(d.values[0])}p₁ · Ap₂ = ${f(d.values[1])}p₂`;}
    else frame.formula=st.index===2?`[x]ₚ = P⁻¹x = ${pair(M.apply(d.Pinv,s.x))}`:st.index===3?`D[x]ₚ = ${pair(M.apply(d.D,M.apply(d.Pinv,s.x)))}`:`Ax = PDP⁻¹x = ${pair(M.apply(s.A,s.x))}`;
    if(st.index>=2)frame.caption=[
      'P⁻¹은 검은 벡터의 끝점을 고정한 채, 두 고유벡터 방향의 성분을 구합니다.',
      'D는 파란 성분에 λ₁, 초록 성분에 λ₂를 곱합니다. 그 합을 따라 검은 벡터의 끝점이 움직입니다.',
      'P는 배율이 적용된 두 성분을 고유벡터의 조합으로 더해 표준좌표 Ax를 구합니다.',
      '위 식의 두 계산은 같은 검은 벡터 Ax를 줍니다. A를 바꿔 고유방향과 배율을 비교해 보세요.'
    ][st.index-2];
    return finish(frame,st);
  }
  function svd(s,progress){
    const st=M.stage(progress,5),frame=base.svd(s,st.index<3?0:st.index-3+st.t),d=frame.decomposition;
    frame.chainIndex=st.index<3?0:st.index-2;
    if(st.index<3){const input=plane('input','입력: 단위원'),output=plane('output',st.index===0?'출력: 변환 전':'출력: A를 적용한 모양'),a=M.interpolate(s.A,st.index===0?0:st.index===1?st.t:1),V=M.transpose(d.Vt);
      for(const [p,map] of [[input,M.I],[output,a]]){p.circles.push({matrix:map,color:T.gray,opacity:.8});p.dots=Array.from({length:24},(_,i)=>({id:i,value:M.apply(map,[Math.cos(i*Math.PI/12),Math.sin(i*Math.PI/12)]),color:T.gray,radius:2.5}));p.extent=S.bounds([...S.shapeExtent(s.A),...S.shapeExtent(M.I)]);}
      for(let i=0;i<2;i++){const u=M.col(d.U,i);if(st.index===2)S.arrow(input,'v-'+i,M.col(V,i),'v'+sub[i],colors[i],{width:3});if(st.index>0){S.arrow(output,'axis-'+i,M.apply(a,M.col(V,i)),`σ${sub[i]} = ${f(d.values[i])}`,colors[i],{width:3});if(st.index===2)S.arrow(output,'u-'+i,u,'u'+sub[i],colors[i],{dash:true,opacity:.6,offset:[-24,23]});}}
      frame.planes=[input,output];frame.caption=['왼쪽의 점들은 길이가 1인 입력입니다. 다음 단계에서 각 점에 A를 적용해 오른쪽 모양을 만듭니다.','색 화살표는 타원의 중심에서 두 축의 끝까지 이어집니다. 그 길이가 특이값 σ₁, σ₂이며, 0인 방향은 한 점으로 모입니다.','왼쪽 vᵢ에 A를 곱하면 오른쪽 실선 σᵢuᵢ가 됩니다. 오른쪽 점선 uᵢ는 길이가 1인 출력 방향입니다.'][st.index];frame.formula=`Av₁ = ${f(d.values[0])}u₁ · Av₂ = ${f(d.values[1])}u₂`;frame.correspondences=null;
    }else{frame.formula=st.index===3?`입력 V 기저: Vᵀx = ${pair(M.apply(d.Vt,s.x))}`:st.index===4?`출력 U 기저의 성분: ΣVᵀx = ${pair(M.apply(d.S,M.apply(d.Vt,s.x)))}`:`Ax = UΣVᵀx = ${pair(M.apply(s.A,s.x))}`;frame.correspondences=null;frame.caption=[
      'Vᵀ는 검은 벡터를 두 입력 방향 v₁, v₂의 성분으로 나눕니다. 이 두 성분을 가로축과 세로축에 표시합니다.',
      'Σ는 가로 성분에 σ₁, 세로 성분에 σ₂를 곱합니다. 원도 같은 두 배율을 따라 늘어나거나 줄어듭니다.',
      'U는 두 성분을 출력 방향 u₁, u₂에 맞춰 합칩니다. 검은 벡터와 타원이 A를 직접 적용한 위치에 도착합니다.'
    ][st.index-3];}
    return finish(frame,st);
  }
  function qr(s,progress){
    const st=M.stage(progress,6),d=M.qr(s.A),p=plane(),i=st.index,t=st.t;
    const radius=Math.max(1,...[d.a1,d.a2,d.projection,d.residual,...S.shapeExtent(d.R),M.apply(d.R,s.x)].map(M.norm))*1.15;
    if(i===6){const frame=base.qr(s,2*t);frame.planes[0].extent=[radius,radius];frame.chainIndex=Math.ceil(2*t);frame.caption='R은 검은 벡터의 Q 기저 성분을 구합니다. Q가 두 성분을 q₁, q₂ 방향으로 합치면 Ax가 됩니다.';return finish(frame,st);}
    S.arrow(p,'a1',d.a1,'a₁',T.blue,{opacity:i===0?1:.3});S.arrow(p,'a2',d.a2,'a₂',T.green,{opacity:i===0?1:.3});
    if(i>=1)S.arrow(p,'q1',i===1?M.lerp(d.a1,d.q1,t):d.q1,'q₁',T.blue,{width:3.4});
    if(i===2||i===3){const projection=M.scale(d.projection,i===2?t:1);S.arrow(p,'projection',projection,'proj', '#a65722',{width:3,dash:true});p.lines.push({from:projection,to:d.a2,color:T.gray,dash:true});
      const corner=d.projection,u=M.scale(d.q1,.18),v=M.scale(d.q2,.18);if((i===3||t===1)&&!d.dependent)for(const [from,to] of [[M.add(corner,u),M.add(M.add(corner,u),v)],[M.add(M.add(corner,u),v),M.add(corner,v)]])p.lines.push({from,to,color:T.gray});}
    if(i===3)S.arrow(p,'residual',M.sub(d.a2,M.scale(d.projection,t)),'u₂','#7654a8',{width:3.4});
    if(i>=4){S.arrow(p,'q2',i===4?M.lerp(d.residual,d.q2,t):d.q2,'q₂',T.green,{width:3.4});}
    if(i===5){S.components(p,d.Q,[d.R[1],d.R[3]],'q',.8);S.arrow(p,'first-coordinate',M.scale(d.q1,d.R[0]),`${f(d.R[0])}q₁`,T.blue,{width:3});}
    p.extent=[radius,radius];
    const captions=[
      '파란 a₁과 초록 a₂는 A의 두 열입니다. 두 벡터의 내적이 0이면 서로 수직입니다.',
      d.firstZero?'첫째 열이 영벡터라서 정규화할 수 없습니다. 둘째 열과 수직인 단위방향을 q₁으로 잡습니다.':'파란 a₁을 길이로 나눕니다. 같은 방향에 길이가 1인 q₁이 생깁니다.',
      'a₂에서 q₁ 방향으로 내려간 수선의 발이 주황 점선의 끝입니다. 이 점선이 a₂의 q₁ 방향 성분입니다.',
      'a₂에서 주황 점선을 빼면 q₁과 수직인 보라색 잔차 u₂가 남습니다.',
      d.dependent?'잔차가 0이므로 q₁에 수직인 단위벡터를 q₂로 택합니다. 두 단위벡터를 Q의 열에 놓습니다.':'보라색 u₂를 길이로 나누면 q₂가 됩니다. 서로 수직인 두 단위벡터 q₁과 q₂가 Q의 열입니다.',
      'R의 각 열을 보면 a₁과 a₂를 만드는 q₁, q₂의 배수를 알 수 있습니다. a₁은 q₁과 평행해서 q₂ 성분이 0입니다.'
    ];
    const formulas=[`a₁ᵀa₂ = ${f(M.dot(d.a1,d.a2))}`,d.firstZero?'a₁ = 0: 수직 단위방향으로 q₁을 보충':`q₁ = a₁ / ‖a₁‖ = ${pair(d.q1)}`,`proj = (q₁ᵀa₂)q₁ = ${pair(d.projection)}`,`u₂ = a₂ − proj = ${pair(d.residual)}`,d.dependent?'잔차가 0: q₁에 수직인 단위방향으로 q₂를 보충':'q₂ = u₂ / ‖u₂‖ · QᵀQ = I',`a₁ = ${f(d.R[0])}q₁ · a₂ = ${f(d.R[1])}q₁ + (${f(d.R[3])})q₂ · r₂₁ = 0`];
    return finish({planes:[p],decomposition:d,caption:captions[i],formula:formulas[i],notice:d.dependent||d.firstZero?d.note:'',checks:[M.close(M.mul(d.Q,d.R),s.A),M.close(M.mul(M.transpose(d.Q),d.Q),M.I)]},st);
  }
  Object.assign(T.build,{basis,multiply,eigen,svd,qr});
})(window);
