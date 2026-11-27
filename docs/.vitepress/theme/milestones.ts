/** 章节 front matter 里 `milestones` 的结构，以及“落地程度”标签的文案 */

export type Adoption = 'mainstream' | 'deployed' | 'superseded' | 'emerging'

export interface Milestone {
  year: number
  name: string
  /** 提出方，例如公司名 */
  org?: string
  /** 发表处，例如 KDD 2023；未正式发表写 arXiv */
  venue?: string
  /** 发表处没能从论文页面或 arXiv 备注里核实到时为 true，时间线上会标出 */
  venueUnverified?: boolean
  link?: string
  /** 一句话贡献 */
  summary: string
  /** 落地程度，属于本书作者的判断 */
  adoption?: Adoption
  /** 是否为该方向的里程碑 */
  key?: boolean
}

export const adoptionLabels: Record<Adoption, string> = {
  mainstream: '主流做法',
  deployed: '已规模化落地',
  superseded: '已被替代',
  emerging: '新近工作',
}

export const adoptionHints: Record<Adoption, string> = {
  mainstream: '被多家公司采用，或成为后续工作的默认基线',
  deployed: '论文报告了在大流量业务上的全量部署',
  superseded: '曾经落地，后来被更好的方案取代',
  emerging: '发表不足一两年，长期地位有待观察',
}
