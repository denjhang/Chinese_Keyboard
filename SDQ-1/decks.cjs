const fs=require('fs'),s=require('./circuit'),net=require('./netlist')
const p=s.create();p.c3=10.34e-9;p.c1=1.56e-6;p.c2=3.45e-6
fs.writeFileSync('SDQ-1.cir',net(p,5,false,.4))
fs.writeFileSync('spice-params.json',JSON.stringify(p,null,2))

