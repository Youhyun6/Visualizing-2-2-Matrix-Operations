(function(root){
  'use strict';const M=root.LabMath,S=root.LabScenes;
  const blue='#3276e8',green='#009b8b',black='#16191c',gray='#8d9aa7';
  Object.assign(S.colors,{first:blue,second:green,x:black,output:black,probe:black,muted:gray});
  const f=n=>Math.abs(n)>0&&Math.abs(n)<.0001?n.toExponential(2):String(Number(n.toFixed(3)));
  const channel=i=>i?green:blue,sub=i=>i?'₂':'₁';
  const configs={
    basis:{title:'Change of Basis',goal:'A의 열을 새 기저로 사용하면 같은 벡터의 좌표는 어떻게 달라질까?',tagline:'Same vector, different coordinates.',steps:['Standard','A basis'],start:0,example:{A:[1,0,1,1],x:[2,3]}},
    multiply:{title:'Linear Transformation',goal:'기저벡터를 바꾸면 공간은 어떻게 변할까?',tagline:'Transform the basis, transform the space.',steps:['Before','After'],start:1,example:{A:[2,1,0,1],x:[1,1]}},
    eigen:{title:'Diagonalization',goal:'고유벡터를 좌표축으로 쓰면 선형변환이 축별 스케일링으로 단순해집니다.',steps:['Original','P⁻¹','D','P'],start:0,example:{A:[2,1,1,2],x:[2,0],P:[1,1,-1,1]}},
    svd:{title:'Singular Value Decomposition',goal:'선형변환을 입력축 정렬 → 축별 스케일링 → 출력축 정렬로 분해합니다.',steps:['Original','Vᵀ','Σ','U'],start:0,example:{A:[1,1,2,-2],x:[1,0]}},
    qr:{title:'QR Decomposition',goal:'확대·축소·전단(R) → 회전·반사(Q)의 순서로 A를 만듭니다.',steps:['Original','R','Q'],start:0,example:{A:[2,1,1,2],x:[1,1]}}
  };
  function plane(id,title='',anchor=[.5,.5]){const p=S.plane(id,title,'ORIGINAL SPACE');p.hideAxisLabels=true;p.anchor=anchor;return p;}
  function grid(p,b,opacity=.23){p.grids.push({matrix:[...b],opacity,dash:true,axes:true,colors:[blue,green]});p.basis=[...b];}
  function axes(p,b,prefix='b'){for(let i=0;i<2;i++)S.arrow(p,`${prefix}-${i}`,M.col(b,i),prefix+sub(i),channel(i),{width:3.1});p.basis=[...b];}
  function components(p,b,c,prefix='b'){
    S.components(p,b,c,prefix,.65);
    p.arrows.filter(a=>a.category==='components').forEach((a,i)=>{a.label=f(c[i])+'·'+prefix+sub(i);a.dash=true;if(Math.abs(c[i])<1e-9)a.opacity=0;});
  }
  function referenceLines(p,b,length=8){for(let i=0;i<2;i++)p.lines.push({from:M.scale(M.col(b,i),-length),to:M.scale(M.col(b,i),length),color:channel(i),opacity:.45,dash:true});}
  function basis(s,progress){
    const t=M.clamp(progress,0,1),v=M.passiveFrame(s.A,s.x,t),p=plane('world'),prefix=t===0?'e':t===1?'a':'b';
    grid(p,v.basis);components(p,v.basis,v.coordinates,prefix);axes(p,v.basis,prefix);S.arrow(p,'input-x',s.x,`x = (${s.x.map(f).join(', ')})`,black,{width:4});p.extent=S.passiveBounds(s.A,s.x);
    const caption=t===0?'표준기저에서 시작합니다. 재생하면 A의 열을 새 기저로 사용합니다.':t===1?'A를 입력해 파란 a₁과 초록 a₂의 방향을 바꿔 보세요. 검은 벡터는 그 자리에 있습니다.':'검은 벡터는 그대로 두고, A의 열을 기준으로 좌표를 다시 읽습니다.';
    return {planes:[p],step:M.stage(progress,1),basis:v.basis,coordinates:v.coordinates,world:[...s.x],readouts:[{label:'Standard coordinates',value:s.x},{label:t===1?'A basis coordinates':t===0?'Standard basis':'Changing basis…',value:v.coordinates,colored:true}],caption,notice:M.basisInfo(s.A).message,checks:[M.close(v.world,s.x)]};
  }
  function multiply(s,progress){
    const t=M.clamp(progress,0,1),current=M.interpolate(s.A,t),before=plane('before','Before'),after=plane('after','After');
    for(const [p,a,prefix] of [[before,M.I,'e'],[after,current,'Ae']]){
      S.shapes(p,a,{color:gray,opacity:.8,dash:true});grid(p,a,.18);axes(p,a,prefix);p.squares[0].color=blue;
    }
    const points=[...S.shapeExtent(s.A),...S.shapeExtent(M.I)];before.extent=after.extent=S.bounds(points,1.3);
    return {planes:[before,after],step:M.stage(progress,1),currentMatrix:current,formula:'A = [ Ae₁   Ae₂ ]',caption:'첫째 열은 파란 e₁의 도착점, 둘째 열은 초록 e₂의 도착점입니다.',checks:[M.close(current,t===1?s.A:M.interpolate(s.A,t))]};
  }
  function eigen(s,progress){
    const d=M.eigen(s.A,s.P),st=M.stage(progress,3),p=plane('world');
    if(!d.ok){S.arrow(p,'input-x',s.x,'x',black,{width:4});p.extent=S.bounds([s.x]);return {planes:[p],step:{index:0,t:0},unavailable:true,caption:d.message,formula:'실수 고유기저를 만들 수 없는 행렬입니다.',checks:[]};}
    const c=M.apply(d.Pinv,s.x),scaled=M.apply(d.D,c),result=M.apply(s.A,s.x);
    const b=st.index===1?M.basisAt(d.P,st.t):st.index===3?M.basisAt(d.P,1-st.t):st.index===0?M.I:d.P;
    const coords=st.index===0?s.x:st.index===1?M.coords(b,s.x):st.index===2?M.apply(M.lerp(M.I,d.D,st.t),c):M.coords(b,result);
    const world=st.index<=1?[...s.x]:st.index===2?M.apply(d.P,coords):result;
    referenceLines(p,d.P);
    const prefix=st.index===0||st.index===3&&st.t===1?'e':st.index===1&&st.t<1||st.index===3?'b':'p';
    if(st.index===0)axes(p,M.I,'e');else{grid(p,b,.19);components(p,b,coords,prefix);axes(p,b,prefix);}
    if(st.index>=2)S.arrow(p,'original-x',s.x,'원래 x',gray,{dash:true,opacity:.5});
    S.arrow(p,'input-x',world,st.index<=1?'x':st.index===2&&st.t<1?'x(t)':'Ax',black,{width:4});
    p.extent=S.bounds([s.x,result,M.scale(M.col(d.P,0),c[0]),M.scale(M.col(d.P,1),c[1]),M.scale(M.col(d.P,0),scaled[0]),M.scale(M.col(d.P,1),scaled[1]),...S.passiveBounds(d.P,s.x).map((n,i)=>i?[0,n]:[n,0])]);
    const captions=['표준기저에서 벡터 x를 봅니다.','벡터 x를 고유벡터 기저로 표현합니다.','고유벡터 방향 성분을 고유값만큼 스케일합니다.','변환 결과를 다시 표준기저에서 표현합니다.'];
    const english=['Start with x in the standard basis.','Express x in the eigenvector basis.','Scale each eigenvector component by its eigenvalue.','Return to the standard basis.'];
    p.subtitle=captions[st.index];
    return {planes:[p],step:st,decomposition:d,basis:b,coordinates:coords,world,caption:captions[st.index],english:english[st.index],chain:[s.x,c,scaled,result],expressions:['x','P⁻¹x','DP⁻¹x','Ax'],checks:[M.close(M.apply(b,coords),world),M.close(M.apply(d.P,scaled),result)]};
  }
  function svd(s,progress){
    const d=M.svd(s.A),V=M.transpose(d.Vt),st=M.stage(progress,3),c=M.apply(d.Vt,s.x),scaled=M.apply(d.S,c),result=M.apply(s.A,s.x);
    // Apply each factor in one fixed chart: Vᵀ, then Σ, then U.
    const current=M.sample([d.Vt,d.S,d.U],progress),world=M.apply(current,s.x),p=plane('world');
    const output=st.index===3?M.interpolate(d.U,st.t):M.I;
    const principal=st.index<=1?M.mul(current,V):output;
    const scale=st.index<2?M.I:st.index===2?M.lerp(M.I,d.S,st.t):d.S;
    p.circles.push({matrix:current,color:gray,opacity:.9});
    if(st.index>=2)p.circles.push({matrix:M.I,color:gray,opacity:.3,dash:true});
    referenceLines(p,principal);
    if(st.index<=1){
      axes(p,M.I,'e');
      for(let i=0;i<2;i++)S.arrow(p,'principal-'+i,M.col(principal,i),st.index===0?'v'+sub(i):st.t<1?'v'+sub(i)+'(t)':'Vᵀv'+sub(i),channel(i),{dash:true,opacity:.6,width:2,offset:[-28,i? -12:23]});
    }else{
      for(let i=0;i<2;i++){
        const direction=M.col(principal,i),prefix=st.index===3?'u':'e',axis=prefix+sub(i)+(st.index===3&&st.t<1?'(t)':'');
        const scaleLabel=st.index===2&&st.t<1?f(scale[i*3]):'σ'+sub(i);
        S.arrow(p,'principal-'+i,M.scale(direction,scale[i*3]),scaleLabel+axis,channel(i),{width:3.1});
        S.arrow(p,'unit-'+i,direction,axis,channel(i),{dash:true,opacity:.55,width:1.4,offset:[-25,23]});
      }
    }
    // Mark a point on the circle so its rotation is visible even though the outline is unchanged.
    p.dots=[{id:'circle-marker',value:M.apply(current,[1,0]),color:gray,radius:3.5}];
    if(st.index>0&&st.index<3)components(p,M.I,world,'e');
    else if(st.index===3)components(p,output,scaled,st.t===1?'u':'b');
    const expression=st.index===0?'x':st.index===1?'Vᵀx':st.index===2?'ΣVᵀx':st.t===1?'Ax':'U(t)ΣVᵀx';
    S.arrow(p,'input-x',world,expression,black,{width:4});
    // One camera for the full journey, including all rotations and rank-deficient maps.
    const radius=Math.max(1,d.values[0],M.norm(s.x),M.norm(scaled))*1.18;
    p.extent=[radius,radius];
    const captions=['표준기저에서 입력 벡터와 단위원을 봅니다.','입력을 오른쪽 특이벡터 기저에 맞춰 정렬합니다.','주축 방향으로 특이값만큼 확대·축소합니다.','결과를 최종 출력 방향으로 회전/반사합니다.'];
    const english=['Start with x and the unit circle in the standard basis.','Align the input with the right singular vector basis.','Scale along the principal axes by the singular values.','Rotate/reflect into the output basis.'];
    p.subtitle=captions[st.index];
    const notice=d.rank<2?(d.rank===0?'특이값이 모두 0이므로 단위원은 원점으로 모입니다.':'특이값 하나가 0이므로 단위원은 선분으로 바뀝니다.'):'';
    return {planes:[p],step:st,decomposition:d,currentMatrix:current,world,coordinates:world,caption:captions[st.index],english:english[st.index],notice,correspondences:d.values,chain:[s.x,c,scaled,result],expressions:['x','Vᵀx','ΣVᵀx','Ax'],checks:[M.close(world,M.apply(current,s.x)),M.close(M.apply(d.U,scaled),result),...d.values.map((value,i)=>M.close(M.apply(s.A,M.col(V,i)),M.scale(M.col(d.U,i),value)))]};
  }
  function qr(s,progress){
    const d=M.qr(s.A),st=M.stage(progress,2),p=plane('world'),current=M.sample([d.R,d.Q],progress);
    const intermediate=M.apply(d.R,s.x),result=M.apply(s.A,s.x),world=M.apply(current,s.x);
    S.shapes(p,current,{color:gray,opacity:.8});p.squares[0].color=blue;
    axes(p,current,st.index===0?'e':st.index===1?(st.t<1?'R(t)e':'Re'):'A(t)e');
    if(st.index===2&&st.t===1)p.arrows.forEach((a,i)=>a.label='a'+sub(i));
    if(st.index===2){
      const q=M.interpolate(d.Q,st.t);referenceLines(p,q);
      for(let i=0;i<2;i++)S.arrow(p,'q-'+i,M.col(q,i),'q'+sub(i)+(st.t<1?'(t)':''),channel(i),{dash:true,opacity:.55,width:1.4,offset:[-25,23]});
    }
    S.arrow(p,'input-x',world,st.index===0?'x':st.index===1?(st.t<1?'R(t)x':'Rx'):st.t===1?'Ax':'Q(t)Rx',black,{width:4});
    const radius=Math.max(1,Math.SQRT2,M.norm(s.x),M.norm(intermediate),...S.shapeExtent(d.R).map(M.norm))*1.15;
    p.extent=[radius,radius];
    const captions=['표준기저에서 벡터 x와 단위 정사각형을 봅니다.','R로 확대·축소하고 전단합니다. 전단은 한 축 방향으로 미는 변형입니다.','Q로 회전·반사하면 A를 적용한 결과가 됩니다.'];
    const english=['Start with x and the unit square in the standard basis.','Apply the upper-triangular map R: scaling and shear.','Apply Q to Rx: Q(Rx) = Ax.'];
    p.subtitle=captions[st.index];
    return {planes:[p],step:st,decomposition:d,currentMatrix:current,world,coordinates:world,caption:captions[st.index],english:english[st.index],formula:'R = QᵀA · A의 열을 Q 기저로 읽은 좌표',chain:[s.x,intermediate,result],expressions:['x','Rx','QRx = Ax'],notice:d.rank<2?'A의 두 열이 독립적이지 않아, R은 도형을 선분이나 점으로 줄입니다.':'',checks:[M.close(M.mul(d.Q,d.R),s.A),M.close(M.mul(M.transpose(d.Q),d.Q),M.I),M.close(M.apply(d.Q,intermediate),result),M.close(M.apply(current,s.x),world)]};
  }
  root.TextbookScenes={configs,blue,green,black,gray,f,build:{basis,multiply,eigen,svd,qr}};
})(window);
