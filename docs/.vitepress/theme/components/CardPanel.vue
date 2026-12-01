<script setup lang="ts">
/**
 * 侧边面板：在不离开当前页面的前提下查看卡片和延伸专题。
 *
 * 正文里指向卡片或延伸专题的链接，点击后在右侧面板里打开，正文的阅读位置不变。
 * 面板里再点别的卡片或专题，会压入同一个面板，顶部的路径记录一路点进来的层次，
 * 可以退回任意一层。点到路径上已有的条目时直接退回那一层，所以互相引用不会绕圈。
 * 侧边栏和导航里的链接不受影响，仍然是普通的页面跳转。
 */
import { computed, nextTick, onMounted, onUnmounted, ref, shallowRef, watch, type Component } from 'vue'
import { useRoute, useRouter, withBase } from 'vitepress'
import { parts, noteLink } from '../../outline'
import { data } from '../cards.data'
import CardMeta from './CardMeta.vue'
import CardFooter from './CardFooter.vue'

type Loader = () => Promise<{ default: Component }>
const cardModules = import.meta.glob('../../../cards/*.md') as Record<string, Loader>
const noteModules = import.meta.glob('../../../*/notes/*.md') as Record<string, Loader>

interface Entry {
  /** 不带 .html 的站内路径，也用作去重的键 */
  path: string
  title: string
  /** 是卡片时给出 slug，用来显示页眉和关系区 */
  cardSlug?: string
  load: Loader
}

const noteTitles = new Map<string, string>()
for (const part of parts) {
  for (const ch of part.chapters) {
    for (const n of ch.notes ?? []) noteTitles.set(noteLink(part, n), n.title)
  }
}

/** 把一个站内路径解析成面板可以打开的条目；不是卡片或延伸专题时返回 null */
function resolve(path: string): Entry | null {
  const card = path.match(/^\/cards\/([a-z0-9-]+)$/)
  if (card) {
    const load = cardModules[`../../../cards/${card[1]}.md`]
    const info = data.cards.find((c) => c.slug === card[1])
    return load && info ? { path, title: info.title, cardSlug: card[1], load } : null
  }
  const note = path.match(/^\/([a-z-]+)\/notes\/([a-z0-9-]+)$/)
  if (note) {
    const load = noteModules[`../../../${note[1]}/notes/${note[2]}.md`]
    return load ? { path, title: noteTitles.get(path) ?? note[2], load } : null
  }
  return null
}

const route = useRoute()
const router = useRouter()
const stack = ref<Entry[]>([])
const current = computed(() => stack.value[stack.value.length - 1])
const content = shallowRef<Component | null>(null)
const body = ref<HTMLElement | null>(null)

const cleanPath = (p: string) => decodeURIComponent(p).replace(/\.html$/, '')

/** 站点部署在子路径下时，浏览器里的路径带着这个前缀；resolve 和条目的 path 用的都是不带前缀的站内路径 */
const BASE = withBase('/')
const stripBase = (p: string) => (BASE !== '/' && p.startsWith(BASE) ? '/' + p.slice(BASE.length) : p)

/**
 * VitePress 的路由在 window 的捕获阶段处理链接点击，比这里能挂的任何点击监听都早，
 * 所以不能靠拦截 click 来阻止跳转。做法分两步：按下鼠标（或在链接上按回车）时记下
 * 这个链接指向哪里、位于正文还是面板里；随后路由准备跳转时，在 onBeforeRouteChange
 * 里核对，是正文或面板里的卡片、专题链接就改为在面板里打开，并取消这次跳转。
 * 侧边栏和导航里的链接没有被记下，照常跳转。
 */
let pressed: { path: string; inPanel: boolean; at: number } | null = null

function remember(target: EventTarget | null) {
  pressed = null
  const link = (target as Element | null)?.closest?.('a')
  if (!link || link.target === '_blank' || link.hasAttribute('data-open-page')) return
  const inPanel = !!link.closest('.card-panel')
  if (!inPanel && !link.closest('.vp-doc')) return
  const url = new URL(link.href, location.href)
  if (url.origin !== location.origin) return
  pressed = { path: cleanPath(url.pathname), inPanel, at: Date.now() }
}

function onMouseDown(e: MouseEvent) {
  if (e.button === 0) remember(e.target)
}

function onKeyDown(e: KeyboardEvent) {
  if (e.key === 'Escape') close()
  else if (e.key === 'Enter') remember(document.activeElement)
}

function beforeRouteChange(to: string): boolean | void {
  const press = pressed
  pressed = null
  const path = cleanPath(new URL(to, location.href).pathname)
  if (!press || press.path !== path || Date.now() - press.at > 2000) return
  if (path === cleanPath(route.path)) return
  const entry = resolve(stripBase(path))
  if (!entry) return
  const at = stack.value.findIndex((x) => x.path === entry.path)
  if (at >= 0) stack.value = stack.value.slice(0, at + 1)
  else stack.value = press.inPanel ? [...stack.value, entry] : [entry]
  return false
}

function close() {
  stack.value = []
}

function back() {
  stack.value = stack.value.slice(0, -1)
}

function jump(i: number) {
  stack.value = stack.value.slice(0, i + 1)
}

watch(current, async (entry) => {
  content.value = null
  if (!entry) return
  const mod = await entry.load()
  if (current.value !== entry) return
  content.value = mod.default
  await nextTick()
  absolutizeLinks(entry)
  body.value?.scrollTo({ top: 0 })
})

/**
 * 页面里的站内链接编译出来是相对地址，相对的是它自己的位置。放到面板里以后，
 * 浏览器会按当前所在的页面去解析，指向就错了。这里按条目本来的地址把它们改成绝对地址。
 */
function absolutizeLinks(entry: Entry) {
  const base = new URL(withBase(entry.path + '.html'), location.origin)
  for (const a of body.value?.querySelectorAll<HTMLAnchorElement>('.vp-doc a[href]') ?? []) {
    const href = a.getAttribute('href') ?? ''
    if (/^([a-z][a-z0-9+.-]*:|\/|#)/i.test(href)) continue
    const url = new URL(href, base)
    a.setAttribute('href', url.pathname + url.search + url.hash)
  }
}

// 面板里点了章节链接时页面会跳转，面板随之关闭
watch(() => route.path, close)

onMounted(() => {
  document.addEventListener('mousedown', onMouseDown, true)
  document.addEventListener('keydown', onKeyDown, true)
  router.onBeforeRouteChange = beforeRouteChange
})
onUnmounted(() => {
  document.removeEventListener('mousedown', onMouseDown, true)
  document.removeEventListener('keydown', onKeyDown, true)
  router.onBeforeRouteChange = undefined
})
</script>

<template>
  <Transition name="card-panel">
    <aside v-if="current" class="card-panel" aria-label="卡片与延伸专题">
      <header class="cp-head">
        <button v-if="stack.length > 1" class="cp-btn" title="返回上一层" @click="back">←</button>
        <nav class="cp-trail" aria-label="路径">
          <template v-for="(e, i) in stack" :key="e.path">
            <button v-if="i < stack.length - 1" class="cp-crumb" @click="jump(i)">{{ e.title }}</button>
            <span v-else class="cp-crumb is-current">{{ e.title }}</span>
            <span v-if="i < stack.length - 1" class="cp-sep">›</span>
          </template>
        </nav>
        <a class="cp-open" :href="withBase(current.path + '.html')" data-open-page title="在独立页面打开">独立页面</a>
        <button class="cp-btn" title="关闭（Esc）" @click="close">×</button>
      </header>
      <div ref="body" class="cp-body">
        <CardMeta v-if="current.cardSlug" :slug="current.cardSlug" />
        <div class="vp-doc">
          <component :is="content" v-if="content" />
          <p v-else class="cp-loading">加载中</p>
        </div>
        <CardFooter v-if="current.cardSlug" :slug="current.cardSlug" />
      </div>
    </aside>
  </Transition>
</template>

<style>
.card-panel {
  position: fixed;
  top: var(--vp-nav-height);
  right: 0;
  bottom: 0;
  z-index: 60;
  display: flex;
  flex-direction: column;
  width: min(680px, 100vw);
  background: var(--vp-c-bg);
  border-left: 1px solid var(--vp-c-divider);
  box-shadow: var(--vp-shadow-4);
}
.card-panel-enter-active,
.card-panel-leave-active {
  transition: transform 0.18s ease;
}
.card-panel-enter-from,
.card-panel-leave-to {
  transform: translateX(100%);
}
.cp-head {
  display: flex;
  align-items: center;
  gap: 8px;
  padding: 10px 16px;
  border-bottom: 1px solid var(--vp-c-divider);
  font-size: 13px;
}
.cp-trail {
  display: flex;
  flex: 1;
  flex-wrap: wrap;
  align-items: center;
  gap: 2px 6px;
  min-width: 0;
}
.cp-crumb {
  color: var(--vp-c-brand-1);
}
.cp-crumb:hover {
  text-decoration: underline;
}
.cp-crumb.is-current {
  font-weight: 600;
  color: var(--vp-c-text-1);
  text-decoration: none;
}
.cp-sep {
  color: var(--vp-c-text-3);
}
.cp-open {
  flex-shrink: 0;
  color: var(--vp-c-text-2);
}
.cp-open:hover {
  color: var(--vp-c-brand-1);
}
.cp-btn {
  flex-shrink: 0;
  width: 28px;
  height: 28px;
  border-radius: 6px;
  font-size: 18px;
  line-height: 1;
  color: var(--vp-c-text-2);
}
.cp-btn:hover {
  background: var(--vp-c-default-soft);
  color: var(--vp-c-text-1);
}
.cp-body {
  flex: 1;
  overflow-y: auto;
  padding: 20px 28px 48px;
}
.cp-loading {
  color: var(--vp-c-text-3);
}
/* 面板比正文窄，标题和分节的间距相应收紧 */
.card-panel .vp-doc h1 {
  font-size: 24px;
  line-height: 32px;
}
.card-panel .vp-doc h2 {
  margin-top: 28px;
  padding-top: 16px;
  font-size: 19px;
}
.card-panel .vp-doc h3 {
  margin-top: 20px;
  font-size: 16px;
}
</style>
