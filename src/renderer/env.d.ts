/// <reference types="vite/client" />

import type { Task, TaskInput, TaskUpdate } from '@shared/types';

declare module '*.vue' {
  import type { DefineComponent } from 'vue';
  const component: DefineComponent<{}, {}, any>;
  export default component;
}

declare global {
  interface Window {
    api: {
      task: {
        list: () => Promise<Task[]>;
        create: (input: TaskInput) => Promise<Task>;
        update: (id: string, patch: TaskUpdate) => Promise<Task | null>;
        softDelete: (ids: string[]) => Promise<boolean>;
        restore: (ids: string[]) => Promise<boolean>;
        permanentDelete: (ids: string[]) => Promise<boolean>;
        toggle: (id: string) => Promise<Task | null>;
        pin: (id: string) => Promise<Task | null>;
        reorder: (orderedIds: string[]) => Promise<Pick<Task, 'id' | 'sortOrder'>[]>;
      };
      window: {
        expand: (mouseX?: number, mouseY?: number) => void;
        collapse: () => void;
        dragMove: (deltaX: number, deltaY: number) => void;
        onExpand: (callback: (mouseX?: number, mouseY?: number) => void) => void;
        onCollapse: (callback: () => void) => void;
      };
      onThemeChange: (callback: (isDark: boolean) => void) => void;
    };
  }
}
