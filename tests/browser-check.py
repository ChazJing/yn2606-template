"""Browser smoke checks; only test data are written to a temporary directory."""
import os, subprocess, tempfile, time, urllib.request, struct, zlib
from playwright.sync_api import sync_playwright
def large_png():
    w,h=1800,1200
    def chunk(name,data):
        return struct.pack(">I",len(data))+name+data+struct.pack(">I",zlib.crc32(name+data)&0xffffffff)
    pixels=b"".join(b"\x00"+os.urandom(w*3) for _ in range(h))
    return b"\x89PNG\r\n\x1a\n"+chunk(b"IHDR",struct.pack(">IIBBBBB",w,h,8,2,0,0,0))+chunk(b"IDAT",zlib.compress(pixels,1))+chunk(b"IEND",b"")
with tempfile.TemporaryDirectory() as data:
    env={**os.environ,"PORT":"18765","DATA_ROOT":data,"UPLOAD_PASSWORD":"test-only","ADMIN_PASSWORD":"admin-only-for-test","REQUIRE_APPROVAL":"0"}
    server=subprocess.Popen(["node","server/index.mjs"],env=env)
    try:
        for _ in range(60):
            try:
                urllib.request.urlopen("http://localhost:18765/api/health",timeout=1).close()
                break
            except Exception: time.sleep(.1)
        with sync_playwright() as p:
            browser=p.chromium.launch(args=["--no-sandbox","--use-gl=angle","--use-angle=swiftshader","--enable-unsafe-swiftshader"])
            for width,height in [(1440,900),(390,844)]:
                page=browser.new_page(viewport={"width":width,"height":height},has_touch=width<500,is_mobile=width<500)
                page.goto("http://localhost:18765")
                assert page.locator("#welcome").is_visible()
                page.get_by_role("button",name="开启新年之旅").click()
                assert page.locator("#newyear").is_visible()
                assert page.locator("#tree").is_hidden()
                page.wait_for_timeout(1200)
                assert page.locator("#track0 .polaroid").count()>0
                assert page.evaluate("document.documentElement.scrollWidth<=innerWidth")
                page.get_by_role("button",name="留下祝福 / 照片").click()
                page.locator("#uploadForm textarea").fill("新年快乐！")
                page.locator("#uploadForm [name=password]").fill("test-only")
                page.locator("#uploadForm button[type=submit]").click()
                page.get_by_text("心意已收到，已展示！").wait_for()
                page.locator("#uploadDialog").wait_for(state="hidden")
                if width==390:
                    original=large_png()
                    assert len(original)>4*1024*1024
                    page.get_by_role("button",name="留下祝福 / 照片").click()
                    page.locator("#uploadForm [name=kind]").select_option("photo")
                    page.locator("#uploadForm [name=image]").set_input_files({"name":"large.png","mimeType":"image/png","buffer":original})
                    page.locator("#uploadForm [name=password]").fill("test-only")
                    page.locator("#uploadForm button[type=submit]").click()
                    page.get_by_text("心意已收到，已展示！").wait_for()
                    page.locator("#uploadDialog").wait_for(state="hidden")
                page.get_by_role("button",name="还有一份礼物").click()
                assert page.locator("#tree").is_visible()
                assert page.locator("#tree-title").inner_text()=="圣诞快乐，示例班！"
                frame=page.frame_locator("#treeFrame")
                frame.locator("xmas-tree").wait_for(timeout=25000)
                scene_title=frame.locator(".stage .title[data-astro-cid-jwurbz7j]")
                scene_title.wait_for(state="attached",timeout=25000)
                assert not scene_title.is_visible()
                page.close()
            browser.close()
    finally:
        server.terminate();server.wait(timeout=10)
