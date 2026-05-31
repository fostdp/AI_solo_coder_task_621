import { useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { ArrowLeft, Trash2, Play, Calendar, Droplets, Clock, Activity, Atom, Target, Merge } from 'lucide-react';
import { fetchSnapshots, deleteSnapshot } from '../lib/api';
import type { Snapshot } from '../../shared/types';
import { useSimulationStore } from '../store/useSimulationStore';

export default function SnapshotsPage() {
  const [snapshots, setSnapshots] = useState<Snapshot[]>([]);
  const [loading, setLoading] = useState(true);
  const [deletingId, setDeletingId] = useState<number | null>(null);
  const navigate = useNavigate();
  const { setAerationRate, setSpargerPoreSize, setRunning } = useSimulationStore();

  useEffect(() => {
    loadSnapshots();
  }, []);

  const loadSnapshots = async () => {
    try {
      setLoading(true);
      const data = await fetchSnapshots();
      setSnapshots(data);
    } catch (error) {
      console.error('Failed to load snapshots:', error);
    } finally {
      setLoading(false);
    }
  };

  const handleDelete = async (id: number, e: React.MouseEvent) => {
    e.stopPropagation();
    try {
      setDeletingId(id);
      await deleteSnapshot(id);
      setSnapshots((prev) => prev.filter((s) => s.id !== id));
    } catch (error) {
      console.error('Failed to delete snapshot:', error);
    } finally {
      setDeletingId(null);
    }
  };

  const handleLoadSnapshot = (snapshot: Snapshot) => {
    setAerationRate(snapshot.aerationRate);
    setSpargerPoreSize(snapshot.spargerPoreSize);
    setRunning(true);
    navigate('/');
  };

  const formatDate = (dateStr: string) => {
    return new Date(dateStr).toLocaleString('zh-CN', {
      month: 'short',
      day: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
    });
  };

  return (
    <div className="min-h-screen bg-gradient-to-br from-slate-900 via-slate-800 to-slate-900">
      <div className="max-w-6xl mx-auto px-6 py-8">
        <div className="flex items-center justify-between mb-8">
          <div className="flex items-center gap-4">
            <Link
              to="/"
              className="p-2 rounded-xl bg-slate-700/50 text-slate-300 hover:bg-slate-700 transition-colors"
            >
              <ArrowLeft size={20} />
            </Link>
            <div>
              <h1 className="text-2xl font-bold text-white">历史快照</h1>
              <p className="text-slate-400 text-sm">已保存的模拟记录</p>
            </div>
          </div>
          <Link
            to="/"
            className="px-4 py-2 rounded-xl bg-cyan-500/20 text-cyan-400 hover:bg-cyan-500/30 border border-cyan-500/30 transition-colors text-sm font-medium"
          >
            返回模拟
          </Link>
        </div>

        {loading ? (
          <div className="flex items-center justify-center py-20">
            <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-cyan-500" />
          </div>
        ) : snapshots.length === 0 ? (
          <div className="text-center py-20">
            <div className="w-16 h-16 mx-auto mb-4 rounded-2xl bg-slate-700/50 flex items-center justify-center">
              <Calendar size={32} className="text-slate-500" />
            </div>
            <h3 className="text-lg font-medium text-white mb-2">暂无快照</h3>
            <p className="text-slate-400 text-sm mb-6">开始模拟并保存您的第一条快照记录</p>
            <Link
              to="/"
              className="inline-flex items-center gap-2 px-6 py-3 rounded-xl bg-cyan-500 text-white hover:bg-cyan-600 transition-colors font-medium"
            >
              <Play size={18} />
              开始模拟
            </Link>
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
            {snapshots.map((snapshot) => (
              <div
                key={snapshot.id}
                className="backdrop-blur-xl bg-slate-800/60 rounded-2xl p-5 border border-white/10 shadow-xl hover:border-cyan-500/30 transition-all duration-300 group"
              >
                <div className="flex items-start justify-between mb-4">
                  <div>
                    <h3 className="font-semibold text-white group-hover:text-cyan-400 transition-colors">
                      {snapshot.name}
                    </h3>
                    <div className="flex items-center gap-1 text-xs text-slate-500 mt-1">
                      <Calendar size={12} />
                      {formatDate(snapshot.createdAt)}
                    </div>
                  </div>
                  <button
                    onClick={(e) => handleDelete(snapshot.id, e)}
                    disabled={deletingId === snapshot.id}
                    className="p-2 rounded-lg text-slate-500 hover:text-red-400 hover:bg-red-500/10 transition-colors"
                  >
                    {deletingId === snapshot.id ? (
                      <div className="animate-spin rounded-full h-4 w-4 border-b-2 border-red-400" />
                    ) : (
                      <Trash2 size={16} />
                    )}
                  </button>
                </div>

                <div className="grid grid-cols-2 gap-3 mb-4">
                  <div className="bg-slate-700/30 rounded-lg p-2">
                    <div className="text-xs text-slate-500 mb-1">通气速率</div>
                    <div className="text-sm font-mono text-cyan-400">{snapshot.aerationRate.toFixed(1)} L/min</div>
                  </div>
                  <div className="bg-slate-700/30 rounded-lg p-2">
                    <div className="text-xs text-slate-500 mb-1">分布器孔径</div>
                    <div className="text-sm font-mono text-orange-400">{snapshot.spargerPoreSize.toFixed(1)} mm</div>
                  </div>
                </div>

                <div className="space-y-2 mb-4">
                  <div className="flex items-center justify-between text-xs">
                    <div className="flex items-center gap-1.5 text-slate-400">
                      <Droplets size={12} className="text-cyan-400" />
                      气含率
                    </div>
                    <span className="font-mono text-white">{snapshot.gasHoldUp.toFixed(2)}%</span>
                  </div>
                  <div className="flex items-center justify-between text-xs">
                    <div className="flex items-center gap-1.5 text-slate-400">
                      <Clock size={12} className="text-blue-400" />
                      混合时间
                    </div>
                    <span className="font-mono text-white">{snapshot.mixingTime.toFixed(1)}s</span>
                  </div>
                  <div className="flex items-center justify-between text-xs">
                    <div className="flex items-center gap-1.5 text-slate-400">
                      <Activity size={12} className="text-emerald-400" />
                      kLa
                    </div>
                    <span className="font-mono text-white">{snapshot.kla.toFixed(4)}</span>
                  </div>
                  <div className="flex items-center justify-between text-xs">
                    <div className="flex items-center gap-1.5 text-slate-400">
                      <Atom size={12} className="text-orange-400" />
                      气泡直径
                    </div>
                    <span className="font-mono text-white">{snapshot.avgBubbleDiameter.toFixed(2)}mm</span>
                  </div>
                  <div className="flex items-center justify-between text-xs">
                    <div className="flex items-center gap-1.5 text-slate-400">
                      <Target size={12} className="text-purple-400" />
                      浓度均匀度
                    </div>
                    <span className="font-mono text-white">{snapshot.concentrationUniformity ? (snapshot.concentrationUniformity * 100).toFixed(1) : '0.0'}%</span>
                  </div>
                  <div className="flex items-center justify-between text-xs">
                    <div className="flex items-center gap-1.5 text-slate-400">
                      <Merge size={12} className="text-pink-400" />
                      聚并因子
                    </div>
                    <span className="font-mono text-white">{snapshot.coalescenceFactor ? snapshot.coalescenceFactor.toFixed(2) : '1.00'}x</span>
                  </div>
                </div>

                <button
                  onClick={() => handleLoadSnapshot(snapshot)}
                  className="w-full py-2.5 rounded-xl bg-slate-700/50 text-slate-300 hover:bg-cyan-500/20 hover:text-cyan-400 border border-transparent hover:border-cyan-500/30 transition-all duration-300 text-sm font-medium flex items-center justify-center gap-2"
                >
                  <Play size={16} />
                  加载此模拟
                </button>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
