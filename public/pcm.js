class Pcm extends AudioWorkletProcessor {
  constructor() {
    super()
    this.ratio = sampleRate / 16000
    this.pos = 0
    this.sum = 0
    this.count = 0
    this.out = new Int16Array(1600)
    this.n = 0
  }
  process(inputs) {
    const ch = inputs[0][0]
    if (!ch) return true
    for (let i = 0; i < ch.length; i++) {
      this.sum += ch[i]
      this.count++
      this.pos++
      if (this.pos >= this.ratio) {
        this.pos -= this.ratio
        const v = Math.max(-1, Math.min(1, this.sum / this.count))
        this.out[this.n++] = v < 0 ? v * 32768 : v * 32767
        this.sum = 0
        this.count = 0
        if (this.n === this.out.length) {
          const buf = this.out.slice().buffer
          this.port.postMessage(buf, [buf])
          this.n = 0
        }
      }
    }
    return true
  }
}
registerProcessor('pcm', Pcm)
