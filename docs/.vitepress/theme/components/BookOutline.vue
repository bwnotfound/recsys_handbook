<script setup lang="ts">
/** 全书大纲页：从 outline.ts 生成，和侧边栏同源 */
import { computed } from 'vue'
import { withBase } from 'vitepress'
import { parts, chapterNo, chapterLink, noteLink, type Status } from '../../outline'
import { data as cardData, type CardRef } from '../cards.data'

/** 一章连同它的延伸专题引用到的卡片，去重后按出现顺序排列 */
function cardsOf(part: (typeof parts)[number], ch: (typeof parts)[number]['chapters'][number]): CardRef[] {
  const urls = [chapterLink(part, ch), ...(ch.notes ?? []).map((n) => noteLink(part, n))]
  const seen = new Map<string, CardRef>()
  for (const u of urls) for (const c of cardData.byPage[u] ?? []) seen.set(c.slug, c)
  return [...seen.values()]
}

const statusLabels: Record<Status, string> = { planned: '待写', draft: '初稿', done: '已定稿' }

// 版本报告的章数含导读，附录另计。
const chapters = parts.filter(p => p.dir !== 'appendix')
const appendixCount = parts.find(p => p.dir === 'appendix')?.chapters.length ?? 0
const total = computed(() => chapters.reduce((n, p) => n + p.chapters.length, 0))
const written = computed(() => chapters.reduce((n, p) => n + p.chapters.filter((c) => c.status !== 'planned').length, 0))
</script>

<template>
  <div class="bo">
    <p class="bo-progress">全书 {{ total }} 章，已写 {{ written }} 章，另有 {{ appendixCount }} 页附录。标“深”的章节写到结构细节与落地经验，其余章节讲清脉络。</p>
    <section v-for="part in parts" :key="part.dir">
      <h2 :id="part.dir">{{ part.no === null ? part.title : `${part.label} · ${part.title}` }}</h2>
      <p class="bo-intro">{{ part.intro }}</p>
      <div v-for="(ch, i) in part.chapters" :key="ch.slug" class="bo-chapter">
        <div class="bo-head">
          <span v-if="chapterNo(part, i)" class="bo-no">{{ chapterNo(part, i) }}</span>
          <a v-if="ch.status !== 'planned'" class="bo-title" :href="withBase(chapterLink(part, ch) + '.html')">{{ ch.title }}</a>
          <span v-else class="bo-title">{{ ch.title }}</span>
          <span v-if="ch.depth === 'deep'" class="bo-tag is-deep">深</span>
          <span class="bo-tag" :class="`is-${ch.status}`">{{ statusLabels[ch.status] }}</span>
        </div>
        <div class="bo-summary">{{ ch.summary }}</div>
        <div v-if="ch.notes?.length" class="bo-notes">
          延伸专题：
          <template v-for="(n, k) in ch.notes" :key="n.slug">
            <!-- 大纲页是目录，专题链接直接跳转，不在侧边面板里打开 -->
            <a :href="withBase(noteLink(part, n) + '.html')" data-open-page>{{ n.title }}</a><span v-if="k < ch.notes.length - 1">、</span>
          </template>
        </div>
        <div v-if="cardsOf(part, ch).length" class="bo-notes">
          用到的卡片：
          <template v-for="(c, k) in cardsOf(part, ch)" :key="c.slug">
            <a :href="withBase(`/cards/${c.slug}.html`)">{{ c.title }}</a><span v-if="k < cardsOf(part, ch).length - 1">、</span>
          </template>
        </div>
      </div>
    </section>
  </div>
</template>

<style scoped>
.bo-progress {
  color: var(--vp-c-text-2);
}
.bo-intro {
  margin: 8px 0 12px;
  color: var(--vp-c-text-2);
}
.bo-chapter {
  padding: 12px 0;
  border-bottom: 1px solid var(--vp-c-divider);
}
.bo-chapter:last-child {
  border-bottom: none;
}
.bo-head {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 4px 10px;
}
.bo-no {
  min-width: 34px;
  font-variant-numeric: tabular-nums;
  color: var(--vp-c-text-3);
}
.bo-title {
  font-weight: 600;
  color: var(--vp-c-text-1);
  text-decoration: none;
}
a.bo-title {
  color: var(--vp-c-brand-1);
}
a.bo-title:hover {
  text-decoration: underline;
}
.bo-summary {
  margin-top: 4px;
  font-size: 14px;
  line-height: 1.7;
  color: var(--vp-c-text-2);
}
.bo-notes {
  margin-top: 4px;
  font-size: 13px;
  line-height: 1.7;
  color: var(--vp-c-text-3);
}
.bo-notes a {
  color: var(--vp-c-text-2);
}
.bo-tag {
  padding: 0 8px;
  border-radius: 10px;
  font-size: 12px;
  line-height: 20px;
  white-space: nowrap;
  background: var(--vp-c-gray-soft);
  color: var(--vp-c-text-2);
}
.bo-tag.is-deep {
  background: var(--vp-c-brand-soft);
  color: var(--vp-c-brand-1);
}
.bo-tag.is-draft {
  background: var(--vp-c-yellow-soft);
  color: var(--vp-c-yellow-1);
}
.bo-tag.is-done {
  background: var(--vp-c-green-soft);
  color: var(--vp-c-green-1);
}
</style>
