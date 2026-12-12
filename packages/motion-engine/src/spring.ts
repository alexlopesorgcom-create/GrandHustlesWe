/**
 * Damped harmonic oscillator integrated with semi-implicit Euler at a fixed 240 Hz
 * sub-step, so behaviour is identical at 30, 60 or 120 fps.
 */
export interface SpringConfig {
  stiffness: number;
  damping: number;
  mass: number;
  restDelta?: number;
  restSpeed?: number;
}

export const SPRINGS = {
  /** UI elements settling into place. */
  gentle: { stiffness: 140, damping: 22, mass: 1 },
  /** Buttons, toggles, magnetic hover. */
  snappy: { stiffness: 420, damping: 32, mass: 1 },
  /** Heavy objects (3D products, the isotipo): slow to start, no wobble. */
  heavy: { stiffness: 70, damping: 20, mass: 1.8 },
  /** Playful overshoot for confirmations (flower added to the bouquet). */
  bouncy: { stiffness: 260, damping: 14, mass: 1 },
} satisfies Record<string, SpringConfig>;

export const criticalDamping = (stiffness: number, mass: number) => 2 * Math.sqrt(stiffness * mass);

const SUBSTEP = 1 / 240;

export class Spring {
  value: number;
  velocity = 0;
  target: number;
  private readonly cfg: Required<SpringConfig>;

  constructor(initial: number, config: SpringConfig = SPRINGS.gentle) {
    this.value = initial;
    this.target = initial;
    this.cfg = { restDelta: 0.0005, restSpeed: 0.001, ...config };
  }

  set(target: number) {
    this.target = target;
    return this;
  }

  /** Teleport without animation (e.g. reduced motion). */
  jump(value: number) {
    this.value = value;
    this.target = value;
    this.velocity = 0;
    return this;
  }

  get settled(): boolean {
    return Math.abs(this.target - this.value) < this.cfg.restDelta && Math.abs(this.velocity) < this.cfg.restSpeed;
  }

  /** Advance by dt seconds. Returns true once at rest. */
  step(dt: number): boolean {
    const { stiffness: k, damping: c, mass: m } = this.cfg;
    let remaining = Math.min(dt, 0.1);
    while (remaining > 1e-9) {
      const h = Math.min(SUBSTEP, remaining);
      const force = -k * (this.value - this.target) - c * this.velocity;
      this.velocity += (force / m) * h;
      this.value += this.velocity * h;
      remaining -= h;
    }
    if (this.settled) {
      this.value = this.target;
      this.velocity = 0;
      return true;
    }
    return false;
  }
}
