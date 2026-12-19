// All timing is in AudioContext seconds. The game frame advances the crossfade.
const soundtrack = (() => {
  let ctx, music, effects, frozen = false
  const voices = new Set()
  const library = new Map()
  const positions = new Map()
  let wanted = 'magic', current, outgoing, request = 0, pending = false
  let duck = 1, duckFrom = 1, duckAt = 0, duckLength = 0
  let victoryDone = false
  const fadeSeconds = .3

  // Decode on demand for gapless local HTTP loops. Opaque file origins cannot
  // reliably fetch or route media through Web Audio, so use local elements there.
  function asset(name) {
    if (!library.has(name)) {
      const path = 'assets/music/' + name + '.mp3'
      const fallback = () => {
        const media = new Audio(path)
        media.loop = name !== 'victory'
        return {media}
      }
      if (location.protocol === 'file:' || !window.fetch) library.set(name, fallback())
      else library.set(name, fetch(path).then(response => {
        if (!response.ok) throw Error('Music unavailable')
        return response.arrayBuffer()
      }).then(data => ctx.decodeAudioData(data)).then(buffer => ({buffer})).catch(fallback))
    }
    return library.get(name)
  }
  function duckLevel(now) {
    if (!duckLength) return duck
    const t = Math.min(1, (now - duckAt) / duckLength)
    return duckFrom + (duck - duckFrom) * t
  }
  function volume(item, level) {
    if (!item) return
    if (item.media) {
      const value = Math.min(1, Math.max(0, level * music.gain.value))
      if (item.media.muted !== !value) item.media.muted = !value
      if (item.media.volume !== value) item.media.volume = value
    } else item.gain.gain.value = level
  }
  function close(item) {
    if (!item) return
    volume(item, 0)
    if (item.media) {
      item.media.pause()
      positions.set(item.name, item.media.currentTime)
    } else {
      positions.set(item.name, (ctx.currentTime - item.started + item.offset) % item.source.buffer.duration)
      item.source.stop()
      item.source.disconnect()
      item.gain.disconnect()
    }
  }
  function playElement(item) {
    item.media.play().catch(() => {
      // A denied play may be retried on a later user gesture.
      if (item === current && !frozen && item.media.paused) item.blocked = true
    })
  }
  function playScore() {
    if (!ctx || frozen || !current) return
    const now = ctx.currentTime
    const t = Math.min(1, (now - current.fadeAt) / fadeSeconds)
    const level = duckLevel(now)
    volume(current, level * (current.name === 'victory' ? 1 : t))
    if (outgoing) {
      volume(outgoing, level * (1 - t))
      if (t >= 1) {
        close(outgoing)
        outgoing = null
      }
    }
  }
  function startTrack(name, data) {
    // A quick reversal may request the loop that is still fading out.
    if (outgoing?.name === name) {
      const remaining = Math.max(0, fadeSeconds - (ctx.currentTime - current.fadeAt))
      const old = current
      current = outgoing
      outgoing = old
      current.fadeAt = ctx.currentTime - remaining
      playScore()
      return
    }
    close(outgoing)
    outgoing = current
    const item = {name, started:ctx.currentTime, fadeAt:ctx.currentTime, offset:positions.get(name) || 0}
    current = item
    if (data.media) {
      item.media = data.media
      volume(item, 0)
      item.media.currentTime = item.offset
      playElement(item)
    } else {
      item.gain = ctx.createGain()
      item.gain.gain.value = 0
      item.source = ctx.createBufferSource()
      item.source.buffer = data.buffer
      item.source.loop = name !== 'victory'
      item.source.connect(item.gain).connect(music)
      item.source.start(0, item.offset)
    }
    playScore()
  }
  function ensureTrack() {
    if (!ctx || frozen || pending || current?.name === wanted || !music.gain.value || victoryDone) return
    const id = ++request, name = wanted
    const ready = data => {
      if (id !== request) return
      pending = false
      if (frozen || !music.gain.value) return
      if (name === 'victory') victoryDone = true
      startTrack(name, data)
    }
    const data = asset(name)
    if (data instanceof Promise) {
      pending = true
      data.then(ready).catch(() => { if (id === request) pending = false })
    } else ready(data)
  }
  function scene(state, stageIndex) {
    const bonus = state === 'bonus' || state === 'bonus_result'
    const name = bonus ? wanted : state === 'practice' ? 'tutorial' : state === 'end' ? 'victory' :
      stageIndex === 5 && ['play','failed','win'].includes(state) ? 'midnight' : 'magic'
    if (name !== wanted) {
      request++
      pending = false
      if (name === 'victory' || wanted === 'victory') {
        close(current)
        close(outgoing)
        current = outgoing = null
        positions.clear()
        victoryDone = false
      }
      wanted = name
    }
    const now = ctx?.currentTime || 0
    duckFrom = duckLevel(now)
    duck = bonus ? .44 : state === 'final' ? 0 : 1
    duckAt = now
    duckLength = state === 'final' ? 5 : state === 'end' ? 0 : fadeSeconds
    if (state === 'map' && stageIndex === 4 && ctx && music.gain.value) asset('midnight')
    if (state === 'final' && ctx) asset('victory')
    if (state === 'end' && (!ctx || !music.gain.value)) victoryDone = true
    ensureTrack()
    playScore()
  }
  function cancel() {
    for (const source of voices) {
      source.stop()
      source.disconnect()
    }
    voices.clear()
  }
  function mix() {
    if (!ctx) return
    music.gain.value = prefs.muted || frozen || !prefs.music ? 0 : prefs.musicVolume / 100
    effects.gain.value = prefs.muted || frozen || !prefs.effects ? 0 : prefs.effectsVolume / 100
    if (prefs.muted || !prefs.effects || !prefs.effectsVolume) cancel()
    if (!frozen) {
      ensureTrack()
      playScore()
    }
  }
  function unlock() {
    if (document.hidden || frozen || phase === 'loading') return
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
      if (current?.blocked && music.gain.value && current.name !== 'victory') {
        current.blocked = false
        playElement(current)
      }
    } catch { /* Sound is optional on restricted devices. */ }
  }
  function freeze(value) {
    if (value === frozen) return
    frozen = value
    if (!ctx) return
    for (const item of [current,outgoing]) {
      if (!item?.media) continue
      if (value) item.media.pause()
      else if (!item.media.ended) playElement(item)
    }
    mix()
    if (value) ctx.suspend().catch(() => {})
    else ctx.resume().catch(() => {})
  }
  function reset() {
    cancel()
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
    voices.add(osc)
    osc.onended = () => { voices.delete(osc); osc.disconnect(); env.disconnect() }
    osc.start(at)
    osc.stop(at + length + .01)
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
  return {unlock,freeze,mix,reset,scene,playScore,cue}
})()

