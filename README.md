# TodoList

一个轻量、优雅的 macOS 桌面待办事项应用。悬浮圆球常驻屏幕，点击即可展开任务面板。

## 功能特性

- **悬浮圆球**：桌面常驻，按住拖拽移动，点击展开任务面板
- **任务管理**：创建、完成、删除、置顶待办事项
- **拖拽排序**：拖动待办调整顺序，置顶任务和普通任务分别排序
- **内联编辑**：点击任务标题即可编辑，Enter 保存，Escape 取消
- **归档功能**：已完成任务自动归档，支持恢复、单项删除或批量永久删除
- **回收站**：支持恢复、单项永久删除和一键清空
- **单实例唤醒**：重复点击 App 或 Dock 图标，会重新显示现有小工具
- **深色模式**：自动适配系统外观

## 数据保护

- 新任务的标题、日期和颜色会在收起后保留到本次应用退出。按回车提交后才会写入任务文件。编辑已有标题时，鼠标移出不会自动收起。
- 已提交的修改会在短暂延迟后保存。正常退出前会立即写入待保存的修改。强制结束进程或断电仍可能丢失尚未写入的修改。
- macOS 默认数据目录为 `~/Library/Application Support/TodoList/data/`。启动时备份有效的任务文件，保存后更新备份。`backups` 目录最多保留最近 10 份快照，可能包含已删除的任务。备份仅保存在本机。
- 任务文件缺失或损坏时，应用会查找最近可用的备份，确认后才恢复。损坏原件保存在数据目录下，以 `.damaged` 结尾。没有有效备份且原文件损坏时，应用停止加载以免覆盖原件。

## 界面预览

### 悬浮圆球
![悬浮圆球](docs/images/screenshot-bubble.png)

### 任务面板
![任务面板](docs/images/screenshot-panel.png)

## 下载安装

### macOS (arm64)

在 [GitHub Releases](https://github.com/Mars-AI-lawyer/to-do-list/releases/latest) 下载 DMG 或 ZIP，将 TodoList.app 拖入「应用程序」即可。

## 技术栈

- Electron + Vue 3 + TypeScript
- electron-vite 构建工具
- electron-builder 打包

## 开发

```bash
# 安装依赖
npm install

# 开发模式
npm run dev

# 构建
npm run build

# 使用临时目录测试存储和窗口（先构建）
npm test

# 打包
npm run electron:build
```

## License

MIT
