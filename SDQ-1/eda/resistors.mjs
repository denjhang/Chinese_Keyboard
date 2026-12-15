import fs from 'node:fs'
const selected=JSON.parse(fs.readFileSync(new URL('resistor-values.json',import.meta.url)))
export function formatOhms(value) {
  const m=/^(\d+(?:\.\d+)?)([rk]?)\*?$/i.exec(value)
  if(!m)throw Error('Invalid resistance '+value)
  const ohms=Number(m[1])*(m[2].toLowerCase()==='k'?1000:1)
  if(!Number.isSafeInteger(ohms))throw Error('Expected whole ohms for this project')
  return ohms>=1000?String(ohms/1000)+'k':String(ohms)+'r'
}
export function labelResistor(s) {
  if(!s.startsWith('LIB~')||s.includes('frame_title'))return s
  const pieces=s.split('#@$')
  const ref=pieces.find(t=>t.startsWith('T~P~'))?.split('~')[12]
  if(!/^(?:[12]R[0-9]+|1RW[12]|W1)$/.test(ref))return s
  return pieces.map(t=>{
    if(!t.startsWith('T~N~'))return t
    const v=t.split('~')
    v[12]=formatOhms(String(selected[ref]??v[12]))
    return v.join('~')
  }).join('#@$')
}
