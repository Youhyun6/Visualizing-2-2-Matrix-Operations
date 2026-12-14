(function(root){
  'use strict';const A=root.LabApplications,M=root.LabMath,f=root.TextbookScenes.f;
  const escape=s=>String(s).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
  class ApplicationView{
    constructor(figure,onChange){
      this.onChange=onChange;this.key='';this.imageKey='';
      this.images=document.createElement('div');this.images.id='application-images';this.images.hidden=true;figure.append(this.images);
      this.tools=document.createElement('div');this.tools.id='application-tools';figure.after(this.tools);
      this.links=document.createElement('div');this.links.id='application-links';document.getElementById('book-tagline').after(this.links);
      this.tools.addEventListener('input',e=>{if(e.target.dataset.key)this.onChange(e.target.dataset.key,Number(e.target.value));});
      this.tools.addEventListener('click',e=>{const b=e.target.closest('[data-action]');if(b)this.onChange(b.dataset.action);});
      this.tools.addEventListener('change',e=>{if(e.target.type==='file'&&e.target.files[0])this.onChange('upload',e.target.files[0]);});
      this.links.addEventListener('click',e=>{const b=e.target.closest('[data-review]');if(b)this.onChange('review',b.dataset.review);});
      this.images.addEventListener('click',e=>{
        const canvas=e.target.closest('[data-pixels]');if(!canvas)return;
        const r=canvas.getBoundingClientRect(),[left,top,w,h]=canvas.crop,scale=Math.min(r.width/w,r.height/h);
        const x=(e.clientX-r.left-(r.width-w*scale)/2)/scale,y=(e.clientY-r.top-(r.height-h*scale)/2)/scale;
        if(x>=0&&x<w&&y>=0&&y<h)this.onChange('pixel',[left+Math.floor(x),top+Math.floor(y)]);
      });
    }
    render(enabled,state,frame){
      this.tools.hidden=this.links.hidden=!enabled;this.images.hidden=!enabled||!frame.imagePanel;
      if(!enabled)return;
      const specs=frame.tools||[],key=JSON.stringify([state.tab,frame.step.index,specs.map(s=>[s.type,s.key,s.action,s.max])]);
      if(key!==this.key){this.key=key;this.tools.innerHTML=specs.map(s=>s.type==='range'?`<label>${escape(s.label)} <output data-output="${s.key}"></output><input data-key="${s.key}" aria-label="${escape(s.label)}" type="range" min="${s.min}" max="${s.max}" step="${s.step}"></label>`:s.type==='upload'?'<label class="image-upload">이미지 업로드<input type="file" accept="image/png,image/jpeg,image/webp,image/bmp" aria-label="이미지 업로드"></label>':`<button data-action="${s.action}">${escape(s.label)}</button>`).join('');}
      this.tools.hidden=specs.length===0;
      specs.filter(s=>s.type==='range').forEach(s=>{const input=this.tools.querySelector(`[data-key="${s.key}"]`);input.value=s.value;this.tools.querySelector(`[data-output="${s.key}"]`).textContent=f(s.value);});
      this.links.innerHTML='연결 개념: '+(frame.related||[]).map(([key,name])=>`<button data-review="${key}">${name}</button>`).join(' · ');
      if(frame.imagePanel)this.renderImage(state,frame.imagePanel);
    }
    renderImage(state,panel){
      const d=state.decomposition,cache=A.imageRanks(d),{stage,k}=panel,key=JSON.stringify([state.imageVersion,stage,k,state.zoom,state.selectedPixel]);
      if(key===this.imageKey)return;this.imageKey=key;this.images.replaceChildren();
      const row=document.createElement('div');row.className='application-image-row';this.images.append(row);
      const show=(title,data,signed=false,limit=1,pixels=false)=>{
        const fig=document.createElement('figure'),caption=document.createElement('figcaption'),canvas=document.createElement('canvas');caption.textContent=title;fig.append(caption,canvas);row.append(fig);
        let x0=0,y0=0,w=data[0].length,h=data.length;
        if(pixels){w=Math.max(1,Math.floor(w/state.zoom));h=Math.max(1,Math.floor(h/state.zoom));x0=M.clamp(state.selectedPixel[0]-Math.floor(w/2),0,data[0].length-w);y0=M.clamp(state.selectedPixel[1]-Math.floor(h/2),0,data.length-h);canvas.dataset.pixels='true';canvas.crop=[x0,y0,w,h];}
        canvas.width=w;canvas.height=h;canvas.setAttribute('role','img');canvas.setAttribute('aria-label',title);const ctx=canvas.getContext('2d'),image=ctx.createImageData(w,h);
        for(let y=0;y<h;y++)for(let x=0;x<w;x++){const value=data[y+y0][x+x0],index=(y*w+x)*4,color=signed?(value>=0?[50,118,232]:[0,155,139]).map(c=>255+(c-255)*Math.min(1,Math.abs(value)/Math.max(limit,1e-15))):[0,0,0].map(()=>M.clamp(value,0,255));image.data.set([...color,255],index);}
        ctx.putImageData(image,0,0);
      };
      if(stage===2){const terms=cache.terms.slice(0,3),limit=Math.max(1,...terms.flat(2).map(Math.abs));terms.forEach((term,i)=>show(`σ${i+1}u${i+1}v${i+1}ᵀ`,term,true,limit));}
      else{show('원본',d.original,false,1,stage===0);if(stage>=3)show(`근사 · rank ${k}`,cache.matrices[k]);}
      const detail=document.createElement('div');detail.className='application-image-detail';this.images.append(detail);
      if(stage===0){const [x,y]=state.selectedPixel,x0=M.clamp(x-1,0,Math.max(0,d.original[0].length-3)),y0=M.clamp(y-1,0,Math.max(0,d.original.length-3));const patch=d.original.slice(y0,y0+3).map(row=>row.slice(x0,x0+3).map(Math.round));detail.innerHTML=`<span>선택 영역 (행 ${y0+1}, 열 ${x0+1})</span>${root.ApplicationLessons.matrix(patch)}`;}
      else{const max=d.values[0]||1;detail.innerHTML=`<svg class="singular-bars" role="img" aria-label="내림차순 특이값, 사용한 성분은 파란색" viewBox="0 0 ${d.values.length*8} 42">${d.values.map((v,j)=>`<rect x="${j*8}" y="${40-v/max*38}" width="6" height="${Math.max(.4,v/max*38)}" fill="${j<(stage>=3?k:stage===2?3:0)?'#3276e8':'#8d9aa7'}"><title>σ${j+1} = ${f(v)}</title></rect>`).join('')}</svg>`;}
      const credit=document.createElement('small');credit.className='image-credit';credit.textContent=state.credit;this.images.append(credit);
    }
  }
  root.ApplicationView=ApplicationView;
})(window);
