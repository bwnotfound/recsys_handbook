import { createContentLoader } from 'vitepress'

/** 从各章 Markdown 的“参考”一节里提取条目，供附录的索引页使用 */
export interface RefSegment {
  text: string
  url?: string
}
export interface RefItem {
  /** 论文 或 文章 */
  category: string
  segments: RefSegment[]
}
export interface ChapterRefs {
  url: string
  title: string
  items: RefItem[]
}

declare const data: ChapterRefs[]
export { data }

const LINK = /\[([^\]]+)\]\[([^\]]+)\]|\[([^\]]+)\]\(([^)\s]+)\)/g

function parseLine(line: string, defs: Map<string, string>): RefSegment[] {
  const segments: RefSegment[] = []
  let last = 0
  for (const m of line.matchAll(LINK)) {
    if (m.index! > last) segments.push({ text: line.slice(last, m.index) })
    const text = m[1] ?? m[3]
    const url = m[1] ? defs.get(m[2]) : m[4]
    // 章节之间的相对链接不算外部出处，只保留文字
    segments.push(url && /^https?:/.test(url) ? { text, url } : { text })
    last = m.index! + m[0].length
  }
  if (last < line.length) segments.push({ text: line.slice(last) })
  return segments
}

export default createContentLoader('**/*.md', {
  includeSrc: true,
  transform(pages): ChapterRefs[] {
    const out: ChapterRefs[] = []
    for (const p of pages) {
      const src = p.src ?? ''
      const start = src.indexOf('\n## 参考')
      if (start < 0) continue
      const defs = new Map<string, string>()
      for (const m of src.matchAll(/^\[([^\]]+)\]:\s*(\S+)/gm)) defs.set(m[1], m[2])
      const items: RefItem[] = []
      let category = '论文'
      for (const raw of src.slice(start).split('\n').slice(2)) {
        const line = raw.trim()
        if (/^文章/.test(line)) category = '文章'
        else if (/^论文/.test(line)) category = '论文'
        if (!line.startsWith('- ')) continue
        const segments = parseLine(line.slice(2), defs)
        if (segments.some((s) => s.url)) items.push({ category, segments })
      }
      if (items.length) out.push({ url: p.url, title: p.frontmatter.title ?? '', items })
    }
    return out
  },
})
