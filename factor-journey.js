(function(root){
  'use strict';
  const M=root.MatrixMath,L=root.LessonMath,colors=['#178b74','#8a70c5'];
  const col=(m,i)=>[m[i],m[i+2]],times=(v,n)=>v.map(x=>x*n);
  const fmt=n=>n===0?'0':Math.abs(n)>=1e4||Math.abs(n)<.001?n.toExponential(2):String(Number(n.toFixed(3)));
  const pair=v=>`(${v.map(fmt).join(', ')})`,sub=i=>i?'₂':'₁';
  class FactorJourney{
    constructor(){this.$=id=>document.getElementById(id);this.key='';}
    render({a,d,vector,progress,mode,sourceName}){
      const $=this.$,eigen=mode==='eigen',f=L.journeyFrame(d,vector,progress*3),i=f.stage;
      const reflected=M.det(d.output)<0;
      const names=eigen?['P⁻¹','D','P']:['Vᵀ','Σ','U'];
      const titles=eigen?['고유벡터 p₁·p₂를 좌표축으로','각 축을 고유값만큼 늘이거나 줄이기','같은 고유기저 P로 돌아오기']:['Singular vectors v₁·v₂를 좌표축으로','각 축을 특이값만큼 늘이거나 줄이기',reflected?'출력 기저 U로 회전·뒤집기':'출력 기저 U로 회전하기'];
      const descriptions=eigen?[
        'P⁻¹로 p₁은 가로축 e₁, p₂는 세로축 e₂에 맞춥니다. 고유벡터가 직각이 아니면 비스듬한 격자를 펴는 변형도 함께 일어납니다.',
        `D는 가로 성분에 λ₁ = ${fmt(d.values[0])}, 세로 성분에 λ₂ = ${fmt(d.values[1])}를 곱합니다. 성분이 서로 섞이지 않으며 음수인 배율은 그 축을 뒤집습니다.`,
        'P로 좌표를 원래 공간에 다시 펼칩니다. 첫째 방향은 다시 p₁, 둘째 방향은 다시 p₂와 같은 직선 위에 놓입니다.'
      ]:[
        'Vᵀ로 전체 격자를 돌려 v₁은 가로축 e₁, v₂는 세로축 e₂에 맞춥니다. 벡터 x도 함께 돌아가며, 그 좌표가 singular vector 성분 c가 됩니다.',
        `Σ는 가로 성분에 σ₁ = ${fmt(d.values[0])}, 세로 성분에 σ₂ = ${fmt(d.values[1])}를 곱합니다. 대각행렬의 두 값은 각각 가로·세로축의 배율입니다.`,
        `U로 가로축을 u₁, 세로축을 u₂ 방향에 놓습니다. ${reflected?'이 U에는 반사가 있어 뒤집기도 일어납니다. ':''}최종 벡터는 원래 행렬을 곱한 ${sourceName}x와 같습니다.`
      ];
      const key=JSON.stringify([a,vector,mode]);
      if(this.key!==key){
        this.key=key;let bounds=[1.8,1.8];const include=v=>v.forEach((n,j)=>bounds[j]=Math.max(bounds[j],Math.abs(n)));
        // One camera for the entire journey: no zoom disguises the stretch.
        for(let n=0;n<=90;n++){
          const frame=L.journeyFrame(d,vector,n/30);include(frame.vector);
          [0,1].forEach(j=>{include(col(frame.tracked,j));include(times(col(frame.tracked,j),frame.c[j]));});
          include(M.apply(frame.tracked,[1,1]));
        }
        include(vector);include(f.result);this.bounds=bounds.map(n=>n*1.18);
        $('journey-stages').innerHTML=names.map((name,j)=>`<button type="button" data-journey-step="${j+1}" aria-label="${name} 단계 완료 지점으로 이동"><span>${j+1} · <b>${name}</b></span><small>${['기저를 좌표축으로','축별 팽창·축소','원래 공간으로'][j]}</small></button>`).join('');
      }
      $('journey-stages').querySelectorAll('button').forEach((b,j)=>{b.setAttribute('aria-pressed',String(j===i));b.disabled=this.disabled;});
      $('journey-stage-number').textContent=`STEP ${i+1} / 3 · ${names[i]}`;
      $('journey-title').textContent=titles[i];$('journey-description').textContent=descriptions[i];
      $('journey-space').textContent=i===0?'원래 공간 → 기저 좌표':i===1?'기저 좌표에서 배율 적용':'기저 좌표 → 원래 공간';
      const formulas=[`c = ${names[0]}x`,`d = ${names[1]}c`,`${sourceName}x = ${names[2]}d`];
      $('journey-vector-formula').textContent=`${names[i]} 단계 ${Math.round(f.t*100)}% · ${formulas[i]}`;
      $('journey-vector-value').textContent=`현재 z = ${pair(f.vector)}`;
      $('journey-channels').innerHTML=[0,1].map(j=>{
        const s=sub(j),b=eigen?'p':'v',o=eigen?'p':'u',value=fmt(d.values[j]);
        const path=i===0?`${b}${s} → e${s}`:i===1?`e${s} → ${value} e${s}`:`${value} e${s} → ${value} ${o}${s}`;
        return `<div style="--channel-color:${colors[j]}"><span>${path}</span><strong>${i===1?`c${s}: ${fmt(f.c[j])} → ${fmt(f.scaled[j])}`:i===2?`${sourceName}${b}${s} = ${value} ${o}${s}`:`${b}${s}의 성분: ${fmt(f.c[j])}`}</strong></div>`;
      }).join('');
      $('journey-note').textContent=i===2&&reflected?'이 애니메이션은 반사를 축이 뒤집히는 모습으로 연결하므로 중간에 격자가 납작해집니다. 완성된 U는 길이를 보존합니다.':i===1?'색 화살표는 처음 고른 두 기저벡터를 따라갑니다. 늘어난 화살표는 배율을 곱한 벡터이며, 길이 1인 기저 자체와 구분합니다.':'검은 화살표 z는 현재 단계의 좌표를 화면에 그린 것입니다. 원래 x와 최종 Ax는 회색 점선으로 남겨 비교합니다.';
      this.draw($('journey-plane'),{d,vector,f,eigen});
    }
    draw(svg,{d,vector,f,eigen}){
      const rect=svg.getBoundingClientRect(),w=Math.max(240,rect.width),h=Math.max(260,rect.height),origin=[w/2,h/2];
      const unit=Math.min((w-86)/(2*this.bounds[0]),(h-70)/(2*this.bounds[1]));
      const screen=v=>[origin[0]+v[0]*unit,origin[1]-v[1]*unit],out=[];
      svg.setAttribute('viewBox',`0 0 ${w} ${h}`);
      svg.dataset.vector=JSON.stringify(f.vector);svg.dataset.tracked=JSON.stringify(f.tracked);svg.dataset.stage=String(f.stage);svg.dataset.total=JSON.stringify(f.total);
      const line=(a,b,color,weight=1,dash='',opacity=1)=>{const p=screen(a),q=screen(b);out.push(`<line x1="${p[0]}" y1="${p[1]}" x2="${q[0]}" y2="${q[1]}" stroke="${color}" stroke-width="${weight}" opacity="${opacity}" ${dash?`stroke-dasharray="${dash}"`:''}/>`);};
      const label=(text,v,color='#496554',dx=9,dy=-9)=>{const p=screen(v);out.push(`<text x="${Math.max(8,Math.min(w-8-text.length*6.5,p[0]+dx))}" y="${Math.max(17,Math.min(h-9,p[1]+dy))}" class="lesson-svg-label" style="fill:${color}">${text}</text>`);};
      const arrow=(v,color,name,weight=2.8,dy=-9)=>{
        const p=screen(v),theta=Math.atan2(p[1]-origin[1],p[0]-origin[0]);line([0,0],v,color,weight);
        if(Math.hypot(...v)*unit>8){const b=[p[0]-9*Math.cos(theta),p[1]-9*Math.sin(theta)];out.push(`<polygon points="${p[0]},${p[1]} ${b[0]+4*Math.sin(theta)},${b[1]-4*Math.cos(theta)} ${b[0]-4*Math.sin(theta)},${b[1]+4*Math.cos(theta)}" fill="${color}"/>`);}
        label(name,v,color,9,dy);
      };
      const radius=Math.max(...this.bounds)*2;
      // Fixed original grid, then the moving grid spanned by the chosen basis.
      const spacing=2**Math.max(0,Math.ceil(Math.log2(radius/18)));
      for(let n=-Math.ceil(radius/spacing);n<=Math.ceil(radius/spacing);n++){
        line([n*spacing,-radius],[n*spacing,radius],'#d7dfd9',1,'',.55);
        line([-radius,n*spacing],[radius,n*spacing],'#d7dfd9',1,'',.55);
      }
      line([-radius,0],[radius,0],'#9aaea1',1.2);line([0,-radius],[0,radius],'#9aaea1',1.2);
      const grid=b=>{
        for(let n=-8;n<=8;n++){
          line(M.apply(b,[n,-8]),M.apply(b,[n,8]),colors[1],1,'',.16);
          line(M.apply(b,[-8,n]),M.apply(b,[8,n]),colors[0],1,'',.16);
        }
      };grid(f.tracked);
      const polygon=[[0,0],col(f.tracked,0),M.apply(f.tracked,[1,1]),col(f.tracked,1)].map(v=>screen(v).join(',')).join(' ');
      out.push(`<polygon points="${polygon}" fill="#178b74" opacity=".07"/>`);
      [vector,f.result].forEach((v,j)=>{line([0,0],v,j?'#7d8d98':'#a7b4ab',1.8,'5 4',.8);const p=screen(v);out.push(`<circle cx="${p[0]}" cy="${p[1]}" r="4" fill="white" stroke="#96a69c"/>`);label(j?'최종 Ax':'원래 x',v,'#819587',-50,j?22:-20);});
      // Component segments follow the selected directions even for an oblique P.
      const component=times(col(f.tracked,0),f.c[0]);line([0,0],component,colors[0],5,'',.3);line(component,f.vector,colors[1],4,'4 3',.4);
      if(f.stage===2){
        [0,1].forEach(j=>{const v=col(d.output,j),p=screen(v);out.push(`<g data-journey-unit="${j}" data-vector-length="${Math.hypot(...v)}">`);line([0,0],v,colors[j],1.5,'3 4',.7);out.push(`<circle cx="${p[0]}" cy="${p[1]}" r="3.5" fill="white" stroke="${colors[j]}"/>`);label(`${eigen?'p':'u'}${sub(j)} · 단위`,v,colors[j],-54,25+j*14);out.push('</g>');});
      }
      [0,1].forEach(j=>{
        const s=sub(j),name=f.stage===0?(f.t===0?`${eigen?'p':'v'}${s}`:f.t===1?`e${s}`:`${eigen?'p':'v'}${s} → e${s}`):f.stage===1?`${fmt(1+(d.values[j]-1)*f.t)} e${s}`:f.t===1?`${fmt(d.values[j])} ${eigen?'p':'u'}${s}`:`${eigen?'λ':'σ'}${s} 축 이동`;
        out.push(`<g data-tracked-direction="${j}">`);arrow(col(f.tracked,j),colors[j],name,2.7,j? -15:24);out.push('</g>');
      });
      arrow(f.vector,'#243e32',f.stage===2&&f.t===1?'z = Ax':'z',3.3);
      const tip=screen(f.vector);out.push(`<circle data-journey-head cx="${tip[0]}" cy="${tip[1]}" r="3" fill="#243e32"/>`);
      label('0',[0,0],'#8a9c90',-15,17);svg.innerHTML=out.join('');
      svg.setAttribute('aria-label',`${f.stage+1}단계 ${Math.round(f.t*100)}%. 현재 벡터 ${pair(f.vector)}. 최종 Ax ${pair(f.result)}.`);
    }
  }
  root.FactorJourney=FactorJourney;
})(window);
