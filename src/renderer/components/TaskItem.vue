<script setup lang="ts">
import { computed, nextTick, ref } from 'vue';
import { TASK_CATEGORY_COLORS, type Task, type TaskCategoryColor } from '@shared/types';
import { useTaskStore } from '../stores/taskStore';

const props = defineProps<{ task: Task }>();
const emit = defineEmits<{
  (event: 'request-permanent-delete', task: Task): void;
  (event: 'drag-start', task: Task, e: DragEvent): void;
  (event: 'drag-over', task: Task, e: DragEvent): void;
  (event: 'drop', task: Task, e: DragEvent): void;
  (event: 'drag-end', task: Task): void;
}>();
const taskStore = useTaskStore();
const isEditing = ref(false);
const editTitle = ref('');
const editInputRef = ref<HTMLInputElement | null>(null);
const dateInputRef = ref<HTMLInputElement | null>(null);
const showColorPicker = ref(false);

const isActive = computed(() => props.task.status === 'active');
const isCompleted = computed(() => props.task.status === 'completed');
const isDeleted = computed(() => props.task.status === 'deleted');

const handleToggle = () => taskStore.toggleTask(props.task.id);
const handleMoveToTrash = () => taskStore.moveToTrash([props.task.id]);
const handleRestore = () => isDeleted.value
  ? taskStore.restoreTasks([props.task.id])
  : taskStore.toggleTask(props.task.id);
const handlePin = () => taskStore.pinTask(props.task.id);

const handleTitleClick = () => {
  if (!isActive.value) return;
  isEditing.value = true;
  editTitle.value = props.task.title;
  nextTick(() => {
    editInputRef.value?.focus();
    editInputRef.value?.select();
  });
};

const handleSave = async () => {
  if (!isEditing.value) return;
  const title = editTitle.value.trim();
  if (title && title !== props.task.title) await taskStore.updateTask(props.task.id, { title });
  isEditing.value = false;
};

const handleKeydown = (event: KeyboardEvent) => {
  if (event.isComposing) return;
  if (event.key === 'Enter') handleSave();
  else if (event.key === 'Escape') isEditing.value = false;
};

const openDatePicker = () => {
  const input = dateInputRef.value;
  if (!input) return;
  if (typeof input.showPicker === 'function') input.showPicker();
  else input.click();
};

const updateDueDate = (event: Event) => {
  const value = (event.target as HTMLInputElement).value;
  taskStore.updateTask(props.task.id, { dueDate: value || null });
};

const updateColor = (color: TaskCategoryColor | null) => {
  taskStore.updateTask(props.task.id, { categoryColor: color });
  showColorPicker.value = false;
};

// 拖拽排序：编辑中禁止拖拽，避免与输入框文本选中冲突
const handleDragStart = (e: DragEvent) => {
  if (!isActive.value || isEditing.value) {
    e.preventDefault();
    return;
  }
  if (e.dataTransfer) {
    e.dataTransfer.effectAllowed = 'move';
    e.dataTransfer.setData('text/plain', props.task.id);
  }
  emit('drag-start', props.task, e);
};
const handleDragOver = (e: DragEvent) => {
  if (!isActive.value) return;
  e.preventDefault();
  if (e.dataTransfer) e.dataTransfer.dropEffect = 'move';
  emit('drag-over', props.task, e);
};
const handleDrop = (e: DragEvent) => {
  if (!isActive.value) return;
  e.preventDefault();
  emit('drop', props.task, e);
};
const handleDragEnd = () => emit('drag-end', props.task);
</script>

<template>
  <div
    class="task-item"
    :class="{ completed: isCompleted, deleted: isDeleted, pinned: task.pinned }"
    :draggable="isActive"
    @dragstart="handleDragStart"
    @dragover="handleDragOver"
    @drop="handleDrop"
    @dragend="handleDragEnd"
  >
    <button v-if="!isDeleted" class="checkbox" @click="handleToggle" :title="isCompleted ? '恢复到待办' : '标记完成'">
      <svg v-if="isActive" viewBox="0 0 20 20" width="18" height="18" fill="none" stroke="currentColor" stroke-width="1.5"><circle cx="10" cy="10" r="8"/></svg>
      <svg v-else viewBox="0 0 20 20" width="18" height="18" fill="currentColor"><path d="M10 2C5.58 2 2 5.58 2 10s3.58 8 8 8 8-3.58 8-8-3.58-8-8-8zm-1.5 11.5l-3-3 1.06-1.06L8.5 11.38l4.44-4.44L14 8l-5.5 5.5z"/></svg>
    </button>
    <span v-else class="deleted-marker" title="已删除">⌫</span>

    <div v-if="isActive" class="color-picker-anchor">
      <button class="color-dot picker" :class="{ empty: !task.categoryColor }" :style="task.categoryColor ? { backgroundColor: task.categoryColor } : undefined" @click="showColorPicker = !showColorPicker" title="设置任务颜色" />
      <div v-if="showColorPicker" class="color-popover">
        <button v-for="color in TASK_CATEGORY_COLORS" :key="color" class="color-option" :class="{ selected: task.categoryColor === color }" :style="{ backgroundColor: color }" @click="updateColor(color)" />
        <button class="clear-color-option" @click="updateColor(null)">清除</button>
      </div>
    </div>
    <span v-else-if="task.categoryColor" class="color-dot" :style="{ backgroundColor: task.categoryColor }" />
    <span v-else class="color-space" />

    <div v-if="isEditing" class="edit-wrapper"><input ref="editInputRef" v-model="editTitle" class="edit-input" @blur="handleSave" @keydown="handleKeydown" /></div>
    <span v-else class="task-title" :class="{ 'line-through': isCompleted }" @click="handleTitleClick">{{ task.title }}</span>

    <div v-if="isActive" class="date-editor">
      <input ref="dateInputRef" class="native-date-input" type="date" :value="task.dueDate ?? ''" @change="updateDueDate" />
      <button class="date-button" :class="{ empty: !task.dueDate }" @click="openDatePicker" :title="task.dueDate ? `截止日期：${task.dueDate}` : '添加截止日期'">
        <span v-if="task.dueDate">{{ task.dueDate.slice(5).replace('-', '/') }}</span>
        <svg v-else viewBox="0 0 20 20" width="14" height="14" fill="none" stroke="currentColor" stroke-width="1.6"><rect x="3" y="4.5" width="14" height="12" rx="2"/><path d="M6.5 2.5v4M13.5 2.5v4M3 8h14"/></svg>
      </button>
      <button v-if="task.dueDate" class="clear-date-btn" @click="taskStore.updateTask(task.id, { dueDate: null })" title="清除截止日期">×</button>
    </div>
    <span v-else-if="task.dueDate" class="date-label">{{ task.dueDate }}</span>

    <div class="task-actions">
      <template v-if="isDeleted">
        <button class="action-btn restore" @click="handleRestore" title="恢复"><svg viewBox="0 0 20 20" width="14" height="14" fill="none" stroke="currentColor" stroke-width="1.5"><path d="M4 10a6 6 0 1012 0 6 6 0 00-12 0z"/><path d="M7.5 10h5M10 7.5v5"/></svg></button>
        <button class="action-btn delete" @click="emit('request-permanent-delete', task)" title="永久删除"><svg viewBox="0 0 20 20" width="14" height="14" fill="currentColor"><path d="M5 15.83c0 .92.75 1.67 1.67 1.67h6.67c.92 0 1.67-.75 1.67-1.67V5.83H5v10zM15.83 3.33h-2.91l-.42-.42h-5l-.42.42H4.17v1.67h11.67V3.33z"/></svg></button>
      </template>
      <template v-else-if="isCompleted">
        <button class="action-btn restore" @click="handleRestore" title="恢复到待办"><svg viewBox="0 0 20 20" width="14" height="14" fill="none" stroke="currentColor" stroke-width="1.5"><path d="M4 10a6 6 0 1012 0 6 6 0 00-12 0z"/><path d="M7.5 10h5M10 7.5v5"/></svg></button>
        <button class="action-btn delete" @click="handleMoveToTrash" title="移入回收站"><svg viewBox="0 0 20 20" width="14" height="14" fill="currentColor"><path d="M5 15.83c0 .92.75 1.67 1.67 1.67h6.67c.92 0 1.67-.75 1.67-1.67V5.83H5v10zM15.83 3.33h-2.91l-.42-.42h-5l-.42.42H4.17v1.67h11.67V3.33z"/></svg></button>
      </template>
      <template v-else>
        <button class="action-btn pin" @click="handlePin" :title="task.pinned ? '取消置顶' : '置顶'"><svg viewBox="0 0 20 20" width="14" height="14" fill="currentColor" :class="{ active: task.pinned }"><path d="M13.33 10V3.33h.84V1.67H5.83v1.67h.84V10l-1.67 1.67v1.66h4.35v5h.84v-5h4.35v-1.66L13.33 10z"/></svg></button>
        <button class="action-btn delete" @click="handleMoveToTrash" title="移入回收站"><svg viewBox="0 0 20 20" width="14" height="14" fill="currentColor"><path d="M5 15.83c0 .92.75 1.67 1.67 1.67h6.67c.92 0 1.67-.75 1.67-1.67V5.83H5v10zM15.83 3.33h-2.91l-.42-.42h-5l-.42.42H4.17v1.67h11.67V3.33z"/></svg></button>
      </template>
    </div>
  </div>
</template>

<style scoped>
.task-item { display: flex; align-items: center; gap: 7px; padding: 9px 13px; transition: background .15s; user-select: none; }.task-item:hover { background: rgba(0,0,0,.035); }.task-item.completed { opacity: .58; }.task-item.deleted { opacity: .65; }.task-item.pinned { background: rgba(0,122,255,.055); }
.task-item[draggable='true'] { cursor: grab; }.task-item.is-dragging { opacity: .35; cursor: grabbing; }.task-item.drop-before { box-shadow: inset 0 2px 0 0 #007aff; }.task-item.drop-after { box-shadow: inset 0 -2px 0 0 #007aff; }
.checkbox, .action-btn, .date-button, .clear-date-btn { display: flex; align-items: center; justify-content: center; border: 0; cursor: pointer; }.checkbox { width: 22px; height: 22px; flex-shrink: 0; padding: 0; color: #007aff; background: transparent; }.completed .checkbox { color: #34c759; }.deleted-marker { width: 22px; color: #8e8e93; font-size: 16px; text-align: center; }
.color-picker-anchor { position: relative; display: flex; }.color-dot, .color-space { width: 11px; height: 11px; flex: 0 0 11px; border: 1.5px solid rgba(0,0,0,.15); border-radius: 50%; }.color-space { border-color: transparent; }.color-dot.picker { padding: 0; cursor: pointer; }.color-dot.empty { border-style: dashed; background: #fff; }.color-popover { position: absolute; z-index: 20; top: 18px; left: -3px; display: flex; gap: 5px; padding: 7px; border: 1px solid rgba(0,0,0,.1); border-radius: 9px; background: rgba(255,255,255,.98); box-shadow: 0 8px 24px rgba(0,0,0,.16); }.color-option { width: 16px; height: 16px; padding: 0; border: 2px solid transparent; border-radius: 50%; cursor: pointer; }.color-option.selected { border-color: #1d1d1f; transform: scale(1.12); }.clear-color-option { padding: 0 0 0 5px; border: 0; border-left: 1px solid rgba(0,0,0,.1); background: transparent; color: #6e6e73; font-size: 11px; cursor: pointer; }
.task-title, .edit-wrapper { flex: 1; min-width: 0; }.task-title { color: #1d1d1f; font-size: 14px; line-height: 1.4; word-break: break-word; cursor: text; }.task-title.line-through { color: #8e8e93; text-decoration: line-through; }.edit-input { width: 100%; padding: 2px 4px; border: 1px solid #007aff; border-radius: 4px; outline: 0; box-sizing: border-box; color: #1d1d1f; font-size: 14px; background: #fff; }
.date-editor { position: relative; display: flex; align-items: center; gap: 1px; }.native-date-input { position: absolute; width: 1px; height: 1px; opacity: 0; pointer-events: none; }.date-button { min-width: 23px; height: 22px; padding: 0 4px; border-radius: 6px; color: #6e6e73; background: rgba(0,0,0,.04); font-size: 10px; }.date-button.empty { opacity: 0; }.task-item:hover .date-button.empty { opacity: 1; }.clear-date-btn { width: 13px; height: 13px; padding: 0; border-radius: 50%; color: #8e8e93; background: rgba(0,0,0,.06); font-size: 12px; line-height: 1; }.date-label { color: #8e8e93; font-size: 10px; white-space: nowrap; }
.task-actions { display: flex; gap: 2px; opacity: 0; transition: opacity .15s; }.task-item:hover .task-actions { opacity: 1; }.action-btn { width: 24px; height: 24px; border-radius: 6px; color: #6e6e73; background: transparent; }.action-btn:hover { color: #1d1d1f; background: rgba(0,0,0,.06); }.action-btn.pin .active { color: #ff9500; }.action-btn.delete:hover { color: #ff3b30; }.action-btn.restore:hover { color: #007aff; }
:root.dark .task-item:hover { background: rgba(255,255,255,.05); }:root.dark .task-item.pinned { background: rgba(10,132,255,.1); }:root.dark .task-title { color: #f5f5f7; }:root.dark .task-title.line-through, :root.dark .date-label { color: #636366; }:root.dark .color-popover, :root.dark .edit-input { color: #f5f5f7; background: #2c2c2e; border-color: rgba(255,255,255,.16); }:root.dark .date-button { color: #a1a1a6; background: rgba(255,255,255,.1); }
</style>
