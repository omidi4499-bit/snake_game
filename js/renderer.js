// 60fps Canvas 2D renderer with smooth segment interpolation, fruits, particles, and level thumbnails

(function (global) {
  class SnakeRenderer {
    constructor(canvas, gridSize) {
      this.canvas = canvas;
      this.ctx = canvas.getContext("2d");
      this.gridSize = gridSize;
      this.particles = [];
      this.popups = [];
      this.flashAlpha = 0;
    }

    resizeForDPR() {
      const rect = this.canvas.getBoundingClientRect();
      const size = Math.max(300, Math.round(rect.width || 600));
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      const target = Math.round(size * dpr);
      if (this.canvas.width !== target || this.canvas.height !== target) {
        this.canvas.width = target;
        this.canvas.height = target;
      }
      return { width: target, height: target, cell: target / this.gridSize };
    }

    spawnEatParticles(gridX, gridY, color, count = 14) {
      const cell = this.canvas.width / this.gridSize;
      const cx = (gridX + 0.5) * cell;
      const cy = (gridY + 0.5) * cell;
      for (let i = 0; i < count; i++) {
        const angle = (Math.PI * 2 * i) / count + (Math.random() - 0.5) * 0.4;
        const speed = (1.4 + Math.random() * 2.8) * (cell / 30);
        this.particles.push({
          x: cx,
          y: cy,
          vx: Math.cos(angle) * speed,
          vy: Math.sin(angle) * speed,
          radius: (2.5 + Math.random() * 3) * (cell / 30),
          alpha: 1,
          color,
        });
      }
    }

    spawnPopup(gridX, gridY, text, color = "#fef08a") {
      const cell = this.canvas.width / this.gridSize;
      this.popups.push({
        x: (gridX + 0.5) * cell,
        y: (gridY + 0.2) * cell,
        text,
        color,
        alpha: 1,
        vy: -0.9 * (cell / 30),
      });
    }

    triggerCrashFlash() {
      this.flashAlpha = 0.48;
    }

    clearEffects() {
      this.particles = [];
      this.popups = [];
      this.flashAlpha = 0;
    }

    updateEffects(dtMs) {
      const step = dtMs / 16.67;
      for (let i = this.particles.length - 1; i >= 0; i--) {
        const p = this.particles[i];
        p.x += p.vx * step;
        p.y += p.vy * step;
        p.vx *= 0.94;
        p.vy *= 0.94;
        p.alpha -= 0.032 * step;
        if (p.alpha <= 0) this.particles.splice(i, 1);
      }

      for (let i = this.popups.length - 1; i >= 0; i--) {
        const pop = this.popups[i];
        pop.y += pop.vy * step;
        pop.alpha -= 0.022 * step;
        if (pop.alpha <= 0) this.popups.splice(i, 1);
      }

      if (this.flashAlpha > 0) {
        this.flashAlpha = Math.max(0, this.flashAlpha - 0.025 * step);
      }
    }

    render(state, interp, timeMs) {
      const { width, height, cell } = this.resizeForDPR();
      const ctx = this.ctx;
      const theme = state.level.theme;

      // 1. Checkerboard Turf
      for (let y = 0; y < this.gridSize; y++) {
        for (let x = 0; x < this.gridSize; x++) {
          ctx.fillStyle = (x + y) % 2 === 0 ? theme.bgA : theme.bgB;
          ctx.fillRect(x * cell, y * cell, Math.ceil(cell), Math.ceil(cell));
        }
      }

      // 2. Portal border indicator if wrapWalls is enabled
      if (state.level.wrapWalls) {
        ctx.save();
        ctx.strokeStyle = "rgba(56, 189, 248, 0.55)";
        ctx.lineWidth = Math.max(3, cell * 0.14);
        ctx.setLineDash([cell * 0.45, cell * 0.35]);
        ctx.lineDashOffset = -(timeMs * 0.03);
        ctx.strokeRect(2, 2, width - 4, height - 4);
        ctx.restore();
      }

      // 3. Walls / Obstacles
      for (const w of state.level.walls) {
        this.drawWall(ctx, w.x * cell, w.y * cell, cell, theme);
      }

      // 4. Primary Fruit & Optional Golden Bonus Fruit
      if (state.fruit) {
        this.drawFruit(ctx, state.fruit, cell, timeMs, false);
      }
      if (state.goldenFruit) {
        this.drawFruit(ctx, state.goldenFruit, cell, timeMs, true);
      }

      // 5. Snake (with smooth interpolation between prevSnake and snake)
      this.drawSnake(ctx, state, cell, interp, timeMs);

      // 6. Particles & Score Popups
      for (const p of this.particles) {
        ctx.save();
        ctx.globalAlpha = Math.max(0, p.alpha);
        ctx.fillStyle = p.color;
        ctx.beginPath();
        ctx.arc(p.x, p.y, p.radius, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      }

      for (const pop of this.popups) {
        ctx.save();
        ctx.globalAlpha = Math.max(0, pop.alpha);
        ctx.font = `800 ${Math.round(cell * 0.48)}px "Inter", system-ui, sans-serif`;
        ctx.textAlign = "center";
        ctx.fillStyle = "rgba(0,0,0,0.55)";
        ctx.fillText(pop.text, pop.x + 1, pop.y + 1);
        ctx.fillStyle = pop.color;
        ctx.fillText(pop.text, pop.x, pop.y);
        ctx.restore();
      }

      if (this.flashAlpha > 0) {
        ctx.fillStyle = `rgba(244, 63, 94, ${this.flashAlpha})`;
        ctx.fillRect(0, 0, width, height);
      }
    }

    drawWall(ctx, px, py, cell, theme) {
      const pad = cell * 0.07;
      const r = cell * 0.22;
      const x = px + pad;
      const y = py + pad;
      const s = cell - pad * 2;

      ctx.save();
      ctx.fillStyle = theme.wallFill;
      this.roundRect(ctx, x, y, s, s, r);
      ctx.fill();

      // Inner bevel highlight
      ctx.strokeStyle = theme.wallEdge;
      ctx.globalAlpha = 0.6;
      ctx.lineWidth = Math.max(1.2, cell * 0.06);
      this.roundRect(ctx, x + 1, y + 1, s - 2, s - 2, r * 0.8);
      ctx.stroke();

      // Subtle center core
      ctx.globalAlpha = 0.18;
      ctx.fillStyle = "#ffffff";
      this.roundRect(ctx, x + s * 0.26, y + s * 0.26, s * 0.48, s * 0.48, r * 0.4);
      ctx.fill();
      ctx.restore();
    }

    drawFruit(ctx, fruit, cell, timeMs, isGolden) {
      const bob = Math.sin(timeMs * 0.0055 + fruit.x) * (cell * 0.06);
      const pulse = 1 + Math.sin(timeMs * 0.007) * 0.05;
      const cx = (fruit.x + 0.5) * cell;
      const cy = (fruit.y + 0.52) * cell + bob;
      const radius = cell * (isGolden ? 0.36 : 0.34) * pulse;

      ctx.save();

      // Ambient glow
      const grad = ctx.createRadialGradient(cx, cy, radius * 0.2, cx, cy, cell * 0.72);
      grad.addColorStop(0, fruit.type.color + "66");
      grad.addColorStop(1, "transparent");
      ctx.fillStyle = grad;
      ctx.beginPath();
      ctx.arc(cx, cy, cell * 0.72, 0, Math.PI * 2);
      ctx.fill();

      // Countdown ring for golden bonus fruit
      if (isGolden && fruit.expiresAt) {
        const remaining = Math.max(0, fruit.expiresAt - timeMs);
        const ratio = Math.min(1, remaining / fruit.durationMs);
        ctx.strokeStyle = "#fde047";
        ctx.lineWidth = Math.max(2, cell * 0.08);
        ctx.beginPath();
        ctx.arc(cx, cy, cell * 0.45, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * ratio);
        ctx.stroke();
      }

      if (isGolden) {
        // Draw 5-point starfruit
        this.drawStar(ctx, cx, cy, 5, radius * 1.08, radius * 0.52);
        ctx.fillStyle = fruit.type.color;
        ctx.fill();
        ctx.strokeStyle = fruit.type.highlight;
        ctx.lineWidth = Math.max(1.2, cell * 0.05);
        ctx.stroke();
      } else {
        // Fruit body
        ctx.fillStyle = fruit.type.color;
        ctx.beginPath();
        ctx.arc(cx, cy, radius, 0, Math.PI * 2);
        ctx.fill();

        // Gloss highlight
        ctx.fillStyle = fruit.type.highlight;
        ctx.globalAlpha = 0.65;
        ctx.beginPath();
        ctx.ellipse(cx - radius * 0.3, cy - radius * 0.3, radius * 0.26, radius * 0.16, -0.6, 0, Math.PI * 2);
        ctx.fill();
        ctx.globalAlpha = 1;

        // Stem & leaf
        ctx.strokeStyle = "#78350f";
        ctx.lineWidth = Math.max(1.5, cell * 0.07);
        ctx.lineCap = "round";
        ctx.beginPath();
        ctx.moveTo(cx, cy - radius * 0.85);
        ctx.quadraticCurveTo(cx + cell * 0.04, cy - radius * 1.25, cx + cell * 0.1, cy - radius * 1.25);
        ctx.stroke();

        ctx.fillStyle = fruit.type.leaf;
        ctx.beginPath();
        ctx.ellipse(cx + cell * 0.13, cy - radius * 1.05, cell * 0.12, cell * 0.06, -0.45, 0, Math.PI * 2);
        ctx.fill();
      }

      ctx.restore();
    }

    drawSnake(ctx, state, cell, interp, timeMs) {
      const { snake, prevSnake, dir, level } = state;
      const theme = level.theme;
      if (!snake.length) return;

      const t = state.status === "playing" ? Math.min(1, Math.max(0, interp)) : 1;

      // Compute interpolated centers for every segment
      const pts = snake.map((seg, i) => {
        const prev = prevSnake[i] || prevSnake[prevSnake.length - 1] || seg;
        const dx = seg.x - prev.x;
        const dy = seg.y - prev.y;
        // Avoid interpolating across a wrap-around jump
        const wrapped = Math.abs(dx) > 1 || Math.abs(dy) > 1;
        const ix = wrapped ? seg.x : prev.x + dx * t;
        const iy = wrapped ? seg.y : prev.y + dy * t;
        return {
          x: (ix + 0.5) * cell,
          y: (iy + 0.5) * cell,
          gridX: seg.x,
          gridY: seg.y,
        };
      });

      // Draw from tail to head so the head cleanly sits on top
      for (let i = pts.length - 1; i >= 0; i--) {
        const p = pts[i];
        const progress = pts.length > 1 ? i / (pts.length - 1) : 0;
        const radius = cell * (i === 0 ? 0.44 : 0.41 - progress * 0.13);

        ctx.save();
        if (i === 0) {
          ctx.shadowColor = theme.snakeHead;
          ctx.shadowBlur = cell * 0.35;
          ctx.fillStyle = theme.snakeHead;
        } else {
          ctx.fillStyle = i % 2 === 0 ? theme.snakeBody : theme.snakeHead + "dd";
        }

        ctx.beginPath();
        ctx.arc(p.x, p.y, radius, 0, Math.PI * 2);
        ctx.fill();

        // Dorsal accent stripe on body segments
        if (i > 0 && i < pts.length - 1) {
          ctx.fillStyle = theme.snakeBelly;
          ctx.globalAlpha = 0.25;
          ctx.beginPath();
          ctx.arc(p.x, p.y, radius * 0.42, 0, Math.PI * 2);
          ctx.fill();
        }
        ctx.restore();
      }

      // Draw expressive eyes & subtle tongue on head
      const head = pts[0];
      const angle = this.dirToAngle(dir);
      const lookTarget = state.goldenFruit || state.fruit;
      let tongueOut = false;
      if (lookTarget) {
        const dist = Math.hypot(lookTarget.x - snake[0].x, lookTarget.y - snake[0].y);
        tongueOut = dist <= 3.2 && Math.sin(timeMs * 0.018) > 0.1;
      }

      ctx.save();
      ctx.translate(head.x, head.y);
      ctx.rotate(angle);

      // Flickering forked tongue when near fruit
      if (tongueOut && state.status === "playing") {
        const len = cell * 0.42;
        ctx.strokeStyle = "#fb7185";
        ctx.lineWidth = Math.max(1.5, cell * 0.06);
        ctx.beginPath();
        ctx.moveTo(cell * 0.36, 0);
        ctx.lineTo(cell * 0.36 + len, 0);
        ctx.lineTo(cell * 0.36 + len + cell * 0.1, -cell * 0.08);
        ctx.moveTo(cell * 0.36 + len, 0);
        ctx.lineTo(cell * 0.36 + len + cell * 0.1, cell * 0.08);
        ctx.stroke();
      }

      // Eyes
      const eyeOffsetX = cell * 0.14;
      const eyeOffsetY = cell * 0.19;
      const eyeR = cell * 0.11;
      const pupilR = cell * 0.058;

      for (const side of [-1, 1]) {
        ctx.fillStyle = "#ffffff";
        ctx.beginPath();
        ctx.arc(eyeOffsetX, side * eyeOffsetY, eyeR, 0, Math.PI * 2);
        ctx.fill();

        ctx.fillStyle = "#06100c";
        ctx.beginPath();
        ctx.arc(eyeOffsetX + eyeR * 0.28, side * eyeOffsetY, pupilR, 0, Math.PI * 2);
        ctx.fill();
      }

      ctx.restore();
    }

    dirToAngle(dir) {
      switch (dir) {
        case "UP": return -Math.PI / 2;
        case "DOWN": return Math.PI / 2;
        case "LEFT": return Math.PI;
        case "RIGHT":
        default: return 0;
      }
    }

    roundRect(ctx, x, y, w, h, r) {
      ctx.beginPath();
      ctx.moveTo(x + r, y);
      ctx.lineTo(x + w - r, y);
      ctx.quadraticCurveTo(x + w, y, x + w, y + r);
      ctx.lineTo(x + w, y + h - r);
      ctx.quadraticCurveTo(x + w, y + h, x + w - r, y + h);
      ctx.lineTo(x + r, y + h);
      ctx.quadraticCurveTo(x, y + h, x, y + h - r);
      ctx.lineTo(x, y + r);
      ctx.quadraticCurveTo(x, y, x + r, y);
      ctx.closePath();
    }

    drawStar(ctx, cx, cy, spikes, outerR, innerR) {
      let rot = (Math.PI / 2) * 3;
      const step = Math.PI / spikes;
      ctx.beginPath();
      ctx.moveTo(cx, cy - outerR);
      for (let i = 0; i < spikes; i++) {
        ctx.lineTo(cx + Math.cos(rot) * outerR, cy + Math.sin(rot) * outerR);
        rot += step;
        ctx.lineTo(cx + Math.cos(rot) * innerR, cy + Math.sin(rot) * innerR);
        rot += step;
      }
      ctx.lineTo(cx, cy - outerR);
      ctx.closePath();
    }

    // Static mini-preview renderer for Start Interface level cards
    static renderLevelThumbnail(canvas, level, gridSize) {
      const ctx = canvas.getContext("2d");
      const w = canvas.width;
      const h = canvas.height;
      const cell = w / gridSize;

      ctx.fillStyle = level.theme.bgB;
      ctx.fillRect(0, 0, w, h);

      if (level.wrapWalls) {
        ctx.strokeStyle = "rgba(56, 189, 248, 0.75)";
        ctx.lineWidth = 2;
        ctx.setLineDash([4, 3]);
        ctx.strokeRect(1, 1, w - 2, h - 2);
        ctx.setLineDash([]);
      }

      ctx.fillStyle = level.theme.wallEdge;
      for (const wall of level.walls) {
        ctx.fillRect(wall.x * cell, wall.y * cell, Math.max(1.5, cell), Math.max(1.5, cell));
      }

      // Draw tiny snake spawn preview
      ctx.fillStyle = level.theme.snakeHead;
      ctx.fillRect(level.spawn.x * cell, level.spawn.y * cell, cell * 1.4, cell * 1.4);
    }
  }

  global.SnakeRenderer = SnakeRenderer;
})(window);
