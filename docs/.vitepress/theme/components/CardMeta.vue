<script setup lang="ts">
/** 卡片标题上方的一行信息：类型、机构、年份、发表处、原文链接 */
import { computed } from 'vue'
import { useRoute } from 'vitepress'
import { data } from '../cards.data'

const props = defineProps<{ slug?: string }>()
const route = useRoute()

const card = computed(() => {
  const slug = props.slug ?? route.path.replace(/\.html$/, '').split('/').pop()
  return data.cards.find((c) => c.slug === slug)
})
</script>

<template>
  <div v-if="card" class="cdm">
    <span class="cdm-kind">{{ card.kind === 'block' ? '结构卡片' : '模型卡片' }}</span>
    <span v-if="card.org">{{ card.org }}</span>
    <span v-if="card.year">{{ card.year }}</span>
    <span v-if="card.venue">{{ card.venue }}<span v-if="card.venueUnverified" class="cdm-unverified" title="发表处没能从论文页面或 arXiv 的备注里核实到">（未核实）</span></span>
    <a v-if="card.paper" :href="card.paper" target="_blank" rel="noreferrer">原文</a>
  </div>
</template>

<style scoped>
.cdm {
  display: flex;
  flex-wrap: wrap;
  gap: 4px 16px;
  margin-bottom: 12px;
  font-size: 13px;
  color: var(--vp-c-text-2);
}
.cdm-kind {
  font-weight: 600;
  color: var(--vp-c-brand-1);
}
.cdm-unverified {
  color: var(--vp-c-text-3);
}
.cdm a {
  color: var(--vp-c-brand-1);
}
</style>
