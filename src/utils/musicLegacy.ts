import type { Scene } from '../model';

// Render the four original soundscapes with the same notes and intervals as
// templates/shared/sound.js. A PCM loop also works offline for scrubbing and recording.
export function legacyLoop(context: BaseAudioContext, style: Scene) {
  const rate = context.sampleRate;
  if (style === 'sea') {
    const b = context.createBuffer(1, rate * 6, rate);
    const d = b.getChannelData(0);
    let seed = 17, sample = 0, low = 0;
    for (let i = 0; i<d.length; i++) {
      seed = (Math.imul(seed,1664525) + 1013904223) >>> 0;
      sample = (sample + (seed / 2147483648 - 1) * .044) / 1.043;
      low += .116 * (sample - low);
      const phase = i / d.length;
      const swell = .24 + .65 * Math.sin(Math.PI * phase) ** 2 + .05 * Math.sin(phase * Math.PI * 6);
      d[i] = low * swell * Math.min(1, phase * 25, (1 - phase) * 25);
    }
    return b;
  }
  const patterns = style === 'campus'
    ? [[48,67,64,72,76,72,67,64],[45,64,69,72,76,72,69,64],[41,60,65,69,72,69,65,60],[43,62,67,71,74,71,67,62]]
    : style === 'box'
    ? [[72,79,76,79,81,79,76,74],[71,79,74,79,78,76,74,71],[69,76,72,76,79,76,72,74],[67,74,71,74,76,74,71,null]]
    : [[48,55,60,64,67,64,60,55],[45,52,57,60,64,60,57,52],[41,48,53,57,60,57,53,48],[43,50,55,59,62,59,55,50]];
  const step = style === 'campus' ? .46 : style === 'box' ? .42 : .36;
  const b = context.createBuffer(1,Math.round(rate * step * 32),rate);
  const data = b.getChannelData(0);
  function note(midi:number, at:number, volume:number, duration:number) {
    const partials = style === 'campus' ? [[1,1],[2,.25],[3,.1],[4.16,.07]]
      : style === 'box' ? [[1,1],[2,.21],[3.01,.06]] : [[1,1],[2,.31],[3,.13],[4,.04]];
    for (const [ratio, strength] of partials) {
      const speed = 2*Math.PI*440*2**((midi-69)/12)*ratio/rate;
      const start = Math.round(at*rate);
      const n = Math.floor(rate*duration/(1+(ratio-1)*.21));
      const attack = Math.round(.024*rate);
      const up = (volume*strength/.0001)**(1/attack);
      const down = (.0001/(volume*strength))**(1/(n-attack));
      let envelope = .0001;
      for(let j=0;j<n;j++) {
        envelope *= j<attack ? up : down;
        data[(start+j)%data.length] += Math.sin(j*speed)*envelope;
      }
    }
  }
  patterns.flat().forEach((midi,index) => {
    if (midi===null) return;
    const at = index*step - (index%2 ? .013 : 0);
    note(midi,at,index%8===0 ? .14 : .095,style==='box' ? 1.95 : 1.6);
    if (style==='piano' && index%8===0) note(midi+24,at+.055,.035,2.1);
    if (style==='campus' && index%16===4) note(midi+12,at+.09,.05,2.7);
  });
  return b;
}
