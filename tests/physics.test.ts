import {
  calculateSimulation,
  calculateBubbleGenerationRate,
  calculatePoreSizeDistribution,
  initializeBubblePopulation,
  applyPopulationBalance,
  calculateCoalescenceEfficiency,
  calculateMassTransferCoefficient,
  calculateSauterMeanDiameter,
  calculateBreakupFrequency,
  calculateBubbleTerminalVelocity,
  COLUMN_VOLUME,
  LIQUID_VISCOSITY,
  SURFACE_TENSION,
} from '../src/utils/physics';
import type { SimulationParams } from '../shared/types';

function vvmToLpm(vvm: number): number {
  return vvm * COLUMN_VOLUME * 1000;
}

function lpmToVvm(lpm: number): number {
  return lpm / (COLUMN_VOLUME * 1000);
}

interface TestResult {
  name: string;
  passed: boolean;
  expected: string;
  actual: string;
  message?: string;
}

const testResults: TestResult[] = [];

function assert(condition: boolean, name: string, expected: string, actual: string, message?: string): boolean {
  testResults.push({
    name,
    passed: condition,
    expected,
    actual,
    message,
  });
  return condition;
}

function runTests() {
  console.log('\n' + '='.repeat(80));
  console.log('生物反应器气泡柱模拟 - 群体平衡模型测试套件');
  console.log('='.repeat(80));
  console.log(`柱体积: ${(COLUMN_VOLUME * 1000).toFixed(1)} L`);
  console.log(`液体粘度: ${LIQUID_VISCOSITY} Pa·s`);
  console.log(`表面张力: ${SURFACE_TENSION} N/m`);

  console.log('\n--- 测试1: 气泡生成模型 (孔径相关) ---');

  const testPores = [1, 2, 3, 4, 5, 6, 7, 8, 9, 10];
  const fixedAeration = 2.5;
  const generationResults: { pore: number; genRate: number; meanSize: number; stdSize: number }[] = [];

  testPores.forEach((pore) => {
    const genRate = calculateBubbleGenerationRate(pore, fixedAeration);
    const { mean, std } = calculatePoreSizeDistribution(pore);
    generationResults.push({
      pore,
      genRate,
      meanSize: mean,
      stdSize: std,
    });
  });

  console.log('\n详细数据:');
  console.log('孔径(mm)\t生成率(#/s)\t平均尺寸(mm)\t尺寸标准差');
  generationResults.forEach((r) => {
    console.log(`${r.pore}\t\t${r.genRate.toExponential(2)}\t${r.meanSize.toFixed(2)}\t\t${r.stdSize.toFixed(2)}`);
  });

  const genRateMonotonic = generationResults.every((r, i, arr) =>
    i === 0 || r.genRate <= arr[i - 1].genRate
  );
  const meanSizeMonotonic = generationResults.every((r, i, arr) =>
    i === 0 || r.meanSize >= arr[i - 1].meanSize
  );

  assert(
    genRateMonotonic,
    '气泡生成率随孔径增大单调递减',
    '孔径增大时，单孔生成气泡数减少',
    genRateMonotonic ? '单调递减' : '非单调',
    `生成率从 ${generationResults[0].genRate.toExponential(2)} 降至 ${generationResults[generationResults.length - 1].genRate.toExponential(2)}`
  );

  assert(
    meanSizeMonotonic,
    '初始气泡直径随孔径增大单调递增',
    '大孔径产生大气泡',
    meanSizeMonotonic ? '单调递增' : '非单调',
    `平均尺寸从 ${generationResults[0].meanSize.toFixed(2)}mm 增至 ${generationResults[generationResults.length - 1].meanSize.toFixed(2)}mm`
  );

  assert(
    generationResults[0].meanSize < generationResults[generationResults.length - 1].meanSize,
    '1mm孔径气泡 < 10mm孔径气泡',
    '小孔径产生更小的初始气泡',
    `${generationResults[0].meanSize.toFixed(2)}mm < ${generationResults[generationResults.length - 1].meanSize.toFixed(2)}mm`,
    '验证孔径-气泡尺寸正相关'
  );

  console.log('\n--- 测试2: 聚并效率模型 (粘度相关) ---');

  const testViscosities = [0.001, 0.005, 0.01, 0.05, 0.1];
  const testDiameters = [2, 4, 6, 8, 10];
  const coalescenceMatrix: number[][] = [];

  console.log('\n聚并效率矩阵 (行: 粘度 Pa·s, 列: 气泡直径 mm):');
  console.log('粘度\\直径\t2mm\t\t4mm\t\t6mm\t\t8mm\t\t10mm');

  testViscosities.forEach((visc) => {
    const row: number[] = [];
    let line = `${visc.toFixed(3)}\t`;
    testDiameters.forEach((d) => {
      const eff = calculateCoalescenceEfficiency(d, d, visc);
      row.push(eff);
      line += `${eff.toFixed(3)}\t\t`;
    });
    coalescenceMatrix.push(row);
    console.log(line);
  });

  const viscosityEffect = coalescenceMatrix[0][2] > coalescenceMatrix[coalescenceMatrix.length - 1][2];
  assert(
    viscosityEffect,
    '聚并效率随粘度增大而降低',
    '高粘度流体阻尼气泡碰撞，聚并效率下降',
    viscosityEffect ? '粘度抑制效应存在' : '粘度效应不明显',
    `粘度从 0.001 增至 0.1 Pa·s，聚并效率从 ${coalescenceMatrix[0][2].toFixed(3)} 降至 ${coalescenceMatrix[coalescenceMatrix.length - 1][2].toFixed(3)}`
  );

  const sizeEffect = coalescenceMatrix[0][0] > coalescenceMatrix[0][testDiameters.length - 1];
  assert(
    sizeEffect,
    '小气泡聚并效率 > 大气泡聚并效率',
    '尺寸相近的气泡更容易聚并',
    sizeEffect ? '尺寸效应存在' : '尺寸效应不明显',
    `2mm气泡聚并效率 ${coalescenceMatrix[0][0].toFixed(3)} vs 10mm气泡 ${coalescenceMatrix[0][testDiameters.length - 1].toFixed(3)}`
  );

  const effInRange = coalescenceMatrix.every((row) =>
    row.every((eff) => eff >= 0.01 && eff <= 0.95)
  );
  assert(
    effInRange,
    '聚并效率在有效范围 [0.01, 0.95]',
    '所有测试条件下聚并效率合理',
    effInRange ? '全部在范围内' : '存在异常值',
    '验证模型物理合理性'
  );

  console.log('\n--- 测试3: 群体平衡演化 ---');

  const refPore = 5;
  const refAeration = 2.5;
  let population = initializeBubblePopulation(refPore, refAeration);

  console.log('\n初始群体平衡状态:');
  console.log(`总气泡数: ${population.totalNumber.toExponential(2)}`);
  console.log(`总体积分率: ${population.totalVolume.toFixed(4)}%`);
  console.log(`Sauter平均直径: ${population.sauterMeanDiameter.toFixed(2)} mm`);
  console.log(`尺寸类数量: ${population.sizeClasses.length}`);

  assert(
    population.sizeClasses.length === 12,
    '尺寸类数量为12',
    '对数均匀分布12个尺寸类',
    `${population.sizeClasses.length} 个尺寸类`,
    '验证群体平衡离散化'
  );

  assert(
    population.sauterMeanDiameter > 0,
    'Sauter平均直径 > 0',
    '初始分布有效',
    `${population.sauterMeanDiameter.toFixed(2)} mm`,
    '验证分布初始化'
  );

  const timeSteps = 5;
  const evolutionResults: { step: number; d32: number; totalNum: number }[] = [];

  for (let step = 0; step < timeSteps; step++) {
    population = applyPopulationBalance(population, refPore, refAeration, 0.1);
    evolutionResults.push({
      step,
      d32: population.sauterMeanDiameter,
      totalNum: population.totalNumber,
    });
  }

  console.log('\n群体平衡演化:');
  console.log('时间步\tSauter直径(mm)\t总气泡数');
  evolutionResults.forEach((r) => {
    console.log(`${r.step}\t${r.d32.toFixed(2)}\t\t${r.totalNum.toExponential(2)}`);
  });

  assert(
    evolutionResults[evolutionResults.length - 1].d32 > evolutionResults[0].d32 * 0.9,
    '群体平衡演化后平均直径稳定',
    '经过5步演化，直径变化 < 10%',
    `初始: ${evolutionResults[0].d32.toFixed(2)}mm, 最终: ${evolutionResults[evolutionResults.length - 1].d32.toFixed(2)}mm`,
    '验证数值稳定性'
  );

  console.log('\n--- 测试4: 传质模型 (气泡尺寸相关) ---');

  const massTransferResults: { diameter: number; velocity: number; kl: number }[] = [];
  testDiameters.forEach((d) => {
    const velocity = calculateBubbleTerminalVelocity(d);
    const kl = calculateMassTransferCoefficient(d, velocity);
    massTransferResults.push({ diameter: d, velocity, kl });
  });

  console.log('\n传质系数数据:');
  console.log('直径(mm)\t终端速度(m/s)\tkl (m/s)');
  massTransferResults.forEach((r) => {
    console.log(`${r.diameter}\t\t${r.velocity.toFixed(4)}\t\t${r.kl.toExponential(2)}`);
  });

  const klDecreasesWithSize = massTransferResults.every((r, i, arr) =>
    i === 0 || r.kl <= arr[i - 1].kl
  );
  assert(
    klDecreasesWithSize,
    '传质系数随气泡直径增大而减小',
    '小气泡比表面积大，传质效率高',
    klDecreasesWithSize ? '单调递减' : '非单调',
    `2mm kl: ${massTransferResults[0].kl.toExponential(2)} m/s vs 10mm: ${massTransferResults[massTransferResults.length - 1].kl.toExponential(2)} m/s`
  );

  console.log('\n--- 测试5: 破碎模型 ---');

  const testGasVelocities = [0.001, 0.005, 0.01, 0.02, 0.05];
  const breakupResults: { velocity: number; diameter: number; freq: number }[] = [];

  testGasVelocities.forEach((v) => {
    testDiameters.forEach((d) => {
      const freq = calculateBreakupFrequency(d, v);
      breakupResults.push({ velocity: v, diameter: d, freq });
    });
  });

  console.log('\n破碎频率 (直径6mm):');
  console.log('气速(m/s)\t破碎频率(1/s)');
  testGasVelocities.forEach((v) => {
    const result = breakupResults.find((r) => r.velocity === v && r.diameter === 6);
    console.log(`${v.toFixed(3)}\t\t${result ? result.freq.toFixed(4) : 'N/A'}`);
  });

  const breakupIncreasesWithVelocity = testGasVelocities.every((v, i, arr) => {
    if (i === 0) return true;
    const curr = breakupResults.find((r) => r.velocity === v && r.diameter === 6);
    const prev = breakupResults.find((r) => r.velocity === arr[i - 1] && r.diameter === 6);
    return curr && prev && curr.freq >= prev.freq;
  });
  assert(
    breakupIncreasesWithVelocity,
    '破碎频率随气速增大而增加',
    '高气速产生更强湍流，促进气泡破碎',
    breakupIncreasesWithVelocity ? '单调递增' : '非单调',
    '验证湍流破碎机制'
  );

  console.log('\n--- 测试6: 综合模拟结果验证 ---');

  const simResults: { aeration: number; pore: number; holdUp: number; mixing: number; kla: number; d32: number; coalescence: number }[] = [];

  testPores.forEach((pore) => {
    const params: SimulationParams = { aerationRate: fixedAeration, spargerPoreSize: pore };
    const result = calculateSimulation(params);
    simResults.push({
      aeration: fixedAeration,
      pore,
      holdUp: result.gasHoldUp,
      mixing: result.mixingTime,
      kla: result.kla,
      d32: result.avgBubbleDiameter,
      coalescence: result.coalescenceFactor,
    });
  });

  console.log('\n孔径变化模拟结果 (通气速率=2.5 L/min):');
  console.log('孔径(mm)\t气含率(%)\t混合时间(s)\tkLa(1/s)\t平均直径(mm)\t聚并因子');
  simResults.forEach((r) => {
    console.log(`${r.pore}\t\t${r.holdUp.toFixed(3)}\t\t${r.mixing.toFixed(1)}\t\t${r.kla.toFixed(4)}\t\t${r.d32.toFixed(2)}\t\t${r.coalescence.toFixed(3)}`);
  });

  const holdUpDecreasesWithPore = simResults.every((r, i, arr) =>
    i === 0 || r.holdUp <= arr[i - 1].holdUp
  );
  const diameterIncreasesWithPore = simResults.every((r, i, arr) =>
    i === 0 || r.d32 >= arr[i - 1].d32
  );

  assert(
    holdUpDecreasesWithPore,
    '气含率随孔径增大单调递减',
    '大孔径产生大气泡，上升快停留短，气含率低',
    holdUpDecreasesWithPore ? '单调递减' : '非单调',
    `气含率从 ${simResults[0].holdUp.toFixed(3)}% 降至 ${simResults[simResults.length - 1].holdUp.toFixed(3)}%`
  );

  assert(
    diameterIncreasesWithPore,
    '平均气泡直径随孔径增大单调递增',
    '大孔径产生更大的初始气泡',
    diameterIncreasesWithPore ? '单调递增' : '非单调',
    `平均直径从 ${simResults[0].d32.toFixed(2)}mm 增至 ${simResults[simResults.length - 1].d32.toFixed(2)}mm`
  );

  assert(
    simResults[0].holdUp > simResults[simResults.length - 1].holdUp,
    '1mm孔径气含率 > 10mm孔径气含率',
    '小孔径高气含率验证',
    `${simResults[0].holdUp.toFixed(3)}% > ${simResults[simResults.length - 1].holdUp.toFixed(3)}%`,
    `小孔径气含率提高 ${((simResults[0].holdUp / simResults[simResults.length - 1].holdUp - 1) * 100).toFixed(1)}%`
  );

  const simResults2: { aeration: number; holdUp: number; mixing: number; kla: number; d32: number }[] = [];
  const fixedPore = 5;
  const testAeration = [0.5, 1, 1.5, 2, 2.5, 3, 3.5, 4, 4.5, 5];

  testAeration.forEach((a) => {
    const params: SimulationParams = { aerationRate: a, spargerPoreSize: fixedPore };
    const result = calculateSimulation(params);
    simResults2.push({
      aeration: a,
      holdUp: result.gasHoldUp,
      mixing: result.mixingTime,
      kla: result.kla,
      d32: result.avgBubbleDiameter,
    });
  });

  console.log('\n通气速率变化模拟结果 (孔径=5mm):');
  console.log('L/min\t\t气含率(%)\t混合时间(s)\tkLa(1/s)\t平均直径(mm)');
  simResults2.forEach((r) => {
    console.log(`${r.aeration.toFixed(1)}\t\t${r.holdUp.toFixed(3)}\t\t${r.mixing.toFixed(1)}\t\t${r.kla.toFixed(4)}\t\t${r.d32.toFixed(2)}`);
  });

  const mixingDecreasesWithAeration = simResults2.every((r, i, arr) =>
    i === 0 || r.mixing <= arr[i - 1].mixing
  );
  const holdUpIncreasesWithAeration = simResults2.every((r, i, arr) =>
    i === 0 || r.holdUp >= arr[i - 1].holdUp
  );

  assert(
    mixingDecreasesWithAeration,
    '混合时间随通气速率增大单调递减',
    '高通气增强湍动，混合更快',
    mixingDecreasesWithAeration ? '单调递减' : '非单调',
    `混合时间从 ${simResults2[0].mixing.toFixed(1)}s 降至 ${simResults2[simResults2.length - 1].mixing.toFixed(1)}s`
  );

  assert(
    holdUpIncreasesWithAeration,
    '气含率随通气速率增大单调递增',
    '高通气引入更多气体',
    holdUpIncreasesWithAeration ? '单调递增' : '非单调',
    `气含率从 ${simResults2[0].holdUp.toFixed(3)}% 增至 ${simResults2[simResults2.length - 1].holdUp.toFixed(3)}%`
  );

  assert(
    simResults2[0].mixing > simResults2[simResults2.length - 1].mixing,
    '0.5 L/min混合时间 > 5 L/min混合时间',
    '高通气混合更快验证',
    `${simResults2[0].mixing.toFixed(1)}s > ${simResults2[simResults2.length - 1].mixing.toFixed(1)}s`,
    `混合时间缩短 ${((simResults2[0].mixing / simResults2[simResults2.length - 1].mixing - 1) * 100).toFixed(1)}%`
  );

  console.log('\n' + '='.repeat(80));
  console.log('测试结果汇总');
  console.log('='.repeat(80));

  const passed = testResults.filter((r) => r.passed);
  const failed = testResults.filter((r) => !r.passed);

  console.log(`\n总测试数: ${testResults.length}`);
  console.log(`通过: ${passed.length}`);
  console.log(`失败: ${failed.length}`);

  if (failed.length > 0) {
    console.log('\n❌ 失败用例明细:');
    failed.forEach((r, i) => {
      console.log(`\n  ${i + 1}. ${r.name}`);
      console.log(`     期望: ${r.expected}`);
      console.log(`     实际: ${r.actual}`);
      if (r.message) console.log(`     说明: ${r.message}`);
    });
  } else {
    console.log('\n✅ 所有测试通过!');
  }

  console.log('\n📊 断言列表:');
  testResults.forEach((r, i) => {
    console.log(`${r.passed ? '✅' : '❌'} ${i + 1}. ${r.name}`);
    console.log(`   期望: ${r.expected}`);
    console.log(`   实际: ${r.actual}`);
    if (r.message) console.log(`   说明: ${r.message}`);
  });

  console.log('\n' + '='.repeat(80));
  console.log('群体平衡模型架构总结');
  console.log('='.repeat(80));
  console.log('\n1. 气泡生成:');
  console.log('   - 孔径相关初始气泡直径 (Weber数模型)');
  console.log('   - 对数正态孔径分布');
  console.log('\n2. 聚并模型:');
  console.log('   - 粘性阻尼项: exp(-2.5·μ·d^0.5 / (σ/ρ)^0.75)');
  console.log('   - 惯性效应项: 1 - exp(-Re/50)');
  console.log('   - 尺寸相容性: 4·(d1/d2)·(1 + d1/d2)^-2');
  console.log('   - 速度差效应: 1 + 0.3·(v_ratio - 1)');
  console.log('\n3. 破碎模型:');
  console.log('   - Weber数判据: We_critical = 1.2');
  console.log('   - 湍流强度驱动: ε^2/3 · d^2/3');
  console.log('\n4. 传质模型:');
  console.log('   - 小气泡 (Re < 1): kL = 2·D/d');
  console.log('   - 大气泡 (Re ≥ 1): Sh = 2 + 0.95·Re^0.5·Sc^1/3');
  console.log('\n5. 求解器:');
  console.log('   - 12个对数均匀尺寸类 (0.5-30mm)');
  console.log('   - 显式欧拉时间步进');
  console.log('   - 源汇项分离求解');

  return failed.length === 0;
}

const allPassed = runTests();
process.exit(allPassed ? 0 : 1);
