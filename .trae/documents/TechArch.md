## 1. 架构设计

```mermaid
graph TD
    A["浏览器前端 (React + Vite)"] --> B["Canvas 渲染引擎"]
    A --> C["参数控制面板"]
    A --> D["实时数据仪表板"]
    A --> E["HTTP 客户端"]
    E --> F["后端 API (Express)"]
    F --> G["参数存储服务"]
    F --> H["快照管理服务"]
    G --> I["SQLite 数据库"]
    H --> I
```

## 2. 技术描述

- **前端**：React@18 + TypeScript + Vite@5 + TailwindCSS@3 + Canvas API
- **后端**：Node.js + Express@4 + better-sqlite3
- **数据库**：SQLite (嵌入式，无需单独服务器)
- **初始化工具**：npm create vite@latest
- **物理计算**：前端实现气液两相流简化模型、传质模型

## 3. 路由定义

### 前端路由
| 路由 | 页面 | 说明 |
|------|------|------|
| `/` | 模拟主控页 | 气泡柱Canvas模拟、参数控制、实时数据 |
| `/snapshots` | 历史快照页 | 查看和管理已保存的模拟快照 |

### 后端API路由
| Method | Route | 说明 |
|--------|-------|------|
| GET | `/api/snapshots` | 获取所有快照列表 |
| GET | `/api/snapshots/:id` | 获取单个快照详情 |
| POST | `/api/snapshots` | 创建新快照 |
| DELETE | `/api/snapshots/:id` | 删除指定快照 |

## 4. API 定义

### Snapshot 类型定义
```typescript
interface Snapshot {
  id: number;
  name: string;
  createdAt: string;
  // 操作参数
  aerationRate: number;      // 通气速率 (L/min)
  spargerPoreSize: number;   // 分布器孔径 (mm)
  // 计算结果
  gasHoldUp: number;         // 气含率 (%)
  mixingTime: number;        // 混合时间 (s)
  kla: number;               // 氧传递系数 (1/s)
  avgBubbleDiameter: number; // 平均气泡直径 (mm)
}
```

### POST /api/snapshots 请求
```json
{
  "name": "测试运行 #1",
  "aerationRate": 2.5,
  "spargerPoreSize": 5,
  "gasHoldUp": 12.5,
  "mixingTime": 45.2,
  "kla": 0.023,
  "avgBubbleDiameter": 3.2
}
```

### GET /api/snapshots 响应
```json
[
  {
    "id": 1,
    "name": "测试运行 #1",
    "createdAt": "2024-01-15T10:30:00Z",
    "aerationRate": 2.5,
    "spargerPoreSize": 5,
    "gasHoldUp": 12.5,
    "mixingTime": 45.2,
    "kla": 0.023,
    "avgBubbleDiameter": 3.2
  }
]
```

## 5. 服务器架构

```mermaid
graph TD
    A["Express 服务器"] --> B["CORS 中间件"]
    A --> C["JSON 解析中间件"]
    A --> D["路由层 (routes/)"]
    D --> E["snapshots.controller.ts"]
    E --> F["snapshots.service.ts"]
    F --> G["SQLite 数据库"]
```

## 6. 数据模型

### 6.1 实体关系图

```mermaid
erDiagram
    SNAPSHOTS {
        INTEGER id PK
        TEXT name
        REAL aeration_rate
        REAL sparger_pore_size
        REAL gas_hold_up
        REAL mixing_time
        REAL kla
        REAL avg_bubble_diameter
        DATETIME created_at
    }
```

### 6.2 DDL 语句

```sql
CREATE TABLE IF NOT EXISTS snapshots (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  name TEXT NOT NULL,
  aeration_rate REAL NOT NULL,
  sparger_pore_size REAL NOT NULL,
  gas_hold_up REAL NOT NULL,
  mixing_time REAL NOT NULL,
  kla REAL NOT NULL,
  avg_bubble_diameter REAL NOT NULL,
  created_at DATETIME DEFAULT CURRENT_TIMESTAMP
);

CREATE INDEX IF NOT EXISTS idx_snapshots_created_at ON snapshots(created_at DESC);
```

### 6.3 物理模型说明

**气含率模型 (Gas Hold-up):**
```
ε_g = k * (U_g)^n
其中 U_g 为表观气速，k, n 为经验常数
```

**气泡直径模型:**
```
d_b = d_orifice * (We / 6)^(1/3)
Weber数 We = ρ_g * U_orifice^2 * d_orifice / σ
```

**氧传递系数 (kLa):**
```
kLa = α * (U_g)^β
α, β 为经验常数
```

**混合时间模型:**
```
t_m = C * (H/D)^γ * (U_g)^(-δ)
H/D 为高径比
```
