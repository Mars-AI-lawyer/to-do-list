<script setup lang="ts">
import { computed, nextTick, onMounted, onUnmounted, ref } from 'vue';
import { storeToRefs } from 'pinia';
import { TASK_CATEGORY_COLORS, type Task } from '@shared/types';
import { useTaskStore } from '../stores/taskStore';
import TaskItem from './TaskItem.vue';

const emit = defineEmits<{ (e: 'collapse'): void }>();
const taskStore = useTaskStore();
const { newTitle, newDueDate, newCategoryColor } = storeToRefs(taskStore);
const inputRef = ref<HTMLInputElement | null>(null);
const newDateInputRef = ref<HTMLInputElement | null>(null);
const showNewColorPicker = ref(false);
const openSection = ref<'completed' | 'deleted' | null>(null);
const pendingPermanentDelete = ref<{
  ids: string[];
  heading: string;
  message: string;
} | null>(null);
let collapseTimer: ReturnType<typeof setTimeout> | null = null;

// 拖拽排序状态
const draggingId = ref<string | null>(null);
const dropIndicator = ref<{ id: string; position: 'before' | 'after' } | null>(null);

const activeTasks = computed(() => taskStore.tasks
  .filter(task => task.status === 'active')
  .sort((a, b) => a.pinned !== b.pinned ? (a.pinned ? -1 : 1) : b.sortOrder - a.sortOrder));
// 徽标只需要数量，打开分区时再对该分区排序。
const completedTasks = computed(() => taskStore.tasks.filter(task => task.status === 'completed'));
const deletedTasks = computed(() => taskStore.tasks.filter(task => task.status === 'deleted'));
const sectionTasks = computed(() => {
  if (!openSection.value) return [];
  const tasks = openSection.value === 'completed' ? completedTasks.value : deletedTasks.value;
  return tasks.slice().sort((a, b) => Date.parse(b.updatedAt) - Date.parse(a.updatedAt));
});

const handleKeydown = (event: KeyboardEvent) => {
  if (event.isComposing) return;
  if (event.key === 'Enter') {
    event.preventDefault();
    showNewColorPicker.value = false;
    taskStore.submitDraft();
  } else if (event.key === 'Escape') {
    emit('collapse');
  }
};

const openDatePicker = () => {
  const input = newDateInputRef.value;
  if (!input) return;
  if (typeof input.showPicker === 'function') input.showPicker();
  else input.click();
};

const listRef = ref<HTMLElement | null>(null);
const sectionRef = ref<HTMLElement | null>(null);
let activeScrollTop = 0;

const toggleSection = async (section: 'completed' | 'deleted') => {
  if (!openSection.value) activeScrollTop = listRef.value?.scrollTop ?? 0;
  openSection.value = openSection.value === section ? null : section;
  await nextTick();
  if (openSection.value) {
    sectionRef.value?.scrollIntoView({ block: 'start' });
  } else if (listRef.value) {
    listRef.value.scrollTop = activeScrollTop;
  }
};

const handleDragStart = (task: Task) => {
  draggingId.value = task.id;
  clearCollapseTimer();
};

const handleDragOver = (task: Task, event: DragEvent) => {
  const source = activeTasks.value.find(item => item.id === draggingId.value);
  if (!source || source.id === task.id || source.pinned !== task.pinned) {
    dropIndicator.value = null;
    if (event.dataTransfer) event.dataTransfer.dropEffect = 'none';
    return;
  }
  const rect = (event.currentTarget as HTMLElement).getBoundingClientRect();
  const position = event.clientY < rect.top + rect.height / 2 ? 'before' : 'after';
  if (dropIndicator.value?.id !== task.id || dropIndicator.value.position !== position) {
    dropIndicator.value = { id: task.id, position };
  }
};

const handleDrop = (task: Task) => {
  if (!draggingId.value || dropIndicator.value?.id !== task.id) {
    resetDragState();
    return;
  }
  const order = activeTasks.value.map(t => t.id);
  const fromIndex = order.indexOf(draggingId.value);
  if (fromIndex === -1) {
    resetDragState();
    return;
  }
  order.splice(fromIndex, 1);
  let toIndex = order.indexOf(task.id);
  if (toIndex === -1) {
    resetDragState();
    return;
  }
  if (dropIndicator.value.position === 'after') toIndex += 1;
  order.splice(toIndex, 0, draggingId.value);
  if (fromIndex !== toIndex) taskStore.reorderTasks(order);
  resetDragState();
};

const resetDragState = () => {
  draggingId.value = null;
  dropIndicator.value = null;
};

const isDropTarget = (task: Task, position: 'before' | 'after') =>
  !!draggingId.value
  && draggingId.value !== task.id
  && dropIndicator.value?.id === task.id
  && dropIndicator.value.position === position;

const startCollapseTimer = () => {
  // 二次确认框是面板内的模态交互，未处理前不应因鼠标移出而自动收起。
  // 拖拽中同样不应触发收起。
  if (pendingPermanentDelete.value || draggingId.value) return;
  clearCollapseTimer();
  collapseTimer = setTimeout(() => {
    if (!document.activeElement?.matches('.edit-input')) emit('collapse');
  }, 3000);
};

const clearCollapseTimer = () => {
  if (collapseTimer) {
    clearTimeout(collapseTimer);
    collapseTimer = null;
  }
};

const handleClickOutside = (event: MouseEvent) => {
  if (pendingPermanentDelete.value) return;
  const target = event.target as HTMLElement;
  if (!target.closest('.task-panel')) emit('collapse');
};

const requestPermanentDelete = (task: Task) => {
  clearCollapseTimer();
  pendingPermanentDelete.value = {
    ids: [task.id],
    heading: '永久删除任务？',
    message: `"${task.title}"将无法恢复。`,
  };
};

const requestBulkDelete = (section: 'completed' | 'deleted') => {
  const tasks = section === 'completed' ? completedTasks.value : deletedTasks.value;
  if (!tasks.length) return;
  clearCollapseTimer();
  const sectionName = section === 'completed' ? '已完成' : '回收站';
  pendingPermanentDelete.value = {
    ids: tasks.map(task => task.id),
    heading: `永久删除全部${sectionName}任务？`,
    message: `共 ${tasks.length} 项任务将被永久删除，此操作无法撤销。`,
  };
};

const confirmPermanentDelete = async () => {
  if (!pendingPermanentDelete.value) return;
  await taskStore.permanentlyDeleteTasks(pendingPermanentDelete.value.ids);
  pendingPermanentDelete.value = null;
};

onMounted(() => {
  document.addEventListener('mousedown', handleClickOutside);
  inputRef.value?.focus();
});

onUnmounted(() => {
  clearCollapseTimer();
  document.removeEventListener('mousedown', handleClickOutside);
});
</script>

<template>
  <div class="task-panel" @pointerenter="clearCollapseTimer" @pointerleave="startCollapseTimer">
    <div class="drag-bar" />

    <div class="panel-header">
      <h2 class="panel-title">待办事项</h2>
      <div class="header-right">
        <button class="header-tool" :class="{ active: openSection === 'completed' }" @click="toggleSection('completed')" title="已完成">
          <svg viewBox="0 0 20 20" width="14" height="14" fill="none" stroke="currentColor" stroke-width="1.5"><path d="M2 5h16M4 5v10a2 2 0 002 2h8a2 2 0 002-2V5M8 5V3a1 1 0 011-1h2a1 1 0 011 1v2"/></svg>
          <span v-if="completedTasks.length" class="header-badge">{{ completedTasks.length }}</span>
        </button>
        <button class="header-tool" :class="{ active: openSection === 'deleted' }" @click="toggleSection('deleted')" title="回收站">
          <svg viewBox="0 0 20 20" width="14" height="14" fill="currentColor"><path d="M5 15.83c0 .92.75 1.67 1.67 1.67h6.67c.92 0 1.67-.75 1.67-1.67V5.83H5v10zM15.83 3.33h-2.91l-.42-.42h-5l-.42.42H4.17v1.67h11.67V3.33z"/></svg>
          <span v-if="deletedTasks.length" class="header-badge">{{ deletedTasks.length }}</span>
        </button>
        <span v-if="activeTasks.length" class="task-count">{{ activeTasks.length }}</span>
        <button class="close-btn" @click="emit('collapse')" title="收起">
          <svg viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round"><path d="M18 6L6 18M6 6l12 12"/></svg>
        </button>
      </div>
    </div>

    <div class="input-area">
      <div class="input-wrapper">
        <svg class="input-icon" viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><path d="M12 5v14M5 12h14"/></svg>
        <input ref="inputRef" v-model="newTitle" class="task-input" placeholder="添加新任务..." @keydown="handleKeydown" />
        <div class="new-meta-actions">
          <input ref="newDateInputRef" v-model="newDueDate" class="native-date-input" type="date" aria-label="截止日期" />
          <button class="meta-icon-btn" :class="{ selected: newDueDate }" @click="openDatePicker" :title="newDueDate ? `截止日期：${newDueDate}` : '添加截止日期'">
            <svg viewBox="0 0 20 20" width="15" height="15" fill="none" stroke="currentColor" stroke-width="1.6"><rect x="3" y="4.5" width="14" height="12" rx="2"/><path d="M6.5 2.5v4M13.5 2.5v4M3 8h14"/></svg>
          </button>
          <button v-if="newDueDate" class="clear-meta-btn" @click="newDueDate = null" title="清除截止日期">×</button>
          <div class="color-picker-anchor">
            <button class="color-dot picker" :class="{ empty: !newCategoryColor }" :style="newCategoryColor ? { backgroundColor: newCategoryColor } : undefined" @click="showNewColorPicker = !showNewColorPicker" title="选择任务颜色" />
            <div v-if="showNewColorPicker" class="color-popover new-color-popover">
              <button v-for="color in TASK_CATEGORY_COLORS" :key="color" class="color-option" :class="{ selected: newCategoryColor === color }" :style="{ backgroundColor: color }" @click="newCategoryColor = color; showNewColorPicker = false" />
              <button class="clear-color-option" @click="newCategoryColor = null; showNewColorPicker = false">清除</button>
            </div>
          </div>
        </div>
      </div>
      <div v-if="newDueDate" class="selected-date-row">截止 {{ newDueDate }}</div>
    </div>

    <div ref="listRef" class="task-list">
      <div v-if="activeTasks.length === 0 && openSection === null" class="empty-state"><p>暂无待办事项</p></div>
      <TaskItem
        v-for="task in activeTasks"
        :key="task.id"
        :task="task"
        :class="{ 'is-dragging': draggingId === task.id, 'drop-before': isDropTarget(task, 'before'), 'drop-after': isDropTarget(task, 'after') }"
        @request-permanent-delete="requestPermanentDelete"
        @drag-start="handleDragStart"
        @drag-over="handleDragOver"
        @drop="handleDrop"
        @drag-end="resetDragState"
      />

      <section v-if="openSection === 'completed'" ref="sectionRef" class="secondary-section">
        <div class="section-toolbar">
          <div class="section-divider"><span>已完成</span></div>
          <button v-if="completedTasks.length" class="bulk-delete-btn" @mousedown.prevent="requestBulkDelete('completed')">全部永久删除</button>
        </div>
        <p v-if="!completedTasks.length" class="section-empty">暂无已完成任务</p>
        <TaskItem v-for="task in sectionTasks" :key="task.id" :task="task" @request-permanent-delete="requestPermanentDelete" />
      </section>
      <section v-if="openSection === 'deleted'" ref="sectionRef" class="secondary-section">
        <div class="section-toolbar">
          <div class="section-divider"><span>回收站</span></div>
          <button v-if="deletedTasks.length" class="bulk-delete-btn" @mousedown.prevent="requestBulkDelete('deleted')">清空回收站</button>
        </div>
        <p v-if="!deletedTasks.length" class="section-empty">回收站为空</p>
        <TaskItem v-for="task in sectionTasks" :key="task.id" :task="task" @request-permanent-delete="requestPermanentDelete" />
      </section>
    </div>

    <Teleport to="body">
      <div v-if="pendingPermanentDelete" class="confirm-backdrop" @pointerenter="clearCollapseTimer" @mousedown.stop>
        <div class="confirm-dialog" role="dialog" aria-modal="true" aria-label="永久删除确认">
          <h3>{{ pendingPermanentDelete.heading }}</h3>
          <p>{{ pendingPermanentDelete.message }}</p>
          <div class="confirm-actions"><button @click="pendingPermanentDelete = null">取消</button><button class="danger-btn" @click="confirmPermanentDelete">永久删除</button></div>
        </div>
      </div>
    </Teleport>
  </div>
</template>

<style scoped>
@media (prefers-reduced-motion: no-preference) {
  .task-panel { animation: panel-enter 90ms ease-out; }
}
@keyframes panel-enter {
  from { opacity: .85; transform: scale(.985); }
  to { opacity: 1; transform: scale(1); }
}

.task-panel { width: 100%; height: 100%; display: flex; flex-direction: column; position: relative; transform: translateZ(0); backdrop-filter: blur(40px) saturate(200%); -webkit-backdrop-filter: blur(40px) saturate(200%); background: rgba(250, 250, 252, .9); border: 1px solid rgba(255, 255, 255, .6); border-radius: 14px; box-shadow: 0 20px 60px rgba(0,0,0,.2), 0 8px 20px rgba(0,0,0,.1), inset 0 1px 0 rgba(255,255,255,.8); overflow: hidden; }
.drag-bar { height: 6px; flex-shrink: 0; -webkit-app-region: drag; cursor: move; }
.panel-header { display: flex; align-items: center; justify-content: space-between; padding: 8px 16px; -webkit-app-region: drag; }
.panel-title { margin: 0; font-size: 15px; font-weight: 600; color: #1d1d1f; -webkit-app-region: no-drag; }
.header-right, .new-meta-actions { display: flex; align-items: center; gap: 6px; -webkit-app-region: no-drag; }
.header-tool, .close-btn, .meta-icon-btn, .clear-meta-btn { display: flex; align-items: center; justify-content: center; border: 0; color: #6e6e73; background: rgba(0,0,0,.05); cursor: pointer; }
.header-tool { min-width: 24px; height: 24px; padding: 0 5px; border-radius: 7px; gap: 3px; }
.header-tool.active, .meta-icon-btn.selected { color: #007aff; background: rgba(0,122,255,.11); }
.header-badge, .task-count { min-width: 16px; padding: 0 5px; border-radius: 8px; color: #fff; background: #8e8e93; font-size: 10px; font-weight: 600; text-align: center; }
.task-count { background: #007aff; font-size: 11px; }
.close-btn { width: 24px; height: 24px; border-radius: 50%; }
.input-area { padding: 4px 12px 8px; }
.input-wrapper { display: flex; align-items: center; gap: 8px; padding: 0 8px 0 10px; min-height: 36px; border: 1px solid rgba(0,0,0,.1); border-radius: 10px; background: rgba(255,255,255,.72); }
.input-wrapper:focus-within { border-color: #007aff; box-shadow: 0 0 0 3px rgba(0,122,255,.12); }
.input-icon { flex-shrink: 0; color: #aeaeb2; }
.task-input { flex: 1; min-width: 0; padding: 9px 0; border: 0; outline: 0; background: transparent; color: #1d1d1f; font-size: 13px; }
.native-date-input { position: absolute; width: 1px; height: 1px; opacity: 0; pointer-events: none; }
.meta-icon-btn { width: 24px; height: 24px; border-radius: 6px; }
.clear-meta-btn { width: 16px; height: 16px; border-radius: 50%; font-size: 14px; line-height: 1; }
.selected-date-row { margin: 4px 0 0 28px; color: #6e6e73; font-size: 10px; }
.color-picker-anchor { position: relative; display: flex; }
.color-dot { width: 12px; height: 12px; flex: 0 0 12px; border-radius: 50%; border: 1.5px solid rgba(0,0,0,.15); background: #fff; }
.color-dot.picker { cursor: pointer; }
.color-dot.empty { border-style: dashed; }
.color-popover { position: absolute; z-index: 20; top: 24px; right: 0; display: flex; align-items: center; gap: 5px; padding: 7px; border: 1px solid rgba(0,0,0,.1); border-radius: 9px; background: rgba(255,255,255,.98); box-shadow: 0 8px 24px rgba(0,0,0,.16); }
.new-color-popover { right: -2px; }
.color-option { width: 16px; height: 16px; padding: 0; border: 2px solid transparent; border-radius: 50%; cursor: pointer; }
.color-option.selected { border-color: #1d1d1f; transform: scale(1.12); }
.clear-color-option { border: 0; border-left: 1px solid rgba(0,0,0,.1); background: transparent; color: #6e6e73; font-size: 11px; cursor: pointer; }
.task-list { flex: 1; overflow-y: auto; padding: 2px 0 8px; -webkit-app-region: no-drag; }
.empty-state, .section-empty { padding: 26px 16px; margin: 0; color: #aeaeb2; font-size: 13px; text-align: center; }
.secondary-section { margin-top: 4px; border-top: 1px solid rgba(0,0,0,.06); }
.section-toolbar { display: flex; align-items: center; gap: 8px; padding-right: 12px; }
.section-divider { display: flex; align-items: center; gap: 8px; padding: 8px 16px; color: #8e8e93; font-size: 11px; font-weight: 600; }
.section-divider::before, .section-divider::after { content: ''; height: 1px; flex: 1; background: rgba(0,0,0,.08); }
.section-toolbar .section-divider { flex: 1; padding-right: 0; }
.section-toolbar .section-divider::after { display: none; }
.bulk-delete-btn { flex-shrink: 0; padding: 3px 6px; border: 0; border-radius: 6px; color: #ff3b30; background: rgba(255,59,48,.08); font-size: 10px; cursor: pointer; transition: background .15s ease; }
.bulk-delete-btn:hover { background: rgba(255,59,48,.16); }
.confirm-backdrop { position: fixed; inset: 0; z-index: 9999; display: flex; align-items: center; justify-content: center; padding: 20px; background: rgba(24,24,27,.22); }
.confirm-dialog { width: 238px; padding: 18px; border-radius: 13px; background: #fff; box-shadow: 0 16px 42px rgba(0,0,0,.25); }
.confirm-dialog h3 { margin: 0 0 8px; color: #1d1d1f; font-size: 15px; }.confirm-dialog p { margin: 0; color: #6e6e73; font-size: 12px; line-height: 1.5; word-break: break-word; }
.confirm-actions { display: flex; justify-content: flex-end; gap: 8px; margin-top: 16px; }.confirm-actions button { padding: 6px 10px; border: 0; border-radius: 7px; background: #f2f2f7; color: #1d1d1f; cursor: pointer; font-size: 12px; }.confirm-actions .danger-btn { color: #fff; background: #ff3b30; }
:root.dark .task-panel { background: rgba(30,30,32,.9); border-color: rgba(255,255,255,.12); }.dark .panel-title, :root.dark .task-input { color: #f5f5f7; }.dark .input-wrapper, :root.dark .confirm-dialog, :root.dark .color-popover { background: #2c2c2e; border-color: rgba(255,255,255,.16); }.dark .header-tool, :root.dark .close-btn, :root.dark .meta-icon-btn, :root.dark .clear-meta-btn { color: #a1a1a6; background: rgba(255,255,255,.1); }.dark .confirm-dialog h3 { color: #f5f5f7; }
</style>
