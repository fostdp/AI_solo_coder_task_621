import fs from 'fs';
import path from 'path';

export interface TimeSeriesPoint {
  timestamp: number;
  metric: string;
  value: number;
  tags: Record<string, string | number>;
}

export interface AggregationResult {
  timestamp: number;
  metric: string;
  count: number;
  sum: number;
  mean: number;
  min: number;
  max: number;
  stddev: number;
  p50: number;
  p95: number;
  p99: number;
}

interface TimeSeriesFile {
  points: TimeSeriesPoint[];
  lastAggregation: number;
}

const dataDir = path.join(process.cwd(), 'data');
const timeSeriesFile = path.join(dataDir, 'timeseries.json');
const aggregationFile = path.join(dataDir, 'aggregations.json');

const MAX_POINTS_PER_FILE = 50000;
const AGGREGATION_WINDOW_MS = 60000;

let timeSeriesData: TimeSeriesFile = {
  points: [],
  lastAggregation: 0,
};

let aggregationCache: AggregationResult[] = [];

function ensureDataDir() {
  if (!fs.existsSync(dataDir)) {
    fs.mkdirSync(dataDir, { recursive: true });
  }
}

function loadTimeSeries() {
  try {
    ensureDataDir();
    if (fs.existsSync(timeSeriesFile)) {
      const content = fs.readFileSync(timeSeriesFile, 'utf-8');
      timeSeriesData = JSON.parse(content);
    }
  } catch (error) {
    console.error('Error loading time series data:', error);
    timeSeriesData = { points: [], lastAggregation: 0 };
  }
}

function loadAggregations() {
  try {
    ensureDataDir();
    if (fs.existsSync(aggregationFile)) {
      const content = fs.readFileSync(aggregationFile, 'utf-8');
      aggregationCache = JSON.parse(content);
    }
  } catch (error) {
    console.error('Error loading aggregations:', error);
    aggregationCache = [];
  }
}

function saveTimeSeries() {
  try {
    ensureDataDir();
    const toSave = {
      ...timeSeriesData,
      points: timeSeriesData.points.slice(-MAX_POINTS_PER_FILE),
    };
    fs.writeFileSync(timeSeriesFile, JSON.stringify(toSave), 'utf-8');
  } catch (error) {
    console.error('Error saving time series data:', error);
  }
}

function saveAggregations() {
  try {
    ensureDataDir();
    fs.writeFileSync(aggregationFile, JSON.stringify(aggregationCache.slice(-10000)), 'utf-8');
  } catch (error) {
    console.error('Error saving aggregations:', error);
  }
}

function calculatePercentiles(values: number[], percentiles: number[]): number[] {
  const sorted = [...values].sort((a, b) => a - b);
  return percentiles.map((p) => {
    const index = Math.floor((p / 100) * sorted.length);
    return sorted[Math.min(index, sorted.length - 1)] || 0;
  });
}

loadTimeSeries();
loadAggregations();

export function writePoint(point: TimeSeriesPoint): void {
  timeSeriesData.points.push(point);

  if (timeSeriesData.points.length > MAX_POINTS_PER_FILE) {
    timeSeriesData.points = timeSeriesData.points.slice(-MAX_POINTS_PER_FILE / 2);
  }

  const now = Date.now();
  if (now - timeSeriesData.lastAggregation >= AGGREGATION_WINDOW_MS) {
    runAggregation();
  }
}

export function writePoints(points: TimeSeriesPoint[]): void {
  timeSeriesData.points.push(...points);

  if (timeSeriesData.points.length > MAX_POINTS_PER_FILE) {
    timeSeriesData.points = timeSeriesData.points.slice(-MAX_POINTS_PER_FILE / 2);
  }
}

export function queryTimeSeries(
  metric: string,
  startTime: number,
  endTime: number,
  tags?: Record<string, string | number>
): TimeSeriesPoint[] {
  return timeSeriesData.points.filter((point) => {
    if (point.metric !== metric) return false;
    if (point.timestamp < startTime || point.timestamp > endTime) return false;
    if (tags) {
      for (const [key, value] of Object.entries(tags)) {
        if (point.tags[key] !== value) return false;
      }
    }
    return true;
  }).sort((a, b) => a.timestamp - b.timestamp);
}

export function runAggregation(): AggregationResult[] {
  const now = Date.now();
  const windowStart = timeSeriesData.lastAggregation || now - AGGREGATION_WINDOW_MS;
  const windowEnd = now;

  const metricsInWindow = timeSeriesData.points.filter(
    (p) => p.timestamp >= windowStart && p.timestamp <= windowEnd
  );

  const groupedByMetric = new Map<string, TimeSeriesPoint[]>();
  metricsInWindow.forEach((point) => {
    if (!groupedByMetric.has(point.metric)) {
      groupedByMetric.set(point.metric, []);
    }
    groupedByMetric.get(point.metric)!.push(point);
  });

  const newAggregations: AggregationResult[] = [];
  groupedByMetric.forEach((points, metric) => {
    const values = points.map((p) => p.value);
    const sum = values.reduce((a, b) => a + b, 0);
    const mean = sum / values.length;
    const min = Math.min(...values);
    const max = Math.max(...values);
    const variance = values.reduce((a, b) => a + Math.pow(b - mean, 2), 0) / values.length;
    const stddev = Math.sqrt(variance);
    const [p50, p95, p99] = calculatePercentiles(values, [50, 95, 99]);

    newAggregations.push({
      timestamp: windowEnd,
      metric,
      count: values.length,
      sum,
      mean,
      min,
      max,
      stddev,
      p50,
      p95,
      p99,
    });
  });

  aggregationCache.push(...newAggregations);
  timeSeriesData.lastAggregation = windowEnd;

  saveTimeSeries();
  saveAggregations();

  return newAggregations;
}

export function queryAggregations(
  metric: string,
  startTime: number,
  endTime: number
): AggregationResult[] {
  return aggregationCache.filter((agg) => {
    if (agg.metric !== metric) return false;
    return agg.timestamp >= startTime && agg.timestamp <= endTime;
  }).sort((a, b) => a.timestamp - b.timestamp);
}

export function getLatestAggregation(metric: string): AggregationResult | null {
  const matching = aggregationCache.filter((agg) => agg.metric === metric);
  return matching.length > 0 ? matching[matching.length - 1] : null;
}

export function getMetrics(): string[] {
  const metrics = new Set<string>();
  timeSeriesData.points.forEach((p) => metrics.add(p.metric));
  aggregationCache.forEach((a) => metrics.add(a.metric));
  return Array.from(metrics);
}

export function getTimeSeriesStats(): {
  totalPoints: number;
  totalAggregations: number;
  oldestPoint: number | null;
  newestPoint: number | null;
  lastAggregation: number | null;
} {
  return {
    totalPoints: timeSeriesData.points.length,
    totalAggregations: aggregationCache.length,
    oldestPoint: timeSeriesData.points.length > 0 ? timeSeriesData.points[0].timestamp : null,
    newestPoint: timeSeriesData.points.length > 0 ? timeSeriesData.points[timeSeriesData.points.length - 1].timestamp : null,
    lastAggregation: timeSeriesData.lastAggregation || null,
  };
}

export function cleanupOldData(maxAgeHours: number = 24): number {
  const cutoffTime = Date.now() - maxAgeHours * 60 * 60 * 1000;

  const beforeCleanup = timeSeriesData.points.length;
  timeSeriesData.points = timeSeriesData.points.filter((p) => p.timestamp >= cutoffTime);
  const cleanedPoints = beforeCleanup - timeSeriesData.points.length;

  const beforeAggCleanup = aggregationCache.length;
  aggregationCache = aggregationCache.filter((a) => a.timestamp >= cutoffTime);
  const cleanedAggs = beforeAggCleanup - aggregationCache.length;

  saveTimeSeries();
  saveAggregations();

  return cleanedPoints + cleanedAggs;
}
