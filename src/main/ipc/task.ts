import { ipcMain } from 'electron';
import { randomUUID } from 'crypto';
import { DataStore } from '../store/dataStore';
import {
  TASK_CATEGORY_COLORS,
  Task,
  TaskCategoryColor,
  TaskInput,
  TaskStatus,
  TaskUpdate,
} from '../../shared/types';
import { IPC } from '../../shared/ipc-channels';
import dayjs from 'dayjs';

export function registerTaskIpc(store: DataStore<Task[]>) {
  migrateLegacyTasks(store);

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
}

function migrateLegacyTasks(store: DataStore<Task[]>): void {
  const current = store.getData();
  const migrated = current.map(normalizeTask);
  if (JSON.stringify(current) !== JSON.stringify(migrated)) {
    store.update(() => migrated);
  }
}

function normalizeTask(raw: unknown): Task {
  const legacy = (raw ?? {}) as Partial<Task> & { completed?: boolean };
  const status: TaskStatus = isTaskStatus(legacy.status)
    ? legacy.status
    : legacy.completed
      ? 'completed'
      : 'active';
  const createdAt = typeof legacy.createdAt === 'string' ? legacy.createdAt : dayjs().toISOString();
  const updatedAt = typeof legacy.updatedAt === 'string' ? legacy.updatedAt : createdAt;

  return {
    id: typeof legacy.id === 'string' ? legacy.id : randomUUID(),
    title: typeof legacy.title === 'string' ? legacy.title : '',
    status,
    ...(status === 'deleted' && (legacy.deletedFrom === 'active' || legacy.deletedFrom === 'completed')
      ? { deletedFrom: legacy.deletedFrom }
      : {}),
    pinned: Boolean(legacy.pinned),
    sortOrder: typeof legacy.sortOrder === 'number' ? legacy.sortOrder : Date.now(),
    dueDate: sanitizeDueDate(legacy.dueDate),
    categoryColor: sanitizeCategoryColor(legacy.categoryColor),
    createdAt,
    updatedAt,
  };
}

function isTaskStatus(value: unknown): value is TaskStatus {
  return value === 'active' || value === 'completed' || value === 'deleted';
}

function sanitizeDueDate(value: unknown): string | null {
  return typeof value === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(value) ? value : null;
}

function sanitizeCategoryColor(value: unknown): TaskCategoryColor | null {
  return TASK_CATEGORY_COLORS.includes(value as TaskCategoryColor)
    ? value as TaskCategoryColor
    : null;
}
