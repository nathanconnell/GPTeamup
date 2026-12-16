"""Rebuild the optional resident textures when Timber Pass artwork changes.

Run next to sunward-timber-pass.html with Python Playwright (Chromium)
and ImageMagick installed. The page defines the artwork, page spans and
overlaps. When extending the route, check fixedPages covers the new area.
This build tool is never loaded in the headset.
"""
import base64
import os
from pathlib import Path
from shutil import which
import subprocess
from tempfile import TemporaryDirectory
from urllib.parse import urlsplit

from playwright.sync_api import sync_playwright


ROOT = Path(__file__).resolve().parent
NAME = "sunward-timber-pass.html"
OUTPUT = ROOT / "sunward-hd" / "still"
EXPORT = r"""
async specs=>{
 const painterFn=painter({layout,landscape,sprigs,cuts,sketch,lean:true});
 for(const [id,[count,ww,wp,h]] of Object.entries(specs)){
  const i=+id,scale=layout[i][0]/planes[i][3],height=layout[i][1],top=i===7?height*3/8:0;
  for(let page=0;page<count;page++){
   const off=ww*page-384;
   const x0=Math.floor((off-64*ww/wp)*scale/384),x1=Math.ceil((off+ww+64*ww/wp)*scale/384);
   const full=sheet((x1-x0)*384,height-top),g=full.getContext('2d',{willReadFrequently:true});
   const Z=i===8?sheet(full.width,height):null,z=Z?.getContext('2d');
   for(let n=x0;n<x1;n++){
    const blobs=Object.fromEntries(await Promise.all(panelsFor(i,n).map(async j=>[j,await fetchPlate(i,j)])));
    const {color,normal}=await painterFn({i,n,blobs,flat:false});
    const bytes=new Uint8ClampedArray(color.buffer);
    for(let k=0;k<bytes.length;k+=4){
     const a=bytes[k+3];if(a&&a!==255)for(let j=k;j<k+3;j++)bytes[j]=Math.round(bytes[j]*255/a)
    }
    g.putImageData(new ImageData(bytes,384),(n-x0)*384,-top);
    if(Z){
     const d=z.createImageData(384,height);
     for(let k=0;k<normal.length;k++){
      d.data[4*k]=d.data[4*k+1]=d.data[4*k+2]=Math.min(normal[k],128);
      d.data[4*k+3]=255;
     }
     z.putImageData(d,(n-x0)*384,0);
    }
   }
   for(const src of [full,Z].filter(Boolean)){
    const out=new OffscreenCanvas(wp+128,h),ctx=out.getContext('2d');
    ctx.imageSmoothingEnabled=true;ctx.imageSmoothingQuality='high';
    ctx.drawImage(src, (off-64*ww/wp)*scale-x0*384,0,(ww+128*ww/wp)*scale,height-top,0,0,wp+128,h);
    const blob=await out.convertToBlob({type:src===Z?'image/png':'image/webp',quality:i===8?.96:.935});
    const reader=new FileReader;reader.readAsDataURL(blob);await new Promise(res=>reader.onload=res);
    await saveTile((src===Z?'z':id)+'-'+page+(src===Z?'.png':'.webp'),reader.result.split(',')[1]);
    out.width=1;src.width=1
   }
  }
 }
 painterFn.close();return true
}
"""


def serve(route):
    path = urlsplit(route.request.url).path.lstrip("/")
    if path == NAME:
        scene = (ROOT / NAME).read_text(encoding="utf-8")
        scene = scene.replace("<script>openLandscape()</script>", "")
        route.fulfill(body=scene, content_type="text/html")
    elif path.startswith("sunward-hd/") and ".." not in Path(path).parts:
        route.fulfill(path=ROOT / path)
    else:
        route.abort()


def build():
    converter = which("magick") or which("convert")
    if not converter:
        raise RuntimeError("Install ImageMagick to pack the trail depth channel")
    OUTPUT.mkdir(parents=True, exist_ok=True)
    with TemporaryDirectory(dir=OUTPUT) as tmp, sync_playwright() as driver:
        def save_tile(name, encoded):
            dest = Path(tmp) / name
            dest.write_bytes(base64.b64decode(encoded))
            if name.startswith("z-"):
                subprocess.run([converter, dest, "-alpha", "off", "-channel", "R",
                                "-separate", "+channel", "-depth", "8", "-strip",
                                "-define", "png:color-type=0", dest], check=True)
            print(name, flush=True)

        browser = driver.chromium.launch(executable_path=os.environ.get("CHROMIUM"))
        page = browser.new_page()
        page.route("**/*", serve)
        page.expose_function("saveTile", save_tile)
        page.goto("http://localhost/" + NAME + "?lite=1")
        page.evaluate(EXPORT, page.evaluate("fixedPages"))
        browser.close()
        for tile in Path(tmp).iterdir():
            tile.replace(OUTPUT / tile.name)


if __name__ == "__main__":
    build()
