// Tiny particle pool: boat wake, delivery confetti, volcano smoke,
// fireflies over the grass and sparkles on golden shells.
export class Particles {
  constructor() { this.list = []; }

  spawn(x, y, opts = {}) {
    if (this.list.length > 700) return;
    this.list.push({
      x, y,
      vx: opts.vx ?? 0, vy: opts.vy ?? 0,
      life: 0, maxLife: opts.life ?? 1,
      size: opts.size ?? 4,
      color: opts.color ?? '#ffffff',
      gravity: opts.gravity ?? 0,
      drag: opts.drag ?? 0,
      shape: opts.shape ?? 'circle',
      spin: (Math.random() - 0.5) * 9,
      angle: Math.random() * Math.PI * 2,
    });
  }

  burst(x, y, count, colors, speed = 130, life = 0.9, size = 5) {
    for (let i = 0; i < count; i++) {
      const a = Math.random() * Math.PI * 2;
      const v = speed * (0.35 + Math.random() * 0.85);
      this.spawn(x, y, {
        vx: Math.cos(a) * v, vy: Math.sin(a) * v - 60,
        life: life * (0.6 + Math.random() * 0.7),
        size: size * (0.6 + Math.random() * 0.8),
        color: colors[i % colors.length],
        gravity: 190, drag: 1.6, shape: 'rect',
      });
    }
  }

  wake(x, y, angle) {
    this.spawn(x, y, {
      vx: -Math.cos(angle) * 26 + (Math.random() - 0.5) * 22,
      vy: -Math.sin(angle) * 26 + (Math.random() - 0.5) * 22,
      life: 1.5, size: 7 + Math.random() * 9,
      color: 'rgba(220,245,255,0.55)', drag: 1.2,
    });
  }

  smoke(x, y) {
    this.spawn(x + (Math.random() - 0.5) * 26, y, {
      vx: 14 + Math.random() * 16, vy: -34 - Math.random() * 22,
      life: 3.4, size: 15 + Math.random() * 20,
      color: 'rgba(235,225,235,0.34)', drag: 0.2,
    });
  }

  update(dt) {
    for (const p of this.list) {
      p.life += dt;
      p.vy += p.gravity * dt;
      const dragF = Math.max(0, 1 - p.drag * dt);
      p.vx *= dragF; p.vy *= dragF;
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.angle += p.spin * dt;
    }
    this.list = this.list.filter((p) => p.life < p.maxLife);
  }

  draw(ctx) {
    for (const p of this.list) {
      const t = 1 - p.life / p.maxLife;
      ctx.save();
      ctx.globalAlpha = Math.min(1, t * 1.6);
      ctx.translate(p.x, p.y);
      if (p.shape === 'rect') {
        ctx.rotate(p.angle);
        ctx.fillStyle = p.color;
        ctx.fillRect(-p.size / 2, -p.size / 3, p.size, p.size * 0.66);
      } else {
        ctx.fillStyle = p.color;
        ctx.beginPath();
        ctx.arc(0, 0, p.size * (0.5 + (1 - t) * 0.8), 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.restore();
    }
  }
}
