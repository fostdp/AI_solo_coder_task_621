# 生物反应器气泡柱模拟 - 工程化部署指南

## 架构概览

```
┌─────────────────────────────────────────────────────────────────────┐
│                          Nginx (80)                                │
│                   负载均衡 + 静态资源缓存                            │
└────────────┬────────────────┬────────────────┬─────────────────────┘
             │                │                │
    ┌────────▼───┐    ┌───────▼────┐   ┌──────▼──────┐
    │  Backend 1 │    │  Backend 2 │   │  Backend 3  │
    │  (3001)    │    │  (3002)    │   │  (3003)     │
    │ Node.js    │    │ Node.js    │   │ Node.js     │
    └────────────┘    └────────────┘   └─────────────┘
             │                │                │
             └────────────────┴────────────────┘
                              │
                   ┌──────────▼──────────┐
                   │   时序数据存储       │
                   │  (JSON文件 + 聚合)   │
                   └─────────────────────┘
```

## 快速开始

### 1. 开发模式

```bash
# 安装依赖
npm install

# 启动前后端开发服务器
npm run dev
```

### 2. 生产部署 (Docker Compose)

```bash
# 构建并启动所有服务
docker-compose up -d --build

# 查看服务状态
docker-compose ps

# 查看日志
docker-compose logs -f nginx

# 停止服务
docker-compose down
```

### 3. 手动部署

#### 后端实例 (3个实例)

```bash
# 构建
npm run build

# 启动实例1
PORT=3001 node dist/server/index.js &

# 启动实例2
PORT=3002 node dist/server/index.js &

# 启动实例3
PORT=3003 node dist/server/index.js &
```

#### Nginx配置

```bash
# 复制配置文件
sudo cp nginx/nginx.conf /etc/nginx/conf.d/bubble-column.conf

# 测试配置
sudo nginx -t

# 重载配置
sudo nginx -s reload
```

## 时序数据API

### 写入单条数据

```bash
curl -X POST http://localhost/api/timeseries \
  -H "Content-Type: application/json" \
  -d '{
    "metric": "gas_hold_up",
    "value": 0.52,
    "tags": {
      "aeration_rate": 2.5,
      "pore_size": 1
    }
  }'
```

### 批量写入

```bash
curl -X POST http://localhost/api/timeseries/batch \
  -H "Content-Type: application/json" \
  -d '{
    "points": [
      {"metric": "gas_hold_up", "value": 0.52, "tags": {"aeration_rate": 2.5}},
      {"metric": "mixing_time", "value": 3355, "tags": {"aeration_rate": 2.5}},
      {"metric": "kla", "value": 0.0001, "tags": {"aeration_rate": 2.5}}
    ]
  }'
```

### 查询时序数据

```bash
# 查询最近1小时的数据
curl "http://localhost/api/timeseries/query?metric=gas_hold_up&start=$(($(date +%s)-3600))000&end=$(($(date +%s)))000"
```

### 查询聚合统计

```bash
# 查询聚合数据
curl "http://localhost/api/timeseries/aggregations?metric=gas_hold_up&start=$(($(date +%s)-3600))000&end=$(($(date +%s)))000"
```

### 获取指标列表

```bash
curl http://localhost/api/timeseries/metrics
```

### 获取统计信息

```bash
curl http://localhost/api/timeseries/stats
```

### 手动触发聚合

```bash
curl -X POST http://localhost/api/timeseries/aggregate
```

### 清理旧数据

```bash
# 清理24小时前的数据
curl -X DELETE "http://localhost/api/timeseries/cleanup?hours=24"
```

## 前端性能优化

### OffscreenCanvas 渲染

气泡柱动画使用 OffscreenCanvas 进行离屏渲染：

- **Web Worker**: 渲染计算在独立线程执行，不阻塞主线程
- **ImageBitmap**: 使用零拷贝传输渲染结果
- **帧率控制**: 通过 requestAnimationFrame 同步

### 时序数据采集器

```typescript
import { TimeSeriesCollector } from './lib/timeseries';

const collector = new TimeSeriesCollector(5000); // 每5秒刷新一次
collector.start();

// 采集模拟数据
collector.collect('gas_hold_up', result.gasHoldUp, {
  aeration_rate: params.aerationRate,
  pore_size: params.spargerPoreSize,
});

collector.collect('mixing_time', result.mixingTime, {
  aeration_rate: params.aerationRate,
});
```

## Nginx配置详解

### 负载均衡策略

```nginx
upstream bubble_column_backend {
    least_conn;                    # 最少连接数策略
    server 127.0.0.1:3001;         # 后端实例1
    server 127.0.0.1:3002;         # 后端实例2
    server 127.0.0.1:3003;         # 后端实例3
    keepalive 64;                  # 保持64个空闲连接
}
```

### 限流配置

```nginx
limit_req_zone $binary_remote_addr zone=api:10m rate=30r/s;

location /api/ {
    limit_req zone=api burst=20 nodelay;  # 允许突发20个请求
}
```

### 静态资源缓存

```nginx
location ~* \.(js|css|png|jpg|jpeg|gif|ico|svg|woff|woff2|ttf|eot)$ {
    expires 7d;
    add_header Cache-Control "public, immutable";
}
```

## 监控与维护

### 健康检查

```bash
# 检查后端健康状态
curl http://localhost:3001/api/health
curl http://localhost:3002/api/health
curl http://localhost:3003/api/health
```

### 数据备份

```bash
# 备份时序数据
cp -r data/ backup/$(date +%Y%m%d_%H%M%S)/

# 恢复数据
cp -r backup/20240101_120000/ data/
```

### 定期清理

```bash
# 添加cron任务，每天凌晨3点清理7天前的数据
0 3 * * * curl -X DELETE "http://localhost/api/timeseries/cleanup?hours=168"
```

## 性能调优

### 后端优化

| 参数 | 建议值 | 说明 |
|------|--------|------|
| Node.js实例数 | CPU核心数 × 2 | 根据CPU核心数调整 |
| 内存限制 | 512MB-1GB | 每个实例的内存限制 |
| 聚合窗口 | 60秒 | 可在timeseries.service.ts中调整 |
| 最大数据点 | 50000 | 内存占用和查询性能的平衡 |

### 前端优化

- **Web Worker**: 渲染计算不阻塞主线程
- **ImageBitmap**: 零拷贝图像数据传输
- **requestAnimationFrame**: 与浏览器刷新率同步

## 故障排查

### Nginx 502 Bad Gateway

```bash
# 检查后端是否运行
docker-compose ps

# 查看后端日志
docker-compose logs backend1
```

### 前端渲染异常

```bash
# 检查Worker是否正常加载
# 浏览器控制台查看是否有Worker错误

# 降级到主线程渲染
# 移除BubbleColumnCanvas.tsx中的Worker代码
```

### 数据查询慢

```bash
# 检查数据量
curl http://localhost/api/timeseries/stats

# 清理旧数据
curl -X DELETE "http://localhost/api/timeseries/cleanup?hours=24"

# 手动触发聚合优化
curl -X POST http://localhost/api/timeseries/aggregate
```

## 安全建议

1. **生产环境**: 使用HTTPS，配置SSL证书
2. **访问控制**: 限制 /api/metrics 端点的访问IP
3. **数据备份**: 定期备份data目录
4. **日志监控**: 配置日志收集和告警
5. **依赖更新**: 定期更新npm依赖

## 扩展指南

### 添加新的后端实例

1. 启动新的Node.js实例
2. 在nginx.conf的upstream中添加新server
3. 重载Nginx配置

### 切换到真正的时序数据库

如果需要更高性能，可以将timeseries.service.ts替换为InfluxDB、Prometheus等专业时序数据库的客户端。
