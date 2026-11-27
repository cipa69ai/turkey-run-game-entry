// Farmer Buck, the chaser: he never stops walking in from the left, and
// every stumble the turkey makes lets him close the gap. If he reaches
// the turkey, dinner is served. He also hurls the occasional carving
// knife once the turkey reaches the barn.
import { clamp } from './rng.js';

export class Farmer {
  constructor() {
    this.reset();
  }

  reset() {
    // gap: pixels between the farmer and the turkey. 0 means caught.
    this.gap = 150;
    this.walkPhase = 0;
    this.throwTimer = 3.5;
    this.grumbling = 0;
  }

  // Called when the turkey stumbles: the farmer surges forward.
  surge(amount) {
    this.gap = Math.max(0, this.gap - amount);
    this.grumbling = 0.8;
  }

  // Called on clean stretches: the turkey pulls away a little.
  fallBehind(amount) {
    this.gap = Math.min(220, this.gap + amount);
  }

  update(dt, speed, stage, wantKnife) {
    this.walkPhase += dt * 7;
    if (this.grumbling > 0) this.grumbling -= dt;
    // He walks a touch slower than the turkey runs, so clean play
    // slowly opens the gap again.
    this.gap = clamp(this.gap + (speed * 0.12 - 26) * dt, 0, 220);
    this.throwTimer -= dt;
    if (wantKnife && this.throwTimer <= 0) {
      this.throwTimer = 2.6 + Math.random() * 1.6;
      return true;
    }
    return false;
  }

  caught() {
    return this.gap <= 0;
  }

  draw(ctx, turkeyX, groundY) {
    const x = Math.max(30, turkeyX - this.gap - 46);
    const bob = Math.sin(this.walkPhase * 2) * 2;
    ctx.save();
    ctx.translate(x, groundY + bob);

    // Legs, mid-stride.
    const step = Math.sin(this.walkPhase * 2) * 12;
    ctx.strokeStyle = '#2c3e50';
    ctx.lineWidth = 7;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(-8, -52);
    ctx.lineTo(-8 + step, 0);
    ctx.moveTo(8, -52);
    ctx.lineTo(8 - step, 0);
    ctx.stroke();

    // Overalls and shirt.
    ctx.fillStyle = '#2471a3';
    ctx.fillRect(-20, -96, 40, 48);
    ctx.fillStyle = '#c0392b';
    ctx.fillRect(-20, -96, 40, 16);
    ctx.fillStyle = '#2471a3';
    ctx.fillRect(-14, -96, 6, 26);
    ctx.fillRect(8, -96, 6, 26);

    // Arms pumping as he runs; one arm holds the carving knife.
    const swing = Math.sin(this.walkPhase * 2) * 0.6;
    ctx.strokeStyle = '#c0392b';
    ctx.lineWidth = 7;
    ctx.beginPath();
    ctx.moveTo(-16, -88);
    ctx.lineTo(-30, -66 + swing * 10);
    ctx.moveTo(16, -88);
    ctx.lineTo(34, -70 - swing * 10);
    ctx.stroke();
    // Carving knife glinting in his hand.
    ctx.save();
    ctx.translate(34, -72 - swing * 10);
    ctx.rotate(0.7);
    ctx.fillStyle = '#d5dbdb';
    ctx.fillRect(0, -3, 26, 6);
    ctx.fillStyle = '#5d4037';
    ctx.fillRect(-10, -3, 10, 6);
    ctx.restore();

    // Head, moustache and straw hat.
    ctx.fillStyle = '#f0c297';
    ctx.beginPath();
    ctx.arc(0, -112, 15, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#6e5100';
    ctx.beginPath();
    ctx.ellipse(0, -106, 12, 5, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#f5d76e';
    ctx.beginPath();
    ctx.ellipse(0, -124, 22, 5, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#d4ac0d';
    ctx.beginPath();
    ctx.ellipse(0, -132, 13, 9, 0, 0, Math.PI * 2);
    ctx.fill();
    // Angry eyes.
    ctx.strokeStyle = '#1a1a1a';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(-9, -118);
    ctx.lineTo(-2, -115);
    ctx.moveTo(9, -118);
    ctx.lineTo(2, -115);
    ctx.stroke();

    if (this.grumbling > 0) {
      ctx.fillStyle = '#ffffff';
      ctx.font = 'bold 15px "Trebuchet MS", sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText('COME BACK HERE!', 10, -152);
    }
    ctx.restore();
  }
}
