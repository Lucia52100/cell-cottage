import io
import sys
import zipfile

apk = sys.argv[1] if len(sys.argv) > 1 else r"F:\codexproject\cell-cottage\cell-cottage\cell-cottage-notebook.apk"
z = zipfile.ZipFile(apk)
names = z.namelist()
print("apk entries", len(names))
for n in names:
    if n in ("assets/web/index.html", "assets/web.zip", "classes.dex"):
        print(n, z.getinfo(n).file_size)

print("has web/index", "assets/web/index.html" in names)
print("has web.zip", "assets/web.zip" in names)

if "assets/web.zip" in names:
    wz = zipfile.ZipFile(io.BytesIO(z.read("assets/web.zip")))
    print("web.zip entries", len(wz.namelist()))
    for n in ["index.html", "css/room.css", "js/nb/room.js", "js/nb/viz.js", "js/nb/views-room.js", "tests.js"]:
        print(n, n in wz.namelist(), wz.getinfo(n).file_size if n in wz.namelist() else "")
    idx = wz.read("index.html").decode("utf-8")
    print("index links room.css", "css/room.css" in idx)
    print("index loads room.js", "js/nb/room.js" in idx)
    print("index loads views-room.js", "js/nb/views-room.js" in idx)

dex = z.read("classes.dex")
print("dex bytes", len(dex))
for s in [b"web.zip", b"prepareWeb", "手账打不开".encode("utf-8")]:
    print(s, s in dex)
