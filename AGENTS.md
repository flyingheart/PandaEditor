# PandaEditor 项目总结与开发经验

## 一、项目概述

### 1.1 项目定位
**项目名称**：PandaEditor  
**版本**：1.0.0  
**描述**：面向开发者的 macOS 知识工作台（Knowledge Workbench）  
**目标平台**：macOS（基于 Tauri 跨平台框架）

### 1.2 技术栈

| 层级 | 技术 | 版本 |
|------|------|------|
| 前端框架 | React | 18.2.0 |
| 语言 | TypeScript | 5.3.0 |
| 构建工具 | Vite | 5.0.0 |
| 样式框架 | Tailwind CSS | 3.4.0 |
| 桌面框架 | Tauri | 2.0.0 |
| 包管理 | pnpm | - |

### 1.3 项目结构

```
PandaEditor/
├── src/                    # React 前端代码
│   ├── components/         # UI 组件
│   │   ├── Editor.tsx      # 主编辑器组件
│   │   ├── Header.tsx      # 顶部导航栏
│   │   ├── LeftSidebar.tsx # 左侧侧边栏
│   │   ├── MiddleSidebar.tsx # 中间文件夹侧边栏
│   │   └── Terminal.tsx    # 终端面板组件
│   ├── App.tsx             # 主应用组件（含拖拽逻辑）
│   ├── main.tsx            # 入口文件
│   └── index.css           # 全局样式
├── src-tauri/              # Tauri Rust 后端
│   ├── src/main.rs         # Rust 主入口
│   ├── Cargo.toml          # Rust 依赖配置
│   └── tauri.conf.json     # Tauri 配置
├── docs/                   # 项目文档
├── .gitignore              # Git 忽略配置
├── package.json            # 前端依赖配置
└── vite.config.ts          # Vite 配置
```

---

## 二、核心功能模块

### 2.1 编辑器模块
- Markdown 编辑器（支持 markdown编写/预览通过快捷键切换， 在同一个TAB页）
- 保存按钮位于模式切换按钮右侧
- reader 只支持小说txt格式阅读
- 实时预览功能

### 2.2 侧边栏系统
- **左侧面板侧边栏上部分**：ToDo任务列表管理
  - 任务状态切换（点击复选框）
  - 本地持久化保存
  - 已删除重置按钮
- **左侧面板侧边栏下部分**：便签系统
  - 已删除重置按钮
- **中间面板侧边栏上部分**：文件/文件夹导航树
  - 新建文件/文件夹功能
  - 路径缓存（自动记住上次打开的文件夹）
- **中间面板侧边栏下部分**：小说书架管理
  - 从本地导入 TXT 文件
  - 删除书架小说（不删除本地文件）
  - 阅读进度本地缓存

### 2.3 终端集成
- 右侧面板底部终端面板
- 支持拖拽调整高度
- 完整的命令系统：
  - `help` - 显示帮助
  - `clear` - 清空终端
  - `status` - 系统状态
  - `ls/dir` - 列出目录
  - `pwd` - 显示当前目录
  - `cd` - 切换目录
  - `whoami` - 显示当前用户
  - `date/time` - 显示当前时间
  - `about` - 关于信息
- 命令历史记录（上下箭头切换）


---

## 三、关键技术实现经验

### 3.1 拖拽调整尺寸（终端高度）

**问题背景**：
最初使用 `window.innerHeight - e.clientY` 绝对坐标计算终端高度，导致鼠标点击第一帧出现跳变。

**解决方案**：使用相对位移（delta）计算

```typescript
// 记录拖拽起点状态
const resizeStart = useRef({ x: 0, y: 0, initialWidth: 0, initialHeight: 0 })

// 拖拽开始时记录初始状态
const startResize = (type: string, e: React.MouseEvent) => {
  resizeStart.current = {
    x: e.clientX,
    y: e.clientY,
    initialWidth: type === 'main' ? mainSidebarWidth : folderSidebarWidth,
    initialHeight: terminalHeight
  }
}

// 拖拽过程中计算相对位移
if (activeResizer === 'terminal') {
  const delta = resizeStart.current.y - e.clientY
  const newHeight = Math.max(60, Math.min(window.innerHeight * 0.7, 
    resizeStart.current.initialHeight + delta))
  setTerminalHeight(newHeight)
}
```

**核心要点**：
- 记录拖拽起点的坐标和元素初始尺寸
- 使用 `delta = 起点Y - 当前Y` 计算位移
- 新尺寸 = 初始尺寸 + delta
- 设置合理的边界值（最小60px，最大窗口70%）

**收益**：拖拽过程平滑无跳变，用户体验显著提升

### 3.2 便签拖拽定位

```typescript
// 记录鼠标相对于便签左上角的偏移
const startStickerDrag = (e: React.MouseEvent, noteId: number) => {
  const el = document.getElementById(`sticker-node-${noteId}`) as HTMLElement
  setStickerOffset({ 
    x: e.clientX - el.offsetLeft, 
    y: e.clientY - el.offsetTop 
  })
}

// 更新位置时考虑边界限制
const x = e.clientX - stickerOffset.x
const y = e.clientY - stickerOffset.y
activeSticker.style.left = `${Math.max(10, Math.min(window.innerWidth - 230, x))}px`
activeSticker.style.top = `${Math.max(10, Math.min(window.innerHeight - 150, y))}px`
```

---

## 四、Git 配置最佳实践

### 4.1 .gitignore 配置

关键忽略项：
```
# 依赖目录
node_modules/
.pnpm-store/

# 构建产物
dist/
src-tauri/target/

# IDE 配置
.vscode/
.idea/

# 系统文件
.DS_Store
Thumbs.db
```

**注意事项**：
- 首次提交前务必配置 `.gitignore`，避免提交大量构建产物
- Tauri 的 `target/` 目录包含编译后的二进制文件，体积较大，必须忽略

### 4.2 提交规范

采用 Conventional Commits 格式：
```
feat: 新增功能描述
fix: 修复bug描述
docs: 更新文档
refactor: 重构代码
```

---

## 五、开发环境搭建

### 5.1 前置依赖

```bash
# 安装 Tauri CLI
cargo install tauri-cli

# 安装前端依赖
pnpm install
```

### 5.2 开发命令

```bash
# 启动开发服务器
pnpm dev

# 构建前端
pnpm build

# Tauri 开发模式
pnpm tauri dev

# 构建生产版本
pnpm tauri build
```

---

## 六、跨平台注意事项

### 6.1 Tauri 2.x 特性
- 使用 `@tauri-apps/api` 2.x 版本
- 插件系统需要单独安装（如 `@tauri-apps/plugin-shell`）

### 6.2 macOS 特有配置
- `tauri.conf.json` 中配置 titlebar 样式
- 使用 `env(titlebar-area-height)` CSS 变量适配标题栏高度

---

## 七、已知问题与解决方案

| 问题 | 原因 | 解决方案 |
|------|------|----------|
| 终端拖拽跳变 | 使用绝对坐标计算 | 改用相对位移 delta |
| 便签超出边界 | 未限制定位范围 | 添加边界检查 |
| Git 仓库过大 | 包含构建产物 | 配置 .gitignore |
| ToDo任务状态无法切换 | 缺少状态切换逻辑 | 实现 toggleTodo 函数 |
| ToDo任务无本地保存 | 缺少持久化功能 | 添加 loadTodos/saveTodos 函数 |
| 便签有无效重置按钮 | 功能无实际作用 | 删除重置按钮 |
| Workspace无法新建文件/文件夹 | 功能未实现 | 添加 handleNewFile/handleNewFolder 函数 |
| 书架无法导入小说 | 添加功能未实现 | 实现 handleAddNovel 函数 |
| 书架无法删除小说 | 删除功能缺失 | 添加 removeNovelFromShelf 函数 |
| 终端命令执行失败 | 缺少命令处理逻辑 | 实现完整的命令系统 |

---

## 八、版本更新历史

### v1.1.0 - 2026-05-19

**深度重构：Tauri 插件集成与全功能数据持久化**：

1. **Rust 后端增强**
   - 集成 `tauri-plugin-fs`、`tauri-plugin-dialog`、`encoding_rs`、`serde` 依赖
   - 实现多编码自动检测（UTF-8 BOM、UTF-16LE、UTF-16BE、GBK 回退）
   - 新增 `parse_chapters` 命令：支持中英文章节标题识别（第X章/回/节/卷、Chapter/Volume/Book X）
   - 新增 `read_chapter` 命令：按偏移量和长度读取章节内容
   - 新增 `create_file` / `create_dir` / `copy_file` 命令：文件系统操作
   - 新增 `read_file_preview` 命令：带编码检测的文件预览读取
   - 配置 Tauri capabilities 权限系统，精细化控制 FS/Dialog 访问路径

2. **数据持久化层（src/store.ts）**
   - 新建通用 `readJSON`/`writeJSON` 工具函数，基于 `@tauri-apps/plugin-fs` 实现
   - 数据存储在 `$APPDATA` 目录下，支持自动创建目录
   - 覆盖场景：偏好配置、ToDo 列表、便签数据、阅读进度

3. **编辑器重构（Editor.tsx）**
   - 实现编辑/预览双模式切换（Cmd/Ctrl + E 快捷键）
   - 集成 `react-markdown` + `remark-gfm` 实时预览渲染
   - 实现文件保存按钮（Cmd/Ctrl + S 快捷键）
   - 添加 800ms 防抖自动保存机制
   - Reader 模式支持章节目录面板（TOC），点击跳转章节
   - 保存成功状态提示（SUCCESS COMPILED 动画效果）

4. **状态管理重构（App.tsx）**
   - ToDo 状态提升至 App 层，通过 props 下发给 LeftSidebar
   - 便签 ID、位置、文本完整持久化，拖拽后自动保存位置
   - 侧边栏宽度/折叠状态持久化（preferences.json）
   - 当前打开文件状态管理（currentFile），支持 md/txt 类型

5. **左侧面板重构（LeftSidebar.tsx）**
   - ToDo 列表改为受控组件，状态由父组件管理
   - 删除无效的重置按钮（ToDo 和便签均移除）
   - 便签数据本地持久化（notes.json），启动时自动加载
   - 修复 `onKeyPress` → `onKeyDown` 兼容性
   - 自定义 checkbox 样式替代原生

6. **中间面板重构（MiddleSidebar.tsx）**
   - 完整重构为实时文件系统树，使用 `@tauri-apps/plugin-fs` 读取磁盘目录
   - 文件树递归加载，仅显示 .md 文件和文件夹
   - 实现右键上下文菜单（新建 Markdown 文件、新建文件夹、删除、在 Finder 中显示）
   - 实现书架 TXT 导入功能（通过 Dialog 选择文件，复制到 shelf 目录）
   - 书架小说删除、阅读进度持久化
   - 工作区路径缓存，自动记忆上次打开的文件夹

7. **样式系统重构（index.css）**
   - 全面适配 Geek 主题风格（暗色背景、绿色强调色）
   - 自定义复选框样式（custom-checkbox）
   - 滚动条美化、渐变色文本、毛玻璃效果
   - Terminal、Header、Sidebar 组件专属样式
   - Markdown 预览内容样式（代码块、引用、表格等）

8. **依赖更新（package.json）**
   - 新增：`@tauri-apps/plugin-dialog`、`@tauri-apps/plugin-fs`
   - 新增：`react-markdown`、`remark-gfm`
   - 新增：`autoprefixer`、`postcss`（Tailwind CSS 构建依赖）
   - 配置 pnpm `onlyBuiltDependencies` 限制

---

### v1.0.0 - 2026-05-19

**主要功能修复与完善**：

1. **ToDo 模块优化**
   - 删除无效的重置按钮
   - 实现任务完成状态切换
   - 添加本地持久化功能

2. **便签模块优化**
   - 删除无效的重置按钮

3. **Workspace 模块**
   - 实现新建文件/文件夹功能
   - 添加路径缓存功能，自动记住上次打开的文件夹

4. **书架模块**
   - 实现从本地导入 TXT 文件功能
   - 添加从书架删除小说功能（不删除本地文件）
   - 阅读进度本地自动保存

5. **Markdown 编辑器**
   - 调整保存按钮位置，位于模式切换按钮右侧

6. **终端模块**
   - 实现完整的命令系统
   - 支持 pwd、cd、ls、help 等常用命令
   - 添加命令历史记录功能

---

## 九、经验总结

1. **拖拽类问题通用解决方案**：记录起点状态，使用相对位移计算，避免直接使用绝对坐标
2. **项目初始化流程**：先配置 `.gitignore`，再进行首次提交
3. **Tauri 开发建议**：保持前端和后端依赖版本一致
4. **状态管理**：使用 React Hooks（useState、useRef、useCallback）管理复杂交互状态
5. **边界处理**：所有用户交互都应设置合理的边界值，防止异常状态
6. **本地持久化**：使用 Tauri 插件实现配置、数据、进度的自动保存与加载
7. **功能开发策略**：先确保核心功能完整，再优化用户体验

---

*最后更新：2026-05-19*
