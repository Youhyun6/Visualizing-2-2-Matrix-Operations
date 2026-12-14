(function(root){
  'use strict';
  class Timeline{
    constructor(onChange,{stepInReducedMotion=true,stepHoldMs=0}={}){
      this.onChange=onChange;
      this.stepInReducedMotion=stepInReducedMotion;
      this.stepHoldMs=stepHoldMs;
      this.progress=0;
      this.count=1;
      this.speed=1;
      this.playing=false;
      this.frame=0;
      this.time=0;
      this.limit=1;
      this.hold=null;
    }
    configure(count){this.pause(false);this.count=count;this.limit=count;this.progress=0;this.hold=null;}
    pause(notify=true){cancelAnimationFrame(this.frame);this.playing=false;this.time=0;if(notify)this.onChange();}
    seek(p){this.pause(false);this.progress=Math.max(0,Math.min(this.count,p));this.hold=null;this.onChange();}
    previous(){this.seek(Math.max(0,Math.ceil(this.progress-1e-9)-1));}
    next(){this.seek(Math.min(this.count,Math.floor(this.progress+1e-9)+1));}
    playStep(index){this.pause(false);this.hold=null;this.progress=Math.max(0,index-1);this.start(Math.min(index,this.count));}
    toggle(){
      if(this.playing){this.pause();return;}
      if(this.progress>=this.count){this.progress=0;this.hold=null;}
      this.start(this.count);
    }
    advance(dt){
      if(this.hold?.at===this.progress&&dt<this.hold.remaining){
        this.hold.remaining-=dt;
        return;
      }
      if(this.hold?.at===this.progress)dt-=this.hold.remaining;
      this.hold=null;
      const boundary=this.stepHoldMs?Math.min(this.limit,Math.floor(this.progress)+1):this.limit;
      this.progress=Math.min(boundary,this.progress+dt*this.speed/1800);
      if(this.progress>=this.limit)this.pause(false);
      else if(this.progress===boundary)this.hold={at:boundary,remaining:this.stepHoldMs};
      this.onChange();
    }
    start(limit){
      this.limit=limit;
      if(this.stepInReducedMotion&&matchMedia('(prefers-reduced-motion: reduce)').matches){
        this.seek(Math.min(limit,Math.floor(this.progress+1e-9)+1));
        return;
      }
      this.playing=true;
      this.time=0;
      this.onChange();
      const tick=time=>{
        if(!this.playing)return;
        const dt=this.time?Math.min(80,time-this.time):0;
        this.time=time;
        if(dt>0)this.advance(dt);
        if(this.playing)this.frame=requestAnimationFrame(tick);
      };
      this.frame=requestAnimationFrame(tick);
    }
  }
  root.LabTimeline=Timeline;
})(window);
