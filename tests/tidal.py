"""Run from gallery root after build. No web server or network required."""

import json
import os
from pathlib import Path

from playwright.sync_api import expect, sync_playwright

plugin = Path("plugins/tidal-lanterns")
assert json.loads((plugin / "manifest.json").read_text()) == {
    "apiVersion": 1,
    "id": plugin.name,
    "name": "潮汐灯海",
    "renderer": "webgl",
    "version": "1.0.0",
    "entry": "scene.mjs",
    "maxActors": 12,
}
code = (plugin / "scene.mjs").read_bytes()
assert 0 < len(code) <= 2 * 1024**2
assert Path("dist/index.html").read_bytes() == Path("docs/index.html").read_bytes()
with sync_playwright() as pw:
    browser = pw.chromium.launch(args=["--enable-unsafe-swiftshader"])
    errors = []
    for w, h in [(1440, 900), (1280, 800), (800, 600), (390, 844)]:
        page = browser.new_page(
            viewport={"width": w, "height": h}, offline=True, reduced_motion="reduce"
        )
        page.set_default_timeout(15000)
        page.on("pageerror", lambda e: errors.append(str(e)))
        page.on(
            "request",
            lambda r: (
                errors.append(r.url) if r.url.startswith(("http:", "https:")) else None
            ),
        )
        page.on(
            "console",
            lambda m: (
                errors.append(m.text)
                if m.type == "error" or "Too many active WebGL" in m.text
                else None
            ),
        )
        page.goto(Path("docs/index.html").resolve().as_uri())
        if w == 1440:
            result = page.evaluate(
                """source=>new Promise((resolve,reject)=>{
            const worker=new Worker(URL.createObjectURL(new Blob([source],{type:'text/javascript'})));
            worker.onmessage=e=>{worker.terminate();resolve(e.data)};
            worker.onerror=e=>reject(Error(e.message+' line '+e.lineno));})""",
                code.decode() + "\n" + Path("tests/tidal_contract.js").read_text(),
            )
            assert result == "contract passed"
            print(result)

        def switch(scene, page=page):
            page.click("#" + scene)
            expect(page.locator("body")).to_have_attribute("data-scene", scene)
            expect(page.locator("#error")).to_be_hidden()
            assert page.locator("canvas").evaluate(
                "c=>!c.getContext('webgl2').isContextLost()"
            )

        def shot(name, page=page):
            if os.environ.get("TIDE_SHOTS"):
                page.screenshot(
                    path="docs/" + name + ".jpg", quality=94, full_page=True
                )

        switch(plugin.name)
        expect(page.locator("h1")).to_have_text("潮汐灯海")
        expect(page.locator("#play")).to_have_text("播放")
        assert page.evaluate("document.documentElement.scrollWidth<=innerWidth")
        if w == 1440:
            shot("tidal-lanterns")
        if w == 390:
            page.select_option("#count", "12")
            shot("tidal-mobile")
        marker = page.locator("#markers button").first

        def play(page=page, marker=marker):
            x = marker.evaluate("e=>e.style.left")
            page.click("#play")
            page.wait_for_function(
                "x=>document.querySelector('#markers button').style.left!==x", arg=x
            )
            page.click("#play")

        play()
        canvas = page.locator("canvas")
        pixels = canvas.screenshot()
        assert len(pixels) > 10000 and canvas.screenshot() == pixels
        play()
        assert pixels != canvas.screenshot()
        page.locator("#markers button").nth(3).click()
        expect(page.locator("#markers button").nth(3)).to_have_attribute(
            "aria-pressed", "true"
        )
        if w == 1280:
            shot("tidal-states")
        if w == 800:
            shot("tidal-selection")
        for i in range(5 if w == 1440 else 1):
            switch("orbit" if i % 2 == 0 else "cycling")
            switch(plugin.name)
        play()
        assert not errors, errors
        page.close()
        print(w, h, "passed")
    browser.close()
    disabled = pw.chromium.launch(args=["--disable-webgl"])
    page = disabled.new_page(offline=True)
    page.on("pageerror", lambda e: errors.append(str(e)))
    page.goto(Path("docs/index.html").resolve().as_uri() + "#tidal-lanterns")
    expect(page.locator("#error")).to_be_visible()
    assert not errors, errors
    disabled.close()
