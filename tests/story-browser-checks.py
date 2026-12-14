import json,time
from browser import Browser
from run_browser_tests import ROOT,QA,chrome_path
b=Browser(chrome_path(),QA/'story-profile')
try:
    b.open((ROOT/'index.html').as_uri())
    ev=b.evaluate
    assert ev('document.querySelectorAll("#book-nav [data-mode]").length') == 5
    assert ev('typeof ApplicationLessons') == 'undefined'
    assert ev('!document.querySelector("#book-tagline")')
    def click(s):ev(f'document.querySelector({json.dumps(s)}).click()')
    def seek(p):ev(f'document.getElementById("book-progress").value={p};document.getElementById("book-progress").dispatchEvent(new Event("input"))')
    for w,h in [(1366,768),(1024,600),(390,844),(375,667)]:
        b.viewport(w,h,w<700)
        for mode in ['basis','multiply','eigen','svd','qr']:
            click(f'[data-mode={mode}]')
            assert ev('''(()=>{
                const node=document.querySelector("#book-goal").firstChild, lines=new Map(), range=new Range();
                let start=0;
                for(const word of node.textContent.split(" ")){
                    range.setStart(node,start);
                    range.setEnd(node,start+word.length);
                    const y=range.getBoundingClientRect().top;
                    lines.set(y,(lines.get(y)||0)+1);
                    start+=word.length+1;
                }
                return lines.size===1||[...lines.values()].at(-1)>1;
            })()'''), (mode,w,h)
            count=ev('TextbookScenes.configs[LinearAlgebraTextbook.snapshot().mode].steps.length-1')
            for step in range(count+1):
                seek(step/count*1000);time.sleep(.06)
                state=ev('LinearAlgebraTextbook.snapshot()')
                assert all(state['frame']['checks']),(mode,step)
                assert ev('!document.querySelector(".lab-plane [data-drag]")'), (mode,step)
                metrics=ev('({scroll:document.documentElement.scrollHeight,width:document.documentElement.scrollWidth,play:document.getElementById("book-play").getBoundingClientRect().bottom,plot:document.getElementById("book-figure").getBoundingClientRect().height})')
                assert metrics['scroll']<=h and metrics['width']<=w,(mode,step,w,h,metrics)
                assert metrics['play']<=h and metrics['plot']>65,(mode,step,w,h,metrics)
                if w == 1366:
                    assert ev('''[...document.querySelectorAll(".lab-plane")].every(svg=>{
                        const unit=JSON.parse(svg.dataset.scale)[0];
                        const lines=[...svg.querySelectorAll('line[stroke="#dce3ea"]')].filter(l=>l.getAttribute("x1")===l.getAttribute("x2"));
                        return lines.length>=2 && Math.abs((+lines[1].getAttribute("x1"))-(+lines[0].getAttribute("x1"))-unit)<1e-6;
                    })'''), (mode,step)
            b.screenshot(QA/f'story-{mode}-{w}.png')
    print('PASS all stages, controls and four viewport sizes',flush=True)
    result=ev('''(()=>{const T=TextbookScenes,M=LabMath;let count=0;const check=(ok,msg)=>{if(!ok)throw Error(msg)};
    for(const key of ['basis','multiply','eigen','svd','qr']){
      const examples=[T.configs[key].example,...[[2,1,0,1],[-2,0,0,1],[1,2,2,4],[0,0,0,0],[0,-1,1,0],[0,1,0,2]].map(A=>({A,x:[1.3,-.7]}))];
      for(const s of examples){if(key==='basis'&&!M.basisInfo(s.A).ok)continue;
        const end=T.configs[key].steps.length-1;
        for(let j=0;j<=end*10;j++){const p=j/10,f=T.build[key](s,p);check(f.checks.every(Boolean),key+' checks');
          if(key==='basis')check(M.close(f.world,s.x),'basis moved x');
          if(key==='eigen'&&!f.unavailable&&p>=1&&p<=2)check(M.close(f.world,s.x),'input basis moved x');
          if(key==='eigen'&&!f.unavailable&&p>=3)check(M.close(f.world,M.apply(s.A,s.x)),'output basis moved Ax');
          if(p===end&&['svd','qr'].includes(key))check(M.close(f.world,M.apply(s.A,s.x)),'final Ax');count++;
        }
      }
    }return count})()''')
    print('PASS',result,'mathematical frames including singular/reflection/complex cases',flush=True)
    for mode in ['basis','multiply','eigen','svd','qr']:
        click(f'[data-mode={mode}]');seek(0);click('#book-play');time.sleep(.22)
        assert ev('LinearAlgebraTextbook.snapshot().playing')
        click('#book-play')
        paused=ev('LinearAlgebraTextbook.snapshot()')
        assert not paused['playing'] and 0 < paused['progress'] < 1
        time.sleep(.12)
        assert ev('LinearAlgebraTextbook.snapshot().progress') == paused['progress']
        click('#book-play');time.sleep(.12)
        assert ev('LinearAlgebraTextbook.snapshot().progress') > paused['progress']
        click('#book-play')
        click('#book-next');click('#book-prev');assert ev('LinearAlgebraTextbook.snapshot().progress')==0
        ev('document.querySelector("#matrix-inputs input").value=3;document.querySelector("#matrix-inputs input").dispatchEvent(new Event("input",{bubbles:true}))')
        click('#matrix-name');assert all(ev('LinearAlgebraTextbook.snapshot().frame.checks'))
    b.viewport(1366,768)
    click('[data-mode=basis]');seek(1000)
    x,y=ev('''(()=>{
        const point=document.querySelector('[data-vector="a-0"] circle').getBoundingClientRect();
        return [point.x+point.width/2,point.y+point.height/2];
    })()''')
    before=ev('[LinearAlgebraTextbook.snapshot().state.A,document.querySelector(".lab-plane").dataset.endpoints]')
    for kind,dx,dy,buttons in [('mousePressed',0,0,1),('mouseMoved',28,15,1),('mouseReleased',28,15,0)]:
        b.call('Input.dispatchMouseEvent',dict(type=kind,x=x+dx,y=y+dy,button='left',buttons=buttons,clickCount=1))
    assert before==ev('[LinearAlgebraTextbook.snapshot().state.A,document.querySelector(".lab-plane").dataset.endpoints]')
    b.viewport(375,667,True)
    click('[data-mode=basis]')
    assert ev('''(()=>{
        const field=document.querySelector('#matrix-inputs input');
        field.value='-4.58736';
        field.dispatchEvent(new Event('input',{bubbles:true}));
        const style=getComputedStyle(field),context=document.createElement('canvas').getContext('2d');
        context.font=style.fontSize+' '+style.fontFamily;
        const width=field.clientWidth-parseFloat(style.paddingLeft)-parseFloat(style.paddingRight);
        return context.measureText(field.value).width<=width && LinearAlgebraTextbook.snapshot().state.A[0]===-4.58736;
    })()''')
    b.call('Emulation.setEmulatedMedia', {'features':[{'name':'prefers-reduced-motion','value':'reduce'}]})
    seek(0);click('#book-play');time.sleep(.22)
    assert ev('document.querySelector("#book-play").textContent')=='일시정지'
    click('#book-play')
    progress=ev('LinearAlgebraTextbook.snapshot().progress')
    assert 0<progress<1
    assert ev('document.querySelector("#book-play").textContent')=='이어서 재생'
    time.sleep(.12)
    assert ev('LinearAlgebraTextbook.snapshot().progress')==progress
    click('#book-play');time.sleep(.12)
    assert ev('LinearAlgebraTextbook.snapshot().progress')>progress
    click('[data-mode=basis]');seek(320);click('#book-play')
    progress=lambda:ev('LinearAlgebraTextbook.snapshot().progress')
    deadline=time.monotonic()+2
    while progress()<1 and time.monotonic()<deadline:
        time.sleep(.02)
    assert progress()==1 and ev('LinearAlgebraTextbook.snapshot().playing')
    assert ev('document.querySelector("#book-steps [aria-pressed=true]").dataset.step')=='1'
    time.sleep(.15)
    assert progress()==1
    click('#book-play')
    time.sleep(.66)
    assert progress()==1 and not ev('LinearAlgebraTextbook.snapshot().playing')
    click('#book-play')
    time.sleep(.12)
    assert progress()==1
    deadline=time.monotonic()+2
    while progress()==1 and time.monotonic()<deadline:
        time.sleep(.02)
    assert progress()>1
    assert not b.errors,b.errors
    print('PASS edits, playback, pause, stage holds, navigation and no browser errors')
finally:b.close()
