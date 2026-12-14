(function(root){
  'use strict';const M=root.LabMath,A=root.LabApplications,S=root.LabScenes,T=root.TextbookScenes;
  const blue=T.blue,green=T.green,gray=T.gray,black=T.black,f=T.f,pair=v=>'('+v.map(f).join(', ')+')';
  const matrix=(rows)=>`<span class="app-matrix" style="--cols:${rows[0].length}">${rows.flatMap(row=>row.map((n,j)=>`<span class="c${j%2}">${f(n)}</span>`)).join('')}</span>`;
  const mat2=a=>matrix([a.slice(0,2),a.slice(2)]),vec=v=>matrix(v.map(x=>[x]));
  const configs={
    pca:{title:'Applications',goal:'두 개의 숫자로 표현된 데이터를 하나의 숫자로 요약할 수 있을까?',steps:['데이터','중심화','방향 탐색','고유벡터','기저변환','차원 축소','SVD'],related:[['basis','기저변환'],['eigen','대각화'],['svd','SVD']]},
    compression:{title:'Applications',goal:'이미지의 일부 성분만 저장해도 원본을 복원할 수 있을까?',steps:['픽셀','SVD','이미지 성분','재구성','압축'],related:[['svd','SVD'],['app:pca','PCA']]},
    least:{title:'Applications',goal:'모든 점을 지나는 직선이 없다면 가장 잘 맞는 직선은 무엇일까?',steps:['직선','방정식','행렬','열공간','정사영','QR','최적해'],related:[['multiply','선형변환'],['qr','QR']]},
    pseudo:{title:'Applications',goal:'역행렬이 존재하지 않아도 선형방정식을 풀 수 있을까?',steps:['특이행렬','공간 변환','목표','정사영','여러 해','최소노름','SVD'],related:[['multiply','선형변환'],['svd','SVD'],['app:least','최소제곱']]}
  };
  Object.values(configs).forEach(c=>c.start=0);
  function fresh(tab){
    if(tab==='pca')return {points:A.pcaData().map(p=>M.add(M.scale(p,1.4),[4.5,4])),angle:0,selected:0,reduction:1};
    if(tab==='least')return {points:[[1,2],[2,3],[3,5]],slope:.7,intercept:0,camera:[-.65,.45]};
    if(tab==='pseudo')return {A:[1,2,.5,1],x:[1,3],probe:[1,0],solutionT:0};
    return {decomposition:null,rank:4,zoom:1,selectedPixel:[20,20],imageVersion:0,credit:'camera · Lav Varshney / CC0'};
  }
  function plane(id,title=''){const p=S.plane(id,title,'ORIGINAL SPACE');p.hideAxisLabels=true;p.anchor=[.5,.5];return p;}
  function arrow(p,id,v,label,color,extra={}){S.arrow(p,id,v,label,color,{width:3,...extra});}
  function line(p,a,b,color=gray,extra={}){p.lines.push({from:a,to:b,color,dash:true,...extra});}
  function range(key,label,value,min,max,step=.01){return {type:'range',key,label,value,min,max,step};}
  function button(action,label){return {type:'button',action,label};}
  function finish(tab,st,frame){return {planes:[],checks:[],...frame,step:st,related:configs[tab].related};}
  function pca(s,progress){
    const st=M.stage(progress,6),i=st.index,t=st.t,d=A.pca(s.points),V=d.basis,centered=s.points.map(p=>M.sub(p,d.mean)),v1=M.col(V,0),v2=M.col(V,1),total=Math.max(0,d.values[0]+d.values[1]),ratio=total?Math.max(0,d.values[0])/total:0;
    const p=plane('pca'),amount=i===0?0:i===1?t:1,points=s.points.map(x=>M.sub(x,M.scale(d.mean,amount))),v=[Math.cos(s.angle),Math.sin(s.angle)],variance=Math.max(0,M.dot(v,M.apply(d.matrix,v))),selected=Math.min(s.selected,s.points.length-1),x=centered[selected];
    p.extent=i===1?S.bounds([...centered,...s.points],1.2):S.bounds(centered,1.4);
    if(i===0){p.anchor=[.15,.85];p.extent=[6,6];}
    p.annotations=[{text:i===0?'수학 점수':'수학 − 평균',value:[i===0?6:p.extent[0]*.6,0],color:gray},{text:i===0?'과학 점수':'과학 − 평균',value:[0,i===0?7:p.extent[1]*.7],color:gray}];
    p.dots=points.map((value,j)=>({id:j,value,color:j===selected?black:gray,drag:i===0?'point-'+j:null,select:i===4?'select-point-'+j:null}));
    let formula='',tools=[],caption='';
    if(i===0){caption='각 학생은 두 점수로 표현됩니다. 점을 드래그하며 하나의 방향으로 요약할 수 있을지 살펴보세요.';formula=`관측값 ${s.points.length}개 · 수학과 과학, 두 변수`;}
    if(i===1){p.dots.push({id:'mean',value:M.scale(d.mean,1-t),color:blue,radius:5});formula=`xᵢ′ = xᵢ − μ · μ = ${pair(d.mean)}`;caption='모든 점에서 같은 평균을 뺍니다. 상대적인 위치와 모양은 그대로입니다.';}
    if(i===2){line(p,M.scale(v,-9),M.scale(v,9),blue,{dash:false});centered.forEach((x,j)=>{const z=M.scale(v,M.dot(v,x));line(p,x,z);p.dots.push({id:'projection-'+j,value:z,color:blue});});formula=`‖v‖ = 1 · zᵢ = vᵀxᵢ′ · Var(z) = vᵀCv = ${f(variance)} · 보존 ${f(total?variance/total*100:0)}%`;caption='정사영된 점들이 가장 넓게 퍼지는 방향을 찾아보세요.';tools=[range('angle','방향 (도)',s.angle*180/Math.PI,-180,180,1),button('horizontal','가로'),button('vertical','세로'),button('pca-optimum','최적 방향 찾기')];}
    if(i>=3){const basis=i===4?M.basisAt(V,t):V;if(i===4)p.grids.push({matrix:basis,opacity:.18,dash:true,axes:true,colors:[blue,green]});for(let j=0;j<2;j++)arrow(p,'pc-'+j,M.scale(M.col(basis,j),3),'PC'+(j+1),j?green:blue);}
    if(i===3){formula=`C = XᵀX/(n−1) = ${mat2(d.matrix)} = VΛVᵀ · V = ${mat2(V)} · Λ = ${mat2([d.values[0],0,0,d.values[1]])}`;caption=!total?'분산이 0이면 모든 점이 같습니다. 주성분 방향은 하나로 정해지지 않습니다.':Math.abs(d.values[0]-d.values[1])<=total*1e-10?'두 고유값이 같으면 어느 방향을 골라도 분산이 같습니다. 그림은 가능한 기저 하나를 보여줍니다.':'가장 큰 고유값의 고유벡터 PC1이 앞 단계에서 찾은 최대 분산 방향입니다. λ₁과 λ₂는 각 방향의 분산입니다.';}
    if(i===4){const basis=M.basisAt(V,t),z=M.coords(basis,x);S.components(p,basis,z,'PC',.8);arrow(p,'selected',x,'선택한 점',black);formula=`${t===1?'z = Vᵀ(x−μ) · Z = XV':'z = V(t)ᵀ(x−μ)'} · 원래 ${pair(s.points[selected])} → 현재 기저 ${pair(z)}`;caption='점을 클릭해 좌표를 비교하세요. 데이터는 고정하고 좌표축만 바꿉니다.';}
    if(i>=5){const reduction=i===5?t*s.reduction:s.reduction;centered.forEach((x,j)=>{const projected=M.sub(x,M.scale(v2,M.dot(v2,x)*reduction));line(p,x,projected);p.dots.push({id:'reduced-'+j,value:projected,color:blue});});tools=[range('reduction','PC2 제거',s.reduction,0,1),button('pca-original','원본'),button('pca-reduced','차원 축소')];
      if(i===5){formula=`x̂ = μ + v₁v₁ᵀ(x−μ) · 2D → 1D · λ₁/(λ₁+λ₂) = ${total?f(ratio*100)+'%':'—'}`;caption='중심화한 그림에서 PC2 성분을 지우면 PC1 좌표 하나만 남습니다. 회색 점에서 파란 점까지의 거리가 잃는 정보입니다.';}
      else{const sigma=d.values.map(x=>Math.sqrt(Math.max(0,x)*(s.points.length-1)));formula=`X = UΣVᵀ · C = V[ΣᵀΣ/(n−1)]Vᵀ · λᵢ = σᵢ²/(n−1) · σ = ${pair(sigma)}`;caption='PCA의 주축은 중심화된 X의 오른쪽 특이벡터입니다. 중요한 성분만 남기는 방법을 이미지에도 적용해 볼까요?';}}
    return finish('pca',st,{planes:[p],formulaHTML:formula,caption,tools,data:{...d,variance,ratio,centered},checks:[M.close(M.mul(M.transpose(V),V),M.I),M.close(M.mul(M.mul(V,[d.values[0],0,0,d.values[1]]),M.transpose(V)),d.matrix,1e-7)]});
  }
  const addN=(a,b)=>a.map((n,i)=>n+b[i]);
  function spatial(s,d,stage,t){
    const p=plane('column-space','관측값 공간 ℝ³ · 드래그하여 회전'),[yaw,pitch]=s.camera,project=v=>{const x=Math.cos(yaw)*v[0]-Math.sin(yaw)*v[1],y=Math.sin(yaw)*v[0]+Math.cos(yaw)*v[1];return [x,Math.cos(pitch)*v[2]-Math.sin(pitch)*y];};
    const rad=Math.max(2,A.normN(d.b),A.normN(d.a1),A.normN(d.a2),A.normN(d.candidate))*1.15;
    p.spatial=true;p.extent=[rad,rad];p.world3D={a1:d.a1,a2:d.a2,b:d.b,projection:d.prediction,residual:d.residual};
    const a=(id,v,label,color,extra={})=>arrow(p,id,project(v),label,color,extra),l=(from,to,color,extra={})=>line(p,project(from),project(to),color,extra);
    for(let j=0;j<3;j++){const v=[0,0,0];v[j]=rad*.8;a('axis-'+j,v,'관측 '+(j+1),gray,{width:1,opacity:.6});}
    const extent=rad*.75,q2=d.full?d.q2:[0,0,0],corners=[[-1,-1],[1,-1],[1,1],[-1,1]].map(([x,y])=>addN(A.scaleN(d.q1,x*extent),A.scaleN(q2,y*extent)));
    p.polygons.push({points:corners.map(project),color:blue,opacity:.07});
    a('a1',d.a1,'a₁',blue,{opacity:stage===5?.3:1});a('a2',d.a2,'a₂',green,{opacity:stage===5?.3:1});a('rhs',d.b,'b',black);
    if(stage>=4){const foot=stage===4?d.b.map((x,j)=>x+(d.prediction[j]-x)*t):d.prediction;a('projection',foot,stage===4&&t<1?'정사영 중':'b̂',blue);l(foot,d.b,green,{width:2});const n=A.normN(d.residual);if(n>1e-10&&(stage>4||t>.97)){const u=A.scaleN(d.residual,.25/n),v=A.scaleN(d.q1,.25),corner=d.prediction;l(addN(corner,u),addN(addN(corner,u),v),green,{dash:false});l(addN(addN(corner,u),v),addN(corner,v),green,{dash:false});}}
    if(stage===5){
      const local=Math.min(1,t*3),u2=A.scaleN(d.u2,1-local),end=addN(u2,A.scaleN(d.q1,d.R[1]));
      a('q1',d.q1,'q₁',blue,{width:3.5});
      if(d.full){
        a('q2',d.q2,'q₂',green,{width:3.5,opacity:.35+.65*local});
        if(t<1/3){const start=A.scaleN(d.q1,d.R[1]);l(d.a2,end,green,{dash:false,width:2});l(start,d.a2,green);}
        else{const first=A.scaleN(d.q1,d.qt[0]);a('first',first,`${f(d.qt[0])}q₁`,blue);l(first,d.prediction,green,{dash:false,width:3});}
      }
    }
    if(stage===6){a('candidate',d.candidate,'Aβ',gray,{dash:true});l(d.candidate,d.b,green);}
    return p;
  }
  function least(s,progress){
    const st=M.stage(progress,6),i=st.index,t=st.t,d=A.regression(s.points,s.slope,s.intercept),p=plane('regression','2D: 점과 직선');p.extent=S.bounds([...s.points,[0,s.intercept],[3,3*s.slope+s.intercept]],1.25);
    p.dots=s.points.map((value,j)=>({id:j,value,drag:'point-'+j,color:i===1&&j===Math.min(2,Math.floor(t*3))?blue:gray}));
    const lineFor=(m,c,color,dash=false)=>line(p,[-10,-10*m+c],[10,10*m+c],color,{dash,width:2.5});lineFor(s.slope,s.intercept,i===6?gray:blue,i===6);
    s.points.forEach(([x,y])=>line(p,[x,y],[x,s.slope*x+s.intercept],green));
    if(i===6)lineFor(d.beta[0],d.beta[1],blue);
    let formula='',caption='',tools=[];
    if(i===0||i===6)tools=[range('slope','기울기 m',s.slope,-3,3),range('intercept','절편 c',s.intercept,-4,4),button('least-optimum','최적 직선 적용')];
    if(i===0){formula=`y = mx+c · m = ${f(s.slope)}, c = ${f(s.intercept)} · SSE = Σ(yᵢ−mxᵢ−c)² = ${f(d.candidateSSE)}`;caption='기울기와 절편을 조절해 세 점을 모두 지나는 직선을 찾아보세요. 점도 드래그할 수 있습니다.';}
    if(i===1){formula=s.points.map(([x,y],j)=>`<span class="${j===Math.min(2,Math.floor(t*3))?'c0':''}">${f(x)}m + c = ${f(y)}</span>`).join(' · ');caption='각 점을 직선에 대입하면 방정식 하나가 됩니다. 세 식을 동시에 만족할 수 있을까요?';}
    if(i===2){formula=`Aβ = b · ${matrix(s.points.map(p=>[p[0],1]))}${vec([s.slope,s.intercept])} = ${vec(d.b)} · Aβ = ma₁ + ca₂`;caption='A의 두 열은 각각 기울기와 절편에 대응합니다. 세 관측값을 두 계수로 맞추는 문제입니다.';}
    if(i===3){formula=`a₁ = ${pair(d.a1)} · a₂ = ${pair(d.a2)} · b = ${pair(d.b)}`;caption=d.full?(d.sse<1e-10?'b가 열공간 위에 있어 정확한 직선이 존재합니다.':'Aβ가 닿는 곳은 두 열이 만드는 평면입니다. b는 그 평면 밖에 있습니다.'):'두 열이 독립적이지 않아 열공간은 직선입니다. 해가 하나로 정해지지 않습니다.';}
    if(i===4){formula=`β̂ = argmin ‖Aβ−b‖² · b̂ = Aβ̂ = ${pair(d.prediction)} · Aᵀ(b−b̂) = 0`;caption='열공간 위에서 b와 가장 가까운 점을 찾습니다. 초록 잔차는 이 공간에 수직입니다.';}
    if(i===5){
      const part=Math.min(2,Math.floor(t*3));
      if(d.full){
        const formulas=[
          `A = QR · Q (3×2) = ${matrix(d.q1.map((v,j)=>[v,d.q2[j]]))} · R (2×2) = ${mat2(d.R)}`,
          `QRβ̂ = QQᵀb ⇒ Rβ̂ = Qᵀb · ${mat2(d.R)}${vec(d.beta)} = ${vec(d.qt)}`,
          `c = ${f(d.qt[1])}/${f(d.R[3])} = ${f(d.beta[1])} · m = (${f(d.qt[0])} − ${f(d.R[1])}c)/${f(d.R[0])} = ${f(d.beta[0])}`
        ];
        formula=formulas[part];
        caption=['Gram–Schmidt로 a₂에서 q₁ 방향 성분을 빼고, 남은 벡터를 정규화해 q₂를 만듭니다.','b를 q₁, q₂에 각각 정사영하면 b̂ = QQᵀb를 얻습니다. 양변에 Qᵀ를 곱하면 Rβ̂ = Qᵀb입니다.','R은 위삼각행렬입니다. 아래 행에서 절편 c를 구한 뒤 위 행에 대입해 기울기 m을 구합니다.'][part];
        tools=[button('substep-4.22','Q와 R'),button('substep-4.55','정사영 좌표'),button('substep-5','아래 행부터 풀기')];
      }else{formula=`rank(A) = 1 · β̂ = ${pair(d.beta)}`;caption='두 열이 종속이라 R로 유일한 해를 구할 수 없습니다. 같은 최적 출력을 만드는 해 중 길이가 가장 짧은 β를 표시합니다.';}
    }
    if(i===6){formula=`최적 y = ${f(d.beta[0])}x + (${f(d.beta[1])}) · 최소 SSE = ${f(d.sse)} · 현재 SSE = ‖b−Aβ‖² = ${f(d.candidateSSE)}`;caption='2D에서는 같은 x에서 세로 거리를 재고, 3D에서는 열공간 위의 후보 Aβ와 b 사이의 거리를 잽니다. 두 계산의 제곱합은 같습니다.';}
    const planes=i>=3&&i<=5?[spatial(s,d,i,t)]:i===6?[p,spatial(s,d,i,t)]:[p];
    return finish('least',st,{planes,formulaHTML:formula,caption,tools,data:d,checks:[Math.abs(A.dotN(d.a1,d.residual))<1e-7,Math.abs(A.dotN(d.a2,d.residual))<1e-7]});
  }
  function pseudo(s,progress){
    const st=M.stage(progress,6),i=st.index,t=st.t,d=A.pseudoinverse(s.A),V=M.transpose(d.svd.Vt),solution=M.apply(d.matrix,s.x),projection=M.apply(s.A,solution),residual=M.sub(s.x,projection),nullDirection=M.col(V,1);
    const offset=d.rank===0?s.freeSolution||[0,0]:d.rank===1?M.scale(nullDirection,s.solutionT):[0,0];
    const probe=i>=4?M.add(solution,M.scale(offset,i===4?1:i===5?1-t:0)):s.probe;
    const input=plane('pseudo-input','입력 공간'),output=plane('pseudo-output','출력 공간'),image=M.apply(s.A,probe),rank=d.rank;
    input.extent=S.bounds([probe,solution,[3,3]],1.3);output.extent=S.bounds([s.x,projection,image,...S.shapeExtent(s.A)],1.3);
    if(i===0){for(let j=0;j<2;j++)arrow(output,'column-'+j,M.col(s.A,j),'a'+['₁','₂'][j],j?green:blue);}
    if(i===1){S.shapes(input,M.I,{color:gray});const transform=M.interpolate(s.A,t);S.shapes(output,transform,{color:blue});output.grids.push({matrix:transform,opacity:.15,dash:true});}
    if(rank===1){const u=M.col(d.svd.U,0);line(output,M.scale(u,-15),M.scale(u,15),blue,{opacity:.5});}
    if(i>=2&&i<6){arrow(input,'probe',probe,'x',black,{drag:i===2?'probe':i===4?'solution':null});arrow(output,'image',image,'Ax',blue);arrow(output,'rhs',s.x,'b',black,{drag:'rhs'});}
    if(i>=3&&i<6){arrow(output,'projection',projection,'b̂',blue);line(output,projection,s.x,green,{width:2});}
    if(i>=4&&i<6){if(rank===1)line(input,M.sub(solution,M.scale(nullDirection,10)),M.add(solution,M.scale(nullDirection,10)),blue);arrow(input,'minimum',solution,'x̂',blue);if(i===5){line(input,[0,0],solution,green);input.circles.push({matrix:M.I.map(x=>x*M.norm(probe)),color:gray,dash:true});}}
    let formula='',caption='',tools=[];
    if(i===0){const a1=M.col(s.A,0),a2=M.col(s.A,1),multiple=rank===1&&M.norm(a1)?` · a₂ = (${f(M.dot(a1,a2)/M.dot(a1,a1))})a₁`:'';formula=`<span class="c0">a₁ = ${pair(a1)}</span> · <span class="c1">a₂ = ${pair(a2)}</span>${multiple} · det(A) = ${f(M.det(s.A))} · rank(A) = ${rank}`;caption=rank===2?'두 열이 독립적이므로 역행렬이 존재합니다. 이 경우 유사역행렬은 역행렬과 같습니다.':rank===1?'두 열이 수치 정밀도에서 같은 직선 위에 놓입니다. 한 방향이 사라져 일반적인 역변환을 할 수 없습니다.':'모든 입력이 원점으로 가므로 역행렬이 없습니다.';}
    if(i===1){formula=`항등변환 rank 2 → A의 rank ${rank}`;caption=rank===2?'두 방향이 독립적으로 남아 2차원 공간을 유지합니다.':rank===1?'평면 전체가 직선으로, 단위원이 선분으로 줄어듭니다.':'평면과 단위원이 모두 원점으로 줄어듭니다.';}
    if(i===2){formula=`x = ${pair(probe)} · Ax = ${pair(image)} · b = ${pair(s.x)}`;caption=M.norm(residual)>1e-9?'왼쪽 x를 드래그해 보세요. 어떤 입력으로도 열공간 밖의 b에 닿을 수 없습니다.':'b가 열공간에 있습니다. 입력을 조절해 목표에 도달할 수 있습니다.';}
    if(i===3){formula=`b̂ = AA⁺b = ${pair(projection)} · ‖b−b̂‖ = ${f(M.norm(residual))}`;caption='도달 가능한 출력 중 b와 가장 가까운 점으로 정사영합니다.';}
    if(i===4||i===5){
      const a=M.col(M.transpose(s.A),M.norm(s.A.slice(0,2))>=M.norm(s.A.slice(2))?0:1),rhs=M.dot(a,solution);
      const family=rank===1?`${f(a[0])}x₁ + (${f(a[1])})x₂ = ${f(rhs)}`:rank===0?'x ∈ ℝ²':'x = A⁻¹b';
      formula=`${i===4?family:'x̂ = A⁺b'} · x = ${pair(probe)} · Ax = ${pair(image)} · ‖x‖ = ${f(M.norm(probe))}`;
      caption=rank===2?'역행렬이 존재하므로 해는 하나입니다.':i===4?(rank===0?'어떤 입력이든 최소제곱해입니다. x를 움직여도 출력은 원점입니다.':'해의 직선 위에서 입력을 움직여도 출력은 같습니다. 입력의 길이를 비교하세요.'):'오차를 최소화하는 해 중 원점과 가장 가까운 최소노름해를 선택합니다.';
      if(i===4&&rank===1){const extent=Math.max(4,Math.ceil(Math.abs(s.solutionT)));tools=[range('solutionT','해의 위치 t',s.solutionT,-extent,extent),...[0,1,2,3].map(j=>button('solution-'+j,['첫 축의 해','둘째 축의 해','중간 해','최소노름'][j]))];}
    }
    if(i===6){
      const inv=d.svd.values.map(v=>v>d.cutoff?1/v:0),Sigma=[inv[0],0,0,inv[1]],Ut=M.transpose(d.svd.U);
      const current=M.apply(M.sample([Ut,Sigma,V],3*t),s.x);
      const phase=Math.min(2,Math.max(0,Math.ceil(3*t-1e-9)-1)),p=plane('pseudo-svd');
      arrow(p,'input-x',current,t===1?'x̂':['Uᵀ','Σ⁺','V'][phase],black);
      S.axes(p,t<2/3?M.I:V,t<2/3?'e':'v');
      p.extent=S.bounds([s.x,solution,M.apply(Ut,s.x),M.apply(Sigma,M.apply(Ut,s.x))]);
      const active=['Uᵀ','Σ⁺','V'][phase];
      formula=`A⁺ = VΣ⁺Uᵀ · <span class="c0">${active}</span> · σ = ${pair(d.svd.values)} · Σ⁺ = ${mat2(Sigma)} · ${t===1?`x̂ = ${pair(solution)} · Ax̂ = ${pair(projection)}`:pair(current)}`;
      caption=['Uᵀ로 목표 b를 출력 기저의 좌표로 표현합니다.','Σ⁺는 남아 있는 방향의 배율을 되돌립니다. 사라진 방향은 0으로 둡니다.','V로 입력 공간의 표준좌표로 돌아옵니다. 앞서 찾은 최소노름해와 같습니다.'][phase];
      tools=[button('substep-5.3333333333','Uᵀ'),button('substep-5.6666666666','Σ⁺'),button('substep-6','V')];
      return finish('pseudo',st,{planes:[p],tools,formulaHTML:formula,caption,data:{...d,solution,projection,current},checks:[M.close(M.apply(M.transpose(s.A),residual),[0,0])]});
    }
    return finish('pseudo',st,{planes:i===0||i===3?[output]:[input,output],formulaHTML:formula,caption,tools,data:{...d,solution,projection,probe,image},checks:[M.close(M.apply(M.transpose(s.A),residual),[0,0]),i>=4?M.close(image,projection):true]});
  }
  function compression(s,progress){
    const st=M.stage(progress,4),i=st.index,t=st.t,d=s.decomposition;
    if(!d)return finish('compression',st,{formula:'이미지를 분해하고 있습니다…',caption:'계산은 이 브라우저에서만 수행됩니다.',tools:[],busy:true});
    const m=d.original.length,n=d.original[0].length,r=d.values.length,k=i<3?1:i===3?Math.max(1,Math.ceil(t*r)):Math.min(s.rank,r),cache=A.imageRanks(d),reconstructed=cache.matrices[k],error=Math.sqrt(d.original.reduce((sum,row,y)=>sum+row.reduce((s,v,x)=>s+(v-reconstructed[y][x])**2,0),0)/Math.max(cache.total,Number.MIN_VALUE)),energy=cache.total?Math.max(0,Math.min(1,d.values.slice(0,k).reduce((s,x)=>s+x*x,0)/cache.total)):1;
    const stats={m,n,k,originalCount:m*n,compressedCount:k*(m+n+1),ratio:k*(m+n+1)/(m*n),error,energy};
    const formulas=[`A ∈ ℝ${m}×${n} · 픽셀 밝기 0–255`,`A = UΣVᵀ · U: ${m}×${r}, Σ: ${r}×${r}, Vᵀ: ${r}×${n}`,`A = Σᵢ σᵢuᵢvᵢᵀ · 각 항은 rank 1`,`Aₖ = Σᵢ₌₁ᵏ σᵢuᵢvᵢᵀ · k = ${k}`,`k = ${k} · 숫자 ${m*n} → ${stats.compressedCount}개 (${f(stats.ratio*100)}%) · 상대 오차 ${f(error*100)}% · 에너지 ${f(energy*100)}%`];
    const captions=['흑백 이미지는 밝기 숫자의 행렬입니다. 사진을 클릭하면 그 주변 픽셀값을 볼 수 있습니다.','큰 특이값부터 정렬했습니다. 각 막대가 이미지 성분 하나의 크기입니다.','개별 성분은 양수(파랑)와 음수(초록)를 포함할 수 있습니다. 모든 성분에 같은 색상 척도를 사용합니다.','특이값이 큰 성분부터 하나씩 더하며 원본과 비교합니다.','PCA처럼 중요한 성분부터 남깁니다. 저장 규모는 파일 형식과 별개로 필요한 숫자 수 k(m+n+1)로 비교합니다.'];
    return finish('compression',st,{formulaHTML:formulas[i],caption:captions[i],imagePanel:{stage:i,k,stats},tools:[{type:'upload'},...(i===0?[range('zoom','픽셀 확대',s.zoom,1,4,.25)]:[]),...(i===4?[range('rank','Rank',s.rank,1,r,1)]:[])],data:stats,checks:[Number.isFinite(error),energy>=0&&energy<=1]});
  }
  root.ApplicationLessons={configs,fresh,build:(s,p)=>({pca,compression,least,pseudo}[s.tab])(s,p),matrix,mat2};
})(window);
