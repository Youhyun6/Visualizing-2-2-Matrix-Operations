(function(root){
  'use strict';
  const M=root.MatrixMath,I=M.I;
  const col=(a,i)=>[a[i],a[i+2]],dot=(a,b)=>a[0]*b[0]+a[1]*b[1],norm=v=>Math.hypot(...v);
  const scale=(v,n)=>v.map(x=>x*n),add=(a,b)=>a.map((x,i)=>x+b[i]),sub=(a,b)=>a.map((x,i)=>x-b[i]);
  const lerp=(a,b,t)=>a.map((x,i)=>x+(b[i]-x)*t),clamp=(n,a,b)=>Math.max(a,Math.min(b,n));
  function basisInfo(b){
    if(!b||b.length!==4||!b.every(Number.isFinite))return {ok:false,message:'기저의 네 성분에 유한한 숫자를 입력하세요.'};
    const size=Math.max(...b.map(Math.abs));
    if(size===0)return {ok:false,message:'영벡터 두 개는 기저가 될 수 없습니다.'};
    const scaled=b.map(x=>x/size),det=M.det(scaled),n1=norm(col(scaled,0)),n2=norm(col(scaled,1));
    if(!n1||!n2||Math.abs(det)<=1e-8*n1*n2)return {ok:false,message:'두 기저벡터가 평행하거나 거의 평행합니다. 일차독립인 두 방향을 선택하세요.'};
    const inverse=[scaled[3],-scaled[1],-scaled[2],scaled[0]].map(x=>x/det/size);
    if(!inverse.every(Number.isFinite))return {ok:false,message:'기저의 배율 차이가 너무 커서 좌표를 안정적으로 계산할 수 없습니다.'};
    return {ok:true,inverse,orientation:Math.sign(det),message:det<0?'방향이 반대인 기저: 마지막에 둘째 축의 부호를 바꾸어 읽습니다. 실제 벡터는 고정됩니다.':''};
  }
  function coords(b,world){const info=basisInfo(b);if(!info.ok)throw new Error(info.message);return M.apply(info.inverse,world);}
  function toWorld(ref){
    if(ref.space==='world')return [...ref.value];
    if(ref.space==='basis'&&ref.basis)return M.apply(ref.basis,ref.value);
    throw new Error('A vector must explicitly identify world space or its coordinate basis.');
  }
  function represented(a,b,c){const info=basisInfo(c);if(!info.ok)throw new Error(info.message);if(!basisInfo(b).ok)throw new Error('입력 기저가 가역적이지 않습니다.');return M.mul(M.mul(info.inverse,a),b);}
  function basisAt(b,t){
    t=clamp(t,0,1);if(t===0)return [...I];if(t===1)return [...b];
    const r11=norm(col(b,0)),angle=Math.atan2(b[2],b[0]),r12=dot(col(b,0),col(b,1))/r11,r22=Math.abs(M.det(b)/r11);
    return M.mul(M.rotation(angle*t),[1+(r11-1)*t,r12*t,0,1+(r22-1)*t]);
  }
  function passiveFrame(b,x,t){const basis=basisAt(b,t),coordinates=coords(basis,x);return {basis,coordinates,world:M.apply(basis,coordinates)};}
  function eigen(a,preferred){
    if(preferred){
      const info=basisInfo(preferred);
      if(info.ok){const d=represented(a,preferred,preferred),magnitude=Math.max(1,...d.map(Math.abs));
        if(Math.abs(d[1])+Math.abs(d[2])<1e-9*magnitude)return {ok:true,P:[...preferred],Pinv:info.inverse,D:[d[0],0,0,d[3]],values:[d[0],d[3]],prescribed:true};
      }
    }
    return M.diagonalize(a);
  }
  function qr(a){
    const magnitude=Math.max(...a.map(Math.abs)),b=magnitude?a.map(n=>n/magnitude):[0,0,0,0];
    const a1=col(a,0),a2=col(a,1),b1=col(b,0),b2=col(b,1),n1=norm(b1),n2=norm(b2);
    let q1,q2,r11,r12,r22;
    if(n1===0){
      q2=n2?scale(b2,1/n2):[0,1];q1=[q2[1],-q2[0]];r11=0;r12=0;r22=n2*magnitude;
    }else{
      q1=scale(b1,1/n1);const perpendicular=[-q1[1],q1[0]],signed=dot(perpendicular,b2);
      q2=scale(perpendicular,signed<0?-1:1);r11=n1*magnitude;r12=dot(q1,b2)*magnitude;r22=Math.abs(signed)*magnitude;
    }
    const Q=[q1[0],q2[0],q1[1],q2[1]],R=[r11,r12,0,r22],projection=scale(q1,r12),residual=sub(a2,projection);
    const dependent=magnitude===0||M.det(b)===0;
    const nearDependent=n1>0&&n2>0&&Math.abs(M.det(b))<=1e-8*n1*n2;
    let note='Q의 열은 정규직교 기저입니다. R의 각 열은 A의 열벡터를 Q에서 읽은 좌표입니다.';
    if(!n1)note=n2?'첫 열이 0이므로 정규화할 수 없습니다. 둘째 열과 수직인 q₁을 보충하고 q₂를 둘째 열 방향으로 선택합니다.':'두 열이 모두 0입니다. Q = I를 보충 기저로 선택하고 R = 0으로 둡니다.';
    else if(dependent)note='두 열이 일차종속입니다. 잔차를 정규화하지 않고 q₁에 수직인 단위벡터로 q₂를 보충합니다. 대응 배율은 0 또는 부동소수점 오차 수준입니다.';
    else if(nearDependent)note='두 열이 거의 평행합니다. 매우 작은 잔차를 직접 나누지 않고 수직 방향으로 q₂를 안정적으로 계산합니다. 작은 배율은 0으로 지우지 않습니다.';
    return {Q,R,q1,q2,a1,a2,projection,residual,firstZero:!n1,dependent,nearDependent,note,rank:magnitude===0?0:dependent?1:2};
  }
  function stage(progress,count){const p=clamp(progress,0,count);return p===0?{index:0,t:0,p}:{index:Math.ceil(p-1e-10),t:p-Math.ceil(p-1e-10)+1,p};}
  const compose=matrices=>matrices.reduce((a,b)=>M.mul(b,a),I);
  const fmt=n=>n===0?'0':Math.abs(n)<.0001||Math.abs(n)>=100000?n.toExponential(3):String(Number(n.toFixed(4)));
  const pair=v=>`(${v.map(fmt).join(', ')})`;
  root.LabMath={...M,col,dot,norm,scale,add,sub,lerp,clamp,basisInfo,coords,toWorld,represented,basisAt,passiveFrame,eigen,qr,stage,compose,fmt,pair};
})(window);
