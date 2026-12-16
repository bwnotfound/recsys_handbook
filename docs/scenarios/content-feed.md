---
title: 内容信息流
module: 场景 · 内容信息流
verified: '2026-11'
milestones:
  - year: 2018
    name: 在线搜索融合权重
    org: LinkedIn
    venue: KDD 2018
    link: https://doi.org/10.1145/3219819.3219847
    summary: 把多个目标之间的平衡写成几个控制参数，用高斯过程和 Thompson Sampling 在线上选参数。
    adoption: deployed
    key: true
  - year: 2018
    name: 创作者侧优化
    org: LinkedIn
    venue: KDD 2019
    link: https://arxiv.org/abs/2106.11312
    summary: 排序分里加一项“这次反馈对作者有多大价值”，把反馈从头部作者分给普通作者。
    adoption: deployed
    key: true
  - year: 2020
    name: 停留时长进入排序
    org: LinkedIn
    venue: 技术博客
    link: https://www.linkedin.com/blog/engineering/feed/understanding-feed-dwell-time
    summary: 点击和转发稀少而且有噪声。加入停留时长，并预估用户是否会直接划过。
    adoption: deployed
  - year: 2025
    name: GenRank
    org: 小红书
    venue: arXiv
    link: https://arxiv.org/abs/2505.04180
    summary: 发现页的精排换成生成式的结构，时延比原来的排序模型更低。
    adoption: deployed
  - year: 2025
    name: 大语言模型做双塔召回
    org: LinkedIn
    venue: arXiv
    link: https://arxiv.org/abs/2510.14223
    summary: 把一个大语言模型微调成双塔，只用文本输入，为关注关系以外的内容做召回。
    adoption: deployed
  - year: 2026
    name: x-algorithm
    org: X
    venue: GitHub
    link: https://github.com/xai-org/x-algorithm
    summary: 排序模型换成读取行为序列的 transformer，预测十几种动作再加权求和。权重的改动和实验记录在仓库里公开。
    adoption: deployed
    key: true
  - year: 2026
    name: Feed SR
    org: LinkedIn
    venue: CIKM 2026
    link: https://arxiv.org/abs/2602.12354
    summary: 用 transformer 序列模型替换原来基于 DCN-V2 的排序模型，时长 +2.10%。
    adoption: deployed
  - year: 2026
    name: Connected Content Retriever
    org: LinkedIn
    venue: arXiv
    link: https://arxiv.org/abs/2609.22441
    summary: 关注关系以内的几万条候选放到 GPU 上，用完整的深度模型做粗排。
    adoption: deployed
---

# 内容信息流

::: tip 本章要点
- 这一章说的是社交和图文类的信息流：X、Facebook 和 Instagram 的主页、LinkedIn、Pinterest、小红书的发现页。以全屏短视频为主的产品见 [7.5 节](./video.md)。
- 这个场景没有成交这样的单一目标。排序分是十几种互动的预估概率的加权和，举报、屏蔽这类负向动作带很大的负权重。权重由产品决策决定，靠线上实验调。
- 候选分关注关系以内和以外两路。创作者是供给方，流量怎样分配会影响他们是否继续发内容。能不能出现由独立的可见性规则决定，与排序分开。
:::

## 场景的特点

用户向下滑动浏览帖子，内容有文字、图片、链接，也夹有短视频。每条可以点赞、评论、转发、收藏、关注作者，也可以隐藏或举报。

| 方面 | 内容信息流的情况 | 带来的问题 |
|---|---|---|
| 目标 | 多种互动，没有单一的终点 | 排序分是加权和，权重要人来定 |
| 反馈 | 互动稀少、二值、有噪声；负反馈更少；延迟很短 | 互动多不等于满意 |
| 供给 | 大量创作者，内容更替很快 | 时效性；作者之间的流量分配 |
| 约束 | 已读去重、同一作者不能刷屏、合规 | 排序之后还有一层规则 |
| 链路 | 关注以内和关注以外两路候选；社交关系作为特征；独立的可见性过滤 | 两路候选怎样合并 |

## 时间线

<Timeline />

## 排序分是加权和

Twitter 2023 年开源了主页的排序模型，并在[说明文档][heavy]里公开了排序分的算法。模型输出十种左右互动的概率，排序分是它们的加权和。

$$
s(u,p)=\sum_i w_i\,\hat p_i(u,p)
$$

| 符号 | 含义 |
|---|---|
| $u$、$p$ | 浏览的用户和帖子 |
| $\hat p_i$ | 模型预估的第 $i$ 种动作的概率 |
| $w_i$ | 这种动作的权重，正向动作为正，负向动作为负 |

2023 年 4 月公开的一组权重如下。

| 动作 | 权重 |
|---|---|
| 点赞 | 0.5 |
| 转发 | 1.0 |
| 回复 | 13.5 |
| 回复以后作者又回复 | 75.0 |
| 负反馈（少看这类、屏蔽、静音） | −74.0 |
| 举报 | −369.0 |

例如一条帖子的预估是点赞 10%、回复 1%、举报 0.01%，这三项加起来是 0.5 × 0.10 + 13.5 × 0.01 − 369 × 0.0001 = 0.148。举报的概率如果是 0.1%，这三项的和变成 0.05 + 0.135 − 0.369 = −0.184。千分之一的举报概率足以把一条互动不错的帖子压到后面。

有两点容易误解。

权重乘的是预估的概率。X 2026 年的文档专门澄清过，不能把它理解成一次举报抵消几百次点赞。

上面是 2023 年的数值。X 后来开源的代码里权重已经不同，2026 年底的版本点赞是 0.708，回复 5.0，举报 −234。代码对负的总分还另作了处理，保证负分的帖子排在所有正分的帖子之后，上面例子里的 −0.184 是处理之前的值。见 [2.7 节](../ranking/fusion.md)。

权重是人定的。2023 年的文档说，最初的设法是让各项对分数的平均贡献大致相当，之后按平台的指标调整。2026 年 7 月 X 对“互相关注的作者的回复”这一项做了实验，试了 5、10、15、20 四档，先全量了 20，后来根据用户反馈降到 15。整个过程记录在公开的[文档][x-boost]里。

权重也可以让算法在线上搜。LinkedIn 2018 年的[论文][li-param]把各个目标之间的平衡写成几个控制参数，用高斯过程拟合指标与参数的关系，再用 Thompson Sampling 在线上选参数。这篇论文我只读到摘要和转述。Meta 的贝叶斯优化和其他搜参办法见 [2.7 节](../ranking/fusion.md)和[多目标融合：公式、搜参与离线评估](../ranking/notes/fusion-details.md)。

## 关注以内与关注以外

候选分两路。一路来自用户关注的人，下面叫网内。另一路是系统推荐的陌生人的内容，叫网外。

**比例。** Twitter 2023 年的说明是平均一半来自网内。LinkedIn 2026 年的论文说网内的内容占曝光和互动的 70% 以上。X 2026 年的版本给网外帖子的分数乘上一个小于 1 的折扣，两路的比例就靠这个系数和前面的权重来调。

**网内。** 候选的规模并不小。LinkedIn 把一度关系发的内容和一度关系互动过的内容都算进来，候选索引超过 10 亿，每次请求从用户的关系里筛出几万条，要在 120 毫秒以内打完分。它的[做法][li-ccr]是把这几万条放到 GPU 上，用完整的深度模型做粗排，用户到作者的关系特征和内容特征在 GPU 上现场拼接。模型的参数量放大了 50 倍，线上内容时长 +2.5%。摘要说这明显高于他们平时实验的收益。

**网外。** LinkedIn 2025 年的[论文][li-llm]把一个大语言模型微调成双塔，用户和内容都只用文本作输入，从几亿条候选里取 2000 条。线上互动有明显提升，新用户提升更多，摘要没有给具体数字。新用户的关系少，网内的内容不够，更依赖这一路。

**排序以后的规则。** X 公开的链路里，排序之后还有一层规则：同一个作者的第二条起分数逐条衰减，看过的帖子过滤掉，发布超过 48 小时的帖子过滤掉，曝光少的新作者得到加权。

## 互动与满意

点赞、评论、转发稀少而且有噪声。LinkedIn 2020 年的[博客][li-dwell]说，这些信号不足以判断用户是否真的看了内容。它加入了停留时长的特征，并增加一个模型预估用户是否会直接划过，停留时间低于阈值就算划过。

负反馈（隐藏、不感兴趣、举报）更少，权重却很大。常见的做法是把负反馈单独做成一条序列送进模型，见 [DFN](../cards/dfn.md) 和 [TransAct](../cards/transact.md) 两张卡片。Pinterest 的 TransAct V2 上线以后，隐藏的次数 −12.80%。这个数字是它的几项改动合在一起的结果。

互动多也不等于满意。2024 年有一篇由业界和学界共同整理的[综述][noneng]，汇总了公开的证据：按预估的互动排序确实能提高留存；加入内容质量的信号和逐条的问卷可以进一步提高留存；给用户的手动控制项使用率很低。Meta 把问卷信号接入排序的做法见 [7.5 节](./video.md)。

同一条新闻反复出现，点击率一回比一回低，能说明读者看腻了吗？见[用户疲劳与重复推荐](../pipeline/notes/user-fatigue.md)。

## 创作者

内容信息流的供给来自创作者。只从浏览者的角度排序，反馈会集中到少数头部作者身上，普通作者发了内容没有人回应，就不再发了。

LinkedIn 2018 年的[做法][li-creator]是在排序分里加一项，估计这一次反馈对作者有多大价值。一条帖子最初得到的几次反馈价值高，之后递减。这一项同时考虑内容质量，避免把低质量的内容推上来。上线以后，约 8% 的反馈从最头部 0.1% 的作者转到了后 98% 的作者，回来继续发帖的作者 +5%。

这类实验不能用普通的 A/B。一个作者的读者会同时落在实验组和对照组里，作者感受到的是两组的混合。LinkedIn 按社交关系划分实验单元。实验里的干扰问题见 [5.2 节](../evaluation/ab-testing.md)。

X 给新作者加权的规则是同一个思路的简化版。

## 排序与可见性分开

X 的文档里有一句话概括了分工：排序决定顺序，可见性决定能不能出现。排序模型里只有负反馈的预估概率。一条内容是显示、丢弃还是加上遮罩，由独立的可见性过滤决定，它的依据是规则、账号的评分模型、图片和视频的分类模型打出的标签。

推荐给未关注者的内容适用更严的规则。同一条帖子可以正常出现在关注者的信息流里，同时不被推荐给陌生人。

## 2025 年以后

- **排序模型换成序列模型。** X 2026 年的排序模型是一个读取用户行为序列的 transformer，预测的动作增加到十几种。候选之间互相看不到，同一个候选的分数不随其他候选变化，可以缓存。LinkedIn 的 [Feed SR][li-sr] 用 transformer 序列模型替换了基于 [DCN-V2](../cards/dcn-v2.md) 的排序模型，已经服务大部分流量三个月以上，时长 +2.10%，点赞、评论或转发 +3.52%。小红书的 [GenRank](../cards/genrank.md) 在发现页的精排用生成式的结构，15 天的实验里时长 +0.33%，互动 +1.25%。
- **公开透明。** X 在 2026 年公开了新的代码仓库，包括排序模型的训练代码、可见性过滤和权重配置。
- **新内容的表示。** 小红书的 IDProxy 用多模态大模型为新笔记生成代理向量，见 [5.5 节](../evaluation/explore-coldstart.md)。图文内容的文字和图片容易取到，这类办法比在视频上更直接。<Badge type="warning" text="判断" />

## 与精排的关系

内容信息流的精排是任务最多的多任务模型之一，[LiRank](../cards/lirank.md) 和 [MaskNet](../cards/masknet.md) 都用在这类场景上。

精排在这里的输出是一组概率。最终的顺序由权重、网内外的折扣和排序之后的规则共同决定，这几样都不在模型里。模型的预估准不准与用户看到什么之间，隔着这一层产品决策。

## 对以完单为目标的物品 Feed 的参考

社交关系、网内外的合并、可见性过滤在物品推荐里基本没有对应的环节。可以借用的有三点。

- **把排序分里的权重当作正式的配置。** 每次改动做实验，留下记录。X 的那份改动文档是一个可以参考的格式。
- **曝光未点击作为负例。** 把它们放进序列或者作为辅助任务，见[多种行为的序列怎样组织](../ranking/notes/multi-behavior.md)。
- **满意度信号。** 完单以后的评分和售后记录，可以起到问卷在内容场景里的作用。<Badge type="warning" text="判断" />

创作者侧优化对应的是商家或供给方的流量分配，只有在供给方的留存也是目标时才相关。

## 小结

| 问题 | 公开的做法 | 代表工作 |
|---|---|---|
| 多种互动怎样合成一个分 | 概率的加权和，负向动作带负权重 | Twitter 2023、X 2026 |
| 权重怎样定 | 人工设定加线上实验；在线搜索 | X 的改动记录、LinkedIn 2018 |
| 两路候选怎样合并 | 各自召回和粗排，网外乘折扣 | X 2026、LinkedIn 2025–2026 |
| 互动不等于满意 | 停留时长、划过模型、负反馈序列、问卷 | LinkedIn 2020、TransAct、UTIS |
| 作者没有反馈就不再发 | 排序分里加作者侧的价值 | LinkedIn 2018 |
| 违规内容 | 独立的可见性过滤 | X 2026 |

**自测**

1. 举报的权重是 −369，能不能说一次举报抵消七百多次点赞？
2. 创作者侧优化的实验为什么不能用普通的 A/B？
3. 新用户为什么更依赖关注关系以外的推荐？

::: details 参考答案
1. 不能。权重乘的是模型预估的概率，与实际发生的次数无关。它的含义是，预估的举报概率每高出万分之一，排序分就减少 0.0369。
2. 一个作者的读者会同时落在实验组和对照组，作者收到的反馈是两组的混合，两组的结果互相干扰。要按社交关系划分实验单元。
3. 新用户关注的人少，来自关注关系的内容不够填满信息流。
:::

## 参考

论文：

- [Online Parameter Selection for Web-based Ranking Problems][li-param]，LinkedIn，KDD 2018
- [Feedback Shaping: A Modeling Approach to Nurture Content Creation][li-shaping]，LinkedIn，KDD 2019
- [What We Know About Using Non-Engagement Signals in Content Ranking][noneng]，多家机构，arXiv 2024
- [GenRank][genrank]，小红书，arXiv 2025
- [Large Scale Retrieval for the LinkedIn Feed using Causal Language Models][li-llm]，LinkedIn，arXiv 2025
- [An Industrial-Scale Sequential Recommender for LinkedIn Feed Ranking][li-sr]，LinkedIn，CIKM 2026
- [Connected Content Retriever][li-ccr]，LinkedIn，arXiv 2026

文章和代码：

- Twitter，[主页排序模型的说明文档][heavy]，2023 年。预测的目标、公式和完整的权重。
- X，[x-algorithm][x-algo]，2026 年。新版主页的链路、过滤器和设计上的取舍。
- X，[互相关注加权的改动记录][x-boost]，2026 年。一次权重改动从实验到全量的完整过程。
- LinkedIn Engineering，[Spreading the Love in the LinkedIn Feed with Creator-Side Optimization][li-creator]，2018 年。作者侧的价值怎样定义，实验怎样设计。
- LinkedIn Engineering，[Understanding Dwell Time to Improve LinkedIn Feed Ranking][li-dwell]，2020 年。

[li-param]: https://doi.org/10.1145/3219819.3219847
[li-shaping]: https://arxiv.org/abs/2106.11312
[noneng]: https://arxiv.org/abs/2402.06831
[genrank]: https://arxiv.org/abs/2505.04180
[li-llm]: https://arxiv.org/abs/2510.14223
[li-sr]: https://arxiv.org/abs/2602.12354
[li-ccr]: https://arxiv.org/abs/2609.22441
[heavy]: https://github.com/twitter/the-algorithm-ml/blob/main/projects/home/recap/README.md
[x-algo]: https://github.com/xai-org/x-algorithm
[x-boost]: https://github.com/xai-org/x-algorithm/blob/main/docs/BIDIRECTIONAL_BOOST_CHANGE.md
[li-creator]: https://www.linkedin.com/blog/engineering/member-customer-experience/linkedin-feed-with-creator-side-optimization
[li-dwell]: https://www.linkedin.com/blog/engineering/feed/understanding-feed-dwell-time
