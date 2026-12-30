---
title: 本地生活与出行：时空特性与小流量
module: 场景 · 本地生活
verified: '2026-11'
milestones:
  - year: 2018
    name: Uber Eats 的多目标排序
    org: Uber
    venue: 技术博客
    link: https://www.uber.com/us/en/blog/uber-eats-recommending-marketplace/
    summary: 在转化率之外加入多样性、留存和商家公平，合成一个带系数的排序函数。
    adoption: deployed
  - year: 2022
    name: BASM
    org: 饿了么
    venue: arXiv
    link: https://arxiv.org/abs/2211.12033
    summary: 用时间和位置的上下文生成特征权重和网络参数，不同时段、地点使用不同的参数。
    adoption: deployed
    key: true
  - year: 2023
    name: FIN
    org: 饿了么
    venue: CIKM 2023
    link: https://arxiv.org/abs/2308.15703
    summary: 把长期行为按地理块和餐段切成片段分别建模，再融合。
    adoption: deployed
  - year: 2024
    name: CoFARS
    org: 美团
    venue: WWW 2024
    link: https://arxiv.org/abs/2403.12566
    summary: 按位置、餐段等上下文从长序列里选出相关的子序列。
    adoption: deployed
  - year: 2024
    name: SwAN
    org: 美团
    venue: RecSys 2024
    link: https://arxiv.org/abs/2408.07278
    summary: 新场景借用相似旧场景的表示，上线新场景不需要重新训练。
    adoption: deployed
    key: true
  - year: 2024
    name: 地图上的排序
    org: Airbnb
    venue: arXiv
    link: https://arxiv.org/abs/2407.00091
    summary: 地图上用户的注意力随着离地图中心的距离衰减，据此修改排序和展示的数量。
    adoption: deployed
  - year: 2025
    name: GCRank
    org: 京东
    venue: arXiv
    link: https://arxiv.org/abs/2601.02361
    summary: 外卖广告的排序，把个人、群体、实时三类上下文的理解作为模型的主要任务。
    adoption: deployed
  - year: 2026
    name: TS-GEAR
    org: 阿里
    venue: arXiv
    link: https://arxiv.org/abs/2611.12180
    summary: 把商家 ID 拆成地理前缀和语义后缀，生成候选时就保证可以送达。
    adoption: deployed
    key: true
---

# 本地生活与出行：时空特性与小流量

::: tip 本章要点
- 外卖、到店、出行这类业务与内容推荐的主要差别是位置和时间。位置决定哪些候选有效，送不到的商家不是低分而是不能出现。时间和地点还会改变整个需求的分布，同一个用户午餐和晚餐、在公司和在家的选择不同。
- 公开的工作主要是把时空信息放进模型的不同位置：当作特征、用来生成参数、用来筛选行为序列。
- 公开资料集中在外卖。出行平台和到店业务的排序、供给进入排序分、下单后取消的预估，这几个方面我没有找到可用的公开资料。
:::

## 场景的特点

| 特点 | 带来的问题 |
|---|---|
| 候选受位置限制 | 配送范围外的商家无效；范围随运力、天气变化 |
| 需求随时间和地点变化 | 一个模型要拟合多个差别很大的分布 |
| 订单要线下履约 | 用户喜欢不等于能按时完成 |
| 场景多而且寿命短 | 活动、新城市、新品类的数据都少 |

## 时间线

<Timeline />

## 位置决定候选是否有效

配送范围通常在召回阶段过滤。阿里的 [TS-GEAR][tsgear] 针对生成式召回处理这个问题。生成式方法直接生成商家的 ID，生成出来的商家可能送不到。它把商家 ID 拆成地理前缀和语义后缀，生成时先确定地理位置，保证结果在可送达的范围内。论文说配送范围不是固定半径，会随运力、天气和距离变化。线上广告收入提升 4.2%。

论文还提到，在公开的签到数据集上这个方法的优势只有线上的一小部分，因为公开数据没有可达性的约束。本地生活的方法很难用公开数据集评估。

## 时间和地点怎样进入模型

| 放在哪里 | 做法 | 代表 | 线上结果 |
|---|---|---|---|
| 特征 | 时段、星期、地理块作为普通特征 | 各家的基线 | |
| 参数 | 用时空上下文生成特征权重和网络参数 | 饿了么 [BASM](../cards/basm.md) | 点击率 +6.51% |
| 行为序列的筛选 | 按地理块、餐段切分或挑选历史行为 | 饿了么 [FIN](../cards/fin.md)、美团 [CoFARS](../cards/cofars.md) | 点击率 +5.7%、+4.6% |
| 候选集 | 按位置过滤或生成 | TS-GEAR | 广告收入 +4.2% |

[BASM][basm] 的做法与 [2.10 节](../ranking/multi-scenario.md)的多场景建模相同，把时段和位置的组合看作场景，用它生成参数。

[FIN][fin] 和 [CoFARS][cofars] 处理长序列。用户的全部历史里，与当前时间、地点相关的只是一部分。FIN 按地理块和餐段把历史切成片段。CoFARS 按上下文挑选子序列，挑选的过程与候选无关，每个请求只算一次。这与 [2.5 节](../ranking/long-sequence.md)按候选的类目检索是同一个思路，检索的条件换成了时空上下文。

::: details 延伸：时间特征要挑选
饿了么 2023 年的一篇[论文][stfeat]做了时空特征的消融。结论是“星期几”的收益最稳定，时间段的收益不如预期。论文还发现自注意力会破坏行为序列里的时空信息，改成加入“行为与当前请求的时间差”这个特征。
:::

## 供给与履约

模型学的是用户的偏好，平台要的是能按时完成的订单。运力、出餐时间怎样进入排序，公开资料很少。

- Uber 2018 年的[博客][uber18]把它写成探索方向：根据预测的骑手位置提高运力充足的商家的排名，压低取餐慢的商家。
- 饿了么 2021 年的一篇论文预估履约时长和用户对时长的偏好，把它们加入排序分。我只读到转述。
- DoorDash 的首页排序模型把商家的配送时长、距离作为特征。同样只有转述。

业务指标的口径上，Airbnb 的[论文][airbnb-map]报告的是“未取消的订单”。

## 同一个人换了收货地址

周一中午在公司，周六中午在家。只用“午餐”过滤历史，召回的常点餐厅可能一家也送不到。把公司附近的行为全删掉，又丢掉了用户爱吃川菜、通常点一人份这些可以带走的信息。

[一项外卖推荐研究][more-hh]把两种目的分开处理。找熟店的 RepRec 看以前下单时的情境和现在有多像。找新店的 ExpRec 还借用相似用户和其他人的情境信息。一个简单的验证办法是分别统计当前地址能送到的老店数，以及最后买的店在这个地址有没有买过。全平台第一次买、换地址第一次买、熟店换分店，代表三种不同的冷启动。<Badge type="info" text="仅离线" />

[京东小时购][more-jj]把这个问题再往商品层推进了一步。门店是否可履约先由地理信息系统判断，排序还要比较距离、配送费和预计送达时间。附近页面能直接比较本地报价，主站首页则可能同时出现一件明天到的便宜商品和一件半小时到的同款。按商品编号去重以前要想清楚，用户是不是正在比较这两种履约方式。

若页面只能留一张卡，可以在卡上保留两种报价，也可以替用户选一种。前者要记录用户看到的每种报价，后者要记录落选的原因。否则，日志里只看到近店成交更多，分不清是用户选了近店，还是系统从没让远店出现。两阶段的截断和样本口径见[门店、商品与层级推荐](./store-item.md)。<Badge type="warning" text="判断" />

## 小流量

本地生活的场景多而且变化快。美团的 [SwAN](../cards/swan.md) 提到他们每月上线和下线两百多个场景，新场景每天只有几千到几万次曝光。它的做法是给场景之间建立相似关系，新场景借用相似旧场景的表示，不需要重新训练。线上点击率比 [PLE](../cards/ple.md) 高 5.64%，小场景上提升最大。

新地区的问题类似。美团 Keeta 的 [UME][ume] 处理新城市的到达时间预估。新城市没有历史统计特征，它在训练时用一个只含实时特征的分支模拟这种情况。这是时间预估而不是排序，思路可以借用。

新商家没有统计特征。Airbnb 的[做法][airbnb20]是用地理上邻近的房源的平均值代替默认值，新房源的订单提升 14%。

## 2025 年以后

- 京东的 [GCRank][gcrank] 用在外卖广告的排序上，线上点击率提升 5.07%，转化率提升 4.71%，时延增加约 2 毫秒。
- Uber 2026 年的[博客][uber26]介绍了新一代的餐厅推荐：特征的新鲜度从一天以上缩短到秒级，改为列表级的打分。文中说明没有 A/B 数字，并把配送半径和位置约束列为生成式推荐还没有解决的问题。

## 与精排的关系

召回按配送范围过滤以后，精排的训练数据也只包含范围内的商家。

时空信息的收益主要来自生成参数和筛选序列，不来自增加更多的时空特征。

午晚高峰的请求量集中。FIN 的论文提到午高峰接近一万 QPS，时延在几十毫秒。

## 对以完单为目标的物品 Feed 的参考

出行和本地生活业务的 Feed 点位同样受时间和地点影响。用时空上下文筛选行为序列、生成参数，这些做法可以直接试。<Badge type="warning" text="判断" />

以完单为目标时，业务指标建议用未取消的口径，与 Airbnb 的做法一致。下单后取消的预估没有公开的专门工作，可以参考的是电商的退款预估，见 [2.8 节](../ranking/conversion.md)。

点位流量小时，SwAN 的思路值得参考：从相似的大场景借用表示，见 [2.10 节](../ranking/multi-scenario.md)。

## 公开资料的空白

- 出行平台（网约车）的推荐和广告排序。
- 到店业务的排序。
- 距离对转化的影响的系统量化。
- 运力、供需进入排序分的线上证据。
- 下单后取消的预估。

## 小结

| 问题 | 公开的做法 |
|---|---|
| 位置约束 | 召回阶段过滤；生成式方法把地理位置编进 ID |
| 时空改变分布 | 生成参数；按时空筛选行为序列 |
| 履约 | 配送时长、距离作为特征；直接进排序分的证据少 |
| 新场景、新地区 | 借用相似场景的表示；模拟缺少统计特征的情况 |
| 完单口径 | 用未取消的订单作指标 |

**自测**

1. “送不到的商家不是低分而是无效”对模型设计意味着什么？
2. 时空信息可以放在模型的哪几个位置？
3. SwAN 怎样处理数据很少的新场景？

::: details 参考答案
1. 可达性是硬约束，要在候选生成时保证，不能指望模型学出一个低分。生成式方法要在 ID 的设计或解码过程中体现位置。
2. 作为普通特征；生成特征权重和网络参数；筛选或切分行为序列；决定候选集。
3. 建立场景之间的相似关系，新场景借用相似旧场景的表示，按相似度选择专家，不重新训练。
:::

## 参考

论文：

- [Li 等，Recommender for Its Purpose: Repeat and Exploration in Food Delivery Recommendations][more-hh]
- [BASM: A Bottom-up Adaptive Spatiotemporal Model for Online Food Ordering Service][basm]，饿了么，arXiv 2022
- [Fragment and Integrate Network (FIN)][fin]，饿了么，CIKM 2023
- [Exploring the Spatiotemporal Features of Online Food Recommendation Service][stfeat]，饿了么，SIGIR 2023
- [Context-based Fast Recommendation Strategy for Long User Behavior Sequence in Meituan Waimai][cofars]，美团，WWW 2024
- [Scene-wise Adaptive Network for Dynamic Cold-start Scenes Optimization in CTR Prediction][swan]，美团，RecSys 2024
- [Learning to Rank for Maps at Airbnb][airbnb-map]，arXiv 2024
- [Improving Deep Learning for Airbnb Search][airbnb20]，arXiv 2020
- [GCRank][gcrank]，京东，arXiv 2025
- [UME: A Unified Meta-Generalization Framework for Cross-Domain ETA][ume]，美团，KDD 2026
- [TS-GEAR: Taobao Shangou GEnerative Ad Retrieval][tsgear]，阿里，arXiv 2026

文章：

- [京东，京东 LBS 推荐算法实践][more-jj]
- Uber Engineering，[Food Discovery with Uber Eats: Recommending for the Marketplace][uber18]，2018 年。多目标约束优化的推导和系数的调法。
- Uber Engineering，[Next-Gen Restaurant Recommendation][uber26]，2026 年。

[basm]: https://arxiv.org/abs/2211.12033
[fin]: https://arxiv.org/abs/2308.15703
[stfeat]: https://arxiv.org/abs/2308.04019
[cofars]: https://arxiv.org/abs/2403.12566
[swan]: https://arxiv.org/abs/2408.07278
[airbnb-map]: https://arxiv.org/abs/2407.00091
[airbnb20]: https://arxiv.org/abs/2002.05515
[gcrank]: https://arxiv.org/abs/2601.02361
[ume]: https://arxiv.org/abs/2606.00979
[tsgear]: https://arxiv.org/abs/2611.12180
[uber18]: https://www.uber.com/us/en/blog/uber-eats-recommending-marketplace/
[uber26]: https://www.uber.com/us/en/blog/next-gen-restaurant-recommendation/
[more-hh]: https://arxiv.org/pdf/2402.14440
[more-jj]: https://segmentfault.com/a/1190000043632802
