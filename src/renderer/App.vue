<script setup lang="ts">
import { nextTick, onMounted, ref } from 'vue';
import { useTaskStore } from './stores/taskStore';
import Bubble from './components/Bubble.vue';
import TaskPanel from './components/TaskPanel.vue';

const taskStore = useTaskStore();
const isExpanded = ref(false);
const isCollapsing = ref(false);

const handleBubbleClick = async (mouseX: number, mouseY: number) => {
  // 先把透明窗口扩到最终尺寸，再在下一帧播放面板入场动画。
  // 避免原生窗口缩放、毛玻璃和完整任务列表在同一帧内反复重排。
  window.api.window.expand(mouseX, mouseY);
  await nextTick();
  requestAnimationFrame(() => {
    requestAnimationFrame(() => {
      isExpanded.value = true;
    });
  });
};

const handleCollapse = () => {
  if (isCollapsing.value) return;
  isCollapsing.value = true;
  isExpanded.value = false;
};

const handleAfterLeave = () => {
  if (!isCollapsing.value) return;
  window.api.window.collapse();
  isCollapsing.value = false;
};

onMounted(async () => {
  await taskStore.fetchTasks();
});
</script>

<template>
  <div class="app-container">
    <Transition
      name="surface"
      mode="out-in"
      @after-leave="handleAfterLeave"
    >
      <TaskPanel
        v-if="isExpanded"
        key="panel"
        @collapse="handleCollapse"
      />
      <Bubble
        v-else
        key="bubble"
        @expand="handleBubbleClick"
      />
    </Transition>
  </div>
</template>

<style scoped>
.app-container {
  width: 100%;
  height: 100%;
  display: flex;
  align-items: center;
  justify-content: center;
  background: transparent;
}

.surface-enter-active,
.surface-leave-active {
  will-change: transform, opacity;
  transform-origin: center;
  backface-visibility: hidden;
}

.surface-enter-active {
  transition:
    opacity 160ms ease-out,
    transform 220ms cubic-bezier(0.22, 1, 0.36, 1);
}

.surface-leave-active {
  transition:
    opacity 110ms ease-in,
    transform 140ms cubic-bezier(0.4, 0, 1, 1);
}

.surface-enter-from {
  opacity: 0;
  transform: translateZ(0) scale(0.94);
}

.surface-leave-to {
  opacity: 0;
  transform: translateZ(0) scale(0.97);
}

@media (prefers-reduced-motion: reduce) {
  .surface-enter-active,
  .surface-leave-active {
    transition-duration: 1ms;
  }
}
</style>
