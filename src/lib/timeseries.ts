import { apiRequest } from './api';
import type { TimeSeriesPoint, AggregationResult } from '../../api/services/timeseries.service';

export interface TimeSeriesResponse {
  success: boolean;
  metric: string;
  count: number;
  data: TimeSeriesPoint[];
}

export interface AggregationResponse {
  success: boolean;
  metric: string;
  count: number;
  data: AggregationResult[];
}

export interface MetricsResponse {
  success: boolean;
  count: number;
  metrics: string[];
}

export interface StatsResponse {
  success: boolean;
  data: {
    totalPoints: number;
    totalAggregations: number;
    oldestPoint: number | null;
    newestPoint: number | null;
    lastAggregation: number | null;
  };
}

export async function writeTimeSeriesPoint(
  metric: string,
  value: number,
  tags?: Record<string, string | number>
): Promise<TimeSeriesPoint> {
  const response = await apiRequest<{ success: boolean; data: TimeSeriesPoint }>('/timeseries', {
    method: 'POST',
    body: JSON.stringify({ metric, value, tags }),
  });
  return response.data;
}

export async function writeTimeSeriesPoints(
  points: Array<{ metric: string; value: number; tags?: Record<string, string | number> }>
): Promise<number> {
  const response = await apiRequest<{ success: boolean; count: number }>('/timeseries/batch', {
    method: 'POST',
    body: JSON.stringify({ points }),
  });
  return response.count;
}

export async function queryTimeSeries(
  metric: string,
  startTime: number,
  endTime: number,
  tags?: Record<string, string | number>
): Promise<TimeSeriesResponse> {
  const params = new URLSearchParams({
    metric,
    start: startTime.toString(),
    end: endTime.toString(),
  });

  if (tags) {
    params.set('tags', JSON.stringify(tags));
  }

  return apiRequest<TimeSeriesResponse>(`/timeseries/query?${params.toString()}`);
}

export async function queryAggregations(
  metric: string,
  startTime: number,
  endTime: number
): Promise<AggregationResponse> {
  const params = new URLSearchParams({
    metric,
    start: startTime.toString(),
    end: endTime.toString(),
  });

  return apiRequest<AggregationResponse>(`/timeseries/aggregations?${params.toString()}`);
}

export async function getLatestAggregation(metric: string): Promise<AggregationResult> {
  return apiRequest<{ success: boolean; data: AggregationResult }>(
    `/timeseries/aggregations/${metric}`
  ).then(res => res.data);
}

export async function getAllMetrics(): Promise<MetricsResponse> {
  return apiRequest<MetricsResponse>('/timeseries/metrics');
}

export async function getTimeSeriesStats(): Promise<StatsResponse> {
  return apiRequest<StatsResponse>('/timeseries/stats');
}

export async function triggerAggregation(): Promise<AggregationResult[]> {
  const response = await apiRequest<{ success: boolean; count: number; aggregations: AggregationResult[] }>(
    '/timeseries/aggregate',
    { method: 'POST' }
  );
  return response.aggregations;
}

export async function cleanupTimeSeries(hours: number = 24): Promise<number> {
  const response = await apiRequest<{ success: boolean; cleaned: number }>(
    `/timeseries/cleanup?hours=${hours}`,
    { method: 'DELETE' }
  );
  return response.cleaned;
}

export class TimeSeriesCollector {
  private buffer: TimeSeriesPoint[] = [];
  private flushInterval: number;
  private timer: ReturnType<typeof setInterval> | null = null;

  constructor(flushIntervalMs: number = 5000) {
    this.flushInterval = flushIntervalMs;
  }

  start() {
    if (this.timer) return;
    this.timer = setInterval(() => this.flush(), this.flushInterval);
  }

  stop() {
    if (this.timer) {
      clearInterval(this.timer);
      this.timer = null;
    }
    this.flush();
  }

  collect(metric: string, value: number, tags?: Record<string, string | number>) {
    this.buffer.push({
      timestamp: Date.now(),
      metric,
      value,
      tags: tags || {},
    });

    if (this.buffer.length >= 100) {
      this.flush();
    }
  }

  async flush() {
    if (this.buffer.length === 0) return;

    const points = [...this.buffer];
    this.buffer = [];

    try {
      await writeTimeSeriesPoints(points);
    } catch (error) {
      console.error('Failed to flush time series buffer:', error);
    }
  }
}
