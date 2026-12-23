---
title: 探索利用与冷启动
module: 评估 · 探索与冷启动
verified: '2026-11'
milestones:
  - year: 2010
    name: LinUCB
    org: Yahoo
    venue: WWW 2010
    link: https://arxiv.org/abs/1003.0146
    summary: 把新闻推荐建模成带上下文的多臂老虎机问题，在预估值上加一项不确定性的奖励。
    adoption: mainstream
    key: true
  - year: 2017
    name: DropoutNet
    org: 学界
    venue: NeurIPS 2017
    link: https://papers.nips.cc/paper_files/paper/2017/hash/dbd22ba3bd0df8f385bdac3e9f8be207-Abstract.html
    summary: 训练时随机去掉行为类的输入，让模型学会在没有行为数据时依靠内容特征。
    adoption: mainstream
  - year: 2021
    name: POSO
    org: 快手
    venue: arXiv
    link: https://arxiv.org/abs/2108.04690
    summary: 在模型的已有模块里加按用户分组的门控，防止新用户的信号被占多数的老用户淹没。
    adoption: deployed
    key: true
  - year: 2023
    name: 探索的长期价值
    org: Google
    venue: WSDM 2024
    link: https://arxiv.org/abs/2305.07764
    summary: 设计了专门的实验来度量探索对内容池的影响，并在排序里加入基于不确定性的探索。
    adoption: deployed
    key: true
  - year: 2023
    name: Online Matching
    org: YouTube
    venue: RecSys 2023
    link: https://arxiv.org/abs/2307.15893
    summary: 把探索做成一路新增的召回，在用户群到物品的关系上做实时更新的探索。
    adoption: deployed
  - year: 2026
    name: IDProxy
    org: 小红书
    venue: RecSys 2026
    link: https://arxiv.org/abs/2603.01590
    summary: 用多模态大模型为新笔记生成向量，对齐到 ID 向量的空间，填进新物品的 ID 位置。
    adoption: deployed
  - year: 2026
    name: PinEqualizer
    org: Pinterest
    venue: KDD 2026
    link: https://arxiv.org/abs/2607.22518
    summary: 新内容的探索贯穿召回、排序和最终的打分融合三层。
    adoption: deployed
    key: true
---

# 探索利用与冷启动

::: tip 本章要点
- 探索是拿一部分当前的收益，换取对新物品、新用户的了解。成本当天就发生，收益体现在以后有更多内容可推，常规的 A/B 实验很难测出来。
- 冷启动可以拆成两个问题。一个是表示：新物品、新用户没有行为数据，模型怎样给出合理的初始估计。另一个是分配：谁来决定给新物品多少曝光。
- 广告的冷启动多了预算和出价这一层，探索花的是广告主的钱。这方面公开的线上资料很少。
:::

## 时间线

<Timeline />

## 探索用在哪里

**单个决策点。** Yahoo 的 [LinUCB](../cards/linucb.md) 用在首页的新闻模块上。它在预估的点击率之外加一项奖励，预估越不确定，奖励越大。之后 Netflix 把同类方法用在封面图的选择上，见 [5.1 节](./offline-eval.md)。这类应用的共同点是候选很少。

**召回。** YouTube 的 [Online Matching][om] 把探索做成一路召回，专门负责发现新内容。探索流量占 1% 到 2%。新内容的互动提升 5.25%，探索位置本身的满意互动下降 0.16%。

**排序。** Google 的[论文][ltv]在排序模型的最后一层上估计不确定性，把它加进排序分。论文报告，不确定性与内容是否新、是否冷门相关，与用户的活跃度几乎无关。

**全链路。** Pinterest 的 [PinEqualizer][pineq] 在召回、排序、最终打分三层都加了探索。新内容有独立的候选池和召回通道，曝光达到一定数量或者表现明显不好就退出探索。

::: details 延伸：两种常见的探索方式
- **置信上界（UCB）**：排序分等于预估值加上一项不确定性的奖励。曝光越少的物品奖励越大。结果是确定的，同样的输入得到同样的排序。
- **Thompson 采样**：对每个物品，从它的效果的后验分布里抽一个值，按抽到的值排序。曝光少的物品分布宽，有机会抽到高值。结果带随机性。

两者都需要对预估值的不确定性有一个估计。深度模型上常见的办法是只在最后一层做贝叶斯线性回归。
:::

## 探索的成本和收益

| 来源 | 探索流量 | 成本 | 收益 |
|---|---|---|---|
| YouTube Online Matching | 1%–2% | 探索位置的满意互动 −0.16% 到 −0.19% | 新内容互动 +5.25%，长期对照组的日活 +0.04% |
| Google 某短视频平台 | 1%–5% | 整体互动约 −0.05% | 7 天内可被发现的内容数量 +5.33% |
| Pinterest | 未公开 | 论文称有严格的互动护栏，未给数值 | 28 天内进入正常分发的新内容同比 +41% |

Google 的论文说明了为什么常规的 A/B 实验测不出探索的价值。探索发现的好内容会进入内容池，对照组的用户同样能看到，两组的差别就被抹平了。论文设计了一种把用户和内容同时分组的实验：实验组的 5% 用户只对应 5% 的内容。

## 冷启动

### 新用户

快手的 [POSO](../cards/poso.md) 对问题的判断是，新用户并非没有数据，而是样本占比不到 5%，分布又与老用户不同，他们的信号在训练里被淹没了。做法是在模型已有的模块上加门控，门控的输入是用户的累计观看次数这类反映新老程度的特征。线上新用户的观看时长提升 7.75%，计算量几乎不变。

### 新物品的表示

新物品的 ID Embedding 没有训练过。通用的办法是用内容特征代替或者初始化，见 [2.2 节](../ranking/features-embedding.md)。

- [DropoutNet][dropoutnet] 在训练时随机去掉行为类的输入，让模型习惯只靠内容特征预估。
- 小红书的 [IDProxy][idproxy] 用多模态大模型生成向量，对齐到 ID 向量的空间。发布 24 小时内的新笔记 AUC 提升 0.23% 到 0.32%，约为全体的两倍。它同时用在内容和广告上。

### 新物品的分配

表示解决的是初始估计准不准。新物品能不能得到曝光是另一件事，要靠专门的流量机制。上一节的探索是一种，由模型的不确定性驱动。另一种是按规则给每个新物品保证一定的曝光量，再根据表现决定是否追加。

快手 2025 年发表过冷启动系统的论文，描述了这两层机制，我没能读到全文。各平台具体的保量数字没有可核实的公开来源。

::: details 延伸：生成式推荐对冷启动的影响
快手 [OneRec-V2](../cards/onerec.md) 的技术报告里有一组线上实验，冷启动视频的播放量下降了 36.7% 到 44.7%。作者说这个问题需要认真对待，没有给出原因和对策。见 [6.2 节](../generative/end-to-end.md)。2026 年 7 月的 [Multi-Decoder OneRec][mdonerec] 给每个目标加一个独立的解码分支，按配额合并各个分支的结果，线上新内容冷启动的指标 +2.09%。它的对照组是单解码器的 OneRec，不能与上面的数字直接比较。

级联的系统里，冷启动靠独立的召回通道和流量规则保证。换成一个模型端到端生成以后，这些机制需要重新设计。
:::

## 广告的冷启动

新广告除了没有数据，还受预算和出价的约束。

广告平台通常设有学习期。Google Ads 的[帮助文档][gads]写明，新建或调整出价策略、更换转化目标会进入学习状态，最长不超过 7 天。广告比内容推荐多出来的其他环节见 [7.7 节](../scenarios/ads.md)。

探索新广告花的是广告主的预算，探索的成本要有人承担。把不确定性的奖励与出价结合起来的想法有论文讨论，我没有找到带线上数字的公开资料。

## 与精排的关系

精排给探索提供预估值和不确定性。不确定性的估计也需要校准。

精排偏向历史数据多的物品，新物品会被系统性地低估。

探索流量产生的数据偏差较小，可以用于校准和[离线评估](./offline-eval.md)。

## 对以完单为目标的物品 Feed 的参考

完单有延迟，新物品积累完单样本比积累点击样本慢得多。冷启动阶段尤其要避免把转化还没回传的样本当作负样本，见 [2.9 节](../ranking/delayed-feedback.md)。<Badge type="warning" text="判断" />

以完单为目标的模型会偏向历史完单多的物品。新物品需要专门的曝光机制，可以先用点击率、下单率这些来得快的信号判断是否追加流量。<Badge type="warning" text="判断" />

新物品的表示可以借助内容向量，见上面的 IDProxy。百度的一篇论文在广告上用图片的视觉特征，新广告的离线 AUC 提升 0.61%。 <Badge type="info" text="仅离线" />

新用户的处理可以参考 POSO，门控的输入用累计的行为次数。

## 小结

| 问题 | 做法 |
|---|---|
| 探索放在哪里 | 单个决策点、召回、排序、全链路都有部署 |
| 探索的流量 | 公开的数字在 1% 到 5% |
| 怎样衡量收益 | 看内容池的变化，需要专门的实验设计 |
| 新用户 | 按新老程度做门控 |
| 新物品 | 内容向量解决表示，流量机制解决曝光 |
| 新广告 | 学习期；探索成本的公开资料很少 |

**自测**

1. 常规 A/B 实验为什么测不出探索的长期价值？
2. 冷启动的“表示问题”和“分配问题”各指什么？
3. POSO 对新用户问题的判断是什么？

::: details 参考答案
1. 探索发现的好内容进入内容池以后，对照组的用户也能看到，两组的差别被抹平。
2. 表示问题是新物品没有行为数据时模型怎样给出合理的估计。分配问题是由谁、按什么规则给新物品曝光。
3. 新用户的样本占比小、分布不同，信号在训练中被老用户淹没，所以要在结构上给新用户单独的通路。
:::

## 参考

论文：

- [A Contextual-Bandit Approach to Personalized News Article Recommendation][linucb]，Yahoo，WWW 2010
- [DropoutNet: Addressing Cold Start in Recommender Systems][dropoutnet]，NeurIPS 2017
- [POSO: Personalized Cold Start Modules for Large-scale Recommender Systems][poso]，快手，arXiv 2021
- [Boost CTR Prediction for New Advertisements via Modeling Visual Content][baidu]，百度，arXiv 2022
- [Long-Term Value of Exploration: Measurements, Findings and Algorithms][ltv]，Google，WSDM 2024
- [Online Matching: A Real-time Bandit System for Large-scale Recommendations][om]，YouTube，RecSys 2023
- [IDProxy][idproxy]，小红书，RecSys 2026
- [PinEqualizer: Full Funnel Content Exploration and Debiasing System at Pinterest][pineq]，KDD 2026
- [Multi-Decoder OneRec][mdonerec]，快手，arXiv 2026

文章：

- Google Ads 帮助，[About the learning period][gads]。官方对学习期的定义。

[linucb]: https://arxiv.org/abs/1003.0146
[dropoutnet]: https://papers.nips.cc/paper_files/paper/2017/hash/dbd22ba3bd0df8f385bdac3e9f8be207-Abstract.html
[poso]: https://arxiv.org/abs/2108.04690
[baidu]: https://arxiv.org/abs/2209.11727
[ltv]: https://arxiv.org/abs/2305.07764
[om]: https://arxiv.org/abs/2307.15893
[idproxy]: https://arxiv.org/abs/2603.01590
[pineq]: https://arxiv.org/abs/2607.22518
[gads]: https://support.google.com/google-ads/answer/13020501
[mdonerec]: https://arxiv.org/abs/2607.26500
