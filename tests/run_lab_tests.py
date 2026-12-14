"""New lab checks; shares the existing dependency-free local Chrome runner."""
import html
import re
from run_browser_tests import ROOT, QA, run_browser

document = run_browser('lab-tests', ['--allow-file-access-from-files', '--dump-dom',
    '--virtual-time-budget=10000', '--window-size=1440,1100'], (ROOT / 'tests' / 'lab.html').as_uri())
(QA / 'lab-test-report.html').write_text(document, encoding='utf-8')
match = re.search(r'<pre id="results">(.*?)</pre>', document, re.S)
print(html.unescape(match.group(1)) if match else 'No lab test report.')
if 'data-test-status="passed"' not in document:
    raise SystemExit(1)
