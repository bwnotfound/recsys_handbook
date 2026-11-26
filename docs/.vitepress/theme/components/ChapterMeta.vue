<script setup lang="ts">
/** 章节标题上方的一行信息：所属模块、深度、资料核对时间。只在 front matter 有 module 的页面显示。 */
import { computed, onMounted, ref } from 'vue'
import { useData } from 'vitepress'

const { frontmatter } = useData()

/** 核对时间超过多少个月算过期 */
const STALE_AFTER_MONTHS = 12

// 当前时间只在浏览器端取，服务端渲染时不判断过期，避免两边输出不一致
const now = ref<Date | null>(null)
onMounted(() => {
  now.value = new Date()
})

const stale = computed(() => {
  const verified = frontmatter.value.verified
  if (!now.value || typeof verified !== 'string') return false
  const [year, month] = verified.split('-').map(Number)
  if (!year || !month) return false
  const months = (now.value.getFullYear() - year) * 12 + (now.value.getMonth() + 1 - month)
  return months > STALE_AFTER_MONTHS
})
</script>

<template>
  <div v-if="frontmatter.module" class="cm">
    <span class="cm-module">{{ frontmatter.module }}</span>
    <span v-if="frontmatter.note">延伸专题</span>
    <span v-if="frontmatter.depth === 'deep'">深度章节</span>
    <span v-if="frontmatter.verified" :class="{ 'cm-stale': stale }">
      资料核对至 {{ frontmatter.verified }}<template v-if="stale">，已超过一年，内容可能过时</template>
    </span>
  </div>
</template>

<style scoped>
.cm {
  display: flex;
  flex-wrap: wrap;
  gap: 4px 16px;
  margin-bottom: 12px;
  font-size: 13px;
  color: var(--vp-c-text-2);
}
.cm-module {
  font-weight: 600;
  color: var(--vp-c-brand-1);
}
.cm-stale {
  color: var(--vp-c-warning-1);
}
</style>
