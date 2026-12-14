"""Native pointer, playback, responsive and screenshot checks for the new lab."""
import time
from browser import Browser
from run_browser_tests import ROOT, QA, chrome_path

browser = Browser(chrome_path(), QA / 'lab-interactive-profile')
try:
    browser.viewport(1550, 1200)
    browser.open((ROOT / 'index.html').as_uri())
    ev = browser.evaluate
    def click(selector):
        import json
        ev(f'document.querySelector({json.dumps(selector)}).click()')
    def seek(value):
        ev(f'document.getElementById("lab-progress").value={value};document.getElementById("lab-progress").dispatchEvent(new Event("input",{{bubbles:true}}))')
    def original_tip():
        return ev('JSON.parse(document.querySelector("[data-plane=original] svg").dataset.endpoints)["input-x"].pixel')
    def native_drag(selector, dx, dy):
        import json
        location=ev(f'(() => {{const r=document.querySelector({json.dumps(selector)}).getBoundingClientRect();return {{x:r.x+r.width/2,y:r.y+r.height/2}};}})()')
        browser.call('Input.dispatchMouseEvent', {'type':'mousePressed', **location,'button':'left','clickCount':1})
        for fraction in (.4,.7,1):
            browser.call('Input.dispatchMouseEvent', {'type':'mouseMoved','x':location['x']+dx*fraction,'y':location['y']+dy*fraction,'button':'left','buttons':1})
        browser.call('Input.dispatchMouseEvent', {'type':'mouseReleased','x':location['x']+dx,'y':location['y']+dy,'button':'left','clickCount':1})
    seek(1000)
    fixed=original_tip()
    unit=ev('JSON.parse(document.querySelector("[data-plane=original] svg").dataset.scale)[0]')
    native_drag('[data-drag="basis-0"]',unit,-unit*.5)
    basis=ev('LinearAlgebraLab.snapshot().state.basis')
    assert abs(basis[0]-2)<1e-6 and abs(basis[2]-1.5)<1e-6, f'Native basis drag failed: {basis}'
    assert original_tip()==fixed, 'Dragging basis moved physical x'
    browser.screenshot(QA / 'lab-basis.png')
    print('PASS native basis drag preserves the exact physical x pixel')
    # Zoom and pan modify only the camera, preserving equal axis scale.
    click('[data-plane=original] [data-camera=in]')
    scale=ev('JSON.parse(document.querySelector("[data-plane=original] svg").dataset.scale)')
    assert scale[0]==scale[1] and scale[0]>unit
    click('#lab-fit')
    before_pan=original_tip()
    area=ev('(() => {const r=document.querySelector("[data-plane=original] svg").getBoundingClientRect();return {x:r.x+24,y:r.y+24}})()')
    browser.call('Input.dispatchMouseEvent', {'type':'mousePressed',**area,'button':'left','clickCount':1})
    browser.call('Input.dispatchMouseEvent', {'type':'mouseMoved','x':area['x']+20,'y':area['y']+12,'button':'left','buttons':1})
    browser.call('Input.dispatchMouseEvent', {'type':'mouseReleased','x':area['x']+20,'y':area['y']+12,'button':'left','clickCount':1})
    after_pan=original_tip()
    assert abs(after_pan[0]-before_pan[0]-20)<1e-8 and abs(after_pan[1]-before_pan[1]-12)<1e-8,'native camera pan'
    click('#lab-fit')
    for mode in ('multiply','eigen','svd','qr'):
        click(f'[data-mode={mode}]');click('#lab-default-example')
        if mode=='svd':
            fixed=original_tip()
            unit=ev('JSON.parse(document.querySelector("[data-plane=original] svg").dataset.scale)[0]')
            native_drag('[data-drag=probe]',-unit, -unit)
            probe=ev('LinearAlgebraLab.snapshot().state.probe')
            assert abs(probe[0])<1e-6 and abs(probe[1]-1)<1e-6, f'Unit probe drag: {probe}'
            assert original_tip()==fixed,'Discovery moved input x'
            browser.screenshot(QA / 'lab-svd-discovery.png')
        ev('document.getElementById("lab-speed").value="2";document.getElementById("lab-speed").dispatchEvent(new Event("change"))')
        fixed=original_tip();click('#lab-play')
        deadline=time.monotonic()+15
        while ev('LinearAlgebraLab.snapshot().playing'):
            if time.monotonic()>deadline:
                raise AssertionError(f'{mode} playback timed out')
            if mode in ('eigen','svd'):
                assert original_tip()==fixed,f'{mode} passive read moved actual x'
            time.sleep(.1)
        result=ev('LinearAlgebraLab.snapshot()')
        assert all(check['ok'] for check in result['frame']['checks']), f'{mode} final invariants'
        assert ev('Number(document.getElementById("lab-progress").value)')==1000,f'{mode} ended early'
        browser.screenshot(QA / f'lab-{mode}.png')
        if mode=='eigen':
            assert result['frame']['detail']['result']==[10,8]
            click('#lab-prev');click('#lab-play-step')
            deadline=time.monotonic()+5
            while ev('LinearAlgebraLab.snapshot().playing'):
                assert time.monotonic()<deadline
                time.sleep(.1)
            assert abs(ev('LinearAlgebraLab.snapshot().progress')-2)<1e-8,'single-stage replay overshot'
        print(f'PASS native {mode} playback and reconstruction')
    for option in ('grid','originalBasis','newBasis','components','circle','square','labels','eigen','singular'):
        click(f'[data-option={option}]')
    assert ev('document.querySelectorAll(".lab-plane text").length')==0,'label toggle'
    assert ev('document.querySelectorAll("[data-shape=circle]").length')==0,'circle toggle'
    assert ev('document.querySelectorAll("[data-vector=standard-0]").length')==0,'original basis toggle'
    assert ev('document.querySelectorAll("[data-vector=component-1]").length')==0,'component toggle'
    assert ev('document.querySelectorAll("[data-shape=square]").length')>0,'square toggle'
    assert ev('document.querySelectorAll("[data-vector=reference-eigen-0]").length')>0,'eigen overlay'
    print('PASS all shared display controls')
    for option in ('grid','originalBasis','newBasis','components','circle','square','labels','eigen','singular'):
        click(f'[data-option={option}]')
    browser.viewport(390, 1100, True)
    for mode in ('basis','multiply','eigen','svd','qr'):
        click(f'[data-mode={mode}]');click('#lab-default-example');seek(1000)
        assert ev('document.documentElement.scrollWidth<=innerWidth'),f'{mode} mobile overflow'
        assert ev('[...document.querySelectorAll(".lab-plane")].every(e=>{const s=JSON.parse(e.dataset.scale);return s[0]===s[1]})'),'equal mobile scale'
    ev('document.querySelector(".plot-workspace").scrollIntoView({block:"start"})')
    browser.screenshot(QA / 'lab-mobile.png')
    browser.call('Emulation.setEmulatedMedia', {'features':[{'name':'prefers-reduced-motion','value':'reduce'}]})
    click('#lab-reset');click('#lab-play')
    assert ev('LinearAlgebraLab.snapshot().progress')==1 and not ev('LinearAlgebraLab.snapshot().playing'),'reduced motion checkpoint'
    assert not browser.errors,f'Browser exceptions: {browser.errors}'
    print('PASS five mobile modes, reduced motion, and no browser exceptions')
finally:
    browser.close()
