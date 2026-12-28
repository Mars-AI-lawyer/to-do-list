import { app, dialog, nativeTheme } from 'electron';
import { join } from 'node:path';
import { decodeTasks } from './store/taskData';
import { DataStore } from './store/dataStore';
import { Task } from '../shared/types';
import { IPC } from '../shared/ipc-channels';
import { createMainWindow, getMainWindow } from './window/mainWindow';
import { createTray } from './window/tray';
import { registerTaskIpc } from './ipc/task';

// 数据存储实例
function reportSaveError(error: unknown) {
  dialog.showErrorBox('保存或备份未完成', `请检查磁盘空间和目录权限，处理后重新尝试退出。\n${error}`);
}

const taskStore = new DataStore<Task[]>([], decodeTasks, reportSaveError);

// 必须在 ready 之前申请锁，才能可靠接住用户再次点击 App 的启动请求。
const gotTheLock = app.requestSingleInstanceLock();

if (!gotTheLock) {
  app.quit();
} else {
  app.on('second-instance', () => {
    const win = getMainWindow();
    if (win) {
      if (win.isMinimized()) win.restore();
      win.show();
      win.focus();
    }
  });

  app.whenReady().then(() => {
    // 初始化数据存储
    const dir = join(app.getPath('userData'), 'data');
    try {
      const loaded = taskStore.init(dir, (name, tasks) => dialog.showMessageBoxSync({
        type: 'warning',
        message: '任务文件缺失或损坏，是否从最近的有效备份恢复？',
        detail: `备份包含 ${tasks.length} 项任务（含已完成和回收站）。如有损坏的原件，将另存保留。\n${join(dir, 'backups', name)}`,
        buttons: ['恢复备份', '退出并保留原状'],
        defaultId: 1,
        cancelId: 1,
      }) === 0);
      if (!loaded) return app.quit();
    } catch (error) {
      dialog.showErrorBox('无法安全加载待办事项', `${error}\n${dir}`);
      return app.quit();
    }

    // 注册 IPC 处理器
    registerTaskIpc(taskStore);

    // 创建窗口和托盘
    createMainWindow();
    createTray();

    // 监听系统主题变化
    nativeTheme.on('updated', () => {
      const win = getMainWindow();
      if (win) {
        win.webContents.send(IPC.THEME_CHANGED, nativeTheme.shouldUseDarkColors);
      }
    });

    // macOS: 点击 Dock 图标时显示窗口
    app.on('activate', () => {
      const win = getMainWindow();
      if (win) {
        if (win.isMinimized()) win.restore();
        win.show();
        win.focus();
      } else {
        createMainWindow();
      }
    });
  });
}

app.on('window-all-closed', () => {
  // macOS 不在所有窗口关闭时退出
  if (process.platform !== 'darwin') {
    app.quit();
  }
});

// 正常退出前同步提交最后一次修改。失败时保留窗口和内存里的任务。
app.on('before-quit', event => {
  try {
    taskStore.flush();
  } catch (error) {
    event.preventDefault();
    reportSaveError(error);
  }
});
