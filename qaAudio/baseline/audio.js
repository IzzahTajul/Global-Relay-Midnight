// One transport, advanced by the existing game frame. Times are AudioContext seconds.
const soundtrack = (() => {
  let ctx, music, effects, step = 0, next = 0, track = '', frozen = false
  const voices = new Map()
  const scores = {
    menu: { beat:.32, roots:[48,45,41,43,48,40,41,43], tune:[12,19,24,19,16,19,26,24] },
    play: { beat:.245, roots:[45,41,48,43,45,41,43,40], tune:[12,19,15,24,19,27,24,19] },
    victory: { beat:.22, roots:[48,43,45,41,48,41,43,48], tune:[12,16,19,24,28,24,19,31] }
  }
  function cancel(bus) {
    for (const [source, channel] of voices) {
      if (bus && channel !== bus) continue
      source.stop()
      source.disconnect()
      voices.delete(source)
    }
  }
  function mix() {
    if (!ctx) return
    for (const [bus, enabled, level] of [[music,prefs.music,prefs.musicVolume],[effects,prefs.effects,prefs.effectsVolume]]) {
      bus.gain.value = prefs.muted || frozen || !enabled ? 0 : level / 100
      if (prefs.muted || !enabled || !level) cancel(bus)
    }
  }
  function unlock() {
    if (document.hidden || frozen) return
    try {
      if (!ctx) {
        ctx = new AudioContext()
        music = ctx.createGain()
        effects = ctx.createGain()
        music.connect(ctx.destination)
        effects.connect(ctx.destination)
        mix()
      }
      if (ctx.state !== 'running') ctx.resume().catch(() => {})
    } catch { /* Sound is optional on restricted devices. */ }
  }
  function freeze(value) {
    frozen = value
    if (!ctx) return
    mix()
    if (value) ctx.suspend().catch(() => {})
    else if (ctx.state !== 'running') unlock()
  }
  function reset() {
    cancel()
    track = ''
    step = next = 0
  }
  function note(bus, hz, at, length, level, type='sine', end=hz, attack=.009) {
    const osc = ctx.createOscillator(), env = ctx.createGain()
    osc.type = type
    osc.frequency.setValueAtTime(hz, at)
    if (end !== hz) osc.frequency.exponentialRampToValueAtTime(end, at + length)
    env.gain.setValueAtTime(0, at)
    env.gain.linearRampToValueAtTime(level, at + attack)
    env.gain.exponentialRampToValueAtTime(.0001, at + length)
    osc.connect(env).connect(bus)
    voices.set(osc, bus)
    osc.onended = () => { voices.delete(osc); osc.disconnect(); env.disconnect() }
    osc.start(at)
    osc.stop(at + length + .01)
  }
  function playScore() {
    if (!ctx || frozen || ctx.state !== 'running' || !music.gain.value) return
    const name = ['end','win'].includes(phase) ? 'victory' :
      ['play','preview','bonus','final'].includes(phase) ? 'play' : 'menu'
    const now = ctx.currentTime
    if (track !== name) {
      cancel(music)
      track = name
      step = 0
      next = now
    }
    const {roots,tune,beat} = scores[name]
    if (next < now) next = now
    while (next < now + .12) {
      const bar = Math.floor(step / 8), i = step % 8
      const root = roots[bar % roots.length]
      const minor = root === 45 || root === 40
      const pitch = semis => 440 * 2 ** ((root + semis - 69) / 12)
      if (i === 0) {
        for (const n of [0,minor ? 3 : 4,7,12]) note(music,pitch(n),next,beat*10,.092,'sine',pitch(n),.14)
        note(music,pitch(-12),next,beat*6,.14,'triangle')
      }
      if (name !== 'menu' || i % 2 === 0 || bar % 2) {
        let n = tune[(i + (bar % 2)*2) % 8]
        if (minor && n % 12 === 4) n--
        if (!minor && n % 12 === 3) n++
        note(music,pitch(n),next,beat*2.7,.105,'triangle')
        if (i % 4 === 0) note(music,pitch(n+12),next,beat*5,.052)
      }
      if (name === 'play' && stop >= 2 && i % 4 === 0) note(music,125,next,.18,.16,'sine',53)
      if (name === 'play' && stop >= 4 && i % 2) note(music,pitch(i===7?7:0),next,.15,.087,'triangle')
      if (name === 'victory' && i % 2 === 0) note(music,pitch(19),next,.5,.08)
      step++
      next += beat
    }
  }
  function cue(kind) {
    if (!ctx || frozen || !effects.gain.value) return
    const t = ctx.currentTime
    const chime = (notes, delay=0, spacing=.095) => notes.forEach((hz,i) => {
      note(effects,hz,t+delay+i*spacing,.42,.115)
      note(effects,hz*2,t+delay+i*spacing,.18,.023)
    })
    switch(kind) {
      case 'hit':
      case 'perfect':
        note(effects,170,t,.34,.105,'triangle',900)
        chime(kind === 'perfect' ? [660,880,1040] : [880],.23,.065)
        break
      case 'miss': note(effects,300,t,.26,.14,'triangle',125); break
      case 'failed': chime([330,247,165]); break
      case 'hint': chime([520,780]); break
      case 'bonus': chime([659,784,1040]); break
      case 'badge': chime([523,784,988,1175],.2); break
      case 'finish': chime([523,659,784,1046],0,.11); break
      case 'tick': note(effects,880,t,.08,.11,'triangle',430); break
    }
  }
  return {unlock,freeze,mix,reset,playScore,cue}
})()
