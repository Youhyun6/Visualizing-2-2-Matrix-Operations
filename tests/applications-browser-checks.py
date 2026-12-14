import json
import math
import time

from browser import Browser
from run_browser_tests import ROOT, QA, chrome_path


def close(actual, expected):
    return all(math.isclose(x, y, abs_tol=1e-8) for x, y in zip(actual, expected, strict=True))


b = Browser(chrome_path(), QA / 'applications-profile')
try:
    ev = b.evaluate
    snapshot = 'LinearAlgebraTextbook.snapshot()'

    def click(selector):
        ev(f'document.querySelector({json.dumps(selector)}).click()')

    def step(index):
        click(f'#book-steps [data-step="{index}"]')

    def change(selector, value):
        ev(f'{{const el=document.querySelector({json.dumps(selector)});el.value={value};el.dispatchEvent(new Event("input",{{bubbles:true}}));}}')

    def drag(selector, dx, dy):
        x, y = ev(f'(()=>{{const r=document.querySelector({json.dumps(selector)}).getBoundingClientRect();return [r.x+r.width/2,r.y+r.height/2]}})()')
        for kind, a, c, buttons in [('mousePressed', x, y, 1), ('mouseMoved', x+dx, y+dy, 1), ('mouseReleased', x+dx, y+dy, 0)]:
            b.call('Input.dispatchMouseEvent', dict(type=kind, x=a, y=c, button='left', buttons=buttons, clickCount=1))

    def wait_for(expression):
        deadline = time.monotonic() + 10
        while not ev(expression):
            assert time.monotonic() < deadline, expression
            time.sleep(.05)

    b.call("Page.navigate", {"url": (ROOT / "applications.html").as_uri()})
    wait_for("typeof LinearAlgebraTextbook !== 'undefined' && "+snapshot+".mode === 'applications'")
    assert ev('[...document.querySelectorAll("[data-app]")].filter(e=>e.tagName==="BUTTON").map(b=>b.dataset.app)') == ['pca', 'compression', 'least', 'pseudo']
    for w, h in [(1366, 768), (1024, 600), (390, 844), (375, 667)]:
        b.viewport(w, h, w < 700)
        for tab, count in [('pca', 7), ('compression', 5), ('least', 7), ('pseudo', 7)]:
            click(f'button[data-app={tab}]')
            assert ev(snapshot+'.progress') == 0
            if tab == 'compression':
                wait_for('!!document.querySelector("#application-images canvas")')
            for index in range(count):
                step(index)
                assert ev(snapshot+f'.frame.step.index === {index}')
                assert ev(snapshot+'.frame.checks.every(Boolean)')
                scroll, width, plot, play = ev('[document.documentElement.scrollHeight,document.documentElement.scrollWidth,document.querySelector("#book-figure").offsetHeight,document.querySelector("#book-play").getBoundingClientRect().bottom]')
                assert (scroll <= h and width <= w and plot > 90 and play <= h), (w, h, tab, index, scroll, width, plot, play)
            if w == 1366:
                b.screenshot(QA / f'app-{tab}.png')
            step(0)
            click('#book-play')
            wait_for(snapshot+'.progress > 0')
            click('#book-play')
            assert not ev(snapshot+'.playing')
            click('#book-reset')
            assert ev(snapshot+'.progress') == 0
    print('PASS all 26 steps and playback at four viewport sizes', flush=True)

    b.viewport(1366, 768)
    click('button[data-app=pca]')
    old = ev(snapshot+'.frame.data.mean')
    drag('[data-drag="point-0"]', 18, -28)
    assert not close(ev(snapshot+'.frame.data.mean'), old)
    step(2)
    change('[data-key=angle]', 70)
    click('[data-action=pca-optimum]')
    wait_for(f'Math.abs({snapshot}.frame.data.variance-{snapshot}.frame.data.values[0]) < 1e-7')
    step(4)
    dots = ev(snapshot+'.frame.planes[0].dots.map(d=>d.value)')
    drag('[data-select="select-point-4"]', 0, 0)
    assert ev(snapshot+'.state.selected') == 4
    assert ev(snapshot+'.frame.planes[0].dots.map(d=>d.value)') == dots
    click('button[data-app=least]')
    change('[data-key=intercept]', 1)
    step(3)
    before = ev(snapshot+'.frame.planes[0]')
    drag('svg.lab-plane', 65, 30)
    after = ev(snapshot+'.frame.planes[0]')
    assert before['world3D'] == after['world3D'] and before['arrows'] != after['arrows']
    step(6)
    data = ev(snapshot+'.frame.data')
    assert close(data['beta'], [1.5, 1/3]) and math.isclose(data['sse'], 1/6)
    click('[data-action=least-optimum]')
    assert math.isclose(ev(snapshot+'.frame.data.candidateSSE'), 1/6)
    click('button[data-app=pseudo]')
    step(2)
    old = ev(snapshot+'.frame.data.image')
    drag('[data-drag=probe]', 23, -17)
    assert not close(ev(snapshot+'.frame.data.image'), old)
    step(4)
    for i, expected in enumerate([[2, 0], [0, 1], [1, .5], [.4, .8]]):
        click(f'[data-action="solution-{i}"]')
        data = ev(snapshot+'.frame.data')
        assert close(data['probe'], expected) and close(data['image'], [2, 1])
    step(6)
    assert close(ev(snapshot+'.frame.data.current'), [.4, .8])
    print('PASS PCA drag/selection, rotating 3D space, regression and pseudoinverse', flush=True)

    click('button[data-app=compression]')
    b.call('DOM.enable')
    root = b.call('DOM.getDocument')['root']['nodeId']
    node = b.call('DOM.querySelector', {'nodeId': root, 'selector': 'input[type=file]'})['nodeId']
    b.call('DOM.setFileInputFiles', {'nodeId': node, 'files': [str(ROOT / 'assets/camera.png')]})
    wait_for(snapshot+'.state.decomposition.original.length === 64')
    change('[data-key=zoom]', 3)
    assert ev('document.querySelector("[data-pixels]").width') == 21
    step(4)
    change('[data-key=rank]', 64)
    data = ev(snapshot+'.frame.data')
    assert data['ratio'] > 1 and data['error'] < 1e-8 and data['energy'] > .99999999, data
    ev('''(async()=>{
      const A=LabApplications, L=ApplicationLessons, M=LabMath;
      const check=(ok,label)=>{if(!ok)throw new Error(label)};
      const frame=(tab,props,t)=>L.build({...L.fresh(tab),...props,tab},t);
      for(const points of [
        [[2,2],[2,2],[2,2]], [[-1,0],[1,0],[0,-1],[0,1]],
        [[-1,0],[1,0],[0,-1.00000001],[0,1.00000001]]
      ])for(let j=0;j<=60;j++){
        const f=frame('pca',{points},j/10);
        check(f.checks.every(Boolean)&&f.data.values[0]>=f.data.values[1],'PCA covariance');
      }
      const regression=A.regression([[2,2],[2,3],[2,5]],0,0);
      check(!regression.full&&Math.abs(A.dotN(regression.a1,regression.residual))<1e-8,'rank-one regression');
      const d=A.regression([[1,2],[2,3],[3,5]],0,0);
      check(Math.abs(A.dotN(d.q1,d.q2))<1e-10&&d.a2.every((x,i)=>Math.abs(x-d.q1[i]*d.R[1]-d.q2[i]*d.R[3])<1e-10),'reduced QR');
      for(const a of [[0,0,0,0],[2,3,4,5],[0,2,0,4],[1,0,0,1e-14]]){
        for(let j=0;j<=60;j++)check(frame('pseudo',{A:a,solutionT:2,freeSolution:[2,3]},j/10).checks.every(Boolean),'pseudoinverse residual');
      }
      for(const pixels of [[[0,0],[0,0]],[[1,4,7]],[[1,4,7,2],[3,1,6,8]],[[1,3],[4,1],[7,6],[2,8]]]){
        const svd=await A.imageSVDAsync(pixels), ranks=A.imageRanks(svd), last=ranks.matrices.at(-1);
        check(pixels.every((row,i)=>row.every((x,j)=>Math.abs(last[i][j]-x)<1e-8)),'rectangular reconstruction');
        check(svd.values.every((x,i)=>!i||svd.values[i-1]>=x),'singular value ordering');
      }
    })()''')
    click('[data-review=svd]')
    wait_for("location.hash === '#svd' && typeof LinearAlgebraTextbook !== 'undefined' && "+snapshot+".mode === 'svd'")
    assert not b.errors, b.errors
    print('PASS local upload, reconstruction, concept links and degenerate cases', flush=True)
finally:
    b.close()
