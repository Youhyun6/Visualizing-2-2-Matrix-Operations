(function(root){
  'use strict';const M=root.LabMath,S=root.LabScenes,escape=text=>String(text).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
  class PlaneView{
    constructor(host,{onDrag=()=>{},onOrbit=()=>{},onSelect=()=>{}}={}){
      this.host=host;this.onDrag=onDrag;this.onOrbit=onOrbit;this.onSelect=onSelect;this.camera={zoom:1,pan:[0,0],extent:[4,4]};this.scope='';this.drag=null;
      host.innerHTML='<div class="plane-heading"><div><span class="space-tag"></span><h3></h3></div><div class="plane-tools"><button data-camera="in" aria-label="좌표평면 확대">+</button><button data-camera="out" aria-label="좌표평면 축소">−</button><button data-camera="fit" aria-label="좌표평면 전체 보기">맞춤</button></div></div><p class="plane-subtitle"></p><svg class="lab-plane" role="img" tabindex="0"></svg><div class="plane-readout"></div>';
      this.svg=host.querySelector('svg');
      host.querySelectorAll('[data-camera]').forEach(button=>button.addEventListener('click',()=>{if(button.dataset.camera==='fit')this.fit();else{this.camera.zoom=M.clamp(this.camera.zoom*(button.dataset.camera==='in'?1.25:.8),.1,15);this.draw();}}));
      new ResizeObserver(()=>this.draw()).observe(this.svg);
      this.svg.addEventListener('wheel',event=>{event.preventDefault();this.camera.zoom=M.clamp(this.camera.zoom*Math.exp(-event.deltaY*.001),.1,15);this.draw();},{passive:false});
      this.svg.addEventListener('keydown',event=>{
        const direction={ArrowLeft:[-8,0],ArrowRight:[8,0],ArrowUp:[0,-8],ArrowDown:[0,8]}[event.key];
        if(direction&&this.scene?.spatial){event.preventDefault();this.onOrbit(direction);}
      });
      this.svg.addEventListener('pointerdown',event=>{
        if(event.button!==0||this.options?.lessonPlot&&event.target.closest('[data-vector]'))return;
        const handle=event.target.closest('[data-drag]');
        const selection=event.target.closest('[data-select]');if(selection){this.onSelect(selection.dataset.select);return;}
        this.drag={id:handle?.dataset.drag,point:[event.clientX,event.clientY],pan:[...this.camera.pan]};this.svg.setPointerCapture(event.pointerId);event.preventDefault();
      });
      this.svg.addEventListener('pointermove',event=>{
        if(!this.drag)return;if(this.drag.id){const r=this.svg.getBoundingClientRect(),v=[(event.clientX-r.left-this.origin[0])/this.unit,-(event.clientY-r.top-this.origin[1])/this.unit];this.onDrag(this.drag.id,event.shiftKey?v.map(n=>Math.round(n*4)/4):v);}
        else if(this.scene.spatial){const delta=[event.clientX-this.drag.point[0],event.clientY-this.drag.point[1]];this.drag.point=[event.clientX,event.clientY];this.onOrbit(delta);}
        else{this.camera.pan=[this.drag.pan[0]+event.clientX-this.drag.point[0],this.drag.pan[1]+event.clientY-this.drag.point[1]];this.draw();}
      });
      const release=()=>{this.drag=null;};this.svg.addEventListener('pointerup',release);this.svg.addEventListener('pointercancel',release);this.svg.addEventListener('lostpointercapture',release);
    }
    setScene(scene,options,scope,fit=false){
      this.scene=scene;this.options=options;
      this.host.classList.toggle('spatial',!!scene.spatial);
      if(this.scope!==scope||fit){this.scope=scope;this.camera={zoom:1,pan:[0,0],extent:[...scene.extent]};}
      this.host.querySelector('h3').textContent=scene.title;this.host.querySelector('.space-tag').textContent=scene.kind;
      this.host.querySelector('.plane-subtitle').textContent=scene.subtitle;this.host.querySelector('.plane-readout').textContent=scene.readout||'';
      this.svg.setAttribute('aria-label',`${scene.title}. ${scene.kind}. ${scene.subtitle}`);this.draw();
    }
    fit(){if(!this.scene)return;this.camera={zoom:1,pan:[0,0],extent:[...this.scene.extent]};this.draw();}
    draw(){
      if(!this.scene)return;const p=this.scene,o=this.options,r=this.svg.getBoundingClientRect();if(r.width<1||r.height<1)return;
      const width=r.width,height=r.height,unit=Math.max(.01,Math.min((width-50)/(2*this.camera.extent[0]),(height-52)/(2*this.camera.extent[1])))*this.camera.zoom;
      const anchor=p.anchor||[.5,.5],origin=[width*anchor[0]+this.camera.pan[0],height*anchor[1]+this.camera.pan[1]];this.unit=unit;this.origin=origin;
      const screen=v=>[origin[0]+v[0]*unit,origin[1]-v[1]*unit],out=[],labels=[];
      const allowed=category=>!category||o[category]!==false;
      const line=(a,b,color,width=1,opacity=1,dash=false)=>{const u=screen(a),v=screen(b);out.push(`<line x1="${u[0]}" y1="${u[1]}" x2="${v[0]}" y2="${v[1]}" stroke="${color}" stroke-width="${width}" opacity="${opacity}" ${dash?'stroke-dasharray="5 4"':''}/>`);};
      const label=(text,v,color,offset=[8,-9],priority=1,vector=false)=>{if(o.labels&&text)labels.push({text,v,color,offset,priority,vector});};
      const corners=[[-origin[0]/unit,(origin[1]-height)/unit],[(width-origin[0])/unit,origin[1]/unit]];
      const xlim=[corners[0][0],corners[1][0]],ylim=[corners[0][1],corners[1][1]];
      if(o.grid&&!p.spatial){
        const minimumGridPixels=o.lessonPlot?10:32;
        const step=2**Math.ceil(Math.log2(Math.max(1,minimumGridPixels/unit)));
        for(let x=Math.ceil(xlim[0]/step)*step;x<=xlim[1];x+=step)line([x,ylim[0]],[x,ylim[1]],'#dce3ea',1,.8);
        for(let y=Math.ceil(ylim[0]/step)*step;y<=ylim[1];y+=step)line([xlim[0],y],[xlim[1],y],'#dce3ea',1,.8);
        for(const g of p.grids){
          if(!o.newBasis)continue;const info=M.basisInfo(g.matrix);let lo=[-10,-10],hi=[10,10];
          if(info.ok){const qs=[[xlim[0],ylim[0]],[xlim[0],ylim[1]],[xlim[1],ylim[0]],[xlim[1],ylim[1]]].map(v=>M.apply(info.inverse,v));lo=[0,1].map(i=>Math.min(...qs.map(v=>v[i]))-1);hi=[0,1].map(i=>Math.max(...qs.map(v=>v[i]))+1);}
          const lineLimit=o.lessonPlot?160:36;
          const stride=span=>Math.max(1,2**Math.ceil(Math.log2(span/lineLimit)));
          const spacingX=stride(o.lessonPlot?hi[0]-lo[0]:Math.max(hi[0]-lo[0],hi[1]-lo[1]));
          const spacingY=o.lessonPlot?stride(hi[1]-lo[1]):spacingX;
          const colors=g.colors||[S.colors.first,S.colors.second];
          for(let n=Math.ceil(lo[0]/spacingX)*spacingX;n<=hi[0];n+=spacingX)line(M.apply(g.matrix,[n,lo[1]]),M.apply(g.matrix,[n,hi[1]]),colors[1],1,g.opacity,g.dash);
          for(let n=Math.ceil(lo[1]/spacingY)*spacingY;n<=hi[1];n+=spacingY)line(M.apply(g.matrix,[lo[0],n]),M.apply(g.matrix,[hi[0],n]),colors[0],1,g.opacity,g.dash);
          if(g.axes){line(M.apply(g.matrix,[lo[0],0]),M.apply(g.matrix,[hi[0],0]),colors[0],1.3,.45);line(M.apply(g.matrix,[0,lo[1]]),M.apply(g.matrix,[0,hi[1]]),colors[1],1.3,.45);}
        }
      }
      if(!p.spatial){line([xlim[0],0],[xlim[1],0],'#a6b4c2');line([0,ylim[0]],[0,ylim[1]],'#a6b4c2');}
      for(const item of p.annotations||[])label(item.text,item.value,item.color||'#74879a',item.offset||[5,-12],2);
      if(!p.hideAxisLabels){label(p.kind==='COORDINATE SPACE'?'c₁':'x₁',[xlim[1],0],'#74879a',[-22,-8]);label(p.kind==='COORDINATE SPACE'?'c₂':'x₂',[0,ylim[1]],'#74879a',[6,18]);}
      for(const shape of p.circles){if(!o.circle)continue;const points=Array.from({length:97},(_,i)=>screen(M.add(shape.center||[0,0],M.apply(shape.matrix,[Math.cos(i*Math.PI/48),Math.sin(i*Math.PI/48)]))).join(',')).join(' ');out.push(`<polyline data-shape="circle" points="${points}" fill="none" stroke="${shape.color||'#548aab'}" stroke-width="1.7" opacity="${shape.opacity??.6}" ${shape.dash?'stroke-dasharray="4 4"':''}/>`);}
      for(const shape of p.squares){if(!o.square)continue;const points=[[0,0],[1,0],[1,1],[0,1]].map(v=>screen(M.apply(shape.matrix,v)).join(',')).join(' ');out.push(`<polygon data-shape="square" points="${points}" fill="${shape.color||'#137d73'}" fill-opacity=".07" stroke="${shape.color||'#137d73'}" stroke-width="1.3" opacity="${shape.opacity??.7}"/>`);}
      for(const polygon of p.polygons)if(allowed(polygon.category))out.push(`<polygon points="${polygon.points.map(v=>screen(v).join(',')).join(' ')}" fill="${polygon.color}" opacity="${polygon.opacity}"/>`);
      for(const l of p.lines)if(allowed(l.category))line(l.from,l.to,l.color,l.width||1.5,l.opacity??1,l.dash);
      const arrows=[...(o.originalBasis?[{id:'standard-0',ref:S.world([1,0]),label:'e₁',color:'#71869a',dash:true},{id:'standard-1',ref:S.world([0,1]),label:'e₂',color:'#71869a',dash:true}]:[]),...p.arrows];
      const endpoints={},handles=[];
      for(const point of p.dots||[]){const at=screen(point.value);out.push(`<circle data-point="${escape(point.id)}" cx="${at[0]}" cy="${at[1]}" r="${point.radius||4.5}" fill="${point.color||'#929daa'}"/>`);if(point.drag)handles.push(`<circle data-drag="${escape(point.drag)}" cx="${at[0]}" cy="${at[1]}" r="10" fill="transparent" class="drag-handle"/>`);}
      for(const point of p.dots||[])if(point.select){const at=screen(point.value);handles.push(`<circle data-select="${escape(point.select)}" cx="${at[0]}" cy="${at[1]}" r="9" fill="transparent"/>`);}
      const orderedArrows=o.lessonPlot?[...arrows].sort((a,b)=>(a.opacity??1)-(b.opacity??1)):arrows;
      for(const a of orderedArrows){
        if(!allowed(a.category))continue;
        if(a.ref.space==='coordinates'&&p.kind!=='COORDINATE SPACE')throw new Error('Coordinate components cannot be plotted as physical world vectors.');
        const v=a.ref.space==='coordinates'?a.ref.value:M.toWorld(a.ref),start=a.from||[0,0],tip=screen(v),base=screen(start),angle=Math.atan2(tip[1]-base[1],tip[0]-base[0]),length=M.norm(M.sub(v,start))*unit;
        endpoints[a.id]={world:v,pixel:tip,space:a.ref.space};out.push(`<g data-vector="${escape(a.id)}" data-world="${escape(JSON.stringify(v))}" data-coordinate-space="${a.ref.space}" opacity="${a.opacity??1}">`);
        if(o.lessonPlot&&(a.width||0)>=3&&(a.opacity??1)>.7)line(start,v,'white',a.width+2.5,.9,a.dash);
        line(start,v,a.color,a.width||2.3,1,a.dash);
        if(length>7){const back=[tip[0]-8*Math.cos(angle),tip[1]-8*Math.sin(angle)];out.push(`<polygon points="${tip[0]},${tip[1]} ${back[0]+3.5*Math.sin(angle)},${back[1]-3.5*Math.cos(angle)} ${back[0]-3.5*Math.sin(angle)},${back[1]+3.5*Math.cos(angle)}" fill="${a.color}"/>`);}
        if(!o.lessonPlot||(a.opacity??1)>=.35){
          const priority=['input-x','output-y','coordinate-c','probe-w','probe-Aw'].includes(a.id)?3:a.category==='components'?0:1;
          label(a.label,v,a.color,a.offset||[8,a.id.endsWith('0')?20:-10],priority,true);
        }
        if(a.drag)handles.push(`<circle data-drag="${escape(a.drag)}" cx="${tip[0]}" cy="${tip[1]}" r="12" fill="transparent" class="drag-handle"/><circle cx="${tip[0]}" cy="${tip[1]}" r="4" fill="white" stroke="${a.color}" pointer-events="none"/>`);
        else out.push(`<circle cx="${tip[0]}" cy="${tip[1]}" r="2" fill="${a.color}"/>`);
        out.push('</g>');
      }
      out.push(...handles);label('0',[0,0],'#71869a',[-13,17],2);
      const occupied=[];
      for(const item of labels.sort((a,b)=>b.priority-a.priority)){
        const at=screen(item.v),labelWidth=[...item.text].reduce((n,c)=>n+(c.charCodeAt(0)>255?11:7),0),choices=[item.offset,[10,-12],[10,23],[-labelWidth-10,-12],[-labelWidth-10,23],[8,-30],[8,41],[-labelWidth-8,-30],[-labelWidth-8,41]];
        let chosen;
        for(const [dx,dy] of choices){const x=M.clamp(at[0]+dx,5,Math.max(5,width-labelWidth-5)),y=M.clamp(at[1]+dy,16,height-6),box={x,y,w:labelWidth,h:15};chosen=box;if(!occupied.some(b=>x<b.x+b.w+4&&x+labelWidth+4>b.x&&y-15<b.y+4&&y+4>b.y-b.h))break;}
        occupied.push(chosen);
        if(o.lessonPlot&&item.vector){
          const near=[M.clamp(at[0],chosen.x,chosen.x+chosen.w),chosen.y-5];
          if(Math.hypot(at[0]-near[0],at[1]-near[1])>23)out.push(`<path d="M${at.join(' ')} L${near.join(' ')}" stroke="${item.color}" fill="none" opacity=".5" pointer-events="none"/>`);
        }
        out.push(`<text x="${chosen.x}" y="${chosen.y}" fill="${item.color}" class="plot-label" pointer-events="none">${escape(item.text)}</text>`);
      }
      this.svg.setAttribute('viewBox',`0 0 ${width} ${height}`);this.svg.innerHTML=out.join('');
      this.svg.dataset.endpoints=JSON.stringify(endpoints);this.svg.dataset.basis=JSON.stringify(p.basis);this.svg.dataset.scale=JSON.stringify([unit,unit]);this.svg.dataset.space=p.kind;
    }
  }
  root.LabPlane=PlaneView;
})(window);
