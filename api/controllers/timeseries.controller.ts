import { type Request, type Response } from 'express';
import {
  writePoint,
  writePoints,
  queryTimeSeries,
  queryAggregations,
  getLatestAggregation,
  getMetrics,
  getTimeSeriesStats,
  runAggregation,
  cleanupOldData,
  type TimeSeriesPoint,
} from '../services/timeseries.service';

export function postTimeSeriesPoint(req: Request, res: Response): void {
  try {
    const { metric, value, tags } = req.body;

    if (!metric || value === undefined) {
      res.status(400).json({
        success: false,
        error: 'Missing required fields: metric and value',
      });
      return;
    }

    const point: TimeSeriesPoint = {
      timestamp: Date.now(),
      metric,
      value: Number(value),
      tags: tags || {},
    };

    writePoint(point);

    res.status(201).json({
      success: true,
      data: point,
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      error: 'Failed to write time series point',
    });
  }
}

export function postTimeSeriesPoints(req: Request, res: Response): void {
  try {
    const { points } = req.body;

    if (!Array.isArray(points)) {
      res.status(400).json({
        success: false,
        error: 'Points must be an array',
      });
      return;
    }

    const validPoints: TimeSeriesPoint[] = points
      .filter((p: TimeSeriesPoint) => p.metric && p.value !== undefined)
      .map((p: TimeSeriesPoint) => ({
        timestamp: p.timestamp || Date.now(),
        metric: p.metric,
        value: Number(p.value),
        tags: p.tags || {},
      }));

    writePoints(validPoints);

    res.status(201).json({
      success: true,
      count: validPoints.length,
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      error: 'Failed to write time series points',
    });
  }
}

export function getTimeSeriesData(req: Request, res: Response): void {
  try {
    const { metric, start, end, tags } = req.query;

    if (!metric) {
      res.status(400).json({
        success: false,
        error: 'Metric parameter is required',
      });
      return;
    }

    const startTime = start ? Number(start) : Date.now() - 3600000;
    const endTime = end ? Number(end) : Date.now();

    let parsedTags: Record<string, string | number> | undefined;
    if (typeof tags === 'string') {
      try {
        parsedTags = JSON.parse(tags);
      } catch {
        parsedTags = undefined;
      }
    }

    const result = queryTimeSeries(
      String(metric),
      startTime,
      endTime,
      parsedTags
    );

    res.status(200).json({
      success: true,
      metric: String(metric),
      count: result.length,
      data: result,
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      error: 'Failed to query time series data',
    });
  }
}

export function getAggregationData(req: Request, res: Response): void {
  try {
    const { metric, start, end } = req.query;

    if (!metric) {
      res.status(400).json({
        success: false,
        error: 'Metric parameter is required',
      });
      return;
    }

    const startTime = start ? Number(start) : Date.now() - 3600000;
    const endTime = end ? Number(end) : Date.now();

    const result = queryAggregations(String(metric), startTime, endTime);

    res.status(200).json({
      success: true,
      metric: String(metric),
      count: result.length,
      data: result,
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      error: 'Failed to query aggregation data',
    });
  }
}

export function getLatestAgg(req: Request, res: Response): void {
  try {
    const { metric } = req.params;

    if (!metric) {
      res.status(400).json({
        success: false,
        error: 'Metric parameter is required',
      });
      return;
    }

    const result = getLatestAggregation(String(metric));

    if (!result) {
      res.status(404).json({
        success: false,
        error: 'No aggregation found for metric',
      });
      return;
    }

    res.status(200).json({
      success: true,
      data: result,
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      error: 'Failed to get latest aggregation',
    });
  }
}

export function getAllMetrics(req: Request, res: Response): void {
  try {
    const metrics = getMetrics();
    res.status(200).json({
      success: true,
      count: metrics.length,
      metrics,
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      error: 'Failed to get metrics',
    });
  }
}

export function getStats(req: Request, res: Response): void {
  try {
    const stats = getTimeSeriesStats();
    res.status(200).json({
      success: true,
      data: stats,
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      error: 'Failed to get time series stats',
    });
  }
}

export function triggerAggregation(req: Request, res: Response): void {
  try {
    const result = runAggregation();
    res.status(200).json({
      success: true,
      count: result.length,
      aggregations: result,
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      error: 'Failed to run aggregation',
    });
  }
}

export function cleanup(req: Request, res: Response): void {
  try {
    const { hours } = req.query;
    const maxAge = hours ? Number(hours) : 24;
    const cleaned = cleanupOldData(maxAge);

    res.status(200).json({
      success: true,
      cleaned,
      message: `Cleaned up data older than ${maxAge} hours`,
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      error: 'Failed to cleanup old data',
    });
  }
}
