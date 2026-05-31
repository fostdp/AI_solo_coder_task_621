import { create } from 'zustand';
import type { SimulationParams, SimulationResult } from '../../shared/types';
import { calculateSimulation } from '../utils/physics';

interface SimulationState {
  params: SimulationParams;
  result: SimulationResult;
  isRunning: boolean;
  concentrationUniformity: number;
  setAerationRate: (value: number) => void;
  setSpargerPoreSize: (value: number) => void;
  toggleRunning: () => void;
  setRunning: (running: boolean) => void;
  setConcentrationUniformity: (value: number) => void;
}

const defaultParams: SimulationParams = {
  aerationRate: 2.5,
  spargerPoreSize: 5,
};

const defaultResult = calculateSimulation(defaultParams);

export const useSimulationStore = create<SimulationState>((set) => ({
  params: defaultParams,
  result: defaultResult,
  isRunning: true,
  concentrationUniformity: 0,
  setAerationRate: (value: number) =>
    set((state) => ({
      params: { ...state.params, aerationRate: value },
      result: calculateSimulation({ ...state.params, aerationRate: value }),
    })),
  setSpargerPoreSize: (value: number) =>
    set((state) => ({
      params: { ...state.params, spargerPoreSize: value },
      result: calculateSimulation({ ...state.params, spargerPoreSize: value }),
    })),
  toggleRunning: () => set((state) => ({ isRunning: !state.isRunning })),
  setRunning: (running: boolean) => set({ isRunning: running }),
  setConcentrationUniformity: (value: number) => set({ concentrationUniformity: value }),
}));
