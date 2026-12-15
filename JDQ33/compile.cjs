const fs=require('fs'),cp=require('child_process')
const flags={windowsHide:true,stdio:'inherit'}
cp.execFileSync(process.env.CXX||'D:/msys64/ucrt64/bin/clang++.exe',['--target=wasm32','-O3','-ffreestanding','-fno-builtin','-c','voice.cpp','-o','voice.o'],flags)
cp.execFileSync(process.env.WASM_LD||'D:/msys64/ucrt64/bin/wasm-ld.exe',['--no-entry','--export-all','--strip-all','voice.o','-o','voice.wasm'],flags)
fs.unlinkSync('voice.o')
fs.writeFileSync('voice.js',"globalThis.voiceModule=new WebAssembly.Module(Uint8Array.from(atob('"+fs.readFileSync('voice.wasm').toString('base64')+"'),c=>c.charCodeAt(0)))\n")
