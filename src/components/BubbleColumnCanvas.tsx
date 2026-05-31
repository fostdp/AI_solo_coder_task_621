import { useEffect, useRef, useCallback } from 'react';
import { useSimulationStore } from '../store/useSimulationStore';
import type { Bubble } from '../../shared/types';
import {
  getBubbleCount,
  getBubbleSizeRange,
  calculateBubbleTerminalVelocity,
  checkBubbleCoalescence,
  mergeBubbles,
  calculateCoalescenceEfficiency,
  LIQUID_VISCOSITY,
} from '../utils/physics';

const CANVAS_WIDTH = 600;
const CANVAS_HEIGHT = 700;
const COLUMN_X = 100;
const COLUMN_WIDTH = 400;
const COLUMN_Y = 50;
const COLUMN_HEIGHT = 600;
const GRID_SIZE = 10;

interface WorkerMessage {
  type: 'frame';
  bitmap: ImageBitmap;
}

export default function BubbleColumnCanvas() {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const workerRef = useRef<Worker | null>(null);
  const animationRef = useRef<number>(0);
  const bubblesRef = useRef<Bubble[]>([]);
  const lastTimeRef = useRef<number>(0);
  const bubbleIdRef = useRef<number>(0);
  const oxygenConcentrationRef = useRef<number>(0);
  const concentrationGridRef = useRef<number[][]>([]);
  const mixingProgressRef = useRef<number>(0);
  const bitmapRef = useRef<ImageBitmap | null>(null);
  const isRenderingRef = useRef(false);

  const { params, result, isRunning, setConcentrationUniformity } = useSimulationStore();

  const initWorker = useCallback(() => {
    if (workerRef.current) {
      workerRef.current.terminate();
    }

    workerRef.current = new Worker(
      new URL('../workers/bubbleRenderer.worker.ts', import.meta.url),
      { type: 'module' }
    );

    workerRef.current.postMessage({
      type: 'config',
      config: {
        width: CANVAS_WIDTH,
        height: CANVAS_HEIGHT,
        columnX: COLUMN_X,
        columnWidth: COLUMN_WIDTH,
        columnY: COLUMN_Y,
        columnHeight: COLUMN_HEIGHT,
        gridSize: GRID_SIZE,
      },
    });

    workerRef.current.onmessage = (event: MessageEvent<WorkerMessage>) => {
      if (event.data.type === 'frame') {
        if (bitmapRef.current) {
          bitmapRef.current.close();
        }
        bitmapRef.current = event.data.bitmap;
        renderToCanvas();
      }
    };

    return () => {
      workerRef.current?.terminate();
    };
  }, []);

  const renderToCanvas = useCallback(() => {
    const canvas = canvasRef.current;
    if (!canvas || !bitmapRef.current) return;

    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    ctx.drawImage(bitmapRef.current, 0, 0);
  }, []);

  useEffect(() => {
    const gridRows = Math.floor(COLUMN_HEIGHT / GRID_SIZE);
    const gridCols = Math.floor(COLUMN_WIDTH / GRID_SIZE);
    concentrationGridRef.current = Array(gridRows).fill(null).map(() => Array(gridCols).fill(0));

    const cleanup = initWorker();
    return cleanup;
  }, [initWorker]);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;

    const createBubble = (): Bubble => {
      const sizeRange = getBubbleSizeRange(params.spargerPoreSize, params.aerationRate);
      const radius = (sizeRange.min + Math.random() * (sizeRange.max - sizeRange.min)) / 2;
      const terminalVelocity = calculateBubbleTerminalVelocity(radius * 2);

      return {
        id: bubbleIdRef.current++,
        x: COLUMN_X + 40 + Math.random() * (COLUMN_WIDTH - 80),
        y: COLUMN_Y + COLUMN_HEIGHT + 10,
        radius,
        velocityY: terminalVelocity * 50,
        wobble: Math.random() * Math.PI * 2,
        wobbleSpeed: 1 + Math.random() * 2,
        oxygenContent: 0.9 + Math.random() * 0.1,
      };
    };

    const initBubbles = () => {
      const count = getBubbleCount(params.aerationRate);
      bubblesRef.current = [];
      for (let i = 0; i < count; i++) {
        const bubble = createBubble();
        bubble.y = COLUMN_Y + Math.random() * COLUMN_HEIGHT;
        bubblesRef.current.push(bubble);
      }
    };

    initBubbles();

    const performCoalescence = () => {
      const bubbles = bubblesRef.current;
      const toRemove = new Set<number>();
      const toAdd: Bubble[] = [];

      for (let i = 0; i < bubbles.length; i++) {
        if (toRemove.has(bubbles[i].id)) continue;

        for (let j = i + 1; j < bubbles.length; j++) {
          if (toRemove.has(bubbles[j].id)) continue;

          if (checkBubbleCoalescence(bubbles[i], bubbles[j])) {
            const d1 = bubbles[i].radius * 2;
            const d2 = bubbles[j].radius * 2;
            const efficiency = calculateCoalescenceEfficiency(d1, d2, LIQUID_VISCOSITY);

            if (Math.random() < efficiency) {
              const merged = mergeBubbles(bubbles[i], bubbles[j]);
              const terminalVelocity = calculateBubbleTerminalVelocity(merged.radius * 2);

              toRemove.add(bubbles[i].id);
              toRemove.add(bubbles[j].id);
              toAdd.push({
                id: bubbleIdRef.current++,
                x: merged.x,
                y: merged.y,
                radius: merged.radius,
                velocityY: terminalVelocity * 50,
                wobble: Math.random() * Math.PI * 2,
                wobbleSpeed: 1 + Math.random() * 1.5,
                oxygenContent: merged.oxygenContent,
              });
              break;
            }
          }
        }
      }

      if (toRemove.size > 0) {
        bubblesRef.current = [
          ...bubbles.filter((b) => !toRemove.has(b.id)),
          ...toAdd,
        ];
      }
    };

    const updateConcentrationGrid = (deltaTime: number) => {
      const grid = concentrationGridRef.current;
      if (!grid || grid.length === 0) return;

      bubblesRef.current.forEach(bubble => {
        const gridRow = Math.floor((bubble.y - COLUMN_Y) / GRID_SIZE);
        const gridCol = Math.floor((bubble.x - COLUMN_X) / GRID_SIZE);

        if (gridRow >= 0 && gridRow < grid.length && gridCol >= 0 && gridCol < grid[0].length) {
          const contribution = bubble.oxygenContent * deltaTime * 0.1;
          grid[gridRow][gridCol] = Math.min(1.0, grid[gridRow][gridCol] + contribution);
        }
      });

      for (let row = 0; row < grid.length; row++) {
        for (let col = 0; col < grid[row].length; col++) {
          grid[row][col] = Math.max(0, grid[row][col] - deltaTime * 0.02);
        }
      }

      let sum = 0;
      let count = 0;
      for (let row = 0; row < grid.length; row++) {
        for (let col = 0; col < grid[row].length; col++) {
          sum += grid[row][col];
          count++;
        }
      }
      const avgConcentration = count > 0 ? sum / count : 0;

      let variance = 0;
      for (let row = 0; row < grid.length; row++) {
        for (let col = 0; col < grid[row].length; col++) {
          variance += Math.pow(grid[row][col] - avgConcentration, 2);
        }
      }
      const stdDev = count > 0 ? Math.sqrt(variance / count) : 0;
      const uniformity = Math.max(0, 1 - stdDev * 3);
      mixingProgressRef.current = uniformity;
      setConcentrationUniformity(uniformity);
    };

    const updateBubbles = (deltaTime: number) => {
      const count = getBubbleCount(params.aerationRate);

      while (bubblesRef.current.length < count) {
        bubblesRef.current.push(createBubble());
      }

      bubblesRef.current = bubblesRef.current.filter((bubble) => {
        bubble.y -= bubble.velocityY * deltaTime;
        bubble.wobble += deltaTime * bubble.wobbleSpeed;
        bubble.x += Math.sin(bubble.wobble) * 0.5;
        bubble.oxygenContent = Math.max(0, bubble.oxygenContent - deltaTime * 0.02);

        if (bubble.y < COLUMN_Y - bubble.radius * 2) {
          return false;
        }

        bubble.x = Math.max(COLUMN_X + bubble.radius + 5, Math.min(COLUMN_X + COLUMN_WIDTH - bubble.radius - 5, bubble.x));

        return true;
      });

      performCoalescence();
      updateConcentrationGrid(deltaTime);

      if (oxygenConcentrationRef.current < result.gasHoldUp / 100) {
        oxygenConcentrationRef.current = Math.min(
          oxygenConcentrationRef.current + deltaTime * 0.01,
          result.gasHoldUp / 100
        );
      } else if (oxygenConcentrationRef.current > result.gasHoldUp / 100) {
        oxygenConcentrationRef.current = Math.max(
          oxygenConcentrationRef.current - deltaTime * 0.01,
          0
        );
      }
    };

    const requestRender = () => {
      if (isRenderingRef.current) return;
      isRenderingRef.current = true;

      workerRef.current?.postMessage({
        type: 'render',
        bubbles: bubblesRef.current,
        concentrationGrid: concentrationGridRef.current,
        oxygenLevel: oxygenConcentrationRef.current,
        mixingProgress: mixingProgressRef.current,
      });

      isRenderingRef.current = false;
    };

    const animate = (currentTime: number) => {
      const deltaTime = Math.min((currentTime - lastTimeRef.current) / 1000, 0.1);
      lastTimeRef.current = currentTime;

      if (isRunning) {
        updateBubbles(deltaTime);
      }

      requestRender();
      animationRef.current = requestAnimationFrame(animate);
    };

    animationRef.current = requestAnimationFrame(animate);

    return () => {
      cancelAnimationFrame(animationRef.current);
    };
  }, [params.aerationRate, params.spargerPoreSize, result.gasHoldUp, result.avgBubbleDiameter, isRunning, setConcentrationUniformity]);

  return (
    <div className="relative rounded-2xl overflow-hidden shadow-2xl border border-white/10">
      <canvas
        ref={canvasRef}
        width={CANVAS_WIDTH}
        height={CANVAS_HEIGHT}
        className="block"
      />
      <div className="absolute top-4 right-4 px-3 py-1.5 rounded-full text-xs font-medium backdrop-blur-md bg-black/30 text-cyan-300 border border-cyan-500/30">
        {isRunning ? '● 运行中 (OffscreenCanvas)' : '○ 已暂停'}
      </div>
    </div>
  );
}
