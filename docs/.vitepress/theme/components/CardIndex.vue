<script setup lang="ts">
/** 卡片索引页：按分组列出全部卡片。点击卡片在侧边面板里打开。 */
import { computed } from 'vue'
import { withBase } from 'vitepress'
import { data, type Card } from '../cards.data'

/** 分组的显示顺序；没列出的分组排在后面 */
const ORDER = ['行为序列', '特征交叉', '主干与规模', '多任务', '转化预估', '多场景', '校准与损失', '特征与训练', '经典基线', '上下游', '偏差与探索', '本地生活', '生成式推荐', 'LLM 与推荐', '通用结构']

const groups = computed(() => {
  const map = new Map<string, Card[]>()
  for (const c of data.cards) {
    if (!map.has(c.group)) map.set(c.group, [])
    map.get(c.group)!.push(c)
  }
  const rank = (g: string) => (ORDER.includes(g) ? ORDER.indexOf(g) : ORDER.length)
  return [...map.entries()].sort((a, b) => rank(a[0]) - rank(b[0])).map(([name, cards]) => ({ name, cards }))
})
</script>

<template>
  <div class="cdi">
    <p class="cdi-count">共 {{ data.cards.length }} 张。</p>
    <section v-for="g in groups" :key="g.name">
      <h2 :id="g.name">{{ g.name }}</h2>
      <div v-for="c in g.cards" :key="c.slug" class="cdi-item">
        <div class="cdi-head">
          <a class="cdi-title" :href="withBase(c.url + '.html')">{{ c.title }}</a>
          <span v-if="c.org" class="cdi-meta">{{ c.org }}</span>
          <span v-if="c.year" class="cdi-meta">{{ c.year }}</span>
          <span v-if="c.kind === 'block'" class="cdi-tag">结构</span>
          <span class="cdi-meta cdi-used">{{ c.usedIn.length }} 处引用</span>
        </div>
        <div class="cdi-summary">{{ c.summary }}</div>
      </div>
    </section>
  </div>
</template>

<style scoped>
.cdi-count {
  color: var(--vp-c-text-2);
}
.cdi-item {
  padding: 10px 0;
  border-bottom: 1px solid var(--vp-c-divider);
}
.cdi-item:last-child {
  border-bottom: none;
}
.cdi-head {
  display: flex;
  flex-wrap: wrap;
  align-items: baseline;
  gap: 2px 12px;
}
.cdi-title {
  font-weight: 600;
}
.cdi-meta {
  font-size: 13px;
  color: var(--vp-c-text-2);
}
.cdi-used {
  margin-left: auto;
  color: var(--vp-c-text-3);
}
.cdi-tag {
  padding: 0 6px;
  border-radius: 4px;
  font-size: 12px;
  color: var(--vp-c-text-2);
  background: var(--vp-c-default-soft);
}
.cdi-summary {
  margin-top: 2px;
  font-size: 14px;
  color: var(--vp-c-text-2);
}
</style>
