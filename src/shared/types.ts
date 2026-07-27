export const TASK_CATEGORY_COLORS = [
  '#FF3B30',
  '#FF9500',
  '#FFCC00',
  '#34C759',
  '#007AFF',
  '#AF52DE',
] as const;

export type TaskCategoryColor = typeof TASK_CATEGORY_COLORS[number];
export type TaskStatus = 'active' | 'completed' | 'deleted';

// 任务
export interface Task {
  id: string;
  title: string;
  status: TaskStatus;
  /** 仅在回收站中记录，以便恢复到删除前的列表。 */
  deletedFrom?: 'active' | 'completed';
  pinned: boolean;
  sortOrder: number;
  dueDate: string | null;
  categoryColor: TaskCategoryColor | null;
  createdAt: string;
  updatedAt: string;
}

export interface TaskInput {
  title: string;
  dueDate?: string | null;
  categoryColor?: TaskCategoryColor | null;
}

export interface TaskUpdate {
  title?: string;
  dueDate?: string | null;
  categoryColor?: TaskCategoryColor | null;
}
