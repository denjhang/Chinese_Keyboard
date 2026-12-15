from PIL import Image
for k,boxes in [('A',[(500,330,1990,980),(1980,370,2970,1810),(500,970,1990,1910)]),('B',[(535,440,1550,980),(1510,440,2590,980),(360,1130,1600,1740),(1600,1130,2850,1660)])]:
 im=Image.open(k+'.png')
 for i,b in enumerate(boxes):im.crop(b).save(f'analysis/{k}{i}.png')
