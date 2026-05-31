export interface BubbleSizeClass {
  lowerBound: number;
  upperBound: number;
  meanDiameter: number;
  numberDensity: number;
  volumeFraction: number;
  interfacialArea: number;
  massTransferRate: number;
}

export interface Snapshot {
  id: number;
  name: string;
  createdAt: string;
  aerationRate: number;
  spargerPoreSize: number;
  gasHoldUp: number;
  mixingTime: number;
  kla: number;
  avgBubbleDiameter: number;
  concentrationUniformity: number;
  coalescenceFactor: number;
}

export interface SimulationParams {
  aerationRate: number;
  spargerPoreSize: number;
}

export interface SimulationResult {
  gasHoldUp: number;
  mixingTime: number;
  kla: number;
  avgBubbleDiameter: number;
  coalescenceFactor: number;
}

export interface Bubble {
  id: number;
  x: number;
  y: number;
  radius: number;
  velocityY: number;
  wobble: number;
  wobbleSpeed: number;
  oxygenContent: number;
}
