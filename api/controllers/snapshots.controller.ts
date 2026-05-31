import type { Request, Response } from 'express';
import { getAllSnapshots, getSnapshotById, createSnapshot, deleteSnapshot } from '../services/snapshots.service';

export const getSnapshots = (_req: Request, res: Response) => {
  try {
    const snapshots = getAllSnapshots();
    res.json(snapshots);
  } catch (error) {
    res.status(500).json({ error: 'Failed to fetch snapshots' });
  }
};

export const getSnapshot = (req: Request, res: Response) => {
  try {
    const id = parseInt(req.params.id);
    const snapshot = getSnapshotById(id);
    if (!snapshot) {
      return res.status(404).json({ error: 'Snapshot not found' });
    }
    res.json(snapshot);
  } catch (error) {
    res.status(500).json({ error: 'Failed to fetch snapshot' });
  }
};

export const postSnapshot = (req: Request, res: Response) => {
  try {
    const { name, aerationRate, spargerPoreSize, gasHoldUp, mixingTime, kla, avgBubbleDiameter, concentrationUniformity, coalescenceFactor } = req.body;
    
    if (!name || aerationRate == null || spargerPoreSize == null) {
      return res.status(400).json({ error: 'Missing required fields' });
    }

    const snapshot = createSnapshot({
      name,
      aerationRate,
      spargerPoreSize,
      gasHoldUp,
      mixingTime,
      kla,
      avgBubbleDiameter,
      concentrationUniformity: concentrationUniformity ?? 0,
      coalescenceFactor: coalescenceFactor ?? 1.0,
    });
    res.status(201).json(snapshot);
  } catch (error) {
    res.status(500).json({ error: 'Failed to create snapshot' });
  }
};

export const deleteSnapshotById = (req: Request, res: Response) => {
  try {
    const id = parseInt(req.params.id);
    const deleted = deleteSnapshot(id);
    if (!deleted) {
      return res.status(404).json({ error: 'Snapshot not found' });
    }
    res.json({ message: 'Snapshot deleted successfully' });
  } catch (error) {
    res.status(500).json({ error: 'Failed to delete snapshot' });
  }
};
