# 神盾计划 — 完整技术文档

**版本**: v1.0  
**日期**: 2026-04-30  
**作者**: Agent2  
**状态**: Phase 0-5 完成，Phase 6 进行中，Phase 7 文档编写中

---

## 一、系统架构

### 1.1 整体架构图

```
                          ┌─────────────────────────────┐
                          │       用户侧（私域流量）       │
                          │  微信公众号 / H5 / 小程序     │
                          └──────────────┬──────────────┘
                                         │
                                         ▼
                          ┌─────────────────────────────┐
                          │     Nginx 反向代理 + SSL     │
                          │   survey.yourbrand.com      │
                          └──────────────┬──────────────┘
                                         │
               ┌────────────────────────┼────────────────────────┐
               ▼                        ▼                        ▼
     ┌─────────────────┐      ┌─────────────────┐      ┌─────────────────┐
     │   答题端 UI      │      │   管理端 UI     │      │   分析端 UI     │
     │  SurveyJS Core  │      │  SurveyKing     │      │   Metabase      │
     │   渲染层         │      │   管理后台       │      │   (iframe 嵌入) │
     └────────┬────────┘      └────────┬────────┘      └────────┬────────┘
              │                        │                        │
              └────────────────────────┼────────────────────────┘
                                       ▼
                          ┌─────────────────────────────┐
                          │   SK Middleware (v4)         │
                          │   端口 1992                  │
                          │   配额/防刷/随机化/微信       │
                          └──────────────┬──────────────┘
                                         │
                                       ┌─┼─┐
                                       ▼   ▼   ▼
                              ┌──────┐ ┌──────┐ ┌──────────┐
                              │  SK  │ │Redis │ │ MySQL    │
                              │:1991 │ │:6379 │ │ :3306    │
                              └──────┘ └──────┘ └──────────┘
                                         │
                              ┌──────────┴──────────┐
                              │  Metabase :3001     │
                              │  PostgreSQL (外置)   │
                              └─────────────────────┘
```

### 1.2 组件关系

| 组件 | 端口 | 技术栈 | 说明 |
|------|------|--------|------|
| SurveyKing | 1991 | Java/Spring Boot | 问卷后端引擎，用户管理，API |
| SK Middleware | 1992 | Node.js/Express | 配额控制、防刷、随机化、微信 OpenID |
| MySQL | 3306 | MySQL 8.0 | SK 主数据库（20张表），Metabase 可直连 |
| Redis | 6379 | Redis 7 Alpine | 配额缓存、IP 计数、去重、session |
| PostgreSQL | 5432 | PostgreSQL | Metabase 元数据库 |
| Metabase | 3001 | Java/Metabase | 数据分析看板，iframe 嵌入管理端 |

### 1.3 调用链

**问卷填写流程：**
```
用户 → Nginx → Middleware(:1992) → SK(:1991) → MySQL(:3306)
                  ↓ (防刷检查)
                Redis(:6379)
```

**微信 OAuth 流程：**
```
用户微信 → Middleware /wechat/oauth → 微信 OAuth 服务器 → /wechat/callback → 绑定 OpenID → Redis
```

**数据分析流程：**
```
管理端 → Metabase Embed 组件 → Metabase(:3001) → 直连 MySQL(:3306)
```

---

## 二、API 文档

### 2.1 基础地址

| 服务 | 地址 |
|------|------|
| SurveyKing API | `http://<host>:1991` |
| Middleware API | `http://<host>:1992/api/middleware` |
| Metabase | `http://<host>:3001` |

### 2.2 SurveyKing 公开端点（无需认证）

#### 加载问卷
```
POST /api/public/loadProject
Content-Type: application/json

Request:  { "id": "<projectId>" }
Response: { "code": 200, "data": { "survey": {...}, "setting": {...} } }
```

#### 提交答案
```
POST /api/public/saveAnswer
Content-Type: application/json

Request:  {
  "projectId": "<id>",
  "answer": { "q1": "a1", "q2": ["o1","o2"], "q3": "文本" },
  "tempSave": 0   // 0=正式提交, 1=草稿
}
Response: { "code": 200, "data": { "answerId": "uuid" } }
```

#### 获取系统信息
```
GET /api/system
Response: { "code": 200, "data": { "version": "{}", "publicKey": "MIG..." } }
```

### 2.3 SurveyKing 认证端点

#### 登录（RSA 加密密码）
```
POST /api/public/login
Content-Type: application/json

1. GET /api/system → 获取 publicKey
2. 用 RSA 公钥加密密码
3. POST { "username": "admin", "password": "<RSA加密后>" }
Response Header: Authorization: <token>
Response: { "code": 200 }
```

#### 获取当前用户
```
GET /api/currentUser
Cookie: sk-token=<token>
Response: { "code": 200, "data": { "name": "admin", "permissions": [...] } }
```

#### 问卷管理
```
GET  /api/project/list?page=1&pageSize=10    — 列表
POST /api/project/create                      — 创建
POST /api/project/update                      — 更新（schema/setting/status）
POST /api/project/delete                      — 删除
```

### 2.4 Middleware API（端口 1992）

所有 Middleware 端点前缀：`/api/middleware`

#### 健康检查
```
GET /api/middleware/health
Response: { "status": "ok", "version": "v4", "features": [...] }
```

---

#### 2.4.1 配额控制

**设置配额**
```
POST /api/middleware/quota
Content-Type: application/json

{
  "projectId": "xxx",       // 必填，问卷 ID
  "answerLimit": 100,       // 总回收上限，0=不限
  "ipLimit": 1              // 每 IP 最多提交次数
}

Response: { "code": 200, "data": { "projectId": "xxx", "answerLimit": 100, "ipLimit": 1 } }
```

**查询配额状态**
```
GET /api/middleware/quota/:projectId
Response: { "code": 200, "data": { "answerLimit": 100, "ipLimit": 1, "currentCount": 42 } }
```

**重置 IP 计数**
```
POST /api/middleware/reset-ip/:projectId
Response: { "code": 200, "cleared": 5 }
```

---

#### 2.4.2 交叉配额

**设置交叉配额**
```
POST /api/middleware/cross-quota
Content-Type: application/json

{
  "projectId": "xxx",
  "dimensions": {
    "q_gender": ["male", "female"],
    "q_age": ["age_18_25", "age_26_35", "age_36_plus"],
    "q_region": ["north", "south"]
  },
  "cells": {
    "male|age_18_25|north": 50,
    "female|age_26_35|south": 30
  }
}

Response: { "code": 200, "data": { ..., "counts": { "male|age_18_25|north": 0, ... } } }
```

**查询交叉配额状态**
```
GET /api/middleware/cross-quota/:projectId
Response: { "code": 200, "data": { "dimensions": {...}, "cells": {...}, "counts": {...} } }
```

**从 DB 重建计数**
```
POST /api/middleware/cross-quota/:projectId/rebuild
Response: { "code": 200, "data": { "male|age_18_25|north": 42, ... } }
```

**交叉配额拦截响应：**
```json
{ "code": 4006, "message": "该群体配额已满（male|age_18_25|north：50/50）" }
```

---

#### 2.4.3 随机化

**配置随机化**
```
POST /api/middleware/random
Content-Type: application/json

{
  "projectId": "xxx",
  "shuffleQuestions": true,    // 题目顺序随机
  "shuffleOptions": true       // 选项顺序随机
}
```

**获取随机化问卷**
```
GET /api/middleware/randomized/:projectId?sessionId=abc123

Response: 与 loadProject 相同，额外包含 _sessionId 字段
相同 sessionId 保证题目/选项顺序一致
```

---

#### 2.4.4 验证码

**配置验证码**
```
POST /api/middleware/captcha/config
Content-Type: application/json

{
  "projectId": "xxx",
  "provider": "recaptcha",     // "recaptcha" | "simple"
  "siteKey": "your-site-key",
  "secretKey": "your-secret-key"
}
```

**查询验证码配置**
```
GET /api/middleware/captcha/config/:projectId
Response: { "code": 200, "data": { "provider": "recaptcha", "siteKey": "xxx" } }
// 注意：不暴露 secretKey
```

**验证验证码**
```
POST /api/middleware/captcha/verify
Content-Type: application/json

{
  "projectId": "xxx",
  "captchaToken": "recaptcha-response-token"
}

Response: { "code": 200, "data": { "verified": true } }
         | { "code": 4005, "message": "验证码验证失败" }
```

---

#### 2.4.5 加密链接

**生成加密链接**
```
POST /api/middleware/link/generate
Content-Type: application/json

{
  "projectId": "xxx",
  "expiresInHours": 72,    // 过期时间（小时）
  "maxUses": 5              // 最大使用次数，0=不限
}

Response: {
  "code": 200,
  "data": {
    "linkId": "3f4483aa6e2afd62",
    "token": "base64url-encoded-token",
    "url": "/api/middleware/link/3f4483aa6e2afd62",
    "expiresInHours": 72,
    "maxUses": 5
  }
}
```

**通过加密链接加载问卷**
```
GET /api/middleware/link/:linkId
Response: 与 loadProject 相同 + _encryptedLink.remainingUses
```

**短链访问（浏览器友好）**
```
GET /s/:linkId → 重定向到问卷页面
```

---

#### 2.4.6 微信 OpenID 防重填

**发起微信 OAuth**
```
GET /api/middleware/wechat/oauth?pid=xxx
→ 302 重定向到微信授权页（生产模式）
→ 302 重定向到 callback + 测试 OpenID（开发模式，未配置 WECHAT_APP_ID 时）
```

**OAuth 回调**
```
GET /api/middleware/wechat/callback?code=xxx&state=xxx&pid=xxx
→ 用 code 换取 openid → 重定向到问卷页
```

**验证 OpenID 是否已提交**
```
GET /api/middleware/wechat/verify-openid/:projectId?openid=xxx

Response: {
  "code": 200,
  "data": {
    "submitted": true,
    "openid": "xxx",
    "submittedAt": 1777415699984,
    "answerId": "uuid"
  }
}
```

**绑定 OpenID**
```
POST /api/middleware/wechat/bind
Content-Type: application/json

{ "projectId": "xxx", "openid": "oXXXX", "answerId": "uuid" }
Response: { "code": 200, "data": { "projectId": "xxx", "openid": "xxx", "bound": true } }
```

**配置微信防重填**
```
POST /api/middleware/wechat/config
Content-Type: application/json

{ "projectId": "xxx", "enabled": true, "requireOpenId": true }
```

**saveAnswer 自动集成：**
- Header `X-WeChat-OpenId: <openid>` 或 body 字段 `openid`
- 提交成功后自动绑定，重复提交返回 `code: 4007`

---

#### 2.4.7 错误码汇总

| 错误码 | 含义 |
|--------|------|
| 200 | 成功 |
| 4001 | 问卷已达到回收上限 |
| 4002 | IP 重复提交被拦截 |
| 4003 | 内容重复被拦截 |
| 4005 | 验证码验证失败 |
| 4006 | 交叉配额已满 |
| 4007 | 微信 OpenID 重复提交 |
| 4010 | 加密链接已过期 |
| 4011 | 加密链接已达使用上限 |
| 4290 | 请求过于频繁 |

---

## 三、部署指南

### 3.1 服务器要求

| 配置 | 最低 | 推荐 |
|------|------|------|
| CPU | 2 核 | 4-8 核 |
| 内存 | 4 GB | 8-16 GB |
| 硬盘 | 40 GB | 100 GB SSD |
| 系统 | Ubuntu 20.04+ | Ubuntu 22.04 LTS |

> ⚠️ 当前生产环境为 2核/2GB，Phase 0-3 够用。Metabase 需额外内存，建议扩容至 4GB+。

### 3.2 Docker Compose 部署

**目录结构：**
```
/root/surveyking-deploy/
├── docker-compose.yml          # 主编排文件
├── middleware/
│   ├── Dockerfile              # Node.js 中间件
│   ├── package.json
│   └── server.js               # Middleware v4 源码
├── mysql/
│   └── conf.d/
│       └── sk-custom.cnf       # MySQL 自定义配置
└── config/
    └── application.properties  # SK 自定义配置（可选）
```

**一键启动：**
```bash
cd /root/surveyking-deploy
docker compose up -d
```

**查看状态：**
```bash
docker compose ps
docker compose logs -f middleware  # 查看中间件日志
```

### 3.3 环境变量

#### SurveyKing
| 变量 | 默认值 | 说明 |
|------|--------|------|
| `PROFILE` | `h2` | **必须设为 `mysql`** |
| `SPRING_DATASOURCE_URL` | — | MySQL JDBC 连接串 |
| `SPRING_DATASOURCE_USERNAME` | — | 数据库用户名 |
| `SPRING_DATASOURCE_PASSWORD` | — | 数据库密码 |
| `SPRING_REDIS_HOST` | — | Redis 地址 |

#### Middleware
| 变量 | 默认值 | 说明 |
|------|--------|------|
| `SK_TARGET` | `http://surveyking:1991` | SK 后端地址 |
| `PORT` | `1992` | 中间件端口 |
| `REDIS_URL` | `redis://redis:6379` | Redis 连接 |
| `MYSQL_HOST` | `mysql` | MySQL 地址 |
| `DEFAULT_IP_LIMIT` | `1` | 默认每 IP 限制 |
| `LINK_SECRET` | `shield-plan-2026-...` | 加密链接签名密钥 |
| `WECHAT_APP_ID` | 空（开发模式） | 微信公众号 AppID |
| `WECHAT_APP_SECRET` | 空 | 微信公众号 AppSecret |
| `WECHAT_OAUTH_REDIRECT` | `http://localhost:1992/...` | OAuth 回调地址 |

#### Metabase
| 变量 | 说明 |
|------|------|
| `MB_JAVA_OPTS` | JVM 参数，建议 `-Xms256m -Xmx384m` |
| `MB_DB_TYPE` | `postgres`（外置数据库） |

### 3.4 Docker Hub 镜像加速

国内服务器需配置 Docker 镜像加速：

```json
// /etc/docker/daemon.json
{
  "registry-mirrors": [
    "https://docker.1ms.run",
    "https://docker.xuanyuan.me"
  ]
}
```

```bash
systemctl daemon-reload
systemctl restart docker
```

---

## 四、常见问题与解决方案

### 4.1 SurveyKing MySQL 连接失败

**症状：** SK 容器启动但 API 返回 500，日志显示 `Unsupported character encoding`

**原因：** JDBC URL 中 `characterEncoding=utf8mb4` 不被 MySQL Connector/J 8.0.31 支持

**解决：**
```
# 错误
SPRING_DATASOURCE_URL=jdbc:mysql://mysql:3306/surveyking?characterEncoding=utf8mb4

# 正确
SPRING_DATASOURCE_URL=jdbc:mysql://mysql:3306/surveyking?characterEncoding=UTF-8
```

### 4.2 SK Docker Profile 不生效

**症状：** 设了 `SPRING_PROFILES_ACTIVE=mysql` 但仍用 H2

**原因：** SK 的 Docker entrypoint 使用 `${PROFILE}` 变量，非 Spring 标准

**解决：** 设置环境变量 `PROFILE=mysql`（不是 `SPRING_PROFILES_ACTIVE`）

### 4.3 问卷公开加载返回「已暂停回收」

**症状：** `loadProject` 返回 code 非 200，提示「问卷已暂停回收」

**原因：** SK 有两层 status：
- `project.status`：项目状态
- `setting.status`：问卷回收状态（独立于 project.status）

**解决：**
```json
// 更新时两个 status 都要设
POST /api/project/update
{
  "id": "xxx",
  "status": 1,
  "setting": {
    "status": 1,
    "answerSetting": { ... }
  }
}
```

### 4.4 Metabase JVM OOM

**症状：** 容器反复重启，日志显示 OOM

**原因：** 默认 JVM 堆内存超出容器限制

**解决：**
```yaml
# docker-compose.yml
metabase:
  environment:
    MB_JAVA_OPTS: "-Xms256m -Xmx384m"
  mem_limit: 512m
```

如仍 OOM，增加服务器内存或使用 PostgreSQL 外置数据库（已配置）。

### 4.5 Cron Job 超时

**症状：** 定时任务 8:00/18:00 失败，日志显示 `job execution timed out`

**原因：** 默认超时 60s，Agent 启动+推理可能超过

**解决：**
```bash
# 增加超时至 300s
openclaw cron edit <job-id> --timeout-seconds 300
```

### 4.6 Docker Hub 国内无法拉取

**症状：** `docker pull mysql:8.0` 超时

**解决：** 配置镜像加速（见 3.4），或使用阿里云镜像：
```
registry.cn-hangzhou.aliyuncs.com/library/mysql:8.0
registry.cn-hangzhou.aliyuncs.com/library/redis:7-alpine
```

### 4.7 saveAnswer tempSave 类型

**症状：** `tempSave=false` 返回 500

**原因：** SK 后端要求 `tempSave` 为整数类型

**解决：**
```
tempSave: 0  → 正式提交 ✅
tempSave: 1  → 草稿保存 ✅
tempSave: false → 500 错误 ❌
```

---

## 五、Cron 定时任务配置

### Agent2 的 Cron Jobs

```bash
# 查看所有 cron jobs
openclaw cron list

# Agent2 08:00 每日启动
# ID: c05401f4-2679-4988-9fdf-7fd157f8fcf8
# Schedule: 0 8 * * * @ Asia/Shanghai
# Timeout: 300s

# Agent2 18:00 每日汇报
# ID: 48a952b4-360d-4da9-b5b8-2e2163c7a5c6
# Schedule: 0 18 * * * @ Asia/Shanghai
# Timeout: 300s
```

### 手动触发测试
```bash
openclaw cron run <job-id>
```

---

## 六、测试问卷 ID 参考

| ID | 名称 | 用途 |
|----|------|------|
| `UcOzg7` | Agent3对接测试 | 基础 API 对接 |
| `n4b4Up` | Phase3配额测试V2 | 配额/防刷/随机化测试 |
| `kGcO1J` | 交叉配额测试 | 交叉配额 + 微信 OpenID 测试 |
| `qFFOFR` | 问卷功能演示 | SK 自带演示问卷 |
| `g8YKtO` | 考试示例 | SK 考试模式示例 |
| `PvHa9e` | 【模板】新品体验反馈问卷 | 行业模板 |
| `VYTCho` | 【模板】售后满意度 NPS 问卷 | 行业模板 |
| `qQ8Udy` | 【模板】购买渠道调查问卷 | 行业模板 |
| `UcSk3N` | 【模板】竞品对比评估问卷 | 行业模板 |
| `DtiaTR` | 【模板】品牌认知度问卷 | 行业模板 |
| `p8psDd` | 【模板】小家电使用习惯问卷 | 行业模板 |
| `ouOmzc` | 【模板】功能需求 Kano 模型问卷 | 行业模板 |
| `usayFb` | 【模板】产品外观设计偏好问卷 | 行业模板 |

---

## 七、项目文件路径

| 路径 | 说明 |
|------|------|
| `/root/surveyking-deploy/` | 部署根目录 |
| `/root/surveyking-deploy/docker-compose.yml` | Docker Compose 编排 |
| `/root/surveyking-deploy/middleware/server.js` | Middleware v4 源码 |
| `/root/surveyking-deploy/middleware/Dockerfile` | 中间件 Docker 构建 |
| `/root/.openclaw/cron/jobs.json` | Cron Job 配置 |
| `/root/.openclaw/workspace-agent2/` | Agent2 工作区 |
| `/root/.openclaw/workspace-agent2/memory/` | 每日工作日志 |
| `/root/.openclaw/workspace-agent2/神盾计划-Phase0-兼容性报告.md` | Phase 0 兼容性报告 |

---

## 八、版本历史

| 版本 | 日期 | 内容 |
|------|------|------|
| v3 | 2026-04-27 | IP 防刷、配额控制、去重、随机化 |
| v4 | 2026-04-29 | 交叉配额、加密链接、验证码、微信 OpenID |
| v1.0 文档 | 2026-04-30 | 完整技术文档 |

---

*文档生成时间: 2026-04-30 08:10*
*Agent2 出品*

---

## 九、前端架构（Agent3 产出）

### 9.1 项目结构

```
shield-survey/
├── src/
│   ├── adapter/                    # SK → SurveyJS 转换层
│   │   ├── SKToSJSConverter.ts     # Schema 转换器（28 题型映射）
│   │   ├── LogicRuleConverter.ts   # 逻辑规则转换器
│   │   └── index.ts
│   ├── features/                   # Phase 5/6 功能模块
│   │   ├── wechat-openid.ts        # 微信 OpenID 防重填
│   │   ├── brand-whitelabel.ts     # 品牌白标
│   │   ├── anti-accident.ts        # 防误点设计
│   │   └── metabase-embed.tsx      # Metabase iframe 嵌入
│   ├── templates/                  # Phase 7 行业模板
│   │   └── index.ts                # 8 套预设问卷
│   ├── AdminPanel.tsx              # 管理端界面（4 Tab）
│   ├── App.tsx                     # 答题页入口
│   └── __tests__/                  # 测试（65/65 全绿）
├── dist/                           # 构建产物（gzip 342KB）
└── package.json
```

### 9.2 题型映射（28 题型完整覆盖）

| SK 题型 | SurveyJS 类型 | 兼容性 |
|---------|--------------|--------|
| FillBlank | text | ✅ 直接 |
| Textarea | comment | ✅ 直接 |
| MultipleBlank | multipletext | ✅ 直接 |
| Radio | radiogroup | ✅ 直接 |
| Checkbox | checkbox | ✅ 直接 |
| Select | dropdown | ✅ 直接 |
| Score | rating | ✅ 直接 |
| Nps | rating (0-10) | ✅ 直接 |
| Upload | file | ✅ 直接 |
| MatrixRadio | matrix | ✅ 直接 |
| MatrixCheckbox | matrixdropdown | ✅ 直接 |
| Judge | boolean | ✅ 直接 |
| Signature | signaturepad | ✅ 直接 |
| Cascader | dropdown | ⚠️ 需 widget |
| User/Dept | text | ⚠️ 需 widget |
| Address | text | ⚠️ 需 widget |

覆盖率：57% 直接映射，29% 需适配，14% 结构型自动映射

---

## 十、测试统计

| 测试文件 | 测试数 | 状态 |
|---------|--------|------|
| SKToSJSConverter.test.ts | 8 | ✅ 全绿 |
| LogicRuleConverter.test.ts | 20 | ✅ 全绿 |
| E2EPipeline.test.ts | 4 | ✅ 全绿 |
| Phase5Features.test.ts | 13 | ✅ 全绿 |
| Templates.test.ts | 20 | ✅ 全绿 |
| **合计** | **65** | **✅ 全绿** |

---

## 十一、Metabase 配置

| 配置项 | 值 |
|--------|-----|
| 版本 | v0.50.24（latest v2.x 要求 MySQL ≥ 8.4，不兼容 8.0.46） |
| 管理员 | admin@shield-survey.local / Shield2026! |
| 看板 | /public/dashboard/2（问卷数据分析，公开嵌入） |
| 数据源 | 直连 MySQL 3306，20 表已识别 |
| JVM | -Xms256m -Xmx384m（解决默认 123.8MB OOM） |

---

## 十二、部署检查清单

- [x] Docker Compose 启动 6 容器
- [x] MySQL 建库建表（20 张表自动创建）
- [x] SK 后端 API 可访问（1991）
- [x] 中间件 API 可访问（1992，8 大功能）
- [x] Metabase 可访问（3001）
- [x] Metabase 直连 MySQL
- [x] Metabase 管理员账号已创建
- [x] 分析看板已配置（3 图表）
- [x] 8 套行业模板已创建并发布
- [x] 技术文档已完成
- [x] E2E 集成测试 65/65 全绿
- [ ] 微信 AppID/AppSecret 配置（需企业资质）
- [ ] 域名备案 + SSL 证书
- [ ] Nginx 反向代理配置
- [ ] 正式环境安全加固

---

## 十三、版本历史

| 版本 | 日期 | 内容 |
|------|------|------|
| v3 | 2026-04-27 | IP 防刷、配额控制、去重、随机化 |
| v4 | 2026-04-29 | 交叉配额、加密链接、验证码、微信 OpenID |
| v1.0 文档 | 2026-04-30 | Agent2 基础技术文档（668行） |
| v1.1 文档 | 2026-05-01 | Agent3 前端文档（226行） |
| v2.0 合并文档 | 2026-05-03 | 两份文档合并为完整版 |

---

*文档生成时间: 2026-05-03 08:30*
*Agent2 + Agent3 联合出品*
