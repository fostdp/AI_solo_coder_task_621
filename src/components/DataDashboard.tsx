import { useSimulationStore } from '../store/useSimulationStore';
import { Activity, Droplets, Clock, Atom, TrendingUp, BarChart3, Target, Merge } from 'lucide-react';
import { useEffect, useState } from 'react';

export default function DataDashboard() {
  const { result, concentrationUniformity } = useSimulationStore();
  const [displayValues, setDisplayValues] = useState({
    gasHoldUp: 0,
    mixingTime: 0,
    kla: 0,
    avgBubbleDiameter: 0,
    concentrationUniformity: 0,
    coalescenceFactor: 1.0,
  });

  useEffect(() => {
    const duration = 500;
    const steps = 20;
    const interval = duration / steps;
    
    const startValues = { ...displayValues };
    let step = 0;

    const timer = setInterval(() => {
      step++;
      const progress = step / steps;
      const easeProgress = 1 - Math.pow(1 - progress, 3);

      setDisplayValues({
        gasHoldUp: startValues.gasHoldUp + (result.gasHoldUp - startValues.gasHoldUp) * easeProgress,
        mixingTime: startValues.mixingTime + (result.mixingTime - startValues.mixingTime) * easeProgress,
        kla: startValues.kla + (result.kla - startValues.kla) * easeProgress,
        avgBubbleDiameter:
          startValues.avgBubbleDiameter + (result.avgBubbleDiameter - startValues.avgBubbleDiameter) * easeProgress,
        concentrationUniformity:
          startValues.concentrationUniformity + (concentrationUniformity - startValues.concentrationUniformity) * easeProgress,
        coalescenceFactor:
          startValues.coalescenceFactor + (result.coalescenceFactor - startValues.coalescenceFactor) * easeProgress,
      });

      if (step >= steps) {
        clearInterval(timer);
      }
    }, interval);

    return () => clearInterval(timer);
  }, [result, concentrationUniformity]);

  const metrics = [
    {
      label: '气含率',
      value: displayValues.gasHoldUp.toFixed(2),
      unit: '%',
      icon: Droplets,
      color: 'cyan',
      description: '气相体积占比',
    },
    {
      label: '混合时间',
      value: displayValues.mixingTime.toFixed(1),
      unit: 's',
      icon: Clock,
      color: 'blue',
      description: '达到95%均匀度时间',
    },
    {
      label: '氧传递系数 kLa',
      value: displayValues.kla.toFixed(4),
      unit: '1/s',
      icon: Activity,
      color: 'emerald',
      description: '体积传质系数',
    },
    {
      label: '平均气泡直径',
      value: displayValues.avgBubbleDiameter.toFixed(2),
      unit: 'mm',
      icon: Atom,
      color: 'orange',
      description: 'Sauter平均直径',
    },
    {
      label: '浓度均匀度',
      value: (displayValues.concentrationUniformity * 100).toFixed(1),
      unit: '%',
      icon: Target,
      color: 'purple',
      description: '氧浓度分布均匀性',
    },
    {
      label: '聚并因子',
      value: displayValues.coalescenceFactor.toFixed(2),
      unit: 'x',
      icon: Merge,
      color: 'pink',
      description: '气泡合并放大倍数',
    },
  ];

  const colorClasses = {
    cyan: {
      bg: 'bg-cyan-500/10',
      border: 'border-cyan-500/30',
      text: 'text-cyan-400',
      iconBg: 'bg-cyan-500/20',
    },
    blue: {
      bg: 'bg-blue-500/10',
      border: 'border-blue-500/30',
      text: 'text-blue-400',
      iconBg: 'bg-blue-500/20',
    },
    emerald: {
      bg: 'bg-emerald-500/10',
      border: 'border-emerald-500/30',
      text: 'text-emerald-400',
      iconBg: 'bg-emerald-500/20',
    },
    orange: {
      bg: 'bg-orange-500/10',
      border: 'border-orange-500/30',
      text: 'text-orange-400',
      iconBg: 'bg-orange-500/20',
    },
    purple: {
      bg: 'bg-purple-500/10',
      border: 'border-purple-500/30',
      text: 'text-purple-400',
      iconBg: 'bg-purple-500/20',
    },
    pink: {
      bg: 'bg-pink-500/10',
      border: 'border-pink-500/30',
      text: 'text-pink-400',
      iconBg: 'bg-pink-500/20',
    },
  };

  return (
    <div className="w-80 space-y-6">
      <div className="backdrop-blur-xl bg-slate-800/60 rounded-2xl p-6 border border-white/10 shadow-xl">
        <h2 className="text-xl font-bold text-white mb-6 flex items-center gap-2">
          <BarChart3 size={20} className="text-cyan-400" />
          实时数据
        </h2>

        <div className="space-y-4">
          {metrics.map((metric) => {
            const colors = colorClasses[metric.color as keyof typeof colorClasses];
            const Icon = metric.icon;
            return (
              <div
                key={metric.label}
                className={`p-4 rounded-xl ${colors.bg} border ${colors.border} transition-all duration-300 hover:scale-[1.02]`}
              >
                <div className="flex items-start justify-between">
                  <div>
                    <div className="text-xs text-slate-400 mb-1">{metric.label}</div>
                    <div className={`font-mono text-2xl font-bold ${colors.text}`}>
                      {metric.value}
                      <span className="text-sm ml-1 opacity-70">{metric.unit}</span>
                    </div>
                    <div className="text-xs text-slate-500 mt-1">{metric.description}</div>
                  </div>
                  <div className={`p-2 rounded-lg ${colors.iconBg}`}>
                    <Icon size={20} className={colors.text} />
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      </div>

      <div className="backdrop-blur-xl bg-slate-800/60 rounded-2xl p-6 border border-white/10 shadow-xl">
        <h3 className="text-sm font-semibold text-slate-400 mb-4 flex items-center gap-2">
          <TrendingUp size={16} />
          参数相关性
        </h3>
        <div className="space-y-3 text-xs">
          <div className="flex justify-between items-center">
            <span className="text-slate-500">通气速率 ↑</span>
            <span className="text-cyan-400">→ 气含率 ↑, 混合时间 ↓, kLa ↑</span>
          </div>
          <div className="flex justify-between items-center">
            <span className="text-slate-500">孔径 ↑</span>
            <span className="text-orange-400">→ 气泡直径 ↑, 气含率 ↓, kLa ↓</span>
          </div>
        </div>
      </div>

      <div className="backdrop-blur-xl bg-slate-800/60 rounded-2xl p-6 border border-white/10 shadow-xl">
        <h3 className="text-sm font-semibold text-slate-400 mb-3">模型说明</h3>
        <div className="space-y-2 text-xs text-slate-500 font-mono leading-relaxed">
          <p>ε<sub>g</sub> = k·U<sub>g</sub><sup>n</sup></p>
          <p>k<sub>L</sub>a = α·U<sub>g</sub><sup>β</sup></p>
          <p>d<sub>b</sub> = d<sub>o</sub>·(We/6)<sup>1/3</sup></p>
        </div>
      </div>
    </div>
  );
}
