<script setup lang="ts">
import { onMounted, ref } from 'vue';
import { useTaskStore } from './stores/taskStore';
import Bubble from './components/Bubble.vue';
import TaskPanel from './components/TaskPanel.vue';

const taskStore = useTaskStore();
const isExpanded = ref(false);

const handleBubbleClick = (mouseX: number, mouseY: number) => {
  window.api.window.expand(mouseX, mouseY);
  isExpanded.value = true;
};

const handleCollapse = () => {
  window.api.window.collapse();
  isExpanded.value = false;
};

onMounted(async () => {
  await taskStore.fetchTasks();
});
</script>

<template>
  <div class="app-container">
    <TaskPanel v-if="isExpanded" @collapse="handleCollapse" />
    <Bubble v-else @expand="handleBubbleClick" />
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
</style>
