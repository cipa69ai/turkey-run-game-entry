// Gobbles, the turkey: physics, animation and drawing. The turkey runs at
// a fixed screen x while the world scrolls past; it can jump (variable
// height while the key is held) and duck low to slip under branches.
import { clamp } from './rng.js';

export const GROUND_Y = 452;
export const TURKEY_X = 210;

export class Turkey {
  constructor() {
    this.reset();
  }

  reset() {
    this.x = TURKEY_X;
    this.y = GROUND_Y;
    this.vy = 0;
    this.width = 52;
    this.height = 62;
    this.onGround = true;
    this.ducking = false;
    this.runPhase = 0;
    this.stumble = 0; // seconds of wobble after a hit
    this.blink = 0; // invulnerability flash after a hit
  }

  jump() {
    if (this.onGround && !this.ducking) {
      this.vy = -640;
      this.onGround = false;
      return true;
    }
    return false;
  }

  holdJump() {
    // Holding the jump key softens gravity, so a longer hold jumps higher.
    if (!this.onGround && this.vy < -180) this.vy += 26;
  }

  duck(active) {
    this.ducking = active && this.onGround;
  }

  update(dt, speed) {
    this.runPhase += dt * (this.onGround ? speed / 26 : 6);
    if (this.stumble > 0) this.stumble -= dt;
    if (this.blink > 0) this.blink -= dt;
    if (!this.onGround) {
      this.vy += 1680 * dt;
      this.y += this.vy * dt;
      if (this.y >= GROUND_Y) {
        this.y = GROUND_Y;
        this.vy = 0;
        this.onGround = true;
      }
    }
  }

  hitbox() {
    const h = this.ducking ? 34 : this.height;
    return {
      x: this.x - 22,
      y: this.y - h,
      w: 46,
      h,
    };
  }

  draw(ctx) {
    const bob = this.onGround && !this.ducking ? Math.sin(this.runPhase) * 3 : 0;
    const wobble = this.stumble > 0 ? Math.sin(this.stumble * 34) * 5 : 0;
    const y = this.y + bob;
    ctx.save();
    ctx.translate(this.x + wobble, y);
    if (this.blink > 0 && Math.floor(this.blink * 12) % 2 === 0) ctx.globalAlpha = 0.35;

    // Tail feathers: a fan of autumn colours behind the body.
    const tailColors = ['#c0392b', '#e67e22', '#f39c12', '#d35400', '#a93226'];
    ctx.save();
    ctx.rotate(this.ducking ? -0.9 : -0.25);
    for (let i = 0; i < 5; i++) {
      const spread = (i - 2) * 0.42;
      ctx.save();
      ctx.rotate(spread);
      ctx.fillStyle = tailColors[i];
      ctx.beginPath();
      ctx.ellipse(-20, -26, 9, 26, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#f9e79f';
      ctx.beginPath();
      ctx.ellipse(-20, -42, 4, 9, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }
    ctx.restore();

    // Body.
    const bodyH = this.ducking ? 30 : 44;
    const bodyW = this.ducking ? 52 : 42;
    ctx.fillStyle = '#7b4a2b';
    ctx.beginPath();
    ctx.ellipse(0, -bodyH / 2, bodyW / 2, bodyH / 2, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#93592f';
    ctx.beginPath();
    ctx.ellipse(-4, -bodyH / 2 - 4, 15, 12, 0, 0, Math.PI * 2);
    ctx.fill();

    // Wing, flapping with the run.
    const flap = this.onGround ? Math.sin(this.runPhase * 1.6) * 0.5 : -0.7;
    ctx.save();
    ctx.translate(-2, -bodyH / 2);
    ctx.rotate(flap);
    ctx.fillStyle = '#5d3a1f';
    ctx.beginPath();
    ctx.ellipse(-8, 2, 16, 9, -0.4, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();

    // Legs: two quick feet while running.
    if (this.onGround && !this.ducking) {
      const step = Math.sin(this.runPhase * 2) * 10;
      ctx.strokeStyle = '#e67e22';
      ctx.lineWidth = 4;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(-6, -4);
      ctx.lineTo(-6 + step, 0);
      ctx.moveTo(8, -4);
      ctx.lineTo(8 - step, 0);
      ctx.stroke();
    }

    // Neck and head.
    const neckTop = this.ducking ? -bodyH - 2 : -bodyH - 14;
    ctx.strokeStyle = '#c47a4a';
    ctx.lineWidth = 9;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(12, -bodyH + 6);
    ctx.lineTo(16, neckTop + 8);
    ctx.stroke();
    ctx.fillStyle = '#a04000';
    ctx.beginPath();
    ctx.arc(17, neckTop, 11, 0, Math.PI * 2);
    ctx.fill();
    // Wattle and beak.
    ctx.fillStyle = '#e74c3c';
    ctx.beginPath();
    ctx.ellipse(20, neckTop + 8, 4, 7, 0.2, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#f39c12';
    ctx.beginPath();
    ctx.moveTo(26, neckTop - 2);
    ctx.lineTo(38, neckTop + 2);
    ctx.lineTo(26, neckTop + 6);
    ctx.closePath();
    ctx.fill();
    // Eye, always looking forward (and a little worried).
    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.arc(20, neckTop - 4, 4, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#1a1a1a';
    ctx.beginPath();
    ctx.arc(21.5, neckTop - 4, 2, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }
}
