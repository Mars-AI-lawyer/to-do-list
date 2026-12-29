<p align="center"><img src="resources/icon.png" width="96" height="96" alt="TodoList 应用图标"></p>

<h1 align="center">TodoList</h1>

<p align="center">适用于 Apple 芯片 Mac 的桌面待办工具。点击悬浮图标，即可打开任务面板。</p>

<p align="center">
  <a href="https://github.com/Mars-AI-lawyer/to-do-list/releases/latest">下载最新版</a> ·
  <a href="https://github.com/Mars-AI-lawyer/to-do-list/releases/tag/v1.0.2">查看 1.0.2 发布说明</a>
</p>

## 界面预览

| 悬浮图标 | 待办面板 | 已完成 |
| :---: | :---: | :---: |
| <img src="docs/images/screenshot-bubble.png" width="44" alt="桌面悬浮图标"> | <img src="docs/images/screenshot-panel.png" width="320" alt="待办面板，含置顶任务、颜色和截止日期"> | <img src="docs/images/screenshot-archive.png" width="320" alt="展开已完成列表的待办面板"> |

截图来自 1.0.2，任务为演示数据。

## 安装

1. 从 [GitHub Releases](https://github.com/Mars-AI-lawyer/to-do-list/releases/latest) 下载 Apple 芯片 Mac 的 DMG 或 ZIP。
2. 打开 DMG 或解压 ZIP，将 `TodoList.app` 拖入「应用程序」。
3. 打开 TodoList，点击桌面上的悬浮图标展开任务面板。

1.0.2 安装包采用临时签名，未经过 Apple 公证。

## 使用

- **打开和移动面板**。点击悬浮图标展开，按住图标可拖动位置。点击面板右上角关闭按钮或按 Esc 可收起。再次打开应用会唤出当前窗口。
- **添加和编辑待办**。输入标题后按 Enter 新建，可选填截止日期和颜色。点击已有标题即可编辑，按 Enter 保存或按 Esc 取消编辑。
- **置顶和排序**。用图钉置顶任务。拖动任务行调整顺序，置顶任务和普通任务各自排序。重启后会保留顺序。
- **完成和恢复**。勾选任务后，它会进入「已完成」。从右上角打开「已完成」即可恢复待办、移入回收站或永久删除全部已完成任务。
- **管理回收站**。可恢复任务、永久删除单项或清空回收站。永久删除会先要求确认。

## 本地数据与备份

默认数据目录为 `~/Library/Application Support/todolist/data/`。任务保存在 `tasks.json`，备份位于 `backups/`，最多保留最近 10 份快照。备份可能包含已删除的任务。

收起再展开面板时，新任务的标题、日期和颜色会在本次运行中保留。按 Enter 提交后，任务才会进入保存流程。已提交的修改会在短暂延迟后写入磁盘，正常退出时会保存待写入的内容。

任务文件缺失或损坏时，应用会检查可用备份并询问是否恢复。恢复时会另存损坏的原件，以 `.damaged` 结尾。原件损坏且无可用备份时，应用会停止加载以保护原件。

## 本地开发

TodoList 使用 Electron、Vue 3、Pinia 和 TypeScript。

```bash
npm install
npm run dev
npm run build
npm test
npm run electron:build
```

运行测试前先构建。存储和窗口测试使用临时数据目录。

## 许可

MIT
