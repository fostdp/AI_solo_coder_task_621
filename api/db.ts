import fs from 'fs';
import path from 'path';
import type { Snapshot } from '../shared/types';

const dataDir = path.join(process.cwd(), 'data');
const dataFile = path.join(dataDir, 'snapshots.json');

interface StoredSnapshot {
  id: number;
  name: string;
  aeration_rate: number;
  sparger_pore_size: number;
  gas_hold_up: number;
  mixing_time: number;
  kla: number;
  avg_bubble_diameter: number;
  concentration_uniformity: number;
  coalescence_factor: number;
  created_at: string;
}

let snapshots: StoredSnapshot[] = [];
let nextId = 1;

function mapToSnapshot(db: StoredSnapshot): Snapshot {
  return {
    id: db.id,
    name: db.name,
    createdAt: db.created_at,
    aerationRate: db.aeration_rate,
    spargerPoreSize: db.sparger_pore_size,
    gasHoldUp: db.gas_hold_up,
    mixingTime: db.mixing_time,
    kla: db.kla,
    avgBubbleDiameter: db.avg_bubble_diameter,
    concentrationUniformity: db.concentration_uniformity,
    coalescenceFactor: db.coalescence_factor,
  };
}

function mapFromSnapshot(s: Omit<Snapshot, 'id' | 'createdAt'>): Omit<StoredSnapshot, 'id' | 'created_at'> {
  return {
    name: s.name,
    aeration_rate: s.aerationRate,
    sparger_pore_size: s.spargerPoreSize,
    gas_hold_up: s.gasHoldUp,
    mixing_time: s.mixingTime,
    kla: s.kla,
    avg_bubble_diameter: s.avgBubbleDiameter,
    concentration_uniformity: s.concentrationUniformity,
    coalescence_factor: s.coalescenceFactor,
  };
}

function loadFromFile() {
  try {
    if (!fs.existsSync(dataDir)) {
      fs.mkdirSync(dataDir, { recursive: true });
    }
    if (fs.existsSync(dataFile)) {
      const content = fs.readFileSync(dataFile, 'utf-8');
      snapshots = JSON.parse(content);
      if (snapshots.length > 0) {
        nextId = Math.max(...snapshots.map(s => s.id)) + 1;
      }
    }
  } catch (error) {
    console.error('Error loading data:', error);
    snapshots = [];
  }
}

function saveToFile() {
  try {
    if (!fs.existsSync(dataDir)) {
      fs.mkdirSync(dataDir, { recursive: true });
    }
    fs.writeFileSync(dataFile, JSON.stringify(snapshots, null, 2), 'utf-8');
  } catch (error) {
    console.error('Error saving data:', error);
  }
}

loadFromFile();

export function getAllSnapshots(): Snapshot[] {
  return snapshots
    .sort((a, b) => new Date(b.created_at).getTime() - new Date(a.created_at).getTime())
    .map(mapToSnapshot);
}

export function getSnapshotById(id: number): Snapshot | null {
  const s = snapshots.find(s => s.id === id);
  return s ? mapToSnapshot(s) : null;
}

export function createSnapshot(data: Omit<Snapshot, 'id' | 'createdAt'>): Snapshot {
  const stored: StoredSnapshot = {
    id: nextId++,
    ...mapFromSnapshot(data),
    created_at: new Date().toISOString(),
  };
  snapshots.push(stored);
  saveToFile();
  return mapToSnapshot(stored);
}

export function deleteSnapshot(id: number): boolean {
  const index = snapshots.findIndex(s => s.id === id);
  if (index === -1) return false;
  snapshots.splice(index, 1);
  saveToFile();
  return true;
}
