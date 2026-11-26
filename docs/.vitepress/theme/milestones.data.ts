import { createContentLoader } from 'vitepress'
import type { Milestone } from './milestones'

/** 汇总所有章节 front matter 里的 milestones，供全局时间线使用 */
export interface MilestoneRow extends Milestone {
  /** 所属模块，取自章节 front matter 的 module */
  module: string
  /** 所在章节的标题和地址 */
  chapter: string
  url: string
}

declare const data: MilestoneRow[]
export { data }

export default createContentLoader('**/*.md', {
  transform(pages): MilestoneRow[] {
    return pages
      .filter((p) => Array.isArray(p.frontmatter.milestones))
      .flatMap((p) =>
        (p.frontmatter.milestones as Milestone[]).map((m) => ({
          ...m,
          module: p.frontmatter.module ?? '未分类',
          chapter: p.frontmatter.title ?? '',
          url: p.url,
        })),
      )
  },
})
