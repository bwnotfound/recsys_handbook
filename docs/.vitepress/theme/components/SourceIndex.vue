<script setup lang="ts">
/** 附录：按章节汇总各章“参考”一节里的论文和文章，随章节自动更新 */
import { computed } from 'vue'
import { withBase } from 'vitepress'
import { data } from '../references.data'
import { parts, chapterNo, chapterLink, noteLink } from '../../outline'

const chapters = computed(() => {
  const byUrl = new Map(data.map((c) => [c.url.replace(/\.html$/, ''), c]))
  const rows = []
  for (const part of parts) {
    part.chapters.forEach((ch, i) => {
      const no = chapterNo(part, i)
      const refs = byUrl.get(chapterLink(part, ch))
      if (refs) rows.push({ no, slug: `${part.dir}-${ch.slug}`, ...refs })
      for (const note of ch.notes ?? []) {
        const entry = byUrl.get(noteLink(part, note))
        if (entry) rows.push({ no: no + ' 延伸 ·', slug: `${part.dir}-notes-${note.slug}`, ...entry })
      }
    })
  }
  return rows
})

const total = computed(() => chapters.value.reduce((n, c) => n + c.items.length, 0))
</script>

<template>
  <div class="si">
    <p class="si-note">共 {{ total }} 条，取自正文和延伸专题末尾的“参考”一节。同一篇论文在多处引用时会重复列出。</p>
    <section v-for="c in chapters" :key="c.url">
      <h2 :id="c.slug">
        <a :href="withBase(c.url)">{{ c.no }} {{ c.title }}</a>
      </h2>
      <ul>
        <li v-for="(item, i) in c.items" :key="i">
          <span v-if="item.category === '文章'" class="si-tag">文章</span>
          <template v-for="(s, j) in item.segments" :key="j">
            <a v-if="s.url" :href="s.url" target="_blank" rel="noreferrer">{{ s.text }}</a>
            <span v-else>{{ s.text }}</span>
          </template>
        </li>
      </ul>
    </section>
  </div>
</template>

<style scoped>
.si-note {
  color: var(--vp-c-text-2);
}
.si h2 a {
  color: inherit;
  text-decoration: none;
}
.si h2 a:hover {
  color: var(--vp-c-brand-1);
}
.si li {
  font-size: 14px;
  line-height: 1.7;
}
.si-tag {
  margin-right: 6px;
  padding: 0 6px;
  border-radius: 8px;
  font-size: 12px;
  background: var(--vp-c-green-soft);
  color: var(--vp-c-green-1);
}
</style>
