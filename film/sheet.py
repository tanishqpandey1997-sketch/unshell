import sys,os
from PIL import Image,ImageDraw
out,cols=sys.argv[1],int(sys.argv[2]); fs=sys.argv[3:]; w=2100//cols; h=w*9//16; im=Image.new('RGB',(w*cols,-(-len(fs)//cols)*h)); d=ImageDraw.Draw(im)
for i,f in enumerate(fs): p=(i%cols*w,i//cols*h); im.paste(Image.open(f).convert('RGB').resize((w,h)),p); d.text((p[0]+6,p[1]+4),os.path.basename(f)[:-4],fill='red')
im.save(out)
