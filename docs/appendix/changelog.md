---
title: 勘误与修订
---

# 勘误与修订

这一页记录事实表述的更正和结构上的调整。读过旧版本的章节，可以在这里查到哪些说法变了。措辞的润色不记录。

完整的改动历史在 git 里，项目目录下运行 `git log -p docs/` 可以逐条查看。

## 目前存疑的地方

下面几处没能核实，书里按现有的说法保留，并在相应位置标了“未核实”。

| 位置 | 存疑的内容 | 情况 |
|---|---|---|
| [RankMixer](../cards/rankmixer.md) | 发表处 CIKM 2025 | arXiv 页面没有写发表处 |
| [MTGR](../cards/mtgr.md) | 发表处 CIKM 2025 | 同上 |
| [HoME](../cards/home.md) | 发表处 KDD 2025 | arXiv 的备注写的是 Work in progress |
| [Pantheon](../cards/pantheon.md) | 发表处 CIKM 2025 | 同上 |
| [MTFM](../cards/mtfm.md) | 发表处 KDD 2026 | arXiv 页面没有写发表处 |
| [RQ-Reg](../cards/rq-reg.md) | 论文页眉写着 CIKM 2026 | 核实不到，书里按 arXiv 记 |
| [7.5](../scenarios/video.md) | Netflix 的论文和两篇博客 | 没能直接打开，内容来自转述，没有引用其中的数字 |
| [7.4](../scenarios/content-feed.md) | LinkedIn 2018 年在线搜索融合权重的论文 | 只读到摘要和转述 |
| [7.6](../scenarios/ecommerce.md) | Amazon 的 Buy It Again | 没能打开原文，线上数字没有引用 |
| [7.6](../scenarios/ecommerce.md) | Target、闲鱼两篇论文的线上数字 | 论文的表格与正文不一致，书里取表格 |
| [7.7](../scenarios/ads.md) | LinkedIn 2014 年、Yahoo 2015 年的预算控制论文 | 只读到摘要 |
| [7.7](../scenarios/ads.md) | Pinterest 讲线上线下不一致的博客 | 没能打开，内容来自转述，没有引用数字 |
| [7.7](../scenarios/ads.md) | 广告负载论文的机构记为 ShareChat | 摘要没有写平台的名字，按作者所在的公司记 |
| [7.8](../scenarios/push.md) | Twitter 的通知强化学习论文 | 摘要只说是一家大型社交平台，按作者判断是 Twitter |
| [7.8](../scenarios/push.md) | Duolingo、LinkedIn 2018 年两篇论文的线上数字 | 没有读到原文里的数字，书里没有引用 |

各张卡片和延伸专题里，论文本身没有给出的信息写的是“论文没有给出”，论文正文与表格不一致的地方也在原处说明，不在这里重复。

## 2026-11-27

### 事实表述的更正

| 位置 | 原来的说法 | 现在的说法 | 原因 |
|---|---|---|---|
| [端到端长序列的工程手段](../ranking/notes/long-seq-engineering.md) | LONGER 的计算量例子取 $L=2000$ | $L=2048$ | 论文的例子用的是 2048 |
| [target attention](../cards/target-attention.md) | 面对泳衣，买过泳镜的行为权重大 | 面对泳镜，买过泳衣的行为权重大 | 与 DIN 论文里的例子保持一致 |
| [6.3](../generative/llm4rec.md) | KAR 把向量降到 32 维 | 降到几十维，论文举例 32 维，音乐场景线上用 64 维 | 32 维只是论文里的举例 |
| [蒸馏与异步上游模型的细节](../ranking/notes/distill-upstream.md) | Foundation-Expert 没有给出线上的时延成本 | 给了相对值（p50 +1.2%、p99 −2.2%），没有给绝对值 | 论文新版本里有这组数字 |
| [1.1](../pipeline/retrieval.md)、[1.3](../pipeline/re-ranking.md)、[3.2](../data-training/online-learning.md) 的时间线 | MIND、PRM、LiRank 的发表处写的是 arXiv | CIKM 2019、RecSys 2019、KDD 2024 | 写卡片时核对到了正式发表处 |

### 结构上的调整

- **模型与结构卡片。** 新增 101 张卡片（96 张模型卡片，5 张通用结构卡片），见[卡片索引](../cards/index.md)。正文里每个模型第一次出现的地方、时间线条目上都有入口，点击后在页面右侧的面板里打开。原来指向论文的行内链接改为指向卡片，论文链接保留在各章的“参考”和卡片的页眉里。
- **延伸专题。** 2.12 下新增三篇：精排基线怎样调、自动调参与结构搜索、调参与比较中的陷阱。
- **侧边栏。** 只放章节和延伸专题。卡片不进侧边栏，入口在顶部导航和附录。
- **场景章节。** 第七部分新增六章：[7.3 各类推荐场景对照](../scenarios/scenario-overview.md)、[7.4 内容信息流](../scenarios/content-feed.md)、[7.5 视频](../scenarios/video.md)、[7.6 电商](../scenarios/ecommerce.md)、[7.7 广告](../scenarios/ads.md)、[7.8 Push 与通知](../scenarios/push.md)。原有的 7.1、7.2 编号不变。术语表增加“场景”一组。

## 2026-11-26

### 事实表述的更正

| 位置 | 原来的说法 | 现在的说法 | 原因 |
|---|---|---|---|
| [2.5](../ranking/long-sequence.md)、[2.11](../ranking/scaling.md) | LLaTTE 让广告转化提升 4.3% | 4.3% 是整套方案多次上线的累计 | 原文的 4.3% 对应两阶段方案整体，不是加长序列单独的收益 |
| [2.5](../ranking/long-sequence.md) | ETA 比两阶段基线 GMV 再提升 3.1% | ETA 相对不用长序列的模型 +9.7%，同样条件下 SIM 是 +6.6% | 3.1 是两个数字之差，两者的基线相同 |
| [2.5](../ranking/long-sequence.md) | TWIN V2 覆盖的行为达到 $10^6$ | 论文称可以覆盖到 $10^6$，实验数据截断在十万条 | $10^6$ 是方法的上限 |
| [2.7](../ranking/conversion.md) | DEFER 线上转化率提升 8.5% 和 6% | 补充：对照组是不做持续训练的模型和不做延迟修正的模型 | 容易被读成相对 ES-DFM 的提升 |
| [2.4](../ranking/sequence-basics.md) | DIN 不对注意力权重做 softmax | 这是论文的说法，作者公开的代码里做了 softmax | 论文与代码不一致 |
| [2.6](../ranking/multi-task.md) | Google 的论文系统比较后认为固定权重不差 | 那篇论文的实验是机器翻译和图像任务，没有测推荐 | 结论的适用范围被说大了 |
| [2.6](../ranking/multi-task.md) | Meta 测试的六种方法平均效果为负 | 只在广告模型上为负，信息流模型上是正的 | 原文分两类模型报告 |
| [2.3](../ranking/feature-interaction.md)、[2.11](../ranking/scaling.md) | MTGR 证明去掉人工特征后加大模型也补不回来 | 这是作者的推断，消融只在小规模版本上做过 | 论文没有训练去掉特征的大模型 |
| [2.9](../ranking/calibration.md) | 保序校准不改变 AUC | 全局的保序校准基本不改变预估值的顺序；按分组做时会变 | MBCT 的线上结果显示有影响 |
| [2.9](../ranking/calibration.md)、[2.12](../ranking/playbook.md) | 同一个模型在曝光样本和全部候选上的校准比是 1.01 和 1.27 | 注明这是粗排阶段的模型 | 原文测的不是精排模型 |
| [导读](../intro/landscape.md) | COLD 的时延是 10 到 20 毫秒 | 注明这是论文里举例的数字 | 不是实测的线上时延 |

### 结构上的调整

- **场景口径。** 全书针对读者场景的部分，从“转化导向的广告 Feed”改为“以完单为目标的物品 Feed 推荐”。7.1 章重写，页面地址变为 `/scenarios/conversion-feed`。各章“对以完单为目标的物品 Feed 的参考”一节不再假设出价、广告主和预算。
- **2.1 的示例公式。** 从“出价 × 点击率 × 转化率”改为“点击率 × 转化率 × 价值”。
- **依据标记。** 去掉“论文”标记，新增“仅离线”标记，见[如何使用这本书](../intro/how-to-read.md)。
- **新增内容。** 第三、五、七部分的 7 章；精排各章的延伸专题；演进关系图；[5.6 节](../evaluation/metric-gap.md)；本页。
