<script setup lang="ts">
/**
 * 卡片底部的关系区：前身、后续、相关卡片、出现在哪些章节。
 * 全部由 cards.data.ts 根据实际链接算出，卡片正文里不用手写这些列表。
 */
import { computed } from 'vue'
import { useRoute, withBase } from 'vitepress'
import { data } from '../cards.data'

const props = defineProps<{ slug?: string }>()
const route = useRoute()

const card = computed(() => {
  const slug = props.slug ?? route.path.replace(/\.html$/, '').split('/').pop()
  return data.cards.find((c) => c.slug === slug)
})

const cardHref = (slug: string) => withBase(`/cards/${slug}.html`)
</script>

<template>
  <div v-if="card" class="cdf">
    <div v-for="row in [
      { label: '前身', items: card.prev },
      { label: '后续', items: card.next },
      { label: '相关卡片', items: card.related },
    ]" v-show="row.items.length" :key="row.label" class="cdf-row">
      <span class="cdf-label">{{ row.label }}</span>
      <span class="cdf-items">
        <a v-for="c in row.items" :key="c.slug" class="cdf-card" :href="cardHref(c.slug)">{{ c.title }}</a>
      </span>
    </div>
    <div v-if="card.usedIn.length" class="cdf-row">
      <span class="cdf-label">出现在</span>
      <span class="cdf-items">
        <a v-for="p in card.usedIn" :key="p.url" :href="withBase(p.url + '.html')">{{ p.label }}</a>
      </span>
    </div>
  </div>
</template>

<style scoped>
.cdf {
  margin-top: 32px;
  padding-top: 16px;
  border-top: 1px solid var(--vp-c-divider);
  font-size: 14px;
  line-height: 1.7;
}
.cdf-row {
  display: grid;
  grid-template-columns: 72px 1fr;
  column-gap: 12px;
  padding: 4px 0;
}
.cdf-label {
  color: var(--vp-c-text-3);
}
.cdf-items {
  display: flex;
  flex-wrap: wrap;
  gap: 2px 14px;
}
.cdf a {
  color: var(--vp-c-brand-1);
  text-decoration: none;
}
.cdf a:hover {
  text-decoration: underline;
}
.cdf-card {
  text-decoration: underline dotted !important;
  text-underline-offset: 3px;
}
</style>
