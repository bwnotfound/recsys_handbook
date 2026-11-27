<script setup lang="ts">
/**
 * 章节时间线。默认读取当前页 front matter 里的 milestones。
 * 用法：在 Markdown 里写 <Timeline />
 */
import { computed } from 'vue'
import { useData, withBase } from 'vitepress'
import { adoptionHints, adoptionLabels, type Adoption, type Milestone } from '../milestones'
import { data as cardData } from '../cards.data'

/** 条目的名字与某张卡片的别名相同时，给出卡片的地址 */
const cardByAlias = new Map<string, string>()
for (const c of cardData.cards) {
  for (const a of c.aliases) cardByAlias.set(a, c.url)
}
const cardUrl = (m: Milestone) => {
  const url = cardByAlias.get(m.name)
  return url ? withBase(url + '.html') : ''
}

const props = defineProps<{ items?: Milestone[] }>()
const { frontmatter } = useData()

const groups = computed(() => {
  const items: Milestone[] = props.items ?? frontmatter.value.milestones ?? []
  const byYear = new Map<number, Milestone[]>()
  for (const m of items) {
    if (!byYear.has(m.year)) byYear.set(m.year, [])
    byYear.get(m.year)!.push(m)
  }
  return [...byYear.entries()].sort((a, b) => a[0] - b[0]).map(([year, list]) => ({ year, list }))
})

const usedAdoptions = computed(() => {
  const items: Milestone[] = props.items ?? frontmatter.value.milestones ?? []
  const order: Adoption[] = ['mainstream', 'deployed', 'superseded', 'emerging']
  return order.filter((a) => items.some((m) => m.adoption === a))
})
</script>

<template>
  <div class="tl">
    <div v-for="g in groups" :key="g.year" class="tl-year">
      <div class="tl-year-label">{{ g.year }}</div>
      <div class="tl-list">
        <div v-for="m in g.list" :key="m.name" class="tl-item" :class="{ 'is-key': m.key }">
          <div class="tl-head">
            <a v-if="m.link" class="tl-name" :href="m.link" target="_blank" rel="noreferrer">{{ m.name }}</a>
            <span v-else class="tl-name">{{ m.name }}</span>
            <a v-if="cardUrl(m)" class="tl-card" :href="cardUrl(m)">卡片</a>
            <span v-if="m.org" class="tl-meta">{{ m.org }}</span>
            <span v-if="m.venue" class="tl-meta">{{ m.venue }}<span v-if="m.venueUnverified" class="tl-unverified" title="发表处没能从论文页面或 arXiv 的备注里核实到">（未核实）</span></span>
            <span v-if="m.adoption" class="tl-tag" :class="`is-${m.adoption}`">{{ adoptionLabels[m.adoption] }}</span>
          </div>
          <div class="tl-summary">{{ m.summary }}</div>
        </div>
      </div>
    </div>
    <div v-if="usedAdoptions.length" class="tl-legend">
      <span class="tl-legend-item"><span class="tl-dot is-key" />里程碑</span>
      <span v-for="a in usedAdoptions" :key="a" class="tl-legend-item" :title="adoptionHints[a]">
        <span class="tl-tag" :class="`is-${a}`">{{ adoptionLabels[a] }}</span>{{ adoptionHints[a] }}
      </span>
      <span class="tl-legend-note">落地程度是作者依据公开资料的判断。</span>
    </div>
  </div>
</template>

<style scoped>
.tl {
  margin: 24px 0;
}
.tl-year {
  display: grid;
  grid-template-columns: 56px 1fr;
  column-gap: 16px;
}
.tl-year-label {
  padding-top: 10px;
  font-size: 15px;
  font-weight: 600;
  font-variant-numeric: tabular-nums;
  color: var(--vp-c-text-2);
  text-align: right;
}
.tl-list {
  border-left: 2px solid var(--vp-c-divider);
  padding: 4px 0 12px 20px;
}
.tl-item {
  position: relative;
  padding: 8px 0;
}
.tl-item::before {
  content: '';
  position: absolute;
  left: -26px;
  top: 16px;
  width: 10px;
  height: 10px;
  border-radius: 50%;
  background: var(--vp-c-bg);
  border: 2px solid var(--vp-c-text-3);
}
.tl-item.is-key::before {
  background: var(--vp-c-brand-1);
  border-color: var(--vp-c-brand-1);
}
.tl-head {
  display: flex;
  flex-wrap: wrap;
  align-items: baseline;
  gap: 4px 10px;
  line-height: 1.5;
}
.tl-name {
  font-size: 16px;
  font-weight: 600;
  color: var(--vp-c-text-1);
  text-decoration: none;
}
a.tl-name:hover {
  color: var(--vp-c-brand-1);
}
.tl-item.is-key .tl-name {
  color: var(--vp-c-brand-1);
}
.tl-meta {
  font-size: 13px;
  color: var(--vp-c-text-2);
}
.tl-summary {
  margin-top: 2px;
  font-size: 14px;
  line-height: 1.7;
  color: var(--vp-c-text-2);
}
.tl-tag {
  display: inline-block;
  padding: 0 8px;
  border-radius: 10px;
  font-size: 12px;
  line-height: 20px;
  white-space: nowrap;
}
.tl-tag.is-mainstream {
  background: var(--vp-c-brand-soft);
  color: var(--vp-c-brand-1);
}
.tl-tag.is-deployed {
  background: var(--vp-c-green-soft);
  color: var(--vp-c-green-1);
}
.tl-tag.is-superseded {
  background: var(--vp-c-gray-soft);
  color: var(--vp-c-text-2);
}
.tl-tag.is-emerging {
  background: var(--vp-c-yellow-soft);
  color: var(--vp-c-yellow-1);
}
.tl-legend {
  display: flex;
  flex-direction: column;
  gap: 6px;
  margin: 8px 0 0 72px;
  padding-top: 12px;
  border-top: 1px dashed var(--vp-c-divider);
  font-size: 12px;
  color: var(--vp-c-text-2);
}
.tl-legend-item {
  display: flex;
  align-items: center;
  gap: 8px;
}
.tl-dot {
  width: 10px;
  height: 10px;
  border-radius: 50%;
  background: var(--vp-c-brand-1);
}
.tl-legend-note {
  color: var(--vp-c-text-3);
}
@media (max-width: 640px) {
  .tl-year {
    grid-template-columns: 44px 1fr;
    column-gap: 12px;
  }
  .tl-legend {
    margin-left: 0;
  }
}
.tl-card {
  padding: 0 6px;
  border: 1px solid var(--vp-c-brand-soft);
  border-radius: 4px;
  font-size: 12px;
  color: var(--vp-c-brand-1);
  text-decoration: none !important;
}
.tl-card:hover {
  background: var(--vp-c-brand-soft);
}
.tl-unverified {
  color: var(--vp-c-text-3);
}
</style>
