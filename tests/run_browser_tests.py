"""Run the dependency-free checks in installed Chrome; optionally capture the app.

Usage: python tests/run_browser_tests.py [--screenshots]
Temporary browser profiles and reports stay in the ignored .qa directory.
"""
import argparse
import html
import os
from pathlib import Path
import re
import shutil
import subprocess
import time

ROOT = Path(__file__).resolve().parents[1]
QA = ROOT / '.qa'
QA.mkdir(exist_ok=True)

def chrome_path():
    candidates = [os.environ.get('CHROME_BIN'), shutil.which('google-chrome'), shutil.which('chromium'),
                  r'C:\Program Files\Google\Chrome\Application\chrome.exe',
                  r'C:\Program Files (x86)\Microsoft\Edge\Application\msedge.exe']
    for candidate in candidates:
        if candidate and Path(candidate).is_file():
            return candidate
    raise SystemExit('Set CHROME_BIN to an installed Chrome/Chromium/Edge executable.')

def run_browser(name, args, url):
    command = [chrome_path(), '--headless=new', '--disable-gpu', '--no-first-run',
               '--no-default-browser-check', '--disable-background-networking', '--disable-extensions',
               f'--user-data-dir={QA / (name + "-profile")}', *args, url]
    result = subprocess.run(command, stdout=subprocess.PIPE, stderr=subprocess.PIPE, timeout=45,
                            creationflags=getattr(subprocess, 'CREATE_NO_WINDOW', 0))
    (QA / f'{name}.stderr.log').write_bytes(result.stderr)
    if result.returncode:
        raise SystemExit(f'Browser exited with {result.returncode}; see .qa/{name}.stderr.log')
    return result.stdout.decode('utf-8', errors='replace')

def main():
    parser = argparse.ArgumentParser()
    parser.add_argument('--screenshots', action='store_true')
    args = parser.parse_args()
    document = run_browser('tests', ['--allow-file-access-from-files', '--dump-dom',
                                    '--virtual-time-budget=10000', '--window-size=1440,1100'],
                           (ROOT / 'tests' / 'index.html').as_uri())
    (QA / 'test-report.html').write_text(document, encoding='utf-8')
    match = re.search(r'<pre id="results">(.*?)</pre>', document, re.S)
    summary = html.unescape(match.group(1)) if match else 'No test report received.'
    print(summary)
    if 'data-test-status="passed"' not in document:
        raise SystemExit(1)
    if args.screenshots:
        from browser import Browser
        browser = Browser(chrome_path(), QA / 'interactive-profile')
        try:
            browser.viewport(1440,1450)
            browser.open((ROOT / 'classic.html').as_uri())
            browser.screenshot(QA / 'desktop.png')
            browser.evaluate('document.querySelector("[data-view=operations]").click()')
            time.sleep(.2)
            rect = browser.evaluate('(() => {const r=document.getElementById("plane").getBoundingClientRect();return {x:r.x+r.width/2,y:r.y+r.height/2};})()')
            browser.call('Input.dispatchMouseEvent', {'type':'mousePressed','x':rect['x']+1.5*66,'y':rect['y']-.3*66,'button':'left','clickCount':1})
            browser.call('Input.dispatchMouseEvent', {'type':'mouseMoved','x':rect['x']+2*66,'y':rect['y']-.5*66,'button':'left','buttons':1})
            browser.call('Input.dispatchMouseEvent', {'type':'mouseReleased','x':rect['x']+2*66,'y':rect['y']-.5*66,'button':'left','clickCount':1})
            values = browser.evaluate('[...document.querySelectorAll(".matrix-inputs input")].map(e=>Number(e.value))')
            assert abs(values[0]-2)<.02 and abs(values[2]-.5)<.02, f'Native basis drag failed: {values}'
            print('PASS native mouse drag updates the first matrix column')
            browser.evaluate('document.querySelector("[data-mode=svd]").click();document.querySelector("[data-view=operations]").click();document.getElementById("speed").value="2";document.getElementById("speed").dispatchEvent(new Event("change"));document.getElementById("play").click()')
            time.sleep(.4)
            progress = browser.evaluate('Number(document.getElementById("progress").value)')
            assert 0<progress<1000, f'Animation did not advance: {progress}'
            deadline = time.monotonic()+10
            while browser.evaluate('Number(document.getElementById("progress").value)')<1000:
                if time.monotonic()>deadline:
                    raise AssertionError('Animation did not reach its endpoint')
                time.sleep(.2)
            assert browser.evaluate('document.getElementById("play").getAttribute("aria-label")')=='재생', 'Animation did not stop'
            assert browser.evaluate('document.getElementById("basis-one").textContent')=='(2, 0.5)', 'Animation endpoint differs from A'
            print('PASS native animation advances across three SVD stages and stops at A')
            browser.screenshot(QA / 'svd.png')
            browser.evaluate('document.querySelector("[data-view=learn]").click();document.getElementById("comparison-example").click()')
            fixed = browser.evaluate('[...document.querySelectorAll("#lesson-panel [data-physical-head]")].map(e=>[e.getAttribute("cx"),e.getAttribute("cy")])')
            browser.evaluate('document.getElementById("lesson-play").click()')
            time.sleep(.4)
            progress = browser.evaluate('Number(document.getElementById("lesson-slider").value)')
            assert 0<progress<100, f'Basis animation did not advance: {progress}'
            assert browser.evaluate('JSON.parse(document.getElementById("journey-plane").dataset.vector).some((n,i)=>Math.abs(n-1)>1e-5)'), 'Animated vector must move during the reading stage'
            deadline = time.monotonic()+15
            while browser.evaluate('Number(document.getElementById("lesson-slider").value)')<100:
                if time.monotonic()>deadline:
                    raise AssertionError('Factor journey did not finish')
                assert browser.evaluate('[...document.querySelectorAll("#lesson-panel [data-physical-head]")].map(e=>[e.getAttribute("cx"),e.getAttribute("cy")])')==fixed, 'Basis animation moved a physical vector'
                time.sleep(.2)
            assert browser.evaluate('[...document.querySelectorAll("#lesson-panel [data-physical-head]")].map(e=>[e.getAttribute("cx"),e.getAttribute("cy")])')==fixed
            assert browser.evaluate('JSON.parse(document.getElementById("journey-plane").dataset.vector).every((n,i)=>Math.abs(n-[3,1][i])<1e-8)'), 'SVD journey must end at Ax'
            assert browser.evaluate('document.getElementById("lesson-play").getAttribute("aria-label")')=='분해 과정 재생', 'Journey did not stop'
            browser.screenshot(QA / 'learning-coordinates.png')
            for step in (1,2,3):
                browser.evaluate(f'document.querySelector("[data-journey-step=\\"{step}\\"]").click()')
                browser.screenshot(QA / f'svd-journey-{step}.png')
            browser.evaluate('document.querySelector("[data-mode=eigen]").click()')
            assert browser.evaluate('[...document.querySelectorAll("#lesson-panel [data-physical-head]")].map(e=>[e.getAttribute("cx"),e.getAttribute("cy")])')==fixed,'Switching from SVD to eigenbasis moved the vectors'
            final_vector=browser.evaluate('JSON.parse(document.getElementById("lesson-output-plane").dataset.vector)')
            assert abs(final_vector[0]-3)<1e-8 and abs(final_vector[1]-1)<1e-8, f'Wrong scaling endpoint: {final_vector}'
            browser.screenshot(QA / 'learning-eigen.png')
            for step in (1,2,3):
                browser.evaluate(f'document.querySelector("[data-journey-step=\\"{step}\\"]").click()')
                browser.screenshot(QA / f'eigen-journey-{step}.png')
            print('PASS three-stage SVD playback reaches Ax; eigenbasis checkpoints and fixed coordinate comparison remain correct')
            browser.open((ROOT / 'classic.html').as_uri())
            browser.viewport(390,1600,True)
            dimensions = browser.evaluate('({width:innerWidth,content:document.documentElement.scrollWidth})')
            assert dimensions['width']==390 and dimensions['content']<=390, f'Mobile viewport overflow: {dimensions}'
            browser.screenshot(QA / 'mobile.png')
            browser.evaluate('document.querySelector("[data-mode=eigen]").click();document.getElementById("comparison-example").click()')
            assert browser.evaluate('document.documentElement.scrollWidth<=innerWidth'),'Learning mobile viewport overflow'
            browser.evaluate('document.getElementById("lesson-controls").scrollIntoView({block:"start"})')
            browser.screenshot(QA / 'learning-mobile.png')
            browser.call('Emulation.setEmulatedMedia', {'features':[{'name':'prefers-reduced-motion','value':'reduce'}]})
            browser.evaluate('document.getElementById("lesson-restart").click();document.getElementById("lesson-play").click()')
            assert browser.evaluate('JSON.parse(document.getElementById("journey-plane").dataset.tracked).every((n,i)=>Math.abs(n-[1,0,0,1][i])<1e-8)'), 'Reduced motion advances to a precise checkpoint'
            print('PASS reduced-motion playback uses a single completed stage')
            assert not browser.errors, f'Browser exceptions: {browser.errors}'
            print('PASS 390px mobile viewport and no browser exceptions')
            print('Screenshots: .qa/desktop.png, .qa/svd.png, .qa/mobile.png, .qa/learning-*.png')
        finally:
            browser.close()

if __name__ == '__main__':
    main()
