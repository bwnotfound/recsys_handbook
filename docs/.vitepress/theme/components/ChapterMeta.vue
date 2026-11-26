<script setup lang="ts">
/** 章节标题上方的一行信息：所属模块、深度、资料核对时间。只在 front matter 有 module 的页面显示。 */
import { useData } from 'vitepress'

const { frontmatter } = useData()
</script>

<template>
  <div v-if="frontmatter.module" class="cm">
    <span class="cm-module">{{ frontmatter.module }}</span>
    <span v-if="frontmatter.note">延伸专题</span>
    <span v-if="frontmatter.depth === 'deep'">深度章节</span>
    <span v-if="frontmatter.verified">资料核对至 {{ frontmatter.verified }}</span>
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
</style>
