"""Draws assets/og-judge.png, the picture Slack, LinkedIn and iMessage show for easy-judge.html: the page itself at
1200 x 630, with everything but the headline and the stage put away.

    python scripts/og_judge.py        needs Playwright and its Chromium
"""
import threading, functools, http.server, pathlib
from playwright.sync_api import sync_playwright
ROOT = str(pathlib.Path(__file__).resolve().parents[1])
class H(http.server.SimpleHTTPRequestHandler):
    extensions_map = {**http.server.SimpleHTTPRequestHandler.extensions_map, ".js": "text/javascript"}
    def log_message(self, *a): pass
srv = http.server.ThreadingHTTPServer(("127.0.0.1", 8813), functools.partial(H, directory=ROOT)); threading.Thread(target=srv.serve_forever, daemon=True).start()
CSS = """html,body{overflow:hidden!important;scrollbar-gutter:auto!important}.nav,.footer,.section-lede,.luck-panel,.judge-counts,.luck-dials,.play-notes,.eyebrow{display:none!important}
.luck{padding:0!important}.luck .wrap{max-width:none;padding:0}.luck .section-head{position:absolute;z-index:3;left:432px;top:42px;margin:0}
.luck .section-title{font-size:35px;line-height:1.05;max-width:350px;color:#f5eef2}.luck-stage{height:420px!important;border:0;border-radius:0;box-shadow:none}"""
with sync_playwright() as p:
    b = p.chromium.launch(); g = b.new_page(viewport={"width": 800, "height": 420}, device_scale_factor=1.5, color_scheme="dark", reduced_motion="reduce")
    g.goto("http://127.0.0.1:8813/easy-judge.html"); g.wait_for_timeout(500); g.add_style_tag(content=CSS); g.wait_for_timeout(900)
    g.screenshot(path=ROOT + "/assets/og-judge.png"); b.close()
srv.shutdown(); print(pathlib.Path(ROOT + "/assets/og-judge.png").stat().st_size)
