---
title: 从批式到流式：增量与在线学习
module: 数据与训练 · 模型更新
verified: '2026-11'
milestones:
  - year: 2013
    name: FTRL
    org: Google
    venue: KDD 2013
    link: https://doi.org/10.1145/2487575.2488200
    summary: 线性模型的在线学习算法，逐条样本更新，适合稀疏特征。
    adoption: mainstream
  - year: 2014
    name: Facebook 广告点击预估
    org: Facebook
    venue: ADKDD 2014
    link: https://quinonero.net/Publications/predicting-clicks-facebook.pdf
    summary: 最早公开量化了更新频率的收益：从每周训练改为每天训练，损失指标改善约 1%。
    adoption: mainstream
    key: true
  - year: 2020
    name: IncCTR
    org: 华为
    venue: KDD 2020
    link: https://arxiv.org/abs/2009.02147
    summary: 只用新数据做增量训练，用旧模型做蒸馏防止遗忘。论文只有离线结果。
  - year: 2021
    name: LinkedIn 的增量训练
    org: LinkedIn
    venue: arXiv
    link: https://arxiv.org/abs/2108.13299
    summary: 增量训练把训练时间减少七成，并明确指出需要定期从头重训。
    adoption: deployed
    key: true
  - year: 2022
    name: Ekko
    org: 北大等
    venue: OSDI 2022
    link: https://www.usenix.org/conference/osdi22/presentation/sima
    summary: 模型更新的推送系统，把更新延迟从几十分钟降到 2.4 秒，并支持回滚。
    adoption: deployed
  - year: 2022
    name: Monolith
    org: 字节
    venue: RecSys 2022 研讨会
    link: https://arxiv.org/abs/2209.07663
    summary: 稀疏参数分钟级同步到线上，稠密参数按天同步。流式训练的参考架构。
    adoption: deployed
    key: true
  - year: 2024
    name: LiRank
    org: LinkedIn
    venue: KDD 2024
    link: https://arxiv.org/abs/2402.06859
    summary: 多轮增量训练，用正则项约束参数不要偏离太远。训练时间减少 96%。
    adoption: deployed
  - year: 2025
    name: Foundation-Expert
    org: Meta
    venue: arXiv
    link: https://arxiv.org/abs/2508.02929
    summary: 基座模型流式训练。给出了更新间隔从分钟放宽到小时、天时效果的下降幅度。
    adoption: deployed
    key: true
---

# 从批式到流式：增量与在线学习

::: tip 本章要点
- 推荐的数据分布变化很快，模型越新效果越好。更新方式从每周、每天的全量重训，发展到增量训练，再到分钟级的流式训练。
- 更新得越频繁，风险越多。标签还不完整、异常数据直接进入模型、模型逐渐遗忘旧的规律，每缩短一档更新间隔就要多加一层保护。
- 常见的折中是稀疏参数更新得快、稠密参数更新得慢。Embedding 分钟级推送，网络部分按天更新。
:::

## 新鲜度值多少

公开资料里量化过更新频率收益的不多。

| 来源 | 对比 | 结果 |
|---|---|---|
| Facebook，2014 | 每周训练改为每天训练 | 归一化熵改善约 1% |
| 华为 IncCTR，2020 | 模型停止更新 5 天 | AUC 下降 0.66%，离线 |
| 字节 [Monolith](../cards/monolith.md)，2022 | 公开数据集上同步间隔 5 小时、1 小时、30 分钟 | AUC 为 79.66、79.78、79.80，批式约 79.42 |
| Meta，2025 | 基座模型的更新间隔从分钟放宽到 1、6、24 小时 | 归一化熵分别变差 0.10%、0.27%、0.55% |

从这几组数字看，收益随更新间隔缩短而递减，但到小时级和分钟级仍然存在。广告精排从每天更新改为分钟级更新的线上数字，我没有找到公开资料。

::: info 延伸专题
训练用多长时间的数据、历史加长的收益在哪里饱和、旧数据要不要留，见[训练数据用多久](./notes/data-window.md)。
:::

## 时间线

<Timeline />

## 三种更新方式

### 定期全量重训

每隔一段时间用全部历史数据从头训练。最简单，也最稳定，问题是慢。数据量大了以后，一次训练可能占满整个更新周期。

### 增量训练

从上一版模型出发，只用新到的数据继续训练。LinkedIn 的[论文][linkedin]报告训练时间减少 71%，线上收入指标与全量重训没有显著差别。

增量训练的问题是遗忘和偏移的累积。模型只看新数据，会逐渐偏向最近的分布。应对办法有两类。华为的 [IncCTR][incctr] 用旧模型做蒸馏，[LiRank](../cards/lirank.md) 加一个正则项，约束重要的参数不要偏离太远。

即使有这些措施，仍然需要定期从头重训。LinkedIn 的论文说得很直接：周期性的冷启动是必需的。他们每 16 轮增量之后重训一次。

### 流式训练

样本产生后几分钟内就进入训练，模型持续更新。字节的 [Monolith][monolith] 是公开的参考架构。它的一个关键设计是区别对待两类参数：稀疏的 Embedding 变化快、每次只有一小部分被更新，每隔几分钟把更新过的部分同步到线上；稠密的网络参数变化慢，每天同步一次。

并非所有模型都适合流式更新。Pinterest 的 [TransAct](../cards/transact.md) 是每周从头重训两次，论文说不重训的话，它带来的收益会在两周内逐渐消失。

## 流式训练的保护机制

模型直接从线上数据流学习，任何数据问题都会很快反映到线上。公开资料里提到的保护措施有四类。

**数据异常时切断训练。** Facebook 2014 年的论文就提出，训练数据分布突然变化时，自动断开训练与样本拼接的连接，见 [3.4 节](./samples.md)。

**新模型上线前校验。** 微软的一篇[论文][trinity]规定，新的模型检查点只有通过 AUC 和校准比的校验才能上线。去掉这道校验以后，线上 AUC 从 0.726 掉到 0.543。

**回滚。** [Ekko][ekko] 监控线上的服务指标，发现更新有害就回滚。

**逐步放量。** 快手的做法是新模型先在小流量上运行，监控到不稳定就中止。

::: details 延伸：遗忘与周期性的分布变化
京东的一篇[论文][jd]观察到一个现象：每天零点模型的 AUC 会突然下降。作者的解释是流式训练的模型一直在适应当前时段的数据，到了零点，用户的行为模式切换，模型已经遗忘了这个时段的规律。他们让模型保留不同时段的知识，线上 CTR 提升 2.62%。

这个结论来自单一平台，但它说明了流式训练的一个固有问题：追得越紧，对周期性规律的记忆越差。
:::

## 大模型带来的新问题

模型主干加大以后，更新的成本上升了。

阿里的一篇[论文][tbg]提到，用 [HSTU](../cards/hstu.md) 这样的结构，一天的新数据全量训练要 5 天，训练速度跟不上数据产生的速度。他们改为按用户分桶做局部的增量训练。

Meta 的 [Foundation-Expert](../cards/foundation-expert.md) 让基座模型流式训练，下游的小模型使用它产出的表示。上面表格里的数字就来自这篇论文，它说明大模型同样需要保持新鲜。

除了这两处，对大规模序列主干做分钟级更新的线上数字，公开资料里很少。

::: details 延伸：同步本身的成本
Embedding 表很大时，把更新同步到线上本身就要花时间。一篇系统论文估算，200TB 的表即使只同步 10% 的增量，在 100G 的网络下也要 26 分钟以上。这是稀疏参数只同步“更新过的部分”的原因。
:::

## 与精排的关系

更新方式决定了离线实验该怎么做。线上的模型在持续更新，离线评估如果只训练一次再测试，评估的不是同一个对象。离线实验需要按时间顺序模拟更新的过程。<Badge type="warning" text="判断" />

流式更新的主体是用户和物品的 Embedding。模型越大、序列越长，更新通路越贵。

## 对以完单为目标的物品 Feed 的参考

完单的标签延迟长，流式训练时最新的样本大多还没有完单标签，能及时使用的是点击、下单这些较快的信号。完单标签的修正要走 [2.9 节](../ranking/delayed-feedback.md)的回补方案。直接针对完单目标做流式更新的量化结果，公开资料里没有。

可以借鉴的做法是稀疏参数分钟级更新、稠密参数按天更新，再加上线前的 AUC 和校准比校验。预估的点击率和转化率如果要相乘，或者与其他目标融合，校准比的校验不能省。<Badge type="warning" text="判断" />

## 小结

| 方式 | 更新间隔 | 优点 | 问题 |
|---|---|---|---|
| 全量重训 | 天到周 | 稳定 | 慢，成本高 |
| 增量训练 | 小时到天 | 快，省资源 | 遗忘和偏移累积，要定期重训 |
| 流式训练 | 分钟 | 最新 | 标签不全，异常数据直接进模型，需要多层保护 |

**自测**

1. 增量训练为什么还需要定期从头重训？
2. 流式训练里稀疏参数和稠密参数为什么用不同的同步频率？
3. 流式训练有哪几类保护措施？

::: details 参考答案
1. 模型只看新数据，偏移和遗忘会累积。LinkedIn 的论文明确说周期性的冷启动是必需的。
2. Embedding 变化快，每次只有一小部分被更新，适合频繁地只同步变化的部分。网络参数变化慢，整体同步一次的成本高，按天同步。
3. 数据异常时切断训练，新模型上线前校验 AUC 和校准比，回滚，逐步放量。
:::

## 参考

论文：

- [Ad Click Prediction: a View from the Trenches][google]，Google，KDD 2013
- [Practical Lessons from Predicting Clicks on Ads at Facebook][fb]，ADKDD 2014
- [IncCTR][incctr]：A Practical Incremental Method to Train Deep CTR Models，华为，KDD 2020
- [Incremental Learning for Personalized Recommender Systems][linkedin]，LinkedIn，arXiv 2021
- [Ekko][ekko]：A Large-Scale Deep Learning Recommender System with Low-Latency Model Update，OSDI 2022
- [Monolith][monolith]，字节，RecSys 2022 研讨会
- [Always Strengthen Your Strengths: A Drift-Aware Incremental Learning Framework for CTR Prediction][jd]，京东，SIGIR 2023
- [LiRank][lirank]：Industrial Large Scale Ranking Models at LinkedIn，arXiv 2024
- [Foundation-Expert][fe]，Meta，arXiv 2025
- [TBGRecall][tbg]，阿里，arXiv 2025
- [Trinity][trinity]，微软，WWW 2026

[google]: https://doi.org/10.1145/2487575.2488200
[fb]: https://quinonero.net/Publications/predicting-clicks-facebook.pdf
[incctr]: https://arxiv.org/abs/2009.02147
[linkedin]: https://arxiv.org/abs/2108.13299
[ekko]: https://www.usenix.org/conference/osdi22/presentation/sima
[monolith]: https://arxiv.org/abs/2209.07663
[jd]: https://arxiv.org/abs/2304.09062
[lirank]: https://arxiv.org/abs/2402.06859
[fe]: https://arxiv.org/abs/2508.02929
[tbg]: https://arxiv.org/abs/2508.11977
[trinity]: https://arxiv.org/abs/2603.00502
