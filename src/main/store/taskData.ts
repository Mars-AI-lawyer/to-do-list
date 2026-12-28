import { randomUUID } from 'node:crypto';
import dayjs from 'dayjs';
import { TASK_CATEGORY_COLORS, Task, TaskCategoryColor, TaskStatus } from '../../shared/types';

// 只在内存中兼容旧格式，启动和退出本身不改写任务。
export function decodeTasks(value: unknown): Task[] {
  if (!Array.isArray(value)) throw new Error('任务列表格式错误');
  const ids = new Set<string>();
  return value.map(raw => {
    if (!raw || typeof raw.title !== 'string' ||
        (raw.status !== undefined && !isTaskStatus(raw.status)) ||
        (raw.status === undefined && typeof raw.completed !== 'boolean') ||
        (raw.id !== undefined && (typeof raw.id !== 'string' || !raw.id || ids.has(raw.id)))) {
      throw new Error('任务内容异常');
    }
    const task = normalizeTask(raw);
    ids.add(task.id);
    return task;
  });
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
    ...legacy,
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

export function sanitizeDueDate(value: unknown): string | null {
  return typeof value === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(value) ? value : null;
}

export function sanitizeCategoryColor(value: unknown): TaskCategoryColor | null {
  return TASK_CATEGORY_COLORS.includes(value as TaskCategoryColor)
    ? value as TaskCategoryColor
    : null;
}
