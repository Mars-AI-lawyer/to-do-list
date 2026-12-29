import { ipcMain } from 'electron';
import { randomUUID } from 'crypto';
import { DataStore } from '../store/dataStore';
import {
  Task,
  TaskInput,
  TaskUpdate,
} from '../../shared/types';
import { IPC } from '../../shared/ipc-channels';
import { sanitizeDueDate, sanitizeCategoryColor } from '../store/taskData';
import dayjs from 'dayjs';

export function registerTaskIpc(store: DataStore<Task[]>) {
  // 获取任务列表
  ipcMain.handle(IPC.TASK_LIST, () => {
    return store.getData();
  });

  // 创建任务
  ipcMain.handle(IPC.TASK_CREATE, (_e, input: TaskInput) => {
    const now = dayjs().toISOString();
    const task: Task = {
      id: randomUUID(),
      title: input.title,
      status: 'active',
      pinned: false,
      sortOrder: Date.now(),
      dueDate: sanitizeDueDate(input.dueDate),
      categoryColor: sanitizeCategoryColor(input.categoryColor),
      createdAt: now,
      updatedAt: now,
    };

    store.update(tasks => {
      tasks.unshift(task);
    });

    return task;
  });

  // 更新任务
  ipcMain.handle(IPC.TASK_UPDATE, (_e, id: string, patch: TaskUpdate) => {
    let updated: Task | null = null;
    store.update(tasks => {
      const idx = tasks.findIndex(t => t.id === id);
      if (idx !== -1 && tasks[idx].status === 'active') {
        const current = tasks[idx];
        tasks[idx] = {
          ...current,
          ...(typeof patch.title === 'string' && patch.title.trim()
            ? { title: patch.title.trim() }
            : {}),
          ...(patch.dueDate !== undefined ? { dueDate: sanitizeDueDate(patch.dueDate) } : {}),
          ...(patch.categoryColor !== undefined
            ? { categoryColor: sanitizeCategoryColor(patch.categoryColor) }
            : {}),
          updatedAt: dayjs().toISOString(),
        };
        updated = tasks[idx];
      }
    });
    return updated;
  });

  // 移入回收站
  ipcMain.handle(IPC.TASK_SOFT_DELETE, (_e, ids: string[]) => {
    store.update(tasks => {
      const idSet = new Set(ids);
      const now = dayjs().toISOString();
      tasks.forEach(task => {
        if (idSet.has(task.id) && task.status !== 'deleted') {
          task.deletedFrom = task.status;
          task.status = 'deleted';
          task.updatedAt = now;
        }
      });
    });
    return true;
  });

  // 从回收站恢复到删除前的状态
  ipcMain.handle(IPC.TASK_RESTORE, (_e, ids: string[]) => {
    store.update(tasks => {
      const idSet = new Set(ids);
      const now = dayjs().toISOString();
      tasks.forEach(task => {
        if (idSet.has(task.id) && task.status === 'deleted') {
          task.status = task.deletedFrom ?? 'active';
          delete task.deletedFrom;
          task.updatedAt = now;
        }
      });
    });
    return true;
  });

  // 永久删除
  ipcMain.handle(IPC.TASK_PERMANENT_DELETE, (_e, ids: string[]) => {
    store.update(tasks => {
      const idSet = new Set(ids);
      return tasks.filter(task => !(
        idSet.has(task.id)
        && (task.status === 'completed' || task.status === 'deleted')
      ));
    });
    return true;
  });

  // 切换完成状态
  ipcMain.handle(IPC.TASK_TOGGLE, (_e, id: string) => {
    let updated: Task | null = null;
    store.update(tasks => {
      const idx = tasks.findIndex(t => t.id === id);
      if (idx !== -1 && tasks[idx].status !== 'deleted') {
        tasks[idx].status = tasks[idx].status === 'active' ? 'completed' : 'active';
        tasks[idx].updatedAt = dayjs().toISOString();
        updated = tasks[idx];
      }
    });
    return updated;
  });

  // 置顶/取消置顶
  ipcMain.handle(IPC.TASK_PIN, (_e, id: string) => {
    let updated: Task | null = null;
    store.update(tasks => {
      const idx = tasks.findIndex(t => t.id === id);
      if (idx !== -1 && tasks[idx].status === 'active') {
        tasks[idx].pinned = !tasks[idx].pinned;
        tasks[idx].updatedAt = dayjs().toISOString();
        updated = tasks[idx];
      }
    });
    return updated;
  });

  // 拖拽排序：orderedIds 为拖拽后的完整顺序（置顶任务在前）
  ipcMain.handle(IPC.TASK_REORDER, (_e, orderedIds: string[]) => {
    if (!Array.isArray(orderedIds) || orderedIds.length === 0) return [];
    const orderIndex = new Map(orderedIds.map((id, index) => [id, index]));
    const base = Date.now();
    const changes: Array<{ id: string; sortOrder: number }> = [];
    store.update(tasks => {
      tasks.forEach(task => {
        const idx = orderIndex.get(task.id);
        if (task.status !== 'active' || idx === undefined) return;
        // sortOrder 越大越靠前；新建任务仍可用当前时间排在同组最前。
        task.sortOrder = base - idx;
        changes.push({ id: task.id, sortOrder: task.sortOrder });
      });
    });
    return changes;
  });
}
