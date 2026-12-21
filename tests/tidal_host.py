"""Verify the session race against the real isolated runtime and static export."""

import json
import os
import shlex
import shutil
import time
import urllib.request
from pathlib import Path

import pytest
import test_packaged_ui_tasks_overview as smoke

pytestmark = pytest.mark.e2e


def _create(port: int, title: str, workspace: str = "") -> str:
    return smoke._api(
        port,
        "POST",
        "/api/sessions",
        {
            "project_slug": "default",
            "workspace": workspace,
            "title": title,
        },
    )["id"]


def test_packaged_race_follows_turn_and_opens_its_session(tmp_path, monkeypatch):
    smoke._require_runtime()
    from ginno_runtime.session_meta import _session_meta_patch
    from playwright.sync_api import expect, sync_playwright

    home = tmp_path / "home"
    workspace = tmp_path / "workspace"
    home.mkdir()
    workspace.mkdir()
    monkeypatch.setenv("GINNO_HOME", str(home))
    gate = workspace / "advance"
    command = f"for i in $(seq 1 250); do test -f {shlex.quote(str(gate))} && break; sleep 0.1; done"
    scripts = [
        {"content": "", "tool_calls": [{"name": "bash", "args": {"command": command}}]},
        {
            "content": "",
            "tool_calls": [
                {
                    "name": "ask_user",
                    "args": {
                        "question": "Which route should the rider take?",
                        "options": ["Inner lane", "Outer lane"],
                        "header": "Route",
                    },
                }
            ],
        },
        {"content": "That route is confirmed."},
    ]
    runtime = smoke._spawn_isolated(
        home, extra_env={"GINNO_FAKE_LLM_SCRIPTS": json.dumps(scripts)}
    )
    try:
        runtime.wait_health()
        port = runtime.port
        base = f"http://127.0.0.1:{port}"
        sid = _create(port, "Choose a route", str(workspace))
        # A WebGL plugin (protocol v2) installed before the dialog opens.
        out = Path(os.environ.get("TIDE_OUTPUT", str(tmp_path)))
        plugin = Path(__file__).resolve().parents[1] / "plugins" / "tidal-lanterns"
        target = home / "scenes" / plugin.name
        target.mkdir(parents=True, exist_ok=True)
        for file in ("manifest.json", "scene.mjs"):
            shutil.copyfile(plugin / file, target / file)
        found = smoke._api(port, "GET", "/api/scenes")["scenes"]
        assert [(s["id"], s["name"], s["renderer"], s["maxActors"]) for s in found] == [
            (plugin.name, "潮汐灯海", "webgl", 12)
        ]
        with urllib.request.urlopen(
            base + "/api/scenes/tidal-lanterns/code"
        ) as response:
            assert response.read() == (plugin / "scene.mjs").read_bytes()
        yesterday = time.time() - 48 * 3600
        _session_meta_patch("default", sid, {"created": yesterday}, touch=False)
        inactive = _create(port, "Renamed but never run")
        _session_meta_patch("default", inactive, {"created": yesterday}, touch=False)

        with sync_playwright() as pw:
            browser = pw.chromium.launch(
                args=[
                    "--use-gl=angle",
                    "--use-angle=swiftshader",
                    "--enable-unsafe-swiftshader",
                ]
            )
            page = browser.new_page(
                viewport={"width": 1320, "height": 840}, reduced_motion="reduce"
            )
            # Init scripts run in every frame, the sandboxed one included, where storage is off limits.
            page.add_init_script(
                "try { localStorage.setItem('ginno.language', 'en') } catch {}"
            )
            errors = []
            page.on("pageerror", lambda error: errors.append(str(error)))
            page.goto(base)
            cover = page.get_by_test_id("session-race-cover")
            expect(cover).to_be_visible()
            expect(page.get_by_test_id("session-race-total")).to_have_text("0 sessions")
            textbox = page.locator("textarea:visible").first
            expect(textbox).to_be_in_viewport()
            page.locator(".nav-item").filter(has_text="Choose a route").first.click()
            textbox.fill("Please choose the route")
            page.get_by_role("button", name="Send", exact=True).click()
            page.wait_for_function(
                """async ([base, id]) => {
                const work = await fetch(base + '/api/running').then(r => r.json());
                return work.sessions.some(entry => entry.id === id);
            }""",
                arg=[base, sid],
            )
            page.get_by_text("New session", exact=True).click()
            cover.click()
            dialog = page.get_by_test_id("session-race-dialog")
            expect(dialog).to_be_visible()
            row = dialog.get_by_test_id("session-race-row").filter(
                has_text="Choose a route"
            )
            marker = dialog.get_by_test_id("session-race-rider").filter(has_text="01")
            expect(row).to_have_attribute("data-state", "running")
            expect(dialog.get_by_test_id("session-race-stage")).to_have_attribute(
                "data-renderer", "webgl", timeout=12_000
            )
            expect(marker).to_be_visible()
            expect(dialog.get_by_text("Renamed but never run")).to_have_count(0)
            number = marker.inner_text()
            expect(dialog.get_by_role("button", name="Play animation")).to_be_visible()
            before = marker.evaluate("button => button.style.left")
            dialog.get_by_role("button", name="Play animation").click()
            page.wait_for_function(
                """before => document.querySelector('[data-testid="session-race-rider"]').style.left !== before""",
                arg=before,
            )
            dialog.get_by_role("button", name="Pause animation").click()

            # Orbit is the only built-in scene and the default. An installed WebGL plugin
            # renders through the sandbox: the scene owns a WebGL context in its worker and
            # hands back a bitmap, so the host canvas carries real pixels.
            stage = dialog.get_by_test_id("session-race-stage")
            scene = dialog.get_by_role("combobox", name="Animation scene")
            expect(scene.locator("option")).to_have_count(2)
            scene.select_option("tidal-lanterns")
            expect(stage).to_have_attribute("data-scene", "tidal-lanterns")
            expect(stage).to_have_attribute("data-source", "external")
            expect(stage).to_have_attribute(
                "data-sandbox-origin", "null", timeout=15_000
            )
            expect(dialog.get_by_test_id("session-race-rider")).to_have_count(1)
            # The plugin's WebGL frame reaches the host canvas as a bitmap. Wait for it rather
            # than reading once: the dialog may still be settling its size.
            page.wait_for_function(
                """() => { const c = document.querySelector('[data-testid="session-race-stage"] canvas');
                if (!c.width) return false;
                const d = c.getContext('2d').getImageData(0, 0, c.width, c.height).data;
                let n = 0; for (let i = 3; i < d.length; i += 4 * 97) if (d[i]) n++; return n > 50; }""",
                timeout=12_000,
            )
            # Still paused from above, so no frame clock runs while the plugin is shown.
            expect(dialog.get_by_role("button", name="Play animation")).to_be_visible()

            def coords():
                return marker.evaluate("b=>[b.style.left,b.style.top]")

            def motion():
                before = coords()
                dialog.get_by_role("button", name="Play animation").click()
                page.wait_for_function(
                    "x=>document.querySelector('[data-testid=session-race-rider]').style.left!==x",
                    arg=before[0],
                )
                dialog.get_by_role("button", name="Pause animation").click()
                page.wait_for_timeout(400)
                frozen = coords()
                page.wait_for_timeout(350)
                assert frozen == coords() and frozen != before

            motion()
            page.set_viewport_size({"width": 1100, "height": 730})
            page.wait_for_timeout(600)
            motion()

            def bitmap():
                return stage.locator("canvas").evaluate("c=>c.toDataURL()")

            running_image = bitmap()
            dialog.screenshot(path=str(out / "host.png"))
            assert (
                page.evaluate("localStorage.getItem('ginno-today-race-scene')")
                == '"tidal-lanterns"'
            )
            gate.touch()
            expect(row).to_have_attribute("data-state", "waiting", timeout=12_000)
            expect(marker).to_have_text(number)
            dialog.get_by_role(
                "combobox", name="Filter by session status"
            ).select_option("waiting")
            expect(stage).to_have_attribute("data-scene", plugin.name)
            page.wait_for_function(
                "p=>document.querySelector('[data-testid=session-race-stage] canvas').toDataURL()!==p",
                arg=running_image,
            )
            waiting_image = bitmap()
            dialog.screenshot(path=str(out / "waiting.png"))
            marker.click()
            expect(row).to_have_attribute("aria-pressed", "true")
            dialog.get_by_role("button", name="Open session", exact=True).click()
            expect(dialog).to_have_count(0)
            option = page.get_by_text("Inner lane", exact=True).first
            expect(option).to_be_visible()
            option.click()
            expect(
                page.get_by_text("That route is confirmed.", exact=True)
            ).to_be_visible()
            page.get_by_text("New session", exact=True).click()
            cover.click()
            expect(row).to_have_attribute("data-state", "finished", timeout=12_000)
            expect(marker).to_have_text(number)
            expect(scene).to_have_value(plugin.name)
            expect(stage).to_have_attribute(
                "data-sandbox-origin", "null", timeout=15000
            )
            expect(marker).to_be_visible()
            page.wait_for_function(
                "()=>parseFloat(document.querySelector('[data-testid=session-race-rider]').style.left)>0"
            )
            assert bitmap() not in (running_image, waiting_image)
            dialog.screenshot(path=str(out / "finished.png"))
            assert dialog.get_by_test_id("session-race-scene-failed").count() == 0
            page.keyboard.press("Escape")
            expect(dialog).to_have_count(0)
            expect(cover).to_be_focused()
            assert not errors, errors
            # The cover uses the indexed session list, even while a turn object is live in memory.
            rows = smoke._api(port, "GET", "/api/sessions")
            source = next(entry for entry in rows if entry["id"] == sid)
            assert (
                source["last_run_at"] > yesterday
                and source["last_finished"] >= source["last_run_at"]
            )
            browser.close()
    finally:
        runtime.stop()
