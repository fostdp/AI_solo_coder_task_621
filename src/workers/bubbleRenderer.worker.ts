import type { Bubble } from '../../shared/types';

interface RenderConfig {
  width: number;
  height: number;
  columnX: number;
  columnWidth: number;
  columnY: number;
  columnHeight: number;
  gridSize: number;
}

interface BubbleState {
  bubbles: Bubble[];
  concentrationGrid: number[][];
  oxygenLevel: number;
  mixingProgress: number;
}

interface RenderMessage {
  type: 'config' | 'update' | 'render' | 'init';
  config?: RenderConfig;
  bubbles?: Bubble[];
  concentrationGrid?: number[][];
  oxygenLevel?: number;
  mixingProgress?: number;
}

let offscreenCanvas: OffscreenCanvas | null = null;
let ctx: OffscreenCanvasRenderingContext2D | null = null;
let config: RenderConfig | null = null;

function initConfig(cfg: RenderConfig) {
  config = cfg;
  if (!offscreenCanvas) {
    offscreenCanvas = new OffscreenCanvas(cfg.width, cfg.height);
    ctx = offscreenCanvas.getContext('2d') as OffscreenCanvasRenderingContext2D;
  } else {
    offscreenCanvas.width = cfg.width;
    offscreenCanvas.height = cfg.height;
  }
}

function drawBackground() {
  if (!ctx || !config) return;

  const gradient = ctx.createLinearGradient(0, 0, 0, config.height);
  gradient.addColorStop(0, '#0f172a');
  gradient.addColorStop(1, '#1e293b');
  ctx.fillStyle = gradient;
  ctx.fillRect(0, 0, config.width, config.height);
}

function drawConcentrationHeatmap(grid: number[][]) {
  if (!ctx || !config) return;

  for (let row = 0; row < grid.length; row++) {
    for (let col = 0; col < grid[row].length; col++) {
      const concentration = grid[row][col];
      if (concentration > 0.01) {
        const alpha = concentration * 0.15;
        ctx.fillStyle = `rgba(100, 200, 255, ${alpha})`;
        ctx.fillRect(
          config.columnX + col * config.gridSize,
          config.columnY + row * config.gridSize,
          config.gridSize,
          config.gridSize
        );
      }
    }
  }
}

function drawColumn(oxygenLevel: number) {
  if (!ctx || !config) return;

  const liquidGradient = ctx.createLinearGradient(
    config.columnX,
    config.columnY,
    config.columnX,
    config.columnY + config.columnHeight
  );
  const blueIntensity = Math.floor(100 + oxygenLevel * 500);
  const greenIntensity = Math.floor(150 + oxygenLevel * 200);

  liquidGradient.addColorStop(0, `rgba(${Math.floor(10 + oxygenLevel * 30)}, ${greenIntensity}, ${blueIntensity}, 0.85)`);
  liquidGradient.addColorStop(0.5, `rgba(${Math.floor(5 + oxygenLevel * 20)}, ${Math.floor(greenIntensity * 0.9)}, ${Math.floor(blueIntensity * 0.9)}, 0.9)`);
  liquidGradient.addColorStop(1, `rgba(0, ${Math.floor(greenIntensity * 0.8)}, ${Math.floor(blueIntensity * 0.8)}, 0.95)`);

  ctx.fillStyle = liquidGradient;
  ctx.fillRect(config.columnX, config.columnY, config.columnWidth, config.columnHeight);

  ctx.strokeStyle = 'rgba(255, 255, 255, 0.2)';
  ctx.lineWidth = 3;
  ctx.strokeRect(config.columnX, config.columnY, config.columnWidth, config.columnHeight);

  ctx.strokeStyle = 'rgba(255, 255, 255, 0.05)';
  ctx.lineWidth = 1;
  for (let i = 1; i < 10; i++) {
    const y = config.columnY + (config.columnHeight / 10) * i;
    ctx.beginPath();
    ctx.moveTo(config.columnX, y);
    ctx.lineTo(config.columnX + config.columnWidth, y);
    ctx.stroke();
  }

  ctx.fillStyle = 'rgba(100, 150, 200, 0.3)';
  ctx.fillRect(config.columnX, config.columnY + config.columnHeight - 30, config.columnWidth, 30);

  ctx.fillStyle = 'rgba(150, 200, 255, 0.5)';
  for (let i = 0; i < 20; i++) {
    const x = config.columnX + 20 + (i / 20) * (config.columnWidth - 40);
    ctx.beginPath();
    ctx.arc(x, config.columnY + config.columnHeight - 15, 3, 0, Math.PI * 2);
    ctx.fill();
  }
}

function drawBubbles(bubbles: Bubble[]) {
  if (!ctx || !config) return;

  bubbles.forEach((bubble) => {
    const opacity = 0.4 + bubble.oxygenContent * 0.4;

    const gradient = ctx!.createRadialGradient(
      bubble.x - bubble.radius * 0.3,
      bubble.y - bubble.radius * 0.3,
      0,
      bubble.x,
      bubble.y,
      bubble.radius
    );
    gradient.addColorStop(0, `rgba(255, 255, 255, ${opacity})`);
    gradient.addColorStop(0.5, `rgba(200, 230, 255, ${opacity * 0.7})`);
    gradient.addColorStop(1, `rgba(150, 200, 255, ${opacity * 0.3})`);

    ctx!.beginPath();
    ctx!.arc(bubble.x, bubble.y, bubble.radius, 0, Math.PI * 2);
    ctx!.fillStyle = gradient;
    ctx!.fill();

    ctx!.beginPath();
    ctx!.arc(bubble.x - bubble.radius * 0.3, bubble.y - bubble.radius * 0.3, bubble.radius * 0.2, 0, Math.PI * 2);
    ctx!.fillStyle = `rgba(255, 255, 255, ${opacity * 0.8})`;
    ctx!.fill();

    ctx!.beginPath();
    ctx!.arc(bubble.x, bubble.y, bubble.radius, 0, Math.PI * 2);
    ctx!.strokeStyle = `rgba(255, 255, 255, ${opacity * 0.5})`;
    ctx!.lineWidth = 1;
    ctx!.stroke();
  });
}

function drawLabels(mixingProgress: number) {
  if (!ctx || !config) return;

  ctx.fillStyle = 'rgba(255, 255, 255, 0.7)';
  ctx.font = '12px Inter, sans-serif';
  ctx.textAlign = 'right';

  for (let i = 0; i <= 10; i++) {
    const y = config.columnY + config.columnHeight - (i / 10) * config.columnHeight;
    const height = (i / 10) * 2.0;
    ctx.fillText(`${height.toFixed(1)}m`, config.columnX - 10, y + 4);
  }

  ctx.fillStyle = 'rgba(255, 255, 255, 0.9)';
  ctx.font = 'bold 14px Inter, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText('生物反应器气泡柱', config.width / 2, 30);

  ctx.font = '12px Inter, sans-serif';
  ctx.fillStyle = 'rgba(255, 255, 255, 0.6)';
  ctx.fillText('直径: 0.3m | 高度: 2.0m', config.width / 2, config.height - 20);

  const uniformityPercent = (mixingProgress * 100).toFixed(0);
  ctx.fillStyle = mixingProgress > 0.8 ? 'rgba(34, 197, 94, 0.9)' : mixingProgress > 0.5 ? 'rgba(234, 179, 8, 0.9)' : 'rgba(239, 68, 68, 0.9)';
  ctx.font = 'bold 12px Inter, sans-serif';
  ctx.fillText(`混合均匀度: ${uniformityPercent}%`, config.width / 2, 50);
}

function render(state: BubbleState) {
  if (!ctx || !config) return;

  drawBackground();
  drawConcentrationHeatmap(state.concentrationGrid);
  drawColumn(state.oxygenLevel);
  drawBubbles(state.bubbles);
  drawLabels(state.mixingProgress);

  if (offscreenCanvas) {
    const bitmap = offscreenCanvas.transferToImageBitmap();
    (self as any).postMessage({ type: 'frame', bitmap }, [bitmap]);
  }
}

self.onmessage = (event: MessageEvent<RenderMessage>) => {
  const message = event.data;

  switch (message.type) {
    case 'config':
      if (message.config) {
        initConfig(message.config);
      }
      break;

    case 'render':
      render({
        bubbles: message.bubbles || [],
        concentrationGrid: message.concentrationGrid || [],
        oxygenLevel: message.oxygenLevel || 0,
        mixingProgress: message.mixingProgress || 0,
      });
      break;
  }
};
