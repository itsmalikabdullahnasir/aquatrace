/** Lets the water be heard: one drop every three months, lower when the water is lower. */
export class WaterSound {
  private c = new AudioContext();
  private out = this.c.createGain();
  constructor() {
    const { c } = this, echo = c.createDelay(1), back = c.createGain(), wet = c.createGain();
    echo.delayTime.value = 0.29; back.gain.value = 0.38; wet.gain.value = 0.4;
    this.out.connect(c.destination); this.out.connect(echo); echo.connect(back).connect(echo); echo.connect(wet).connect(c.destination);
  }
  drop(hz: number, soft: number) {
    const { c } = this, t = c.currentTime;
    for (const [times, loud, long] of [[1, 0.2, 0.7], [2.01, 0.06, 0.3], [0.5, 0.1, 1.1]] as const) {
      const o = c.createOscillator(), g = c.createGain();
      o.frequency.setValueAtTime(hz * times * 1.12, t); o.frequency.exponentialRampToValueAtTime(hz * times, t + 0.05);
      g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(loud * soft, t + 0.012); g.gain.exponentialRampToValueAtTime(0.0001, t + long);
      o.connect(g).connect(this.out); o.start(t); o.stop(t + long + 0.05);
    }
  }
  close() { void this.c.close(); }
}
