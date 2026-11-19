/*
姓名：赵雨欣 | 学号：24001011029 | 时间：2026-11-19 | 大模型：Tencent Hunyuan Hy
*/
'use strict';

(function zyx_startCanvasAnimation() {
  const zyx_canvas = document.getElementById('zyx_canvas');
  if (!zyx_canvas) {
    return;
  }

  const zyx_ctx = zyx_canvas.getContext('2d');
  const zyx_reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  const zyx_mouse = { x: -9999, y: -9999 };
  let zyx_width = 0;
  let zyx_height = 0;
  let zyx_particles = [];
  let zyx_frameId = 0;

  function zyx_resizeCanvas() {
    const zyx_dpr = Math.min(window.devicePixelRatio || 1, 2);
    zyx_width = window.innerWidth;
    zyx_height = window.innerHeight;
    zyx_canvas.width = Math.floor(zyx_width * zyx_dpr);
    zyx_canvas.height = Math.floor(zyx_height * zyx_dpr);
    zyx_ctx.setTransform(zyx_dpr, 0, 0, zyx_dpr, 0, 0);

    const zyx_count = Math.min(90, Math.max(30, Math.floor((zyx_width * zyx_height) / 16000)));
    zyx_particles = [];
    for (let zyx_index = 0; zyx_index < zyx_count; zyx_index += 1) {
      zyx_particles.push({
        x: Math.random() * zyx_width,
        y: Math.random() * zyx_height,
        vx: (Math.random() - 0.5) * 0.35,
        vy: (Math.random() - 0.5) * 0.35,
        radius: Math.random() * 1.6 + 0.8
      });
    }
  }

  function zyx_updateParticles() {
    zyx_particles.forEach(function zyx_move(zyx_particle) {
      const zyx_dx = zyx_particle.x - zyx_mouse.x;
      const zyx_dy = zyx_particle.y - zyx_mouse.y;
      const zyx_distance = Math.hypot(zyx_dx, zyx_dy);
      if (zyx_distance > 0 && zyx_distance < 130) {
        zyx_particle.vx += (zyx_dx / zyx_distance) * 0.012;
        zyx_particle.vy += (zyx_dy / zyx_distance) * 0.012;
      }

      zyx_particle.vx = Math.max(-0.8, Math.min(0.8, zyx_particle.vx));
      zyx_particle.vy = Math.max(-0.8, Math.min(0.8, zyx_particle.vy));
      zyx_particle.x += zyx_particle.vx;
      zyx_particle.y += zyx_particle.vy;

      if (zyx_particle.x < 0 || zyx_particle.x > zyx_width) {
        zyx_particle.vx *= -1;
      }
      if (zyx_particle.y < 0 || zyx_particle.y > zyx_height) {
        zyx_particle.vy *= -1;
      }
    });
  }

  function zyx_drawConnections() {
    for (let zyx_i = 0; zyx_i < zyx_particles.length; zyx_i += 1) {
      for (let zyx_j = zyx_i + 1; zyx_j < zyx_particles.length; zyx_j += 1) {
        const zyx_first = zyx_particles[zyx_i];
        const zyx_second = zyx_particles[zyx_j];
        const zyx_distance = Math.hypot(zyx_first.x - zyx_second.x, zyx_first.y - zyx_second.y);
        if (zyx_distance < 130) {
          const zyx_alpha = (1 - zyx_distance / 130) * 0.24;
          zyx_ctx.strokeStyle = `rgba(129, 140, 248, ${zyx_alpha})`;
          zyx_ctx.lineWidth = 1;
          zyx_ctx.beginPath();
          zyx_ctx.moveTo(zyx_first.x, zyx_first.y);
          zyx_ctx.lineTo(zyx_second.x, zyx_second.y);
          zyx_ctx.stroke();
        }
      }
    }
  }

  function zyx_drawParticles() {
    zyx_particles.forEach(function zyx_drawOne(zyx_particle) {
      zyx_ctx.beginPath();
      zyx_ctx.arc(zyx_particle.x, zyx_particle.y, zyx_particle.radius, 0, Math.PI * 2);
      zyx_ctx.fillStyle = 'rgba(94, 234, 212, 0.75)';
      zyx_ctx.shadowColor = 'rgba(94, 234, 212, 0.8)';
      zyx_ctx.shadowBlur = 8;
      zyx_ctx.fill();
      zyx_ctx.shadowBlur = 0;
    });
  }

  function zyx_renderFrame() {
    zyx_ctx.clearRect(0, 0, zyx_width, zyx_height);
    if (!zyx_reduceMotion) {
      zyx_updateParticles();
    }
    zyx_drawConnections();
    zyx_drawParticles();
  }

  function zyx_animate() {
    zyx_renderFrame();
    zyx_frameId = window.requestAnimationFrame(zyx_animate);
  }

  window.addEventListener('resize', function zyx_onResize() {
    zyx_resizeCanvas();
    if (zyx_reduceMotion) {
      zyx_renderFrame();
    }
  });

  window.addEventListener('mousemove', function zyx_onMouseMove(zyx_event) {
    zyx_mouse.x = zyx_event.clientX;
    zyx_mouse.y = zyx_event.clientY;
  });

  window.addEventListener('mouseout', function zyx_onMouseOut() {
    zyx_mouse.x = -9999;
    zyx_mouse.y = -9999;
  });

  document.addEventListener('visibilitychange', function zyx_onVisibilityChange() {
    if (zyx_reduceMotion) {
      return;
    }
    if (document.hidden) {
      window.cancelAnimationFrame(zyx_frameId);
    } else {
      zyx_frameId = window.requestAnimationFrame(zyx_animate);
    }
  });

  zyx_resizeCanvas();
  if (zyx_reduceMotion) {
    zyx_renderFrame();
  } else {
    zyx_animate();
  }
})();
