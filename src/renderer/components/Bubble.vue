<script setup lang="ts">
import { ref } from 'vue';

const emit = defineEmits<{
  (e: 'expand', mouseX: number, mouseY: number): void;
}>();

const isDragging = ref(false);
const dragStartX = ref(0);
const dragStartY = ref(0);
const lastMouseX = ref(0);
const lastMouseY = ref(0);

const DRAG_THRESHOLD = 3; // 像素阈值，超过视为拖拽

const handleMouseDown = (e: MouseEvent) => {
  isDragging.value = false;
  dragStartX.value = e.screenX;
  dragStartY.value = e.screenY;
  lastMouseX.value = e.screenX;
  lastMouseY.value = e.screenY;

  window.addEventListener('mousemove', handleMouseMove);
  window.addEventListener('mouseup', handleMouseUp);
};

const handleMouseMove = (e: MouseEvent) => {
  const deltaX = e.screenX - lastMouseX.value;
  const deltaY = e.screenY - lastMouseY.value;

  // 一旦移动超过阈值，标记为拖拽状态
  if (!isDragging.value) {
    const totalDeltaX = Math.abs(e.screenX - dragStartX.value);
    const totalDeltaY = Math.abs(e.screenY - dragStartY.value);
    if (totalDeltaX > DRAG_THRESHOLD || totalDeltaY > DRAG_THRESHOLD) {
      isDragging.value = true;
    }
  }

  if (isDragging.value) {
    window.api.window.dragMove(deltaX, deltaY);
    lastMouseX.value = e.screenX;
    lastMouseY.value = e.screenY;
  }
};

const handleMouseUp = (e: MouseEvent) => {
  window.removeEventListener('mousemove', handleMouseMove);
  window.removeEventListener('mouseup', handleMouseUp);

  // 如果没有进入拖拽状态，视为点击
  if (!isDragging.value) {
    emit('expand', e.screenX, e.screenY);
  }

  isDragging.value = false;
};
</script>

<template>
  <div class="bubble-wrapper">
    <div
      class="bubble"
      @mousedown.prevent="handleMouseDown"
      title="按住拖拽移动，点击展开任务列表"
    >
      <img
        class="bubble-icon"
        src="/bubble-icon.png"
        alt="TodoList"
        draggable="false"
      />
    </div>
  </div>
</template>

<style scoped>
.bubble-wrapper {
  position: relative;
  width: 44px;
  height: 44px;
  transform: translateZ(0);
}

.bubble {
  position: absolute;
  inset: 0;
  border-radius: 50%;
  display: flex;
  align-items: center;
  justify-content: center;
  cursor: pointer;
  background: transparent;

  transition: transform 0.2s cubic-bezier(0.34, 1.56, 0.64, 1);
  user-select: none;
  -webkit-app-region: no-drag;
}

.bubble-icon {
  width: 40px;
  height: 40px;
  object-fit: contain;
  pointer-events: none;
  filter:
    drop-shadow(0 3px 3px rgba(73, 31, 8, 0.32))
    drop-shadow(0 1px 1px rgba(255, 255, 255, 0.35));
}

.bubble:hover {
  transform: scale(1.1);
}

.bubble:active {
  transform: scale(0.95);
  transition: transform 0.08s ease;
}
</style>
