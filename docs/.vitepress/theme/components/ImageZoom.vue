<script setup lang="ts">
/** 点击正文里的图片放大查看；再点一下或按 Esc 关闭 */
import { onMounted, onUnmounted, ref } from 'vue'

const src = ref('')

function onClick(e: MouseEvent) {
  const el = e.target as HTMLElement
  if (el.tagName === 'IMG' && el.closest('.vp-doc')) src.value = (el as HTMLImageElement).src
}

function onKey(e: KeyboardEvent) {
  if (e.key === 'Escape') src.value = ''
}

onMounted(() => {
  document.addEventListener('click', onClick)
  document.addEventListener('keydown', onKey)
})
onUnmounted(() => {
  document.removeEventListener('click', onClick)
  document.removeEventListener('keydown', onKey)
})
</script>

<template>
  <div v-if="src" class="iz" @click="src = ''">
    <img :src="src" alt="" />
  </div>
</template>

<style scoped>
.iz {
  position: fixed;
  inset: 0;
  z-index: 200;
  display: flex;
  align-items: center;
  justify-content: center;
  padding: 32px;
  background: rgba(0, 0, 0, 0.72);
  cursor: zoom-out;
}
.iz img {
  max-width: 100%;
  max-height: 100%;
  padding: 16px;
  border-radius: 8px;
  background: #fff;
}
</style>
