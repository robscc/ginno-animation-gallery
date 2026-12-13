"""Smoke test the offline build. Run from the repository root using Python Playwright."""
from pathlib import Path
from playwright.sync_api import sync_playwright, expect

with sync_playwright() as pw:
    browser = pw.chromium.launch()
    page = browser.new_page(viewport={"width": 1280, "height": 900}, reduced_motion="reduce", offline=True)
    page.set_default_timeout(10000)
    errors = []
    page.on("pageerror", lambda e: errors.append(str(e)))
    page.on("console", lambda m: errors.append(m.text) if m.type == "error" else None)
    page.goto(Path("dist/index.html").resolve().as_uri())
    canvas = page.locator("canvas")
    def check(title):
        expect(page.locator("h1")).to_have_text(title)
        expect(canvas).to_have_count(1)
        expect(page.locator("#error")).to_be_hidden()
        assert canvas.evaluate("c => !!c.getContext('webgl2')")
    def motion():
        marker = page.locator("#markers button").first
        x = marker.evaluate("b=>b.style.left")
        page.click("#play")
        page.wait_for_function("x=>document.querySelector('#markers button').style.left!==x",arg=x)
        page.click("#play")
    def shot(name):
        Path('docs').mkdir(exist_ok=True)
        page.screenshot(path=f'docs/{name}.jpg',quality=90)
    check('自行车赛道')
    shot('cycling')
    motion()
    page.click('#orbit')
    check('暮金星环')
    motion()
    shot('orbit')
    page.locator('#markers button').first.click()
    page.click('#close')
    check('隼式运输艇')
    shot('kestrel')
    before = canvas.screenshot()
    page.mouse.move(600,450)
    page.mouse.down()
    page.mouse.move(850,380,steps=4)
    page.mouse.up()
    after = canvas.screenshot()
    assert before != after
    page.mouse.wheel(0,-80)
    page.wait_for_function("() => new Promise(ok=>requestAnimationFrame(()=>requestAnimationFrame(()=>ok(true))))")
    assert canvas.screenshot() != after
    page.click('#close')
    check('暮金星环')
    page.set_viewport_size({'width':390,'height':844})
    page.select_option('#count','12')
    expect(page.locator('#markers button')).to_have_count(12)
    page.click('#cycling')
    check('自行车赛道')
    assert page.evaluate('document.documentElement.scrollWidth <= innerWidth')
    assert not errors,errors
    browser.close()
    print('Offline WebGL gallery passed')
