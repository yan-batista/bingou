// Efeitos gerados com Web Audio: sem arquivos para baixar, funcionam offline.
const NOTES = {
  hit: [660, 880],
  miss: [220],
  warn: [440, 330],
  bingo: [523, 659, 784, 1047, 784, 1047],
}

const KEY = 'bingou:mute'
export const isMuted = () => localStorage.getItem(KEY) === '1'
export const setMuted = (muted: boolean) => localStorage.setItem(KEY, muted ? '1' : '0')

let ctx: AudioContext | undefined

/** Deve ser chamada a partir de um toque do usuário (exigência dos navegadores). */
export function play(tone: keyof typeof NOTES) {
  if (isMuted() || typeof AudioContext === 'undefined') return
  ctx ??= new AudioContext()
  void ctx.resume() // o iOS suspende o contexto quando o app vai para segundo plano
  NOTES[tone].forEach((freq, i) => {
    const start = ctx!.currentTime + i * 0.12
    const osc = ctx!.createOscillator()
    const gain = ctx!.createGain()
    osc.frequency.value = freq
    gain.gain.setValueAtTime(0.2, start)
    gain.gain.exponentialRampToValueAtTime(0.001, start + 0.18)
    osc.connect(gain).connect(ctx!.destination)
    osc.start(start)
    osc.stop(start + 0.2)
  })
}
