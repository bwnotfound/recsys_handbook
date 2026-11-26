<script setup lang="ts">
/** 附录：把各章时间线上的工作按机构重新排列，随章节自动更新 */
import { computed } from 'vue'
import { withBase } from 'vitepress'
import { data } from '../milestones.data'

interface Work {
  year: number
  name: string
  summary: string
  link?: string
  chapters: { title: string; url: string }[]
}

const groups = computed(() => {
  const byOrg = new Map<string, Map<string, Work>>()
  // 概览章节的条目排在后面，优先采用模块章节里更具体的一句话说明
  const rows = [...data].sort((a, b) => Number(a.module.startsWith('全局')) - Number(b.module.startsWith('全局')))
  for (const m of rows) {
    // 去掉括号里的补充说明；Facebook 时期的工作并入 Meta
    const org = (m.org ?? '').replace(/（.*?）/g, '').trim().replace(/^Facebook$/, 'Meta')
    if (!org) continue
    if (!byOrg.has(org)) byOrg.set(org, new Map())
    const works = byOrg.get(org)!
    const key = m.link ?? m.name
    if (!works.has(key)) works.set(key, { year: m.year, name: m.name, summary: m.summary, link: m.link, chapters: [] })
    const w = works.get(key)!
    if (!w.chapters.some((c) => c.url === m.url)) w.chapters.push({ title: m.chapter, url: m.url })
  }
  const all = [...byOrg.entries()].map(([org, works]) => ({
    org,
    works: [...works.values()].sort((a, b) => a.year - b.year),
  }))
  const major = all.filter((g) => g.works.length >= 2).sort((a, b) => b.works.length - a.works.length)
  const minor = all.filter((g) => g.works.length < 2).sort((a, b) => a.works[0].year - b.works[0].year)
  return { major, minor }
})
</script>

<template>
  <div class="ci">
    <p class="ci-note">条目取自各章的时间线。每家机构只列出进入时间线的工作，不代表它的全部工作。</p>
    <section v-for="g in groups.major" :key="g.org">
      <h2 :id="g.org">{{ g.org }}</h2>
      <div v-for="w in g.works" :key="w.name" class="ci-work">
        <span class="ci-year">{{ w.year }}</span>
        <div>
          <a v-if="w.link" class="ci-name" :href="w.link" target="_blank" rel="noreferrer">{{ w.name }}</a>
          <span v-else class="ci-name">{{ w.name }}</span>
          <span class="ci-summary">{{ w.summary }}</span>
          <span class="ci-chapters">
            见
            <template v-for="(c, i) in w.chapters" :key="c.url">
              <a :href="withBase(c.url)">{{ c.title }}</a><span v-if="i < w.chapters.length - 1">、</span>
            </template>
          </span>
        </div>
      </div>
    </section>
    <section v-if="groups.minor.length">
      <h2 id="其他">其他机构与个人</h2>
      <div v-for="g in groups.minor" :key="g.org" class="ci-work">
        <span class="ci-year">{{ g.works[0].year }}</span>
        <div>
          <a v-if="g.works[0].link" class="ci-name" :href="g.works[0].link" target="_blank" rel="noreferrer">{{ g.works[0].name }}</a>
          <span v-else class="ci-name">{{ g.works[0].name }}</span>
          <span class="ci-org">{{ g.org }}</span>
          <span class="ci-summary">{{ g.works[0].summary }}</span>
        </div>
      </div>
    </section>
  </div>
</template>

<style scoped>
.ci-note {
  color: var(--vp-c-text-2);
}
.ci-work {
  display: grid;
  grid-template-columns: 48px 1fr;
  gap: 12px;
  padding: 8px 0;
  border-bottom: 1px solid var(--vp-c-divider);
  font-size: 14px;
  line-height: 1.7;
}
.ci-year {
  font-variant-numeric: tabular-nums;
  color: var(--vp-c-text-2);
}
.ci-name {
  margin-right: 8px;
  font-weight: 600;
  color: var(--vp-c-text-1);
  text-decoration: none;
}
a.ci-name:hover {
  color: var(--vp-c-brand-1);
}
.ci-org {
  margin-right: 8px;
  font-size: 12px;
  color: var(--vp-c-text-3);
}
.ci-summary {
  color: var(--vp-c-text-2);
}
.ci-chapters {
  display: block;
  font-size: 12px;
  color: var(--vp-c-text-3);
}
.ci-chapters a {
  color: var(--vp-c-text-2);
}
</style>
