import { readFileSync } from 'node:fs'
import { defineConfig, type DefaultTheme, type MarkdownEnv, type MarkdownRenderer } from 'vitepress'
import { parts, chapterNo, chapterLink, noteLink } from './outline'

/**
 * 侧边栏由大纲生成：未写的章节显示为不可点击的文字。
 * 侧边栏只放章节和挂在章节下的延伸专题。模型卡片被很多章节引用、彼此也互相引用，
 * 不属于这棵树，只在附录里给一个索引页的入口。
 */
function buildSidebar(): DefaultTheme.SidebarItem[] {
  return parts.map((part) => ({
    text: part.no === null ? part.title : `${part.label} · ${part.title}`,
    collapsed: !part.chapters.some((c) => c.status !== 'planned'),
    items: (part.dir === 'appendix' ? [{ text: '模型与结构卡片', link: '/cards/' } as DefaultTheme.SidebarItem] : []).concat(part.chapters.map((ch, i) => {
      const no = chapterNo(part, i)
      const text = no ? `${no} ${ch.title}` : ch.title
      if (ch.status === 'planned') return { text: `${text}（待写）` }
      const item: DefaultTheme.SidebarItem = { text, link: chapterLink(part, ch) }
      if (ch.notes?.length) {
        item.collapsed = true
        item.items = ch.notes.map((n) => ({ text: `延伸 · ${n.title}`, link: noteLink(part, n) }))
      }
      return item
    })),
  }))
}

/**
 * 搜索分词：中文按相邻两字切分，英文和数字按整词。
 * 默认分词只按空格和标点切，中文句子会变成一个超长的词，搜不到句中的术语。
 * 这个函数会被序列化后在浏览器里执行，所以不能引用外部变量。
 */
const tokenize = (text: string): string[] => {
  const tokens: string[] = []
  const re = /[\u3400-\u9fff]+|[A-Za-z0-9_]+/g
  let m: RegExpExecArray | null
  while ((m = re.exec(text)) !== null) {
    const s = m[0]
    if (s.charCodeAt(0) < 0x3400 || s.length === 1) {
      tokens.push(s)
      continue
    }
    for (let i = 0; i < s.length - 1; i++) tokens.push(s.slice(i, i + 2))
  }
  return tokens
}

/**
 * 站点的访问路径前缀。本地开发和部署在域名根路径时是 /；部署到 GitHub Pages 的项目站点时是 /<仓库名>/，
 * 由部署流程通过环境变量 VITEPRESS_BASE 传入，这里不写死仓库名。
 */
function siteBase(): string {
  let base = (process.env.VITEPRESS_BASE ?? '').trim() || '/'
  if (!base.startsWith('/')) base = '/' + base
  if (!base.endsWith('/')) base += '/'
  return base
}

/**
 * 建搜索索引时用的渲染：先去掉公式再渲染。
 * 公式渲染出来是 SVG，本来就搜不到；全书两千多个公式在建索引时逐个渲染，要多花十几秒。
 * 开头的 front matter 和标题行保持原样，索引里的标题和锚点与页面一致。
 */
function renderForSearch(src: string, env: MarkdownEnv, md: MarkdownRenderer): string {
  const fm = src.match(/^---\n[\s\S]*?\n---\n/)?.[0] ?? ''
  const body = src
    .slice(fm.length)
    .replace(/\$\$[\s\S]+?\$\$/g, '')
    .split('\n')
    .map((line) => (/^#{1,6}\s/.test(line) ? line : line.replace(/\$[^$\n]+?\$/g, '')))
    .join('\n')
  const html = md.render(fm + body, env)
  return env.frontmatter?.search === false ? '' : html
}

// 以更新报告中最新的版本为准。
const report = readFileSync(new URL('../appendix/changelog.md', import.meta.url), 'utf8')
const version = report.match(/^## (v\d+\.\d+\.\d+) · /m)?.[1]
if (!version) throw new Error('更新报告缺少版本标题，例如 ## v1.0.0 · 2026-12-16')

export default defineConfig({
  base: siteBase(),
  lang: 'zh-CN',
  title: '推荐系统全景',
  description: '给精排工程师的推荐系统学习手册',
  // 不接入任何统计、评论或外部字体
  head: [
    [
      'link',
      {
        rel: 'icon',
        href: "data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 32 32'%3E%3Crect width='32' height='32' rx='7' fill='%233451b2'/%3E%3Cpath d='M7 22 13 13 18 17 25 9' fill='none' stroke='%23fff' stroke-width='3' stroke-linecap='round' stroke-linejoin='round'/%3E%3C/svg%3E",
      },
    ],
  ],
  markdown: {
    math: true,
    config(md) {
      // ```mermaid 代码块渲染成图
      const fence = md.renderer.rules.fence!
      md.renderer.rules.fence = (tokens, idx, options, env, self) => {
        const token = tokens[idx]
        if (token.info.trim() === 'mermaid') {
          return `<Mermaid code="${encodeURIComponent(token.content)}" />`
        }
        return fence(tokens, idx, options, env, self)
      }
    },
  },
  vite: {
    build: { chunkSizeWarningLimit: 3000 },
    resolve: {
      // Mermaid 用包里预构建好的浏览器版本。从源码入口打包要处理它依赖的几千个模块，构建多花十几秒
      alias: [{ find: /^mermaid$/, replacement: 'mermaid/dist/mermaid.esm.min.mjs' }],
    },
  },
  themeConfig: {
    nav: [
      { text: '导读', link: '/intro/how-to-read' },
      { text: '全书大纲', link: '/outline' },
      { text: '全局时间线', link: '/timeline' },
      { text: '模型卡片', link: '/cards/' },
      { text: version + ' 更新报告', link: '/appendix/changelog' },
    ],
    socialLinks: [{ icon: 'github', link: 'https://github.com/bwnotfound/recsys_handbook', ariaLabel: 'GitHub 仓库' }],
    sidebar: buildSidebar(),
    outline: { level: [2, 3], label: '本页目录' },
    docFooter: { prev: '上一章', next: '下一章' },
    darkModeSwitchLabel: '外观',
    lightModeSwitchTitle: '切换到浅色',
    darkModeSwitchTitle: '切换到深色',
    sidebarMenuLabel: '目录',
    returnToTopLabel: '回到顶部',
    externalLinkIcon: true,
    search: {
      provider: 'local',
      options: {
        _render: renderForSearch,
        miniSearch: {
          options: { tokenize },
          searchOptions: { combineWith: 'AND', fuzzy: 0.2, prefix: true },
        },
        translations: {
          button: { buttonText: '搜索', buttonAriaLabel: '搜索' },
          modal: {
            displayDetails: '显示详细列表',
            resetButtonTitle: '清除',
            backButtonTitle: '关闭',
            noResultsText: '没有找到相关内容',
            footer: { selectText: '打开', navigateText: '切换', closeText: '关闭' },
          },
        },
      },
    },
  },
})
