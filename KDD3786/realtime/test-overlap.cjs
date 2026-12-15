const vm=require('node:vm'),fs=require('node:fs'),assert=require('node:assert/strict')
const controls={},actions=[],window={addEventListener(){}}
let active=false
const ctx={window,Option:class{},document:{querySelectorAll:()=>[],
 getElementById:id=>controls[id]??={replaceChildren(){},clientWidth:0}},
 contacts:{active:()=>false,change:()=>false},
 liveCircuit:{active:()=>active,start(k){active=true;actions.push(k)},change(k){actions.push(k)},stop(){active=false}}}
vm.runInNewContext(fs.readFileSync(__dirname+'/../app.js','utf8'),ctx)
const evt=key=>({key,target:{matches:()=>false}})
window.onkeydown(evt('a'))
window.onkeydown(evt('k'))
ctx.contactInput(42,5)
window.onkeyup(evt('k'))
window.onkeydown(evt('x'))
window.onkeyup(evt('a'))
ctx.contactInput(42,6)
ctx.contactInput(42)
assert.equal(JSON.stringify(actions),JSON.stringify([25,{keys:[13,25]},{keys:[13,25,32]},{keys:[25,32]},32,31,0]))
ctx.contactInput(1,9);ctx.contactInput(2,9);ctx.contactInput(1)
assert.equal(actions.at(-1),28)
window.onblur()
assert(!active)
window.onkeydown(evt('a'))
assert.equal(actions.at(-1),13)
console.log('PASS keyboard, octave change, pointer slide, duplicate contacts, blur')
