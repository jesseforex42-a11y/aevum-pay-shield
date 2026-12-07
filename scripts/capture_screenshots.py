#!/usr/bin/env python3
import functools
import http.server
import os
import socketserver
import threading
from pathlib import Path
from playwright.sync_api import sync_playwright

ROOT = Path(__file__).resolve().parent.parent
WEB_DIR = ROOT / "web"
SHOTS_DIR = ROOT / "screenshots"
SHOTS_DIR.mkdir(parents=True, exist_ok=True)


class QuietHandler(http.server.SimpleHTTPRequestHandler):
    def log_message(self, format, *args):
        pass


def main():
    handler = functools.partial(QuietHandler, directory=str(WEB_DIR))
    with socketserver.TCPServer(("127.0.0.1", 0), handler) as httpd:
        port = httpd.server_address[1]
        thread = threading.Thread(target=httpd.serve_forever, daemon=True)
        thread.start()
        base_url = f"http://127.0.0.1:{port}/index.html"

        console_errors = []
        page_errors = []

        with sync_playwright() as p:
            browser = p.chromium.launch(
                executable_path="/home/jesse/.antigravity-2/bin/google-chrome",
                headless=True,
                args=["--no-sandbox", "--disable-gpu"],
            )
            page = browser.new_page(viewport={"width": 1580, "height": 918})
            page.on("console", lambda m: console_errors.append(m.text) if m.type == "error" else None)
            page.on("pageerror", lambda e: page_errors.append(str(e)))

            page.goto(base_url, wait_until="networkidle")
            page.wait_for_timeout(300)

            overflow_1 = page.evaluate("document.documentElement.scrollWidth > window.innerWidth")
            page.screenshot(path=str(SHOTS_DIR / "01_vault_overview.png"))

            # Tab 2: Policy & Autonomous Tx + Live Attack Block proof
            page.click('button[data-tab="policy"]')
            page.wait_for_timeout(200)
            page.click("#btnAttackWhitelist")
            page.wait_for_timeout(200)
            overflow_2 = page.evaluate("document.documentElement.scrollWidth > window.innerWidth")
            page.screenshot(path=str(SHOTS_DIR / "02_session_policy_and_tx.png"))

            # Tab 3: Kill-Switch & Audit Trail (revoke secondary key to show live revocation state)
            page.click('button[data-tab="audit"]')
            page.wait_for_timeout(200)
            revoke_btns = page.locator("[data-revoke-key]")
            if revoke_btns.count() > 1:
                revoke_btns.nth(1).click()
                page.wait_for_timeout(200)
            overflow_3 = page.evaluate("document.documentElement.scrollWidth > window.innerWidth")
            page.screenshot(path=str(SHOTS_DIR / "03_killswitch_and_audit.png"))

            browser.close()
        httpd.shutdown()

        print(f"Console errors: {len(console_errors)}")
        print(f"Page errors   : {len(page_errors)}")
        print(f"Horizontal overflow: tab1={overflow_1}, tab2={overflow_2}, tab3={overflow_3}")
        if console_errors or page_errors:
            raise SystemExit(f"Errors detected: console={console_errors} page={page_errors}")


if __name__ == "__main__":
    main()
