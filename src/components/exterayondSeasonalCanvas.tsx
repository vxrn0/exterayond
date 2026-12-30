import {onCleanup, onMount} from 'solid-js';

export type SeasonalEffectKind = 'snow' | 'fireworks' | 'blossom' | 'autumn';
export type SeasonalScopeKind = 'header' | 'chat' | 'both';

interface Snowflake {
  x: number;
  y: number;
  r: number;
  vy: number;
  vx: number;
  phase: number;
  alpha: number;
}

interface FireworkParticle {
  x: number;
  y: number;
  vx: number;
  vy: number;
  life: number;
  maxLife: number;
  color: string;
  size: number;
}

interface FireworkRocket {
  x: number;
  y: number;
  vy: number;
  targetY: number;
  color: string;
}

const FIREWORK_COLORS = [
  '#ff6b6b',
  '#ffd93d',
  '#6bcb77',
  '#4d96ff',
  '#c77dff',
  '#ff9f1c',
  '#ffffff'
];

export interface ExterayondSeasonalCanvasProps {
  effect: SeasonalEffectKind;
  scope: SeasonalScopeKind;
}

const ExterayondSeasonalCanvas = (props: ExterayondSeasonalCanvasProps) => {
  let canvasRef: HTMLCanvasElement | undefined;

  onMount(() => {
    const canvas = canvasRef;
    if(!canvas) return;
    const ctx = canvas.getContext('2d');
    if(!ctx) return;

    const motionQuery = window.matchMedia?.('(prefers-reduced-motion: reduce)');
    let reducedMotion = motionQuery?.matches ?? false;
    let rafId = 0;
    let lastTime = 0;
    let nextLaunchTimer = 0.6;
    let width = 1;
    let height = 1;
    let disposed = false;

    const flakes: Snowflake[] = [];
    const rockets: FireworkRocket[] = [];
    const particles: FireworkParticle[] = [];

    const seedSnow = () => {
      flakes.length = 0;
      const density = props.scope === 'header' ? 38 : props.scope === 'chat' ? 60 : 85;
      const areaFactor = Math.max(0.5, Math.min(2, (width * height) / (1280 * 720)));
      const count = Math.max(18, Math.round(density * areaFactor));
      for(let i = 0; i < count; i++) {
        flakes.push({
          x: Math.random() * width,
          y: Math.random() * height,
          r: 1.1 + Math.random() * 2.4,
          vy: 18 + Math.random() * 34,
          vx: (Math.random() - 0.5) * 14,
          phase: Math.random() * Math.PI * 2,
          alpha: 0.35 + Math.random() * 0.5
        });
      }
    };

    const resize = () => {
      const parent = canvas.parentElement;
      const rect = parent ? parent.getBoundingClientRect() : {width: window.innerWidth, height: window.innerHeight};
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      width = Math.max(1, rect.width);
      height = Math.max(1, rect.height);
      canvas.width = Math.max(1, Math.round(width * dpr));
      canvas.height = Math.max(1, Math.round(height * dpr));
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      if(props.effect === 'snow' || props.effect === 'blossom' || props.effect === 'autumn') {
        seedSnow();
      }
    };

    const launchFirework = () => {
      const color = FIREWORK_COLORS[Math.floor(Math.random() * FIREWORK_COLORS.length)];
      rockets.push({
        x: width * (0.12 + Math.random() * 0.76),
        y: height + 8,
        vy: -(height * (0.55 + Math.random() * 0.35) + 120),
        targetY: height * (props.scope === 'header' ? 0.15 + Math.random() * 0.45 : 0.14 + Math.random() * 0.38),
        color
      });
    };

    const burst = (x: number, y: number, color: string) => {
      const count = props.scope === 'header' ? 22 : 34;
      for(let i = 0; i < count; i++) {
        const angle = (Math.PI * 2 * i) / count + (Math.random() - 0.5) * 0.25;
        const speed = 45 + Math.random() * (props.scope === 'header' ? 85 : 140);
        particles.push({
          x,
          y,
          vx: Math.cos(angle) * speed,
          vy: Math.sin(angle) * speed,
          life: 0,
          maxLife: 0.9 + Math.random() * 0.65,
          color: Math.random() < 0.2 ? '#ffffff' : color,
          size: 1.4 + Math.random() * 1.8
        });
      }
    };

    const clearCanvas = () => {
      ctx.clearRect(0, 0, width, height);
    };

    const drawStaticFrame = () => {
      clearCanvas();
      if(props.effect === 'snow') {
        for(const f of flakes) {
          ctx.beginPath();
          ctx.fillStyle = `rgba(255, 255, 255, ${f.alpha * 0.7})`;
          ctx.arc(f.x, f.y, f.r, 0, Math.PI * 2);
          ctx.fill();
        }
      }
    };

    const stepSnow = (dt: number, nowSec: number) => {
      clearCanvas();
      const isBlossom = props.effect === 'blossom';
      const isAutumn = props.effect === 'autumn';
      for(const f of flakes) {
        f.y += f.vy * (isBlossom ? 0.72 : 1) * dt;
        f.x += (f.vx + Math.sin(nowSec * (isBlossom ? 1.3 : 0.9) + f.phase) * (isBlossom ? 22 : 14)) * dt;
        if(f.y - f.r > height) {
          f.y = -f.r;
          f.x = Math.random() * width;
        }
        if(f.x < -f.r) f.x = width + f.r;
        else if(f.x > width + f.r) f.x = -f.r;

        ctx.beginPath();
        if(isBlossom) {
          ctx.fillStyle = `rgba(255, 183, 197, ${f.alpha})`;
          ctx.ellipse(f.x, f.y, f.r * 1.4, f.r * 0.85, f.phase + nowSec * 0.8, 0, Math.PI * 2);
        } else if(isAutumn) {
          ctx.fillStyle = `rgba(232, 138, 58, ${f.alpha})`;
          ctx.ellipse(f.x, f.y, f.r * 1.5, f.r * 0.8, f.phase + nowSec * 0.6, 0, Math.PI * 2);
        } else {
          ctx.fillStyle = `rgba(255, 255, 255, ${f.alpha})`;
          ctx.arc(f.x, f.y, f.r, 0, Math.PI * 2);
        }
        ctx.fill();
      }
    };

    const stepFireworks = (dt: number) => {
      clearCanvas();
      nextLaunchTimer -= dt;
      if(nextLaunchTimer <= 0 && rockets.length < 3) {
        launchFirework();
        nextLaunchTimer = 1.4 + Math.random() * 1.8;
      }

      for(let i = rockets.length - 1; i >= 0; i--) {
        const r = rockets[i];
        r.y += r.vy * dt;
        r.vy += 120 * dt;
        ctx.beginPath();
        ctx.fillStyle = r.color;
        ctx.arc(r.x, r.y, 2, 0, Math.PI * 2);
        ctx.fill();

        if(r.y <= r.targetY || r.vy >= -20) {
          burst(r.x, r.y, r.color);
          rockets.splice(i, 1);
        }
      }

      for(let i = particles.length - 1; i >= 0; i--) {
        const p = particles[i];
        p.life += dt;
        if(p.life >= p.maxLife) {
          particles.splice(i, 1);
          continue;
        }
        p.x += p.vx * dt;
        p.y += p.vy * dt;
        p.vx *= 0.985;
        p.vy = p.vy * 0.985 + 95 * dt;
        const alpha = 1 - p.life / p.maxLife;
        ctx.beginPath();
        ctx.globalAlpha = Math.max(0, alpha);
        ctx.fillStyle = p.color;
        ctx.arc(p.x, p.y, p.size * (0.4 + 0.6 * alpha), 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.globalAlpha = 1;
    };

    const shouldRun = () => !disposed && !document.hidden && !reducedMotion;

    const tick = (nowMs: number) => {
      if(!shouldRun()) {
        rafId = 0;
        return;
      }
      const dt = lastTime ? Math.min(0.05, (nowMs - lastTime) / 1000) : 0.016;
      lastTime = nowMs;
      if(props.effect === 'snow' || props.effect === 'blossom' || props.effect === 'autumn') {
        stepSnow(dt, nowMs / 1000);
      } else {
        stepFireworks(dt);
      }
      rafId = requestAnimationFrame(tick);
    };

    const syncLoop = () => {
      if(shouldRun()) {
        if(!rafId) {
          lastTime = 0;
          rafId = requestAnimationFrame(tick);
        }
      } else {
        if(rafId) {
          cancelAnimationFrame(rafId);
          rafId = 0;
        }
        if(reducedMotion) {
          drawStaticFrame();
        }
      }
    };

    const onVisibilityChange = () => syncLoop();
    const onMotionChange = (event: MediaQueryListEvent) => {
      reducedMotion = event.matches;
      syncLoop();
    };

    resize();
    syncLoop();

    const resizeObserver = typeof ResizeObserver !== 'undefined' ? new ResizeObserver(resize) : undefined;
    if(resizeObserver && canvas.parentElement) {
      resizeObserver.observe(canvas.parentElement);
    }
    window.addEventListener('resize', resize);
    document.addEventListener('visibilitychange', onVisibilityChange);
    motionQuery?.addEventListener?.('change', onMotionChange);

    onCleanup(() => {
      disposed = true;
      if(rafId) cancelAnimationFrame(rafId);
      resizeObserver?.disconnect();
      window.removeEventListener('resize', resize);
      document.removeEventListener('visibilitychange', onVisibilityChange);
      motionQuery?.removeEventListener?.('change', onMotionChange);
      clearCanvas();
    });
  });

  return (
    <canvas
      ref={canvasRef}
      class="oe-seasonal-canvas"
      aria-hidden="true"
      style={{
        position: 'absolute',
        inset: '0',
        width: '100%',
        height: '100%',
        'pointer-events': 'none',
        'z-index': props.scope === 'header' ? '4' : '2'
      }}
    />
  );
};

export default ExterayondSeasonalCanvas;
