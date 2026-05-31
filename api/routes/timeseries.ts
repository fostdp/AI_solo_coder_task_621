import { Router } from 'express';
import {
  postTimeSeriesPoint,
  postTimeSeriesPoints,
  getTimeSeriesData,
  getAggregationData,
  getLatestAgg,
  getAllMetrics,
  getStats,
  triggerAggregation,
  cleanup,
} from '../controllers/timeseries.controller';

const router = Router();

router.post('/', postTimeSeriesPoint);
router.post('/batch', postTimeSeriesPoints);
router.get('/query', getTimeSeriesData);
router.get('/aggregations', getAggregationData);
router.get('/aggregations/:metric', getLatestAgg);
router.get('/metrics', getAllMetrics);
router.get('/stats', getStats);
router.post('/aggregate', triggerAggregation);
router.delete('/cleanup', cleanup);

export default router;
