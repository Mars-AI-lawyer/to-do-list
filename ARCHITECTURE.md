# TodoList 项目架构

> macOS 桌面待办工具 · Electron + Vue 3 + TypeScript

## 文件树

```
todolist/
├── src/
│   ├── main/                        # 🔧 主进程（Node.js 环境）
│   │   ├── index.ts                 #    入口：单实例锁、初始化流程、主题监听
│   │   ├── ipc/
│   │   │   └── task.ts              #    任务 IPC 处理器（CRUD / 置顶 / 回收站）+ 数据迁移
│   │   ├── store/
│   │   │   └── dataStore.ts         #    通用 JSON 文件持久化（原子写入 + 防抖）
│   │   ├── window/
│   │   │   ├── mainWindow.ts        #    主窗口：创建、展开/收起动画、拖拽移动、边界检测
│   │   │   └── tray.ts              #    系统托盘：图标、右键菜单、点击唤起
│   │   ├── menu/                    #    (预留) 应用菜单
│   │   ├── scheduler/               #    (预留) 定时提醒 / 重复任务调度
│   │   └── utils/                   #    (预留) 主进程工具函数
│   │
│   ├── preload/
│   │   └── index.ts                 # 🔒 预加载脚本：contextBridge 暴露安全 API
│   │
│   ├── renderer/                    # 🎨 渲染进程（Vue 3 SPA）
│   │   ├── index.html               #    HTML 入口
│   │   ├── main.ts                  #    Vue 应用初始化（Pinia 注册）
│   │   ├── App.vue                  #    根组件：Bubble ↔ TaskPanel 切换 + 过渡动画
│   │   ├── components/
│   │   │   ├── Bubble.vue           #    悬浮圆球：点击展开、拖拽移动
│   │   │   ├── TaskPanel.vue        #    任务面板：新建、列表、已完成/回收站、确认弹窗
│   │   │   ├── TaskItem.vue         #    单条任务：勾选、内联编辑、日期、颜色、置顶、删除
│   │   │   └── mini/               #    (预留) 迷你悬浮面板组件
│   │   ├── stores/
│   │   │   └── taskStore.ts         #    Pinia 状态管理：任务列表 + 所有异步操作
│   │   ├── styles/
│   │   │   └── global.css           #    全局样式：CSS 变量、深色模式、滚动条
│   │   ├── composables/             #    (预留) 组合式函数
│   │   ├── router/                  #    (预留) 路由（当前单页无路由）
│   │   ├── utils/                   #    (预留) 渲染进程工具函数
│   │   ├── views/                   #    (预留) 页面级视图
│   │   └── public/
│   │       └── bubble-icon.png      #    悬浮球图标
│   │
│   └── shared/                      # 📦 跨进程共享
│       ├── types.ts                 #    Task 接口、TaskInput、TaskUpdate、颜色常量
│       ├── ipc-channels.ts          #    IPC 通道名称枚举
│       └── constants.ts             #    默认设置
│
├── resources/                       # 🖼️ 静态资源 & 构建脚本
│   ├── icon.png                     #    应用图标
│   ├── tray-icon.png / .svg         #    托盘图标
│   ├── bubble-icon.png              #    悬浮球图标源文件
│   ├── gen-app-icon.js              #    生成多尺寸应用图标脚本
│   ├── gen-tray-icon.js             #    生成托盘图标脚本
│   └── dmg-settings.py              #    DMG 打包配置
│
├── electron.vite.config.ts          # ⚙️ electron-vite 构建配置（别名 @、@shared）
├── electron-builder.yml             # 📦 electron-builder 打包配置（dmg/zip, arm64/x64）
├── package.json                     #    依赖 & 脚本
├── tsconfig.json                    #    TypeScript 配置
├── tsconfig.node.json               #    Node 侧 TS 配置
└── demand.md                        #    产品需求文档
```

## 模块职责

### 主进程 `src/main/`

| 模块 | 文件 | 职责 |
|------|------|------|
| **入口** | `index.ts` | 单实例锁、app 生命周期、初始化 DataStore → 注册 IPC → 创建窗口/托盘、监听系统主题变化 |
| **IPC 处理** | `ipc/task.ts` | 注册所有任务相关 `ipcMain.handle`：列表、创建、更新、软删除、恢复、永久删除、切换完成、置顶；含旧数据迁移逻辑 |
| **数据持久化** | `store/dataStore.ts` | 泛型 JSON 文件存储，userData/data/ 下读写，300ms 防抖 + tmp→rename 原子写入 |
| **窗口管理** | `window/mainWindow.ts` | 创建无边框透明窗口（44×44 ↔ 320×480），展开/收起/拖拽 IPC，屏幕边界修正 |
| **系统托盘** | `window/tray.ts` | Template Image 托盘图标，右键菜单（显示/退出），点击唤起窗口 |

### 预加载 `src/preload/`

通过 `contextBridge.exposeInMainWorld('api', ...)` 向渲染进程暴露类型安全的 API：
- `api.task.*` — 任务 CRUD（invoke 双向通信）
- `api.window.*` — 窗口展开/收起/拖拽（send 单向 + on 监听）
- `api.onThemeChange` — 主题变化推送

### 渲染进程 `src/renderer/`

| 模块 | 文件 | 职责 |
|------|------|------|
| **根组件** | `App.vue` | 管理 `isExpanded` 状态，Bubble ↔ TaskPanel 的 `<Transition>` 切换动画 |
| **悬浮球** | `Bubble.vue` | 44px 圆球，mousedown 区分点击/拖拽（3px 阈值），拖拽调用 `dragMove` |
| **任务面板** | `TaskPanel.vue` | 新建任务（标题+截止日期+颜色）、活跃列表、已完成/回收站折叠区、批量永久删除确认弹窗、鼠标移出 3s 自动收起 |
| **任务条目** | `TaskItem.vue` | 勾选完成、内联编辑（Enter 保存/Esc 取消）、截止日期编辑、颜色标签、置顶、移入回收站/恢复/永久删除 |
| **状态管理** | `stores/taskStore.ts` | Pinia store，封装所有 `window.api.task.*` 调用，维护响应式 `tasks` 列表 |
| **全局样式** | `styles/global.css` | CSS 变量（accent/danger/success）、深色模式覆写、滚动条美化、字体栈 |

### 共享层 `src/shared/`

| 文件 | 内容 |
|------|------|
| `types.ts` | `Task`、`TaskInput`、`TaskUpdate` 接口；`TaskStatus`、`TaskCategoryColor` 类型；6 色分类常量 |
| `ipc-channels.ts` | 所有 IPC 通道名（task:* / window:* / theme:*） |
| `constants.ts` | 默认设置（theme: 'system'） |

## 数据流

```
┌─────────────────────────────────────────────────────────┐
│  Renderer (Vue 3)                                       │
│  TaskPanel / TaskItem → taskStore (Pinia)               │
│         │ window.api.task.*()                           │
│         ▼                                               │
│  Preload (contextBridge) ── ipcRenderer.invoke ──┐      │
└──────────────────────────────────────────────────│──────┘
                                                   ▼
┌──────────────────────────────────────────────────────────┐
│  Main Process                                            │
│  ipcMain.handle → registerTaskIpc → DataStore.update()   │
│         │                          → JSON 文件 (userData)│
│         ▼                                                │
│  返回更新后的 Task 对象 → Renderer 更新响应式状态          │
└──────────────────────────────────────────────────────────┘
```

## 构建 & 打包

| 命令 | 用途 |
|------|------|
| `npm run dev` | 启动开发模式（Vite HMR + Electron） |
| `npm run build` | 仅编译（输出到 `out/`） |
| `npm run preview` | 预览编译产物 |
| `npm run electron:build` | 编译 + electron-builder 打包为 macOS dmg/zip |

## 预留扩展点

以下目录已创建但暂无文件，对应 `demand.md` 中尚未实现的功能：

| 目录 | 规划用途 |
|------|----------|
| `src/main/scheduler/` | 定时提醒、重复任务调度（node-cron / setTimeout） |
| `src/main/menu/` | 应用菜单栏（快捷键、视图切换） |
| `src/main/utils/` | 主进程工具（通知、开机自启） |
| `src/renderer/composables/` | 组合式函数（useTheme、useDrag、useShortcut） |
| `src/renderer/router/` | 多视图路由（清单视图、时间轴、标签视图） |
| `src/renderer/views/` | 页面级组件（设置页、搜索页） |
| `src/renderer/utils/` | 渲染进程工具（日期格式化、筛选排序） |
| `src/renderer/components/mini/` | 迷你悬浮面板（快速查看今日任务） |
