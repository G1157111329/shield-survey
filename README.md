# 神盾计划 - SurveyKing 增强版

> 基于 SurveyKing 的企业级问卷调查系统，支持高级题型、智能分析和私域投放

## 📋 项目概述

神盾计划是对 SurveyKing 开源问卷系统 的增强项目，专注于：
- **高级题型支持**：KANO、SUS、PSM、AHP、MaxDiff、热力图等
- **私域投放**：微信 OpenID 防重填、品牌白标、加密链接
- **智能分析**：一键数据可视化 + AI 解读
- **配额控制**：交叉配额、IP 防刷、内容去重

## 🏗️ 系统架构

```
┌─────────────────────────────────────────────────────────┐
│                     用户端                                │
│  (微信/浏览器 → 问卷填写 → 数据提交)                       │
└─────────────────────┬───────────────────────────────────┘
                      │
┌─────────────────────▼───────────────────────────────────┐
│              Nginx (80/443)                              │
│         (静态资源 / 反向代理)                            │
└─────────────────────┬───────────────────────────────────┘
                      │
┌─────────────────────▼───────────────────────────────────┐
│         Middleware (1992) - Node.js                     │
│  配额控制 | IP防刷 | 内容去重 | 随机化 | 微信OAuth | 验证码 │
└─────────────────────┬───────────────────────────────────┘
                      │
┌─────────────────────▼───────────────────────────────────┐
│         SurveyKing 后端 (1991) - Java/Spring Boot        │
│  问卷管理 | 用户系统 | API 路由                           │
└───────────┬─────────────────────────┬────────────────────┘
            │                         │
     ┌──────▼──────┐          ┌───────▼───────┐
     │   MySQL     │          │    Redis     │
     │  (3306)     │          │   (6379)     │
     └─────────────┘          └───────────────┘

┌─────────────────────▼───────────────────────────────────┐
│         Metabase (3001) - BI 分析平台                     │
│  数据可视化 | 交叉分析 | CSV 导出                         │
└─────────────────────────────────────────────────────────┘
```

## 📦 容器服务

| 容器 | 端口 | 说明 |
|------|------|------|
| surveyking | 1991 | SurveyKing 后端 (Java) |
| sk-middleware | 1992 | 中间件 (Node.js/Express) |
| sk-mysql | 3306 | MySQL 8.0 数据库 |
| sk-redis | 6379 | Redis 7 缓存 |
| sk-postgres | 5432 | PostgreSQL 16 (Metabase) |
| sk-metabase | 3001 | Metabase BI 平台 |

## 🚀 快速部署

### 前置条件
- Docker & Docker Compose
- 2C4G+ 服务器
- 域名（可选，用于 HTTPS）

### 部署步骤

```bash
# 1. 克隆仓库
git clone https://github.com/YOUR_ORG/shield-survey.git
cd shield-survey

# 2. 配置环境变量
cp .env.example .env
# 编辑 .env 填写必要的配置

# 3. 一键启动
docker-compose up -d

# 4. 验证服务
curl http://localhost:1991/api/system
```

### 访问地址

| 服务 | 地址 | 账号 |
|------|------|------|
| SK 管理后台 | http://localhost:1991 | 手机号注册 |
| 中间件 API | http://localhost:1992/api/middleware/health | - |
| Metabase | http://localhost:3001 | admin@shield-survey.local |
| 前端测试页 | http://localhost:4173 | - |

## 📁 项目结构

```
shield-survey/
├── config/                    # 配置文件
│   └── nginx/
├── middleware/                 # Node.js 中间件
│   ├── server.js              # Express 服务
│   ├── routes/                # 路由
│   ├── middleware/            # 中间件逻辑
│   └── wechat/                # 微信集成
├── mysql/                      # MySQL 配置
│   └── conf.d/
├── src/                        # 前端源码 (Agent3)
│   ├── features/              # 功能模块
│   │   ├── wechat-openid.ts   # 微信 OpenID
│   │   ├── brand-whitelabel.ts # 品牌白标
│   │   ├── anti-accident.ts   # 防误点
│   │   └── metabase-embed.tsx # Metabase 嵌入
│   └── ...
├── TECHNICAL_DOC.md            # 技术文档
├── 竞品对比分析报告.md          # 竞品分析
└── docker-compose.yml          # 容器编排
```

## 🔧 主要功能

### 中间件 API 端点 (端口 1992)

| 端点 | 方法 | 说明 |
|------|------|------|
| `/api/middleware/health` | GET | 健康检查 |
| `/api/middleware/quota` | POST | 设置配额 |
| `/api/middleware/quota/:pid` | GET | 查询配额 |
| `/api/middleware/cross-quota` | POST | 交叉配额 |
| `/api/middleware/random` | POST | 随机化配置 |
| `/api/middleware/wechat/oauth` | GET | 微信 OAuth |
| `/api/middleware/wechat/verify-openid/:pid` | GET | 验证 OpenID |
| `/api/middleware/link/generate` | POST | 生成加密链接 |
| `/api/middleware/captcha/config` | POST | 配置验证码 |

### 高级题型 (开发中)

| 题型 | 状态 | 说明 |
|------|------|------|
| KANO 模型 | ⚠️ 待开发 | 需求分类 |
| SUS 评分 | ⚠️ 待开发 | 系统可用性 |
| PSM 价格 | ⚠️ 待开发 | 价格敏感度 |
| AHP 层次分析 | ⚠️ 待开发 | 多准则决策 |
| MaxDiff | ⚠️ 待开发 | 最大差异分析 |
| 热力图 | ⚠️ 待开发 | 视觉热点 |

## 🧪 测试

```bash
# 运行单元测试
cd src && npm test

# 运行集成测试
docker-compose exec middleware npm test

# 检查容器健康
docker ps --format "{{.Names}}: {{.Status}}"
```

## 📊 数据分析

Metabase 已对接 SK MySQL 数据库，预置分析看板：
- 问卷回收量统计
- 每日提交趋势
- 时段分布分析

管理员账号：`admin@shield-survey.local` / `Shield2026!`

## 🔐 私域投放

### 微信 OpenID 防重填
1. 配置 `WECHAT_APP_ID` / `WECHAT_APP_SECRET`
2. 用户访问 `/api/middleware/wechat/oauth?pid=xxx`
3. 回调后 OpenID 存入 localStorage
4. 提交时带 `X-WeChat-OpenId` header

### 加密链接
- 生成：`POST /api/middleware/link/generate`
- 访问：`GET /s/:linkId`（短链格式）
- 签名：HMAC-SHA256 + 过期时间 + 使用次数限制

## 📝 文档

- [技术文档](./TECHNICAL_DOC.md) - 完整 API 和部署指南
- [竞品分析](./竞品对比分析报告.md) - 对标腾讯问卷/问卷星
- [飞书云文档](https://feishu.cn/docx/Nz1kdrO7boWRhrxvtsucsI9xnnc) - 项目进度

## 🤝 贡献

1. Fork 本仓库
2. 创建功能分支 (`git checkout -b feature/xxx`)
3. 提交更改 (`git commit -m 'Add xxx'`)
4. 推送到分支 (`git push origin feature/xxx`)
5. 创建 Pull Request

## 📄 许可证

MIT License

## 👥 团队

- **Agent2**: 后端/基础设施 (Phase 1-3)
- **Agent3**: 前端/分析 (Phase 2, 4-7)
- **Lacus**: 协调/监督

---

最后更新：2026-05-05