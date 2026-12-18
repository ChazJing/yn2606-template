"""Verify that static Pages mode works under /project/ without API requests."""
import os, pathlib, subprocess, sys, tempfile, time, urllib.request
from playwright.sync_api import sync_playwright
with tempfile.TemporaryDirectory() as root:
    pathlib.Path(root,"project").symlink_to(pathlib.Path("public").resolve(), target_is_directory=True)
    server=subprocess.Popen([sys.executable,"-m","http.server","18766","--bind","127.0.0.1","--directory",root],stdout=subprocess.DEVNULL,stderr=subprocess.DEVNULL)
    try:
        address="http://127.0.0.1:18766/project/"
        for _ in range(60):
            try:
                urllib.request.urlopen(address,timeout=1).close()
                break
            except Exception: time.sleep(.1)
        with sync_playwright() as p:
            browser=p.chromium.launch(args=["--no-sandbox","--use-gl=angle","--use-angle=swiftshader","--enable-unsafe-swiftshader"])
            page=browser.new_page(viewport={"width":390,"height":844},has_touch=True,is_mobile=True)
            seen=[]
            page.on("request",lambda r:seen.append(r.url))
            page.goto(address)
            assert page.locator("html").get_attribute("data-static-site")=="1"
            page.locator("#adminOpen").wait_for(state="hidden")
            with page.expect_response("**/project/data/newyear.json") as response:
                page.get_by_role("button",name="开启新年之旅").click()
            assert response.value.ok
            assert not page.locator("[data-upload=newyear]").is_visible()
            page.locator("#track0 .polaroid").first.wait_for()
            page.get_by_role("button",name="还有一份礼物").click()
            frame=page.frame_locator("#treeFrame")
            frame.locator("xmas-tree").wait_for(timeout=30000)
            page.wait_for_function("document.querySelector('#treeFrame').src.includes('static=1')")
            assert not page.locator("[data-upload=tree]").is_visible()
            page.wait_for_timeout(1800)
            assert any("/project/data/tree.json" in url for url in seen)
            assert not any("/api/" in url for url in seen), seen
            browser.close()
    finally:
        server.terminate()
        server.wait(timeout=10)
