import { Play, Pause, Save, History } from 'lucide-react';
import { useSimulationStore } from '../store/useSimulationStore';
import { createSnapshot } from '../lib/api';
import { Link } from 'react-router-dom';
import { useState } from 'react';

export default function ControlPanel() {
  const { params, result, isRunning, concentrationUniformity, setAerationRate, setSpargerPoreSize, toggleRunning } = useSimulationStore();
  const [saveStatus, setSaveStatus] = useState<'idle' | 'saving' | 'saved'>('idle');

  const handleSaveSnapshot = async () => {
    try {
      setSaveStatus('saving');
      const now = new Date();
      const name = `模拟 ${now.toLocaleString('zh-CN')}`;
      await createSnapshot({
        name,
        aerationRate: params.aerationRate,
        spargerPoreSize: params.spargerPoreSize,
        gasHoldUp: result.gasHoldUp,
        mixingTime: result.mixingTime,
        kla: result.kla,
        avgBubbleDiameter: result.avgBubbleDiameter,
        concentrationUniformity: Math.round(concentrationUniformity * 10000) / 10000,
        coalescenceFactor: result.coalescenceFactor,
      });
      setSaveStatus('saved');
      setTimeout(() => setSaveStatus('idle'), 2000);
    } catch (error) {
      console.error('Failed to save snapshot:', error);
      setSaveStatus('idle');
    }
  };

  return (
    <div className="w-80 space-y-6">
      <div className="backdrop-blur-xl bg-slate-800/60 rounded-2xl p-6 border border-white/10 shadow-xl">
        <h2 className="text-xl font-bold text-white mb-6 flex items-center gap-2">
          <span className="w-2 h-2 rounded-full bg-cyan-400 animate-pulse" />
          参数控制
        </h2>

        <div className="space-y-6">
          <div className="space-y-3">
            <div className="flex justify-between items-center">
              <label className="text-sm font-medium text-slate-300">通气速率</label>
              <span className="text-sm font-mono text-cyan-400 bg-cyan-500/10 px-2 py-1 rounded">
                {params.aerationRate.toFixed(1)} L/min
              </span>
            </div>
            <input
              type="range"
              min="0.5"
              max="5"
              step="0.1"
              value={params.aerationRate}
              onChange={(e) => setAerationRate(parseFloat(e.target.value))}
              className="w-full h-2 bg-slate-700 rounded-lg appearance-none cursor-pointer accent-cyan-500"
            />
            <div className="flex justify-between text-xs text-slate-500">
              <span>0.5</span>
              <span>5.0</span>
            </div>
          </div>

          <div className="space-y-3">
            <div className="flex justify-between items-center">
              <label className="text-sm font-medium text-slate-300">分布器孔径</label>
              <span className="text-sm font-mono text-orange-400 bg-orange-500/10 px-2 py-1 rounded">
                {params.spargerPoreSize.toFixed(1)} mm
              </span>
            </div>
            <input
              type="range"
              min="1"
              max="10"
              step="0.5"
              value={params.spargerPoreSize}
              onChange={(e) => setSpargerPoreSize(parseFloat(e.target.value))}
              className="w-full h-2 bg-slate-700 rounded-lg appearance-none cursor-pointer accent-orange-500"
            />
            <div className="flex justify-between text-xs text-slate-500">
              <span>1.0</span>
              <span>10.0</span>
            </div>
          </div>
        </div>

        <div className="mt-6 pt-6 border-t border-white/10 space-y-3">
          <button
            onClick={toggleRunning}
            className={`w-full flex items-center justify-center gap-2 py-3 px-4 rounded-xl font-medium transition-all duration-300 ${
              isRunning
                ? 'bg-orange-500/20 text-orange-400 hover:bg-orange-500/30 border border-orange-500/30'
                : 'bg-cyan-500/20 text-cyan-400 hover:bg-cyan-500/30 border border-cyan-500/30'
            }`}
          >
            {isRunning ? (
              <>
                <Pause size={18} />
                暂停模拟
              </>
            ) : (
              <>
                <Play size={18} />
                开始模拟
              </>
            )}
          </button>

          <button
            onClick={handleSaveSnapshot}
            disabled={saveStatus !== 'idle'}
            className="w-full flex items-center justify-center gap-2 py-3 px-4 rounded-xl font-medium transition-all duration-300 bg-blue-500/20 text-blue-400 hover:bg-blue-500/30 border border-blue-500/30 disabled:opacity-50"
          >
            {saveStatus === 'saving' ? (
              <span className="animate-spin">⏳</span>
            ) : saveStatus === 'saved' ? (
              <span>✓</span>
            ) : (
              <Save size={18} />
            )}
            {saveStatus === 'saved' ? '已保存' : '保存快照'}
          </button>

          <Link
            to="/snapshots"
            className="w-full flex items-center justify-center gap-2 py-3 px-4 rounded-xl font-medium transition-all duration-300 bg-slate-700/50 text-slate-300 hover:bg-slate-700 border border-white/10"
          >
            <History size={18} />
            查看历史
          </Link>
        </div>
      </div>

      <div className="backdrop-blur-xl bg-slate-800/60 rounded-2xl p-6 border border-white/10 shadow-xl">
        <h3 className="text-sm font-semibold text-slate-400 mb-3">系统说明</h3>
        <div className="space-y-2 text-xs text-slate-500 leading-relaxed">
          <p>• 通气速率影响气泡数量和气含率</p>
          <p>• 分布器孔径影响气泡尺寸分布</p>
          <p>• 大气泡上升速度快，传质效率低</p>
          <p>• 小气泡停留时间长，氧传递更充分</p>
        </div>
      </div>
    </div>
  );
}
