(function(root){
  'use strict';
  const M=root.MatrixMath,L=root.LessonMath;
  const colors=['#178b74','#8a70c5'],ink='#243e32';
  const fmt=n=>n===0?'0':Math.abs(n)>=10000||Math.abs(n)<.001?n.toExponential(2):String(Number(n.toFixed(3)));
  const pair=v=>`(${v.map(fmt).join(', ')})`;
  const sum=(v,p)=>`${fmt(v[0])} ${p}₁ ${v[1]<0?'−':'+'} ${fmt(Math.abs(v[1]))} ${p}₂`;
  const col=(m,i)=>[m[i],m[i+2]],times=(v,n)=>v.map(x=>x*n);
  const matrixHTML=m=>`<span class="matrix-mini">${m.map((n,i)=>`<span class="${i===1||i===2?'off-diagonal':''}">${fmt(n)}</span>`).join('')}</span>`;
  const vectorHTML=v=>`<span class="coordinate-vector">${v.map(n=>`<span>${fmt(n)}</span>`).join('')}</span>`;
  class BasisLesson{
    constructor({onOverlay=()=>{},onVector=()=>{}}={}){
      this.$=id=>document.getElementById(id);this.el=this.$('lesson-panel');this.onOverlay=onOverlay;this.onVector=onVector;
      this.state={mode:'multiply',a:[...M.I],d:L.decomposition(M.I,'multiply'),vector:[1,1],progress:0,active:false,invalid:false,vectorInvalid:false,playing:false,sourceName:'A'};
      this.journey=new root.FactorJourney();
      this.overlays={eigen:false,singular:false};this.frameId=0;this.lastTime=0;this.boundsKey='';
      this.$('lesson-slider').addEventListener('input',e=>{this.pause();this.state.progress=Number(e.target.value)/100;this.render();});
      this.$('lesson-play').addEventListener('click',()=>this.togglePlay());
      this.$('lesson-restart').addEventListener('click',()=>{this.pause();this.state.progress=0;this.render();});
      this.$('journey-stages').addEventListener('click',event=>{
        const button=event.target.closest('[data-journey-step]');if(!button||button.disabled)return;
        this.pause();this.state.progress=Number(button.dataset.journeyStep)/3;this.render();
      });
      this.$('lesson-coordinate-details').addEventListener('toggle',()=>{if(this.state.active)this.render();});
      this.$('lesson-eigen-buttons').addEventListener('click',event=>{
        const button=event.target.closest('[data-pick-eigen]');if(!button||button.disabled)return;
        const vectors=M.eigenDirections(this.state.a).vectors,index=Number(button.dataset.pickEigen);
        this.setVector(index<0?[1,1]:vectors[index]);
      });
      ['eigen','singular'].forEach(kind=>this.$(`lesson-show-${kind}`).addEventListener('change',e=>{this.overlays[kind]=e.target.checked;this.onOverlay(kind,e.target.checked);this.render();}));
      ['lesson-x','lesson-y'].forEach(id=>this.$(id).addEventListener('input',()=>{
        this.pause();const inputs=['lesson-x','lesson-y'].map(name=>this.$(name));
        this.state.vectorInvalid=inputs.some(input=>input.value.trim()===''||!Number.isFinite(input.valueAsNumber)||Math.abs(input.valueAsNumber)>5);
        inputs.forEach(input=>input.setAttribute('aria-invalid',String(input.value.trim()===''||!Number.isFinite(input.valueAsNumber)||Math.abs(input.valueAsNumber)>5)));
        if(!this.state.vectorInvalid){this.state.vector=inputs.map(input=>input.valueAsNumber);this.onVector(this.state.vector);}
        this.$('lesson-vector-error').hidden=!this.state.vectorInvalid;this.render();
      }));
      const resize=new ResizeObserver(()=>{if(this.state.active)this.render();});resize.observe(this.el.querySelector('.lesson-plots'));resize.observe(this.$('journey-plane'));
    }
    setVector(vector,notify=true){
      if(!vector)return;this.pause();this.state.vector=[...vector];this.state.vectorInvalid=false;
      ['lesson-x','lesson-y'].forEach((id,i)=>{this.$(id).value=vector[i];this.$(id).setAttribute('aria-invalid','false');});
      this.$('lesson-vector-error').hidden=true;if(notify)this.onVector(vector);if(this.state.active)this.render();
    }
    update({matrix,mode,invalid,sourceName='A'}){
      const s=this.state,changed=matrix.some((n,i)=>n!==s.a[i]);
      if(changed||mode!==s.mode){
        this.pause();if(mode!==s.mode)this.$('lesson-coordinate-details').open=mode==='multiply';
        s.a=[...matrix];s.mode=mode;s.d=L.decomposition(matrix,mode);s.progress=0;
      }
      s.sourceName=sourceName;s.invalid=invalid;if(invalid)this.pause();if(s.active)this.render();
    }
    setActive(active){this.state.active=active;this.el.hidden=!active;if(!active)this.pause();else this.render();}
    setOverlays(value){this.overlays={...value};['eigen','singular'].forEach(kind=>this.$(`lesson-show-${kind}`).checked=value[kind]);if(this.state.active)this.render();}
    pause(){cancelAnimationFrame(this.frameId);this.frameId=0;this.lastTime=0;this.state.playing=false;this.$('lesson-play').textContent='전체 과정 재생';this.$('lesson-play').setAttribute('aria-label','분해 과정 재생');}
    togglePlay(){
      const s=this.state;if(!s.active||s.invalid||s.vectorInvalid||!s.d.ok||s.mode==='multiply')return;
      if(s.playing){this.pause();return;}
      // Keep playback controls and the animated plane together in the viewport.
      if(this.$('journey-plane').getBoundingClientRect().bottom>innerHeight)this.$('lesson-controls').scrollIntoView({block:'start',behavior:'instant'});
      if(matchMedia('(prefers-reduced-motion: reduce)').matches){s.progress=s.progress>=1?0:Math.min(1,(Math.floor(s.progress*3+1e-8)+1)/3);this.render();return;}
      if(s.progress>=1)s.progress=0;s.playing=true;this.lastTime=0;
      this.$('lesson-play').textContent='일시정지';this.$('lesson-play').setAttribute('aria-label','분해 과정 일시정지');
      const tick=time=>{const dt=this.lastTime?Math.min(80,time-this.lastTime):0;this.lastTime=time;s.progress=Math.min(1,s.progress+dt/9000);this.render();if(s.progress>=1){this.pause();this.render();}else this.frameId=requestAnimationFrame(tick);};
      this.frameId=requestAnimationFrame(tick);
    }
    text(id,value){if(this.$(id).textContent!==value)this.$(id).textContent=value;}
    renderEigenPicker(){
      const s=this.state,$=this.$;$('lesson-eigen-picker').hidden=s.mode!=='multiply';if(s.mode!=='multiply')return;
      const e=M.eigenDirections(s.a),key=JSON.stringify([s.a,s.invalid]);
      if(key!==this.pickerKey){
        this.pickerKey=key;$('lesson-eigen-buttons').innerHTML=e.vectors.map((v,i)=>`<button data-pick-eigen="${i}" ${s.invalid?'disabled':''}>x = p${i===0?'₁':'₂'} <small>λ = ${fmt(e.values[i])}</small></button>`).join('')+'<button data-pick-eigen="-1" '+(s.invalid?'disabled':'')+'>x = (1, 1)</button>';
      }
      let selected=-1;
      $('lesson-eigen-buttons').querySelectorAll('[data-pick-eigen]').forEach(button=>{
        const index=Number(button.dataset.pickEigen),match=index>=0&&!s.vectorInvalid&&M.close(s.vector,e.vectors[index]);
        button.setAttribute('aria-pressed',String(match));if(match)selected=index;
      });
      this.text('lesson-eigen-pick-note',selected<0?e.note+(e.vectors.length?' 버튼을 누르면 x를 길이 1인 해당 고유벡터로 놓습니다.':' 이 행렬에서는 직접 입력한 x로 곱셈을 살펴보세요.'):`x = p${selected===0?'₁':'₂'}이면 Ax = ${fmt(e.values[selected])}x입니다. `+(e.values[selected]===0?'출력은 영벡터입니다.':e.values[selected]<0?'같은 직선 위에서 반대쪽으로 향합니다.':'방향을 유지하고 길이만 바뀝니다.'));
    }
    extent(){
      const s=this.state,key=JSON.stringify([s.a,s.vector]);if(key===this.boundsKey)return this.cachedExtent;
      this.boundsKey=key;let bounds=[1.5,1.5];const include=v=>v.forEach((n,i)=>bounds[i]=Math.max(bounds[i],Math.abs(n)));
      include(s.vector);include(M.apply(s.a,s.vector));
      // Use one fixed scale for all three perspectives and every frame. A basis
      // switch must not move a physical vector, even indirectly through zoom.
      ['multiply','svd','eigen'].forEach(mode=>{const d=L.decomposition(s.a,mode);if(!d.ok)return;for(let i=0;i<=30;i++){const f=L.coordinateFrame(s.a,d,s.vector,i/30);[0,1].forEach(j=>{include(times(col(f.input,j),f.c[j]));include(times(col(f.output,j),f.out[j]));});}});
      return this.cachedExtent=bounds.map(n=>n*1.12);
    }
    render(){
      const s=this.state,$=this.$,d=s.d;if(!s.active)return;
      const standard=s.mode==='multiply',eigen=s.mode==='eigen',symbol=s.sourceName;
      this.el.classList.toggle('is-journey',!standard);
      const messages={
        multiply:['표준기저로 읽으면, 원래 행렬이 보입니다.','입력과 출력에 e₁, e₂를 사용합니다. 행렬의 첫째 열은 Ae₁, 둘째 열은 Ae₂의 좌표입니다.'],
        svd:['Singular vector를 축으로 삼아, 늘이고 다시 돌립니다.','Vᵀ로 v₁·v₂를 좌표축에 맞추고, Σ로 각 축을 늘이거나 줄인 뒤, U로 출력 방향에 놓습니다.'],
        eigen:['Eigenvector를 축으로 삼아, 늘이고 되돌립니다.','P⁻¹로 p₁·p₂를 좌표축에 맞추고, D로 각 축의 배율을 바꾼 뒤, 같은 P로 원래 공간에 돌아옵니다.']
      };
      this.text('lesson-rule-title',messages[s.mode][0]);this.text('lesson-rule',messages[s.mode][1]);this.text('lesson-source-name',`변환 ${symbol}`);$('lesson-source-matrix').innerHTML=matrixHTML(s.a);
      this.text('lesson-core-message',standard?'같은 변환, 같은 x, 같은 Ax. 달라지는 것은 기저와 좌표 표현입니다.':eigen?'pᵢ → 좌표축 eᵢ → λᵢ eᵢ → λᵢ pᵢ. 같은 고유방향으로 돌아옵니다.':'vᵢ → 좌표축 eᵢ → σᵢ eᵢ → σᵢ uᵢ. 입력과 출력의 방향을 따로 고릅니다.');
      this.renderEigenPicker();$('factor-journey').hidden=standard||!d.ok;
      $('lesson-unavailable').hidden=d.ok;this.text('lesson-unavailable-text',d.ok?'':d.message+' 같은 변환을 표준기저 또는 singular vector 기저에서 살펴볼 수 있습니다.');
      $('lesson-visuals').hidden=!d.ok;$('lesson-controls').hidden=standard||!d.ok;
      ['lesson-slider','lesson-play','lesson-restart','lesson-use-svd'].forEach(id=>$(id).disabled=s.invalid||s.vectorInvalid);
      ['lesson-x','lesson-y'].forEach(id=>$(id).disabled=s.invalid);
      if(!d.ok)return;
      // The comparison retains fixed x/Ax; only the separate journey animates
      // the three factor applications and their changing coordinate vectors.
      const f=L.coordinateFrame(s.a,d,s.vector,1);
      if(!standard){this.journey.disabled=s.invalid||s.vectorInvalid;this.journey.render({...s,d,vector:s.vector});}
      $('lesson-slider').value=s.progress*100;this.text('lesson-progress-label',`${Math.round(s.progress*100)}%`);
      $('lesson-orientation-note').hidden=standard||M.det(d.output)>0;
      const prefixes=standard?['e','e']:eigen?['p','p']:['v','u'];
      const names=standard?['표준기저 E','표준기저 E']:eigen?['고유벡터 P','같은 고유벡터 P']:['입력 singular vectors V','출력 singular vectors U'];
      this.text('lesson-input-basis',names[0]);this.text('lesson-output-basis',names[1]);
      this.text('lesson-input-coordinates',pair(f.c));this.text('lesson-output-coordinates',pair(f.out));
      this.text('lesson-input-sum',`x = ${sum(f.c,prefixes[0])}`);
      this.text('lesson-output-sum',`Ax = ${sum(f.out,prefixes[1])}`);
      this.eigenOverlay=M.eigenDirections(s.a);this.singularOverlay=M.svd(s.a);this.plotExtent=this.extent();
      this.draw($('lesson-input-plane'),f.input,s.vector,f.c,prefixes[0],true);
      this.draw($('lesson-output-plane'),f.output,f.result,f.out,prefixes[1],false);
      $('lesson-legend').innerHTML='<span><i class="lesson-swatch physical"></i>고정된 실제 벡터</span><span><i class="lesson-swatch first"></i>첫째 기저·성분</span><span><i class="lesson-swatch second"></i>둘째 기저·성분</span>';
      const notes=[];if(this.overlays.eigen)notes.push(`금색 점선: 최종 행렬의 eigenvectors. ${this.eigenOverlay.note}`);if(this.overlays.singular)notes.push('파란 점선: 입력 vᵢ와 출력 uᵢ를 각각 길이 1로 표시합니다. σᵢ를 곱한 벡터가 아닙니다.');
      $('lesson-overlay-note').hidden=!notes.length;this.text('lesson-overlay-note',notes.join(' '));
      this.text('lesson-finding',`기저를 바꾸어도 실제 x ${pair(s.vector)}와 Ax ${pair(f.result)}는 같습니다.`);
      $('lesson-map-matrix').innerHTML=matrixHTML(d.diagonal);$('lesson-map-matrix').classList.toggle('is-diagonal',!standard);
      $('lesson-equation-input').innerHTML=vectorHTML(f.c);$('lesson-equation-output').innerHTML=vectorHTML(f.out);
      this.text('lesson-map-label',standard?'표준기저에서의 행렬 A':eigen?'고유벡터 기저에서의 행렬 D':'Singular vector 기저에서의 행렬 Σ');
      this.text('lesson-map-formula',standard?'A':eigen?`P⁻¹(${symbol})P = D`:`Uᵀ(${symbol})V = Σ`);
      this.text('lesson-map-note',standard?'대각선 밖 원소는 한 입력 성분이 다른 출력 성분에도 영향을 준다는 뜻입니다.':'대각선 밖 원소가 0입니다. 첫째 성분은 첫째로, 둘째 성분은 둘째로만 이어집니다.');
      $('lesson-mappings').innerHTML=[0,1].map(i=>{const sub=i===0?'₁':'₂';return `<div><span style="color:${colors[i]}">${standard?'e':eigen?'p':'v'}${sub}의 도착점</span><strong>${standard?`Ae${sub} = ${pair(col(s.a,i))}`:eigen?`Ap${sub} = ${fmt(d.values[i])} p${sub}`:`Av${sub} = ${fmt(d.values[i])} u${sub}`}</strong></div>`;}).join('');
      $('lesson-formula').innerHTML=standard?'<p>x = x₁e₁ + x₂e₂이므로 Ax = x₁Ae₁ + x₂Ae₂입니다. 두 기저의 도착점만 알면 모든 벡터의 도착점이 정해집니다.</p>':eigen?'<p><strong>A = PDP⁻¹</strong></p><p>P⁻¹는 x를 고유벡터 성분으로 읽고, D는 각 성분에 고유값을 곱합니다. P는 같은 고유기저로 출력 벡터를 조립합니다.</p>':'<p><strong>A = UΣVᵀ</strong></p><p>Vᵀ는 x를 입력 singular vector 성분으로 읽고, Σ는 각 성분에 특이값을 곱합니다. U는 출력 singular vector 기저로 벡터를 조립합니다.</p>';
    }
    draw(svg,basis,vector,coordinates,prefix,isInput){
      const rect=svg.getBoundingClientRect(),width=Math.max(240,rect.width),height=Math.max(240,rect.height),unit=Math.min((width-62)/(2*this.plotExtent[0]),(height-54)/(2*this.plotExtent[1])),origin=[width/2,height/2];
      svg.setAttribute('viewBox',`0 0 ${width} ${height}`);svg.dataset.vector=JSON.stringify(vector);svg.dataset.basis=JSON.stringify(basis);svg.dataset.coordinates=JSON.stringify(coordinates);
      const screen=v=>[origin[0]+v[0]*unit,origin[1]-v[1]*unit],out=[];
      const line=(a,b,stroke,weight=1,dash='',opacity=1)=>{const p=screen(a),q=screen(b);out.push(`<line x1="${p[0]}" y1="${p[1]}" x2="${q[0]}" y2="${q[1]}" stroke="${stroke}" stroke-width="${weight}" ${dash?`stroke-dasharray="${dash}"`:''} opacity="${opacity}"/>`);};
      const label=(text,v,dx=8,dy=-10)=>{const p=screen(v);out.push(`<text x="${Math.max(7,Math.min(width-text.length*7-7,p[0]+dx))}" y="${Math.max(16,Math.min(height-10,p[1]+dy))}" class="lesson-svg-label">${text}</text>`);};
      const arrow=(v,stroke,name,physical=false,dy=-10)=>{const p=screen(v),a=Math.atan2(p[1]-origin[1],p[0]-origin[0]);line([0,0],v,stroke,physical?2.7:2.3);if(Math.hypot(p[0]-origin[0],p[1]-origin[1])>9){const back=[p[0]-9*Math.cos(a),p[1]-9*Math.sin(a)];out.push(`<polygon points="${p[0]},${p[1]} ${back[0]+3.8*Math.sin(a)},${back[1]-3.8*Math.cos(a)} ${back[0]-3.8*Math.sin(a)},${back[1]+3.8*Math.cos(a)}" fill="${stroke}"/>`);}if(physical)out.push(`<circle data-physical-head cx="${p[0]}" cy="${p[1]}" r="3" fill="${stroke}"/>`);label(name,v,8,dy);};
      const radius=Math.max(...this.plotExtent),extent=Math.min(40,Math.max(7,Math.ceil(radius*2)));
      for(let i=-extent;i<=extent;i++){line(M.apply(basis,[i,-extent]),M.apply(basis,[i,extent]),'#b4c6bb',1,'',.4);line(M.apply(basis,[-extent,i]),M.apply(basis,[extent,i]),'#b4c6bb',1,'',.4);}
      line([-radius,0],[radius,0],'#aab9af');line([0,-radius],[0,radius],'#aab9af');
      if(this.overlays.eigen)this.eigenOverlay.vectors.forEach((v,i)=>{out.push(`<g data-eigen-direction="${i}">`);line(times(v,-radius*2),times(v,radius*2),'#b78033',1.6,'7 5',.8);label(`p${i===0?'₁':'₂'}`,times(v,1.5),5,25);out.push('</g>');});
      if(this.overlays.singular){const b=isInput?M.transpose(this.singularOverlay.Vt):this.singularOverlay.U;[0,1].forEach(i=>{const v=col(b,i);out.push(`<g data-singular-vector="${i}" data-vector-length="${Math.hypot(...v)}">`);line([0,0],v,'#428bb6',2,'3 3');const p=screen(v);out.push(`<circle cx="${p[0]}" cy="${p[1]}" r="4" fill="#fbfcfb" stroke="#428bb6" stroke-width="1.5"/>`);label(`${isInput?'v':'u'}${i===0?'₁':'₂'}`,v,-24,22);out.push('</g>');});}
      const p1=times(col(basis,0),coordinates[0]),p2=times(col(basis,1),coordinates[1]);line([0,0],p1,colors[0],4,'',.25);line([0,0],p2,colors[1],4,'',.25);line(p1,vector,colors[1],1.5,'4 4',.65);line(p2,vector,colors[0],1.5,'4 4',.65);
      arrow(col(basis,0),colors[0],prefix+'₁',false,20);arrow(col(basis,1),colors[1],prefix+'₂');arrow(vector,ink,isInput?'x':'Ax',true);
      out.push(`<circle cx="${origin[0]}" cy="${origin[1]}" r="2.5" fill="#6f8577"/>`);label('0',[0,0],-13,17);svg.innerHTML=out.join('');
      svg.setAttribute('aria-label',`${isInput?'입력 x':'출력 Ax'}는 ${pair(vector)}로 고정. 현재 기저의 좌표는 ${pair(coordinates)}.`);
    }
  }
  root.BasisLesson=BasisLesson;
})(window);
