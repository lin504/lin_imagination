# AI 画作展览 · 微信小程序

基于**微信云开发**架构的 AI 文生图小程序 —— 输入文字提示词，一键生成 AI 画作，分享至公共展览广场，积分体系驱动用户互动。

<p align="center">
  <img src="https://img.shields.io/badge/平台-微信小程序-07C160?style=flat&logo=wechat" alt="微信小程序">
  <img src="https://img.shields.io/badge/语言-TypeScript-3178C6?style=flat&logo=typescript" alt="TypeScript">
  <img src="https://img.shields.io/badge/后端-微信云开发-07C160?style=flat" alt="微信云开发">
  <img src="https://img.shields.io/badge/AI引擎-阿里云百炼_Z-Image_Turbo-FF6A00?style=flat" alt="DashScope">
  <img src="https://img.shields.io/badge/渲染引擎-Skyline-07C160?style=flat" alt="Skyline">
</p>

---

## 📖 目录

- [产品概述](#-产品概述)
- [功能截图](#-功能架构)
- [技术架构](#-技术架构)
- [项目结构](#-项目结构)
- [快速开始](#-快速开始)
- [云函数说明](#-云函数说明)
- [积分体系](#-积分体系)
- [数据设计](#-数据设计)
- [安全机制](#-安全机制)
- [开发备忘](#-开发备忘)

---

## 🎨 产品概述

**AI 画作展览** 是一款面向大众的 AI 绘画社区小程序，用户无需任何绘画技能，只需输入文字描述，即可借助阿里云 AI 引擎生成精美画作，并分享到公共展览广场供其他用户浏览和获取灵感。

### 核心能力

| 功能 | 说明 |
|------|------|
| 🖼️ **展览广场** | 瀑布流浏览全网公开 AI 画作，查看提示词与创作者信息，无限下拉加载 |
| ✨ **AI 创作** | 输入提示词即可生成 AI 画作，内置 6 套热门模板，支持历史提示词复用 |
| 📤 **作品分享** | 一键将画作发布至展览广场，免费分享，无需消耗积分 |
| 💾 **保存相册** | 将 AI 画作保存至手机相册，每次消耗 30 积分 |
| 📅 **每日签到** | 签到领积分，连续 3 天 / 7 天额外奖励，培养用户日活习惯 |
| 👤 **个人中心** | 查看积分余额、签到进度、全部创作历史 |

---

## 🏗️ 功能架构

```
┌─────────────────────────────────────────────────────────┐
│                    AI 画作展览小程序                       │
├───────────────┬───────────────┬─────────────────────────┤
│   展览 Tab     │   创作 Tab     │      我的 Tab            │
├───────────────┼───────────────┼─────────────────────────┤
│ • 瀑布流布局   │ • 提示词输入   │ 未登录                   │
│ • 画作卡片     │ • 模板标签     │ • 头像选择 + 昵称输入     │
│ • 下拉刷新     │ • 历史复用     │ • 微信一键登录            │
│ • 无限加载     │ • AI 生图      │                          │
│ • 点击进详情   │ • 分享/保存    │ 已登录                   │
│               │ • 进度动画     │ • 用户信息 + 积分         │
│               │               │ • 每日签到 + 进度条        │
│               │               │ • 创作历史网格            │
│               │               │ • 退出登录                │
├───────────────┴───────────────┴─────────────────────────┤
│              自定义底部 Tab 栏（纯 CSS 图标）               │
└─────────────────────────────────────────────────────────┘
```

---

## 🔧 技术架构

```
┌──────────────┐     ┌──────────────────┐     ┌─────────────┐
│  微信小程序   │ ──→ │   微信云开发       │ ──→ │  阿里云百炼   │
│  (前端)      │ ←── │   (云函数 + DB)    │ ←── │  DashScope   │
│              │     │                  │     │  Z-Image     │
│ TypeScript   │     │ Node.js + 云SDK   │     │  Turbo       │
│ Skyline 渲染  │     │ 云数据库 + 云存储   │     │              │
└──────────────┘     └──────────────────┘     └─────────────┘
```

| 技术层 | 选型 | 说明 |
|--------|------|------|
| **前端框架** | 微信小程序原生 + TypeScript | 最小依赖，性能最优 |
| **渲染引擎** | Skyline (`glass-easel`) | 新一代渲染引擎，性能更好 |
| **后端** | 微信云开发（云函数） | 免运维，原生集成微信生态 |
| **数据库** | 微信云数据库 | 文档型数据库，自动管理 `_openid` |
| **存储** | 微信云存储 | 图片等静态资源托管 |
| **AI 引擎** | 阿里云百炼 DashScope Z-Image-Turbo | 文生图 API，28s 超时 |
| **认证** | 微信 openid | 云函数自动获取，无需额外鉴权 |

### 数据流

```
用户输入提示词
     │
     ▼
前端敏感词过滤（第一道）
     │
     ▼
cloudfunctions/generateImage
     │
     ├── 服务端敏感词过滤（第二道）
     ├── 调用 DashScope API 生图
     ├── 下载图片 Buffer
     └── 上传至云存储 → 返回 fileID
     │
     ▼
前端展示结果
     │
     ├── 分享 → cloudfunctions/shareArtwork → artworks 集合
     └── 保存 → cloudfunctions/deductPoints → 原子扣积分
```

---

## 📂 项目结构

```
wx/
├── miniprogram/                    # 小程序前端代码
│   ├── app.ts                      # 全局入口：云开发初始化、全局状态管理
│   ├── app.json                    # 页面路由、TabBar、权限声明
│   ├── app.wxss                    # 全局样式：CSS 变量、通用组件样式
│   ├── custom-tab-bar/             # 自定义底部 Tab 栏组件
│   │   ├── index.ts                #   Tab 切换逻辑 + 页面生命周期同步
│   │   ├── index.wxml              #   Tab 模板（纯 CSS 绘制图标）
│   │   ├── index.wxss              #   Tab 样式（2×2 网格 / 笔刷 / 人物轮廓）
│   │   └── index.json              #   组件声明
│   ├── pages/
│   │   ├── exhibition/             # 展览广场页
│   │   │   ├── exhibition.ts       #   瀑布流数据加载、下拉刷新、点击跳转
│   │   │   ├── exhibition.wxml     #   双列瀑布流模板
│   │   │   ├── exhibition.wxss     #   瀑布流 + 卡片样式
│   │   │   └── exhibition.json     #   页面配置
│   │   ├── creation/               # AI 创作页（核心）
│   │   │   ├── creation.ts         #   提示词管理、生成流程、分享/保存
│   │   │   ├── creation.wxml       #   输入区 + 模板 + 结果展示 + Loading
│   │   │   ├── creation.wxss       #   创作页完整样式
│   │   │   └── creation.json       #   页面配置
│   │   ├── mine/                   # 个人中心页
│   │   │   ├── mine.ts             #   登录/签到/积分/历史记录
│   │   │   ├── mine.wxml           #   未登录/已登录双态模板
│   │   │   ├── mine.wxss           #   个人中心完整样式
│   │   │   └── mine.json           #   页面配置
│   │   └── detail/                 # 画作详情页
│   │       ├── detail.ts           #   参数解析、展示、分享/保存
│   │       ├── detail.wxml         #   详情页模板
│   │       ├── detail.wxss         #   详情页样式
│   │       └── detail.json         #   页面配置
│   └── utils/
│       └── util.ts                 # 工具函数（日期格式化等）
│
├── cloudfunctions/                 # 微信云函数（后端）
│   ├── generateImage/              # AI 文生图：DashScope API 调用 + 云存储上传
│   │   ├── index.js
│   │   ├── config.json
│   │   └── package.json
│   ├── getArtworks/                # 获取展览画作列表（按时间倒序）
│   │   ├── index.js
│   │   ├── config.json
│   │   └── package.json
│   ├── shareArtwork/               # 分享画作到展览广场
│   │   ├── index.js
│   │   ├── config.json
│   │   └── package.json
│   ├── deductPoints/               # 积分扣除（原子操作，防并发超扣）
│   │   ├── index.js
│   │   ├── config.json
│   │   └── package.json
│   └── userLogin/                  # 用户登录/注册（openid 识别）
│       ├── index.js
│       ├── config.json
│       └── package.json
│
├── docs/                           # 产品需求文档
│   ├── read.md                     #   详细功能规格说明
│   └── Zimage.md                   #   DashScope API 接口文档
│
├── typings/                        # TypeScript 类型声明
├── tsconfig.json                   # TypeScript 配置
├── project.config.json             # 微信开发者工具项目配置
├── project.private.config.json     # 私有配置（不进入版本控制）
└── package.json                    # NPM 依赖（仅 devDependencies）
```

---

# 1. 克隆项目
git clone <repo-url> AI-Art-Exhibition
cd AI-Art-Exhibition

# 2. 安装类型声明依赖
npm install

# 3. 使用微信开发者工具打开项目根目录
#    在 project.config.json 中将 "appid" 替换为你的 AppID

# 4. 在开发者工具中开通云开发
#    点击「云开发」→ 开通 → 创建环境
#    将 app.ts 中的 env 修改为你的云环境 ID

# 5. 配置云函数环境变量
#    在云开发控制台 → 云函数 → generateImage → 编辑
#    添加环境变量：imagemaker_apikey = <你的 DashScope API Key>

# 6. 上传并部署云函数
#    右键每个云函数目录 → 上传并部署：云端安装依赖

# 7. 初始化云数据库集合
#    在云开发控制台 → 数据库 → 创建集合：
#    - users       （用户数据）
#    - artworks    （展览画作）
#    - pointsLog   （积分流水）
```

### 云数据库集合

| 集合 | 说明 | 关键字段 |
|------|------|---------|
| `users` | 用户信息 | `_openid`, `nickName`, `avatarUrl`, `points`, `checkinStreak`, `hasCheckedInToday`, `creationHistory` |
| `artworks` | 展览画作 | `_openid`, `prompt`, `author`, `fileID`, `createdAt` |
| `pointsLog` | 积分流水 | `_openid`, `type`, `amount`, `reason`, `balanceAfter`, `createdAt` |

---

##  云函数说明

### `generateImage` — AI 文生图

调用阿里云百炼 DashScope Z-Image-Turbo 生成图片。

```
输入: { prompt, size, n }
流程: 敏感词过滤 → DashScope API → 下载图片 Buffer → 上传云存储 → 返回 fileID
超时: 28s（API）+ 20s（下载）
环境变量: imagemaker_apikey
```

> **为什么下载后再上传？** 云函数响应体限制 1MB，直接返回图片 Base64 会超限。通过先下载到 Buffer、再上传到云存储、最后只返回轻量的 fileID 字符串来绕过限制。

### `getArtworks` — 展览画作列表

从 `artworks` 集合按 `createdAt` 倒序拉取。

```
输入: { pageSize }
输出: { list: [{ _id, prompt, author, fileID }], hasMore }
限制: 单次最多 30 条
```

> 只返回 fileID 而非图片 URL，将获取临时链接的工作分摊到客户端，避免云函数超时。

### `shareArtwork` — 分享到展览

将画作写入 `artworks` 集合，自动获取用户昵称作为署名。

### `deductPoints` — 积分扣减

**原子操作**，防止并发超扣：使用 `where({ points: _.gte(amount) })` 二次校验 + `_.inc(-amount)` 原子更新。同时写入 `pointsLog` 流水（审计用，失败不影响主流程）。

### `userLogin` — 登录/注册

通过 `openid` 识别用户：
- **新用户**：创建记录，赠送 280 初始积分
- **老用户**：更新昵称头像，返回历史数据

---

##  积分体系

| 操作 | 积分变动 | 说明 |
|------|---------|------|
| 新用户注册 | **+280** | 初始赠送 |
| 每日签到 | **+5** / 天 | 基础签到奖励 |
| 连续签到 3 天 | **+15**（额外） | 第 3 天共计 +20 |
| 连续签到 7 天 | **+50**（额外） | 第 7 天共计 +55 |
| 保存画作至相册 | **-30** | 每次消耗 |
| 分享画作至展览 | **0** | 免费 |

> 签到周期为 7 天循环，连续签到天数 ≤ 7，第 8 天重置为第 1 天。

---

##  安全机制

| 层面 | 措施 |
|------|------|
| **内容安全** | 前后端双重敏感词过滤（`暴力/色情/血腥/武器/毒品` 等） |
| **积分安全** | 云端原子操作扣减，`where` 二次校验防并发超扣 |
| **数据可信** | 积分以服务端返回为准，前端仅做本地缓存兜底 |
| **隐私保护** | 仅获取微信公开头像/昵称，不索取手机号/位置等敏感权限 |
| **权限适配** | 相册权限拒绝时引导用户前往系统设置开启 |

---

##  设计规范

- **主色调**：浅米白 `#FAFAF8` + 深黑 `#1A1A1A` — 简约科技艺术风
- **字体栈**：`-apple-system → PingFang SC → Microsoft YaHei`
- **圆角**：统一 16rpx
- **卡片**：白底 + 1rpx `#EBEBE5` 边框 + 微投影
- **按钮**：主按钮黑底白字 30rpx / 次要按钮白底灰边 26rpx
- **12 色调色板**：暖色/冷色交替用于占位背景

---

##  开发备忘

### AppID
- 当前 AppID：`wxa0d9b88c75051186`

### 云环境
- 环境 ID：`cloud1-d8gymmrvn3842517b`

### 关键设计决策
- **云函数只返回 fileID**：避免 1MB 响应限制，客户端自行获取临时 URL
- **进度动画前端模拟**：不受网络延迟影响，基于 28s 预计时间线性增长到 90%
- **签到数据前端存储**：当前版本签到未同步云端，切换设备会丢失签到状态
- **瀑布流高度估算**：`260 + prompt.length × 2` — 近似算法，非精确高度
- **自定义 TabBar**：纯 CSS 绘制图标，无外部图片依赖

### 已知限制
- 签到数据仅存本地，不支持跨设备同步
- 展览广场分页为简化版"每次拉取最新 N 条"，无游标分页
- 云函数 `getArtworks` 无用户维度的推荐/过滤逻辑


<p align="center">
  <sub>Built with ❤️ using WeChat Mini Program + CloudBase + DashScope</sub>
</p>
