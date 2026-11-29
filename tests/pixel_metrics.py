import glob, os, sys
from PIL import Image, ImageStat, ImageFilter

paths=[]
for arg in sys.argv[1:]: paths.extend(sorted(glob.glob(arg)))
if not paths: paths=sorted(glob.glob('screenshots/*.png'))
fail=[]
for p in paths:
    im=Image.open(p).convert('RGB'); st=ImageStat.Stat(im)
    gray=im.convert('L'); edge=ImageStat.Stat(gray.filter(ImageFilter.FIND_EDGES)).mean[0]
    hist=gray.histogram(); n=sum(hist)
    chroma=ImageStat.Stat(im.convert('HSV')).mean[1]
    sd=st.stddev[0]
    hi=sum(hist[220:])/n*100; lo=sum(hist[:35])/n*100
    print(f"{p}: {im.size[0]}x{im.size[1]}, bytes={os.path.getsize(p)}, mean={st.mean[0]:.1f}, sd={sd:.1f}, edge={edge:.1f}, hi%={hi:.1f}, lo%={lo:.1f}, chroma={chroma:.1f}")
    if edge<20: fail.append(f"{p} edge {edge:.1f} < 20")
    if sd<30: fail.append(f"{p} sd {sd:.1f} < 30")
if fail:
    print('FAIL visual: '+' | '.join(fail)); sys.exit(1)
print(f'PASS visual: {len(paths)} screenshot(s), edge >= 20 and sd >= 30')
