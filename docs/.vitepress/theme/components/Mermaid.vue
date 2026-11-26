<script setup lang="ts">
/** 渲染 ```mermaid 代码块。只在浏览器端执行，并跟随深浅色切换。 */
import { onMounted, ref, watch } from 'vue'
import { useData } from 'vitepress'

const props = defineProps<{ code: string }>()
const { isDark } = useData()
const svg = ref('')
const error = ref('')

async function render() {
  try {
    const { default: mermaid } = await import('mermaid')
    mermaid.initialize({
      startOnLoad: false,
      securityLevel: 'strict',
      theme: isDark.value ? 'dark' : 'neutral',
      fontFamily: 'inherit',
      // 中文一行能放的字比默认的换行宽度多，放宽以后节点和箭头上的说明不会被切成很多行
      flowchart: { wrappingWidth: 340, rankSpacing: 38, nodeSpacing: 40 },
    })
    const id = `mermaid-${Math.random().toString(36).slice(2)}`
    const result = await mermaid.render(id, decodeURIComponent(props.code))
    svg.value = result.svg
    error.value = ''
  } catch (e) {
    error.value = String(e)
  }
}

onMounted(render)
watch(isDark, render)
</script>

<template>
  <div class="mermaid-diagram">
    <pre v-if="error" class="mermaid-error">图表渲染失败：{{ error }}</pre>
    <div v-else v-html="svg" />
  </div>
</template>

<style>
.mermaid-diagram {
  margin: 20px 0;
  overflow-x: auto;
  text-align: center;
}
/*
 * Mermaid 在 body 下测量文字尺寸（行高 1.5、无段间距），图却显示在正文里。
 * 这里把图内段落还原成测量时的样式，否则节点里的多行文字会被裁掉。
 */
.vp-doc .mermaid-diagram p {
  margin: 0;
  line-height: 1.5;
}
.mermaid-diagram .mermaid-error {
  text-align: left;
  font-size: 13px;
  color: var(--vp-c-danger-1);
  white-space: pre-wrap;
}
</style>
