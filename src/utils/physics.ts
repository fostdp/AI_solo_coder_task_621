import type { SimulationParams, SimulationResult, BubbleSizeClass } from '../../shared/types';

export const COLUMN_DIAMETER = 0.3;
export const COLUMN_HEIGHT = 2.0;
export const COLUMN_CROSS_SECTION = Math.PI * Math.pow(COLUMN_DIAMETER / 2, 2);
export const COLUMN_VOLUME = COLUMN_CROSS_SECTION * COLUMN_HEIGHT;

export const SURFACE_TENSION = 0.072;
export const LIQUID_DENSITY = 1000;
export const GAS_DENSITY = 1.2;
export const GRAVITY = 9.81;
export const LIQUID_VISCOSITY = 0.001;

const HOLDUP_K = 0.6;
const HOLDUP_N = 0.7;

const KLA_ALPHA = 0.02;
const KLA_BETA = 0.8;

const MIXING_C = 15;
const MIXING_GAMMA = 0.5;
const MIXING_DELTA = 0.6;

const NUM_SIZE_CLASSES = 12;
const MIN_BUBBLE_DIAMETER = 0.5;
const MAX_BUBBLE_DIAMETER = 30;

export interface BubblePopulation {
  sizeClasses: BubbleSizeClass[];
  totalNumber: number;
  totalVolume: number;
  sauterMeanDiameter: number;
  numberDistribution: number[];
}

export function createSizeClasses(): BubbleSizeClass[] {
  const classes: BubbleSizeClass[] = [];
  const logMin = Math.log10(MIN_BUBBLE_DIAMETER);
  const logMax = Math.log10(MAX_BUBBLE_DIAMETER);
  const logStep = (logMax - logMin) / NUM_SIZE_CLASSES;

  for (let i = 0; i < NUM_SIZE_CLASSES; i++) {
    const lower = Math.pow(10, logMin + i * logStep);
    const upper = Math.pow(10, logMin + (i + 1) * logStep);
    const mean = Math.sqrt(lower * upper);
    classes.push({
      lowerBound: lower,
      upperBound: upper,
      meanDiameter: mean,
      numberDensity: 0,
      volumeFraction: 0,
      interfacialArea: 0,
      massTransferRate: 0,
    });
  }
  return classes;
}

export function calculateSauterMeanDiameter(classes: BubbleSizeClass[]): number {
  let totalVolume = 0;
  let totalArea = 0;

  classes.forEach((c) => {
    const volume = c.numberDensity * (Math.PI / 6) * Math.pow(c.meanDiameter / 1000, 3);
    const area = c.numberDensity * Math.PI * Math.pow(c.meanDiameter / 1000, 2);
    totalVolume += volume;
    totalArea += area;
  });

  if (totalArea === 0) return 0;
  return (6 * totalVolume / totalArea) * 1000;
}

export function calculateBubbleTerminalVelocity(diameterMm: number): number {
  const diameterM = diameterMm / 1000;

  const velocityStokes = (Math.pow(diameterM, 2) * GRAVITY * (LIQUID_DENSITY - GAS_DENSITY)) / (18 * LIQUID_VISCOSITY);
  const velocityTurbulent = Math.sqrt((4 * diameterM * GRAVITY * (LIQUID_DENSITY - GAS_DENSITY)) / (3 * 0.44 * LIQUID_DENSITY));

  let velocity = velocityStokes;
  for (let i = 0; i < 10; i++) {
    const reynoldsNumber = (LIQUID_DENSITY * velocity * diameterM) / LIQUID_VISCOSITY;
    let cd: number;

    if (reynoldsNumber < 1) {
      cd = 24 / reynoldsNumber;
    } else if (reynoldsNumber < 1000) {
      cd = 24 / reynoldsNumber * (1 + 0.15 * Math.pow(reynoldsNumber, 0.687));
    } else {
      cd = 0.44;
    }

    const newVelocity = Math.sqrt((4 * diameterM * GRAVITY * (LIQUID_DENSITY - GAS_DENSITY)) / (3 * cd * LIQUID_DENSITY));
    if (Math.abs(newVelocity - velocity) < 0.001) {
      velocity = newVelocity;
      break;
    }
    velocity = newVelocity;
  }

  const minVelocity = Math.min(velocityStokes, velocityTurbulent) * 0.5;
  const maxVelocity = Math.max(velocityStokes, velocityTurbulent) * 2;
  return Math.max(minVelocity, Math.min(maxVelocity, velocity));
}

export function calculateBubbleGenerationRate(spargerPoreSize: number, aerationRate: number): number {
  const gasFlowRate = aerationRate / 60000;
  const meanOrificeVelocity = gasFlowRate / (Math.PI * Math.pow(spargerPoreSize / 2000, 2));
  const weberNumber = (GAS_DENSITY * Math.pow(meanOrificeVelocity, 2) * (spargerPoreSize / 1000)) / SURFACE_TENSION;

  let initialBubbleDiameter: number;
  if (weberNumber < 2) {
    initialBubbleDiameter = spargerPoreSize * 1.2;
  } else if (weberNumber < 10) {
    initialBubbleDiameter = spargerPoreSize * Math.pow(weberNumber / 6, 1 / 3);
  } else {
    initialBubbleDiameter = spargerPoreSize * 1.8;
  }

  const meanBubbleVolume = (Math.PI / 6) * Math.pow(initialBubbleDiameter / 1000, 3);
  return gasFlowRate / meanBubbleVolume;
}

export function calculatePoreSizeDistribution(spargerPoreSize: number): { mean: number; std: number } {
  const mean = spargerPoreSize * 1.5;
  const std = mean * 0.25;
  return { mean, std };
}

export function initializeBubblePopulation(spargerPoreSize: number, aerationRate: number): BubblePopulation {
  const classes = createSizeClasses();
  const { mean, std } = calculatePoreSizeDistribution(spargerPoreSize);
  const totalGenerationRate = calculateBubbleGenerationRate(spargerPoreSize, aerationRate);

  classes.forEach((c, i) => {
    const midPoint = c.meanDiameter;
    const logNormal = Math.exp(-Math.pow(Math.log10(midPoint / mean), 2) / (2 * Math.pow(std / mean, 2))) /
      (midPoint * Math.sqrt(2 * Math.PI) * (std / mean));

    c.numberDensity = logNormal * totalGenerationRate * 0.01;
    c.volumeFraction = c.numberDensity * (Math.PI / 6) * Math.pow(c.meanDiameter / 1000, 3) * 100;
    c.interfacialArea = c.numberDensity * Math.PI * Math.pow(c.meanDiameter / 1000, 2);
  });

  normalizeDistribution(classes);

  let totalNumber = 0;
  let totalVolume = 0;
  classes.forEach((c) => {
    totalNumber += c.numberDensity;
    totalVolume += c.volumeFraction;
  });

  const sauterMean = calculateSauterMeanDiameter(classes);

  return {
    sizeClasses: classes,
    totalNumber,
    totalVolume,
    sauterMeanDiameter: sauterMean,
    numberDistribution: classes.map((c) => c.numberDensity),
  };
}

export function normalizeDistribution(classes: BubbleSizeClass[]): void {
  const total = classes.reduce((sum, c) => sum + c.numberDensity, 0);
  if (total > 0) {
    classes.forEach((c) => {
      c.numberDensity = c.numberDensity / total;
      c.volumeFraction = c.numberDensity * (Math.PI / 6) * Math.pow(c.meanDiameter / 1000, 3) * 100;
      c.interfacialArea = c.numberDensity * Math.PI * Math.pow(c.meanDiameter / 1000, 2);
    });
  }
}

export function calculateCoalescenceEfficiency(diameter1: number, diameter2: number, viscosity: number = LIQUID_VISCOSITY): number {
  const meanDiameter = (diameter1 + diameter2) / 2;
  const velocityRatio = calculateBubbleTerminalVelocity(Math.max(diameter1, diameter2)) /
    Math.max(calculateBubbleTerminalVelocity(Math.min(diameter1, diameter2)), 0.001);

  const velocity = calculateBubbleTerminalVelocity(meanDiameter);
  const reynoldsNumber = (LIQUID_DENSITY * velocity * (meanDiameter / 1000)) / viscosity;

  const viscousDamping = Math.exp(-2.5 * viscosity * Math.pow(meanDiameter / 1000, 0.5) /
    (Math.pow(SURFACE_TENSION / LIQUID_DENSITY, 0.75) * Math.pow(LIQUID_DENSITY, 0.5)));

  const inertialEffect = 1 - Math.exp(-reynoldsNumber / 50);
  const sizeRatio = Math.min(diameter1, diameter2) / Math.max(diameter1, diameter2);
  const sizeCompatibility = 4 * sizeRatio / Math.pow(1 + sizeRatio, 2);
  const sizeEffect = Math.exp(-meanDiameter / 15);

  const baseEfficiency = 0.45;
  const efficiency = baseEfficiency * viscousDamping * inertialEffect * sizeCompatibility * sizeEffect * (1 + (velocityRatio - 1) * 0.3);

  return Math.min(0.95, Math.max(0.01, efficiency));
}

export function calculateCoalescenceFrequency(population: BubblePopulation, gasVelocity: number): number[][] {
  const n = population.sizeClasses.length;
  const frequencies: number[][] = Array(n).fill(null).map(() => Array(n).fill(0));
  const baseFrequency = gasVelocity * 100;

  for (let i = 0; i < n; i++) {
    for (let j = i; j < n; j++) {
      const di = population.sizeClasses[i].meanDiameter;
      const dj = population.sizeClasses[j].meanDiameter;
      const efficiency = calculateCoalescenceEfficiency(di, dj);
      const collisionCrossSection = Math.PI * Math.pow((di + dj) / 2000, 2);
      const velocityDifference = Math.abs(calculateBubbleTerminalVelocity(di) - calculateBubbleTerminalVelocity(dj));

      frequencies[i][j] = baseFrequency * collisionCrossSection * (velocityDifference + 0.01) * efficiency;
    }
  }

  return frequencies;
}

export function calculateBreakupFrequency(diameter: number, gasVelocity: number): number {
  const weberNumber = (LIQUID_DENSITY * Math.pow(gasVelocity, 2) * (diameter / 1000)) / SURFACE_TENSION;
  const criticalWeber = 1.2;

  if (weberNumber < criticalWeber) return 0;

  const sizeEffect = Math.pow(diameter / 5, 0.5);
  const turbulenceIntensity = Math.pow(gasVelocity, 2 / 3) * Math.pow(diameter / 1000, 2 / 3);

  return 0.5 * sizeEffect * turbulenceIntensity * Math.pow(weberNumber / criticalWeber - 1, 0.8);
}

export function applyPopulationBalance(
  population: BubblePopulation,
  spargerPoreSize: number,
  aerationRate: number,
  timeStep: number
): BubblePopulation {
  const gasFlowRate = aerationRate / 60000;
  const superficialGasVelocity = gasFlowRate / COLUMN_CROSS_SECTION;
  const classes = [...population.sizeClasses.map((c) => ({ ...c }))];

  const generationRate = calculateBubbleGenerationRate(spargerPoreSize, aerationRate);
  const { mean, std } = calculatePoreSizeDistribution(spargerPoreSize);

  classSourceSink(classes, generationRate, mean, std, timeStep);

  const coalescenceFreq = calculateCoalescenceFrequency({ ...population, sizeClasses: classes }, superficialGasVelocity);
  applyCoalescence(classes, coalescenceFreq, timeStep);

  applyBreakup(classes, superficialGasVelocity, timeStep);

  classes.forEach((c) => {
    c.numberDensity = Math.max(0, c.numberDensity);
    c.volumeFraction = c.numberDensity * (Math.PI / 6) * Math.pow(c.meanDiameter / 1000, 3) * 100;
    c.interfacialArea = c.numberDensity * Math.PI * Math.pow(c.meanDiameter / 1000, 2);
  });

  normalizeDistribution(classes);

  let totalNumber = 0;
  let totalVolume = 0;
  classes.forEach((c) => {
    totalNumber += c.numberDensity;
    totalVolume += c.volumeFraction;
  });

  const sauterMean = calculateSauterMeanDiameter(classes);

  return {
    sizeClasses: classes,
    totalNumber,
    totalVolume,
    sauterMeanDiameter: sauterMean,
    numberDistribution: classes.map((c) => c.numberDensity),
  };
}

function classSourceSink(
  classes: BubbleSizeClass[],
  generationRate: number,
  mean: number,
  std: number,
  timeStep: number
): void {
  classes.forEach((c) => {
    const midPoint = c.meanDiameter;
    const logNormal = Math.exp(-Math.pow(Math.log10(midPoint / mean), 2) / (2 * Math.pow(std / mean, 2))) /
      (midPoint * Math.sqrt(2 * Math.PI) * (std / mean));

    c.numberDensity += logNormal * generationRate * timeStep * 0.001;
  });
}

function applyCoalescence(classes: BubbleSizeClass[], frequencies: number[][], timeStep: number): void {
  const n = classes.length;
  const source = Array(n).fill(0);
  const sink = Array(n).fill(0);

  for (let i = 0; i < n; i++) {
    for (let j = i; j < n; j++) {
      const ni = classes[i].numberDensity;
      const nj = classes[j].numberDensity;
      const freq = frequencies[i][j];

      const coalescenceRate = freq * ni * nj * timeStep;
      const actualCoalescence = Math.min(coalescenceRate, Math.min(ni, nj) * 0.5);

      sink[i] += actualCoalescence;
      sink[j] += actualCoalescence;

      const di = classes[i].meanDiameter;
      const dj = classes[j].meanDiameter;
      const newVolume = (Math.PI / 6) * (Math.pow(di / 1000, 3) + Math.pow(dj / 1000, 3));
      const newDiameter = Math.pow(6 * newVolume / Math.PI, 1 / 3) * 1000;

      const targetClass = findSizeClass(classes, newDiameter);
      if (targetClass >= 0 && targetClass < n) {
        source[targetClass] += actualCoalescence;
      }
    }
  }

  for (let i = 0; i < n; i++) {
    classes[i].numberDensity += source[i] - sink[i];
  }
}

function applyBreakup(classes: BubbleSizeClass[], gasVelocity: number, timeStep: number): void {
  const n = classes.length;
  const source = Array(n).fill(0);
  const sink = Array(n).fill(0);

  for (let i = 0; i < n; i++) {
    const diameter = classes[i].meanDiameter;
    const breakupFreq = calculateBreakupFrequency(diameter, gasVelocity);
    const ni = classes[i].numberDensity;

    const breakupRate = breakupFreq * ni * timeStep;
    const actualBreakup = Math.min(breakupRate, ni * 0.3);

    sink[i] += actualBreakup;

    const numDaughterBubbles = 2 + Math.floor(Math.random() * 2);
    const daughterDiameter = diameter * Math.pow(1 / numDaughterBubbles, 1 / 3) * (0.8 + Math.random() * 0.4);

    for (let k = 0; k < numDaughterBubbles; k++) {
      const targetClass = findSizeClass(classes, daughterDiameter * (0.9 + Math.random() * 0.2));
      if (targetClass >= 0 && targetClass < n) {
        source[targetClass] += actualBreakup / numDaughterBubbles;
      }
    }
  }

  for (let i = 0; i < n; i++) {
    classes[i].numberDensity += source[i] - sink[i];
  }
}

function findSizeClass(classes: BubbleSizeClass[], diameter: number): number {
  for (let i = 0; i < classes.length; i++) {
    if (diameter >= classes[i].lowerBound && diameter < classes[i].upperBound) {
      return i;
    }
  }
  if (diameter < classes[0].lowerBound) return 0;
  return classes.length - 1;
}

export function calculateMassTransferCoefficient(diameterMm: number, velocity: number): number {
  const diameterM = diameterMm / 1000;
  const reynoldsNumber = (LIQUID_DENSITY * velocity * diameterM) / LIQUID_VISCOSITY;
  const schmidtNumber = LIQUID_VISCOSITY / (LIQUID_DENSITY * 2.1e-9);

  if (reynoldsNumber < 1) {
    return 2 * 2.1e-9 / diameterM;
  } else {
    const sherwoodNumber = 2 + 0.95 * Math.pow(reynoldsNumber, 0.5) * Math.pow(schmidtNumber, 1 / 3);
    return sherwoodNumber * 2.1e-9 / diameterM;
  }
}

export function calculateOverallKla(population: BubblePopulation, aerationRate: number): number {
  const gasFlowRate = aerationRate / 60000;
  const superficialGasVelocity = gasFlowRate / COLUMN_CROSS_SECTION;

  let totalInterfacialArea = 0;
  let weightedKla = 0;

  population.sizeClasses.forEach((c) => {
    const velocity = calculateBubbleTerminalVelocity(c.meanDiameter);
    const kl = calculateMassTransferCoefficient(c.meanDiameter, velocity);
    const area = c.numberDensity * Math.PI * Math.pow(c.meanDiameter / 1000, 2);
    totalInterfacialArea += area;
    weightedKla += kl * area;
  });

  const klaFromPopulation = totalInterfacialArea > 0 ? weightedKla / totalInterfacialArea * totalInterfacialArea : 0;
  const klaFromCorrelation = KLA_ALPHA * Math.pow(superficialGasVelocity, KLA_BETA);

  return (klaFromPopulation + klaFromCorrelation) / 2;
}

export function calculateGasHoldUp(population: BubblePopulation, aerationRate: number, spargerPoreSize: number): number {
  const gasFlowRate = aerationRate / 60000;
  const superficialGasVelocity = gasFlowRate / COLUMN_CROSS_SECTION;

  let sumVolume = 0;
  let sumVelocityWeighted = 0;

  population.sizeClasses.forEach((c) => {
    const velocity = calculateBubbleTerminalVelocity(c.meanDiameter);
    const volume = c.numberDensity * (Math.PI / 6) * Math.pow(c.meanDiameter / 1000, 3);
    sumVolume += volume;
    sumVelocityWeighted += volume / Math.max(velocity, 0.001);
  });

  const holdUpFromPBE = sumVelocityWeighted > 0 ? superficialGasVelocity * sumVelocityWeighted / sumVolume * 100 : 0;
  const holdUpFromCorrelation = HOLDUP_K * Math.pow(superficialGasVelocity, HOLDUP_N) * 100;

  const referencePoreSize = 5;
  const poreSizeCorrection = Math.pow(referencePoreSize / spargerPoreSize, 0.35);

  return Math.min(45, (holdUpFromPBE * 0.4 + holdUpFromCorrelation * 0.6) * poreSizeCorrection);
}

export function calculateCoalescenceFactor(population: BubblePopulation, spargerPoreSize: number): number {
  const initialMeanSize = spargerPoreSize * 1.5;
  const actualMeanSize = population.sauterMeanDiameter;
  return Math.min(2.5, Math.max(1.0, actualMeanSize / initialMeanSize));
}

export function calculateSimulation(params: SimulationParams): SimulationResult {
  const { aerationRate, spargerPoreSize } = params;

  let population = initializeBubblePopulation(spargerPoreSize, aerationRate);
  for (let i = 0; i < 10; i++) {
    population = applyPopulationBalance(population, spargerPoreSize, aerationRate, 0.1);
  }

  const gasHoldUp = calculateGasHoldUp(population, aerationRate, spargerPoreSize);
  const avgBubbleDiameter = population.sauterMeanDiameter;
  const kla = calculateOverallKla(population, aerationRate);

  const heightToDiameterRatio = COLUMN_HEIGHT / COLUMN_DIAMETER;
  const gasFlowRate = aerationRate / 60000;
  const superficialGasVelocity = gasFlowRate / COLUMN_CROSS_SECTION;
  const mixingTime = MIXING_C * Math.pow(heightToDiameterRatio, MIXING_GAMMA) * Math.pow(superficialGasVelocity, -MIXING_DELTA);

  const coalescenceFactor = calculateCoalescenceFactor(population, spargerPoreSize);

  return {
    gasHoldUp: Math.round(Math.min(gasHoldUp, 45) * 100) / 100,
    mixingTime: Math.round(mixingTime * 100) / 100,
    kla: Math.round(kla * 10000) / 10000,
    avgBubbleDiameter: Math.round(avgBubbleDiameter * 100) / 100,
    coalescenceFactor: Math.round(coalescenceFactor * 100) / 100,
  };
}

export function getBubbleCount(aerationRate: number): number {
  return Math.floor(30 + aerationRate * 25);
}

export function getBubbleSizeRange(spargerPoreSize: number, aerationRate: number): { min: number; max: number } {
  const { mean, std } = calculatePoreSizeDistribution(spargerPoreSize);
  const gasFlowRate = aerationRate / 60000;
  const superficialGasVelocity = gasFlowRate / COLUMN_CROSS_SECTION;

  let coalescenceEffect = 1.0;
  if (superficialGasVelocity > 0.001) {
    coalescenceEffect = 1.0 + 0.5 * Math.log10(superficialGasVelocity / 0.001 + 1);
  }

  const baseSize = mean * coalescenceEffect;
  return {
    min: Math.max(0.5, baseSize * 0.4),
    max: Math.min(30, baseSize * 2.5),
  };
}

export function checkBubbleCoalescence(bubble1: { x: number; y: number; radius: number }, bubble2: { x: number; y: number; radius: number }): boolean {
  const dx = bubble1.x - bubble2.x;
  const dy = bubble1.y - bubble2.y;
  const distance = Math.sqrt(dx * dx + dy * dy);
  const collisionDistance = (bubble1.radius + bubble2.radius) * 0.85;
  return distance < collisionDistance;
}

export function mergeBubbles(bubble1: { x: number; y: number; radius: number; oxygenContent: number }, bubble2: { x: number; y: number; radius: number; oxygenContent: number }): { x: number; y: number; radius: number; oxygenContent: number } {
  const totalVolume = (4 / 3) * Math.PI * (Math.pow(bubble1.radius, 3) + Math.pow(bubble2.radius, 3));
  const newRadius = Math.pow((3 * totalVolume) / (4 * Math.PI), 1 / 3);
  const weightedOxygen = (bubble1.oxygenContent * Math.pow(bubble1.radius, 3) + bubble2.oxygenContent * Math.pow(bubble2.radius, 3)) / (Math.pow(bubble1.radius, 3) + Math.pow(bubble2.radius, 3));

  return {
    x: (bubble1.x + bubble2.x) / 2,
    y: Math.min(bubble1.y, bubble2.y),
    radius: newRadius,
    oxygenContent: weightedOxygen,
  };
}
