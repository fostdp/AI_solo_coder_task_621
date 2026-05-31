import { Router } from 'express';
import { getSnapshots, getSnapshot, postSnapshot, deleteSnapshotById } from '../controllers/snapshots.controller';

const router = Router();

router.get('/', getSnapshots);
router.get('/:id', getSnapshot);
router.post('/', postSnapshot);
router.delete('/:id', deleteSnapshotById);

export default router;
