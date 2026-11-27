import { createContentLoader } from 'vitepress'
import { parts, chapterNo, chapterLink, noteLink } from '../outline'

/**
 * 模型与结构卡片的数据。
 *
 * 卡片是 docs/cards/ 下的页面，front matter 里 card: true。它们不属于某一章，
 * 由很多章节引用，彼此之间也互相引用。这里从各页面的实际链接算出两个方向的关系：
 * 每张卡片被哪些页面引用，每个页面引用了哪些卡片。两边都不需要手工维护。
 */

export interface CardRef {
  slug: string
  title: string
}

export interface PageRef {
  url: string
  label: string
}

export interface Card {
  slug: string
  url: string
  title: string
  /** model：一个具体的模型或系统；block：多个模型共用的结构或做法 */
  kind: 'model' | 'block'
  /** 索引页里的分组 */
  group: string
  org?: string
  year?: number
  venue?: string
  /** 发表处没能核实到时为 true，页眉会标出 */
  venueUnverified?: boolean
  paper?: string
  summary: string
  /** 时间线条目的名字与这里任一项相同时，条目上显示卡片入口 */
  aliases: string[]
  /** 前身，取自 front matter 的 prev */
  prev: CardRef[]
  /** 后续，由其他卡片的 prev 反推 */
  next: CardRef[]
  /** 正文里互相提到、但不是前后继关系的卡片 */
  related: CardRef[]
  /** 链接到这张卡片的章节和延伸专题，按全书顺序 */
  usedIn: PageRef[]
}

export interface CardData {
  cards: Card[]
  /** 页面地址（不带 .html）到该页引用的卡片 */
  byPage: Record<string, CardRef[]>
}

declare const data: CardData
export { data }

const CARD_LINK = /cards\/([a-z0-9-]+)\.md/g
/** 卡片之间互相链接时写的是同目录的相对地址 */
const SIBLING_LINK = /\]\(\.\/([a-z0-9-]+)\.md/g

function clean(url: string): string {
  return url.replace(/\.html$/, '').replace(/\/index$/, '/')
}

/** 章节和延伸专题在全书里的顺序与显示名 */
function pageLabels(): Map<string, { label: string; order: number }> {
  const map = new Map<string, { label: string; order: number }>()
  let order = 0
  for (const part of parts) {
    part.chapters.forEach((ch, i) => {
      const no = chapterNo(part, i)
      map.set(chapterLink(part, ch), { label: no ? `${no} ${ch.title}` : ch.title, order: order++ })
      for (const n of ch.notes ?? []) {
        map.set(noteLink(part, n), { label: `延伸 · ${n.title}`, order: order++ })
      }
    })
  }
  return map
}

export default createContentLoader('**/*.md', {
  includeSrc: true,
  transform(pages): CardData {
    const labels = pageLabels()
    const cardPages = pages.filter((p) => p.frontmatter.card === true)
    const titles = new Map(cardPages.map((p) => [slugOf(p.url), String(p.frontmatter.title ?? slugOf(p.url))]))
    const ref = (slug: string): CardRef => ({ slug, title: titles.get(slug) ?? slug })
    const known = (slug: string) => titles.has(slug)

    const usedIn = new Map<string, PageRef[]>()
    const byPage: Record<string, CardRef[]> = {}
    const mentions = new Map<string, Set<string>>()

    for (const p of pages) {
      const url = clean(p.url)
      const isCard = p.frontmatter.card === true
      const pattern = isCard ? SIBLING_LINK : CARD_LINK
      const linked = [...new Set([...(p.src ?? '').matchAll(pattern)].map((m) => m[1]).filter(known))]
      if (!linked.length) continue
      if (isCard) {
        mentions.set(slugOf(p.url), new Set(linked.filter((s) => s !== slugOf(p.url))))
        continue
      }
      const info = labels.get(url)
      if (!info) continue
      byPage[url] = linked.map(ref)
      for (const slug of linked) {
        if (!usedIn.has(slug)) usedIn.set(slug, [])
        usedIn.get(slug)!.push({ url, label: info.label })
      }
    }

    const prevOf = new Map<string, string[]>()
    for (const p of cardPages) {
      const prev = (Array.isArray(p.frontmatter.prev) ? p.frontmatter.prev : []).map(String).filter(known)
      prevOf.set(slugOf(p.url), prev)
    }

    const cards = cardPages.map((p): Card => {
      const slug = slugOf(p.url)
      const prev = prevOf.get(slug) ?? []
      const next = [...prevOf.entries()].filter(([, list]) => list.includes(slug)).map(([s]) => s)
      const lineage = new Set([slug, ...prev, ...next])
      const out = mentions.get(slug) ?? new Set<string>()
      const incoming = [...mentions.entries()].filter(([, set]) => set.has(slug)).map(([s]) => s)
      const related = [...new Set([...out, ...incoming])].filter((s) => !lineage.has(s))
      const fm = p.frontmatter
      return {
        slug,
        url: clean(p.url),
        title: String(fm.title ?? slug),
        kind: fm.kind === 'block' ? 'block' : 'model',
        group: String(fm.group ?? '其他'),
        org: fm.org,
        year: fm.year,
        venue: fm.venue,
        venueUnverified: fm.venueUnverified === true,
        paper: fm.paper,
        summary: String(fm.summary ?? ''),
        aliases: Array.isArray(fm.aliases) ? fm.aliases.map(String) : [String(fm.title ?? slug)],
        prev: prev.map(ref),
        next: next.map(ref),
        related: related.map(ref),
        usedIn: (usedIn.get(slug) ?? []).sort((a, b) => labels.get(a.url)!.order - labels.get(b.url)!.order),
      }
    })
    cards.sort((a, b) => (a.year ?? 9999) - (b.year ?? 9999) || a.title.localeCompare(b.title))
    return { cards, byPage }
  },
})

function slugOf(url: string): string {
  return clean(url).split('/').pop() ?? ''
}
