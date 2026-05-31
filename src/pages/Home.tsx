import BubbleColumnCanvas from '../components/BubbleColumnCanvas';
import ControlPanel from '../components/ControlPanel';
import DataDashboard from '../components/DataDashboard';

export default function Home() {
  return (
    <div className="min-h-screen bg-gradient-to-br from-slate-900 via-slate-800 to-slate-900">
      <div className="container mx-auto px-6 py-8">
        <header className="text-center mb-8">
          <h1 className="text-3xl font-bold text-white mb-2">
            生物反应器气泡柱混合模拟
          </h1>
          <p className="text-slate-400 text-sm">
            实时气液两相流与氧传质过程可视化
          </p>
        </header>

        <div className="flex flex-col xl:flex-row items-start justify-center gap-8">
          <ControlPanel />
          <div className="flex-shrink-0">
            <BubbleColumnCanvas />
          </div>
          <DataDashboard />
        </div>

        <footer className="mt-12 text-center text-xs text-slate-500">
          <p>基于简化的气液两相流和传质模型计算 · 结果仅供参考</p>
        </footer>
      </div>
    </div>
  );
}