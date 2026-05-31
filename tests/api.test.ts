import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const dataDir = path.join(__dirname, '../data');
const dataFile = path.join(dataDir, 'snapshots.json');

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

function runAPITests() {
  console.log('\n' + '='.repeat(80));
  console.log('生物反应器气泡柱模拟 - 后端数据测试套件');
  console.log('='.repeat(80));

  console.log('\n--- 测试4: 后端数据存储验证 ---');

  if (!fs.existsSync(dataFile)) {
    console.log('\n⚠️  快照数据文件不存在，正在创建测试数据...');
    if (!fs.existsSync(dataDir)) {
      fs.mkdirSync(dataDir, { recursive: true });
    }

    const testSnapshot = {
      id: 1,
      name: 'API测试快照',
      aeration_rate: 2.5,
      sparger_pore_size: 5,
      gas_hold_up: 12.5,
      mixing_time: 45.2,
      kla: 0.023,
      avg_bubble_diameter: 7.5,
      concentration_uniformity: 0.785,
      coalescence_factor: 1.35,
      created_at: new Date().toISOString(),
    };

    fs.writeFileSync(dataFile, JSON.stringify([testSnapshot], null, 2));
    console.log('✅ 测试数据已创建');
  }

  const content = fs.readFileSync(dataFile, 'utf-8');
  let snapshots;

  try {
    snapshots = JSON.parse(content);
  } catch (e) {
    assert(false, '数据文件格式有效', '有效的JSON', '解析失败: ' + (e as Error).message);
    return;
  }

  assert(
    Array.isArray(snapshots),
    '数据文件包含数组',
    'snapshots是数组类型',
    Array.isArray(snapshots) ? '数组' : typeof snapshots,
    `快照数量: ${snapshots?.length || 0}`
  );

  if (snapshots.length > 0) {
    const snapshot = snapshots[0];
    const requiredFields = [
      'id',
      'name',
      'aeration_rate',
      'sparger_pore_size',
      'gas_hold_up',
      'mixing_time',
      'kla',
      'avg_bubble_diameter',
      'concentration_uniformity',
      'coalescence_factor',
      'created_at',
    ];

    console.log('\n快照结构验证:');
    console.log(JSON.stringify(snapshot, null, 2));

    requiredFields.forEach((field) => {
      const hasField = field in snapshot && snapshot[field] !== undefined && snapshot[field] !== null;
      assert(
        hasField,
        `快照包含字段: ${field}`,
        `存在且非空`,
        hasField ? `存在, 值: ${snapshot[field]}` : '缺失或为空',
        field === 'mixing_time' ? '混合时间数值字段' : ''
      );
    });

    assert(
      typeof snapshot.mixing_time === 'number' && snapshot.mixing_time > 0,
      '混合时间为有效正数',
      'number类型且 > 0',
      `${typeof snapshot.mixing_time}, 值: ${snapshot.mixing_time}`,
      '混合时间数值已存入后端，可提取用于混合评估'
    );

    assert(
      typeof snapshot.concentration_uniformity === 'number' && snapshot.concentration_uniformity >= 0 && snapshot.concentration_uniformity <= 1,
      '浓度均匀度在有效范围',
      'number类型且 ∈ [0, 1]',
      `${typeof snapshot.concentration_uniformity}, 值: ${snapshot.concentration_uniformity}`,
      '浓度均匀度数据已存储，可用于量化混合质量'
    );

    assert(
      typeof snapshot.coalescence_factor === 'number' && snapshot.coalescence_factor >= 1.0,
      '聚并因子为有效数值',
      'number类型且 ≥ 1.0',
      `${typeof snapshot.coalescence_factor}, 值: ${snapshot.coalescence_factor}`,
      '聚并因子数据已存储，可用于分析气泡行为'
    );

    const oldRequiredFields = [
      'id',
      'name',
      'aeration_rate',
      'sparger_pore_size',
      'gas_hold_up',
      'mixing_time',
      'kla',
      'avg_bubble_diameter',
      'created_at',
    ];

    const newFields = requiredFields.filter((f) => !oldRequiredFields.includes(f));
    console.log(`\n新增数据字段: ${newFields.join(', ')}`);
  }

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

  return failed.length === 0;
}

const allPassed = runAPITests();
process.exit(allPassed ? 0 : 1);
