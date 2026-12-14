(function(root){
  'use strict';const M=root.LabMath,A=root.LabApplications;
  class ApplicationController{
    constructor(states,{refresh,navigate,seek,error}){Object.assign(this,{states,refresh,navigate,seek,error});this.animation=0;this.job=0;this.defaultPromise=null;}
    cancel(){cancelAnimationFrame(this.animation);this.animation=0;}
    async defaultImage(){
      const job=++this.job,state=this.states.compression;
      this.defaultPromise ||= A.imageSVDAsync(root.DefaultImage);
      const decomposition=await this.defaultPromise;
      if(job!==this.job||state!==this.states.compression)return;
      Object.assign(state,{decomposition,imageVersion:job});this.refresh();
    }
    async upload(file){
      const job=++this.job;
      try{
        const bitmap=await createImageBitmap(file),ratio=Math.min(1,64/Math.max(bitmap.width,bitmap.height));
        const canvas=document.createElement('canvas');canvas.width=Math.max(1,Math.round(bitmap.width*ratio));canvas.height=Math.max(1,Math.round(bitmap.height*ratio));
        const ctx=canvas.getContext('2d');ctx.fillStyle='white';ctx.fillRect(0,0,canvas.width,canvas.height);ctx.drawImage(bitmap,0,0,canvas.width,canvas.height);bitmap.close();
        const pixels=ctx.getImageData(0,0,canvas.width,canvas.height).data,data=Array.from({length:canvas.height},(_,y)=>Array.from({length:canvas.width},(_,x)=>{const i=(y*canvas.width+x)*4;return .2126*pixels[i]+.7152*pixels[i+1]+.0722*pixels[i+2];}));
        const decomposition=await A.imageSVDAsync(data);if(job!==this.job)return;
        Object.assign(this.states.compression,{decomposition,rank:Math.min(4,decomposition.values.length),zoom:1,selectedPixel:[Math.floor(canvas.width/2),Math.floor(canvas.height/2)],imageVersion:job,credit:`내 이미지 · ${file.name} · ${canvas.width}×${canvas.height} 픽셀`});this.seek(0,'compression');this.refresh();
      }catch(e){if(job===this.job)this.error('이미지를 열 수 없습니다. PNG, JPEG, WebP 또는 BMP 파일을 선택해 주세요.');}
    }
    action(tab,key,value){
      this.cancel();const s=this.states[tab];
      if(key==='review'){this.navigate(value);return;}
      if(key==='upload'){this.upload(value);return;}
      if(key.startsWith('substep-')){this.seek(Number(key.slice(8)));return;}
      if(key==='pixel')s.selectedPixel=value;
      else if(key==='angle')s.angle=value*Math.PI/180;
      else if(key==='horizontal')s.angle=0;
      else if(key==='vertical')s.angle=Math.PI/2;
      else if(key==='pca-original')s.reduction=0;
      else if(key==='pca-reduced')s.reduction=1;
      else if(key==='least-optimum'){const d=A.regression(s.points,s.slope,s.intercept);[s.slope,s.intercept]=d.beta;}
      else if(key==='pca-optimum'){
        const v=M.col(A.pca(s.points).basis,0),start=s.angle;let delta=Math.atan2(v[1],v[0])-start;
        while(delta>Math.PI/2)delta-=Math.PI;while(delta< -Math.PI/2)delta+=Math.PI;
        if(matchMedia('(prefers-reduced-motion: reduce)').matches){s.angle=start+delta;this.refresh();return;}
        const begin=performance.now(),tick=now=>{const t=Math.min(1,(now-begin)/900),angle=start+delta*(t*t*(3-2*t));s.angle=Math.atan2(Math.sin(angle),Math.cos(angle));this.refresh();if(t<1)this.animation=requestAnimationFrame(tick);};this.animation=requestAnimationFrame(tick);return;
      }else if(key.startsWith('solution-')){
        const d=A.pseudoinverse(s.A),x=M.apply(d.matrix,s.x),v=M.col(M.transpose(d.svd.Vt),d.rank===0?0:1),which=Number(key.slice(9)),first=Math.abs(v[1])>1e-12?-x[1]/v[1]:0,second=Math.abs(v[0])>1e-12?-x[0]/v[0]:0;
        s.solutionT=[first,second,(first+second)/2,0][which];
      }else if(['slope','intercept','reduction','rank','zoom','solutionT'].includes(key))s[key]=value;
      this.refresh();
    }
  }
  root.ApplicationController=ApplicationController;
})(window);
