const fs=require('fs'),cp=require('child_process'),path=require('path')
process.chdir(__dirname)
const cxx=process.env.CXX||(fs.existsSync('D:/msys64/ucrt64/bin/clang++.exe')?'D:/msys64/ucrt64/bin/clang++.exe':'clang++')
const opts={windowsHide:true,stdio:'inherit',timeout:45000}
cp.execFileSync(cxx,['--target=wasm32','-std=c++17','-O3','-ffreestanding','-fno-builtin','-fno-exceptions','-fno-rtti','-c','core.cpp','-o','core.o'],opts)
const ld=process.env.WASM_LD||path.join(path.dirname(cxx),process.platform==='win32'?'wasm-ld.exe':'wasm-ld')
cp.execFileSync(ld,['--no-entry','--export-all','--strip-all','core.o','-o','core.wasm'],opts)
fs.unlinkSync('core.o')
const bytes=fs.readFileSync('core.wasm')
const mod=new WebAssembly.Module(bytes)
if(WebAssembly.Module.imports(mod).length)throw Error('unexpected imports')
fs.writeFileSync('core.js',"const RetroBytes=Uint8Array.from(atob('"+bytes.toString('base64')+"'),c=>c.charCodeAt(0)), RetroModule=new WebAssembly.Module(RetroBytes)\n")
console.log('compiled',bytes.length,'bytes')

