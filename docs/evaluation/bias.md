---
title: 偏差与去偏
module: 评估 · 偏差
verified: '2026-11'
milestones:
  - year: 2019
    name: 位置的浅层旁路
    org: YouTube
    venue: RecSys 2019
    link: https://research.google/pubs/recommending-what-video-to-watch-next-a-multitask-ranking-system/
    summary: 主模型之外加一个只输入位置等特征的浅层网络，两者的输出相加。线上服务时去掉这个旁路。
    adoption: mainstream
    key: true
  - year: 2019
    name: PAL
    org: 华为
    venue: RecSys 2019
    link: https://dl.acm.org/doi/10.1145/3298689.3347033
    summary: 把点击率拆成“被看到的概率”乘以“看到后点击的概率”，分别建模，线上只用后一项。
    adoption: mainstream
    key: true
  - year: 2020
    name: 位置特征加随机丢弃
    org: Airbnb
    venue: arXiv
    link: https://arxiv.org/abs/2002.05515
    summary: 位置直接作为模型输入，训练时随机置零，线上置零。
    adoption: deployed
  - year: 2021
    name: DPIN
    org: 美团
    venue: SIGIR 2021
    link: https://arxiv.org/abs/2106.05482
    summary: 对每个候选在每个位置上都预估一次点击率，保持训练和服务时位置的含义一致。
    adoption: deployed
    key: true
  - year: 2022
    name: 位置蒸馏
    org: 京东
    venue: arXiv
    link: https://arxiv.org/abs/2204.00270
    summary: 教师模型使用位置，学生模型不使用，通过蒸馏把教师的知识传给学生。
    adoption: deployed
  - year: 2022
    name: 广告点击率模型的位置与校准
    org: LinkedIn
    venue: 技术博客
    link: https://www.linkedin.com/blog/engineering/machine-learning/challenges-and-practical-lessons-from-building-a-deep-learning-b
    summary: 位置只进入浅层的旁路。记录了新模型上线后预估偏高的原因和处理过程。
    adoption: deployed
  - year: 2023
    name: 位置去偏的样本权重
    org: Walmart
    venue: arXiv
    link: https://arxiv.org/abs/2304.09107
    summary: 把位置偏差折算成样本权重，不改模型结构。
    adoption: deployed
  - year: 2026
    name: ConAlign
    org: 快手
    venue: arXiv
    link: https://arxiv.org/abs/2607.24092
    summary: 线上长期保留一小股随机曝光的流量，用它训练无偏的分支，再与主模型对齐。
    adoption: deployed
---

# 偏差与去偏

::: tip 本章要点
- 训练数据是上一版系统产生的。物品排在哪个位置、有没有被展示，都由旧模型决定，日志里的点击不能直接当作用户的真实偏好。
- 位置偏差是工业界处理得最多的一种。难点在于训练时知道位置，线上打分时不知道。公开的做法有四种，都有线上结果。
- [逆倾向加权](../cards/importance-weighting.md)和随机流量在理论上更彻底，公开资料里用得不多。成本、方差和估计误差是主要的顾虑。
:::

## 几种偏差

| 偏差 | 含义 |
|---|---|
| 位置偏差 | 排在前面的物品更容易被看到和点击，与内容好坏无关 |
| 曝光偏差（选择偏差） | 只有被展示的物品有标签，而展示什么是旧模型决定的 |
| 流行度偏差 | 热门物品的样本多，模型进一步偏向热门 |

曝光偏差在 [2.8 节](../ranking/conversion.md)（转化的样本空间）、[2.13 节](../ranking/playbook.md)和 [5.1 节](./offline-eval.md)已经讨论过。这一章主要讲位置偏差。

## 时间线

<Timeline />

## 位置偏差的四种处理

| 做法 | 线上怎样处理位置 | 代表 | 公开的线上结果 |
|---|---|---|---|
| 位置作为特征，训练时随机丢弃 | 置零 | Airbnb | 订单 +0.7% |
| 位置放进浅层旁路 | 去掉旁路 | YouTube、华为 PAL、LinkedIn | PAL 相对各基线 CTR 和 CVR 提升 3% 到 35% |
| 蒸馏 | 学生模型没有位置输入 | 京东广告 | CTR +1.0%，千次展示收入 +1.07% |
| 每个位置都打分 | 位置是已知的输入 | 美团搜索广告 | CTR +2.25%，千次展示收入 +2.15% |

**位置作为特征。** 最简单的做法。困难在线上：训练日志里每条样本的位置是已知的，线上打分时候选还没有排定，位置并不存在，只能填一个固定值。Airbnb 的[论文][airbnb]记录，直接把位置加入模型、线上置零，离线指标下降约 1.3%，因为模型过度依赖位置。训练时以 0.15 的概率把位置置零后，线上订单提升 0.7%。

**浅层旁路。** [YouTube 的论文][youtube]在主模型之外加一个浅层网络，只输入位置和设备等特征，两者的输出相加后计算损失。线上去掉旁路，只用主模型的输出。[PAL][pal] 的形式是相乘：点击率等于被看到的概率乘以看到后点击的概率。LinkedIn 的[博客][linkedin]解释了位置不能进主网络的原因：主网络会学到位置与其他特征之间的交互，线上没有位置时这些交互就错了。

**蒸馏。** 京东的[做法][jd]是训练一个使用位置的教师模型，再蒸馏给不使用位置的学生模型。线上只部署学生，时延不变。

**每个位置都打分。** 美团的 [DPIN](../cards/dpin.md) 认为前两种做法训练和服务时对位置的处理不一致。它对每个候选在每个位置上都预估一次，再由后续环节组合。论文提到一个现象：加了 PAL 的模型整体 AUC 低于基线，按位置分开计算的 AUC 却更高。评估位置相关的改动要按位置分层看。

PAL 的 3% 到 35% 是相对多个基线的范围，不是相对线上模型的提升。<Badge type="warning" text="判断" />

## 逆倾向加权与随机流量

逆倾向加权按物品被展示的概率的倒数给样本加权。随机流量是拿一小部分请求做随机展示，得到没有偏差的数据。

公开资料里这两种办法用得不多。

- 京东的论文说随机展示损害用户体验，逆倾向加权的效果依赖倾向估计的质量。
- YouTube 的[强化学习推荐论文][topk]使用了逆倾向加权，权重必须截断。把截断的上限放宽后，线上观看时长下降 0.52%。
- Walmart 的[广告论文][walmart]是正面的例子。它把位置偏差折算成样本权重，不改模型结构，14 天的线上实验里点击率提升 2.3%。
- 快手长期保留一小股随机曝光的流量。[ConAlign][conalign] 用它训练无偏的分支，线上活跃用户提升 0.069%，幅度很小。随机流量的比例没有公开。

::: details 延伸：完全去偏不一定更好
腾讯理财通的一篇[论文][sste]做过线上实验。近似随机的展示策略上线三周，开始时有优势，之后与基线接近。作者的结论是偏差里也包含有用的信息，例如热门物品确实更可能被喜欢，完全去掉不一定有利。
:::

::: details 延伸：浅层旁路什么时候会失效
2025 年的一篇[学术论文][hager]分析了相加形式的旁路。结论是只有同一个物品在不同位置上都出现过，或者不同位置上的物品特征分布有足够的重叠，位置的影响和内容的影响才分得开。

线上排序越强，好的物品越固定地排在前面，两者越难分开。作者建议监控点击预估的残差与位置之间的相关性。 <Badge type="info" text="仅离线" />这篇论文没有线上实验，但解释了一个工业界常见的现象：旁路在排序很强的系统的日志上效果变差。
:::

## 流行度偏差

这方面的学术论文很多。我没有找到专门处理流行度偏差并报告线上收益的公开工业资料。与之相关的线上做法是探索和冷启动的流量机制，见 [5.5 节](./explore-coldstart.md)。

## 与精排的关系

位置怎样处理，决定了预估值在不同位置之间能不能比较，也影响校准。广告按预估值乘以出价排序，位置带来的偏差会直接进入排序。

精排的日志来自上一版模型。LinkedIn 的博客记录了完整的过程：第一版深度模型上线后预估偏高约 40%，加入浅层旁路后降到约 10%，剩下的部分来自曝光偏差，靠逐步放量并用新模型自己的流量重新校准才消除。

位置特征是否进主网络、线上填什么值、离线评估是否按位置分层，这三件事要保持一致。

## 对以完单为目标的物品 Feed 的参考

Feed 是一个向下滑动的列表时，位置多，位置偏差比较明显。最省事的起点是 Airbnb 的做法：位置作为特征，训练时随机丢弃，线上置零。再进一步是把位置放进浅层的旁路。<Badge type="warning" text="判断" />

点位在页面上的位置固定、数量少时，“每个位置都打分”的代价不高。DPIN 的数据来自搜索广告，论文没有说明位置是否固定，不能直接当作固定点位的证据。<Badge type="warning" text="判断" />

评估与位置有关的改动时，指标和校准都要按位置分开看，见 [2.10 节](../ranking/calibration.md)。

位置对转化率的影响应当弱于对点击率的影响，因为转化发生在点击之后。这一点我没有找到公开的数据支持。<Badge type="warning" text="判断" />

## 小结

| 问题 | 结论 |
|---|---|
| 位置能否直接作为特征 | 可以，但要随机丢弃，线上置零 |
| 更常见的做法 | 位置只进浅层旁路，线上去掉 |
| 逆倾向加权 | 用得不多，权重要截断 |
| 随机流量 | 有公司长期保留一小股，比例和成本没有公开 |
| 流行度偏差 | 没有找到带线上收益的专门处理 |

**自测**

1. 位置为什么不适合直接放进主网络？
2. 四种位置偏差的处理各自在线上怎样对待位置？
3. 逆倾向加权在工业界用得不多的原因是什么？

::: details 参考答案
1. 主网络会学到位置与其他特征的交互。线上打分时不知道位置，这些交互就失效了。
2. 作为特征的置零；浅层旁路的去掉旁路；蒸馏的学生模型没有位置输入；每个位置都打分的把位置当已知输入。
3. 展示概率很小的样本权重很大，方差高，必须截断。效果还依赖倾向估计得准不准。
:::

## 参考

论文：

- [Recommending What Video to Watch Next: A Multitask Ranking System][youtube]，YouTube，RecSys 2019
- [PAL: A Position-bias Aware Learning Framework for CTR Prediction in Live Recommender Systems][pal]，华为，RecSys 2019
- [Top-K Off-Policy Correction for a REINFORCE Recommender System][topk]，YouTube，arXiv 2018
- [Improving Deep Learning for Airbnb Search][airbnb]，arXiv 2020
- [Deep Position-wise Interaction Network for CTR Prediction][dpin]，美团，SIGIR 2021
- [Rethinking Position Bias Modeling with Knowledge Distillation for CTR Prediction][jd]，京东，arXiv 2022
- [Self-Sampling Training and Evaluation for the Accuracy-Bias Tradeoff in Recommendation][sste]，腾讯，arXiv 2023
- [Practical Lessons on Optimizing Sponsored Products in eCommerce][walmart]，Walmart，arXiv 2023
- [Unidentified and Confounded? Understanding Two-Tower Models for Unbiased Learning to Rank][hager]，arXiv 2025
- [ConAlign][conalign]，快手，arXiv 2026

文章：

- LinkedIn Engineering，[Challenges and practical lessons from building a deep-learning-based ads CTR prediction model][linkedin]，2022 年。位置、浅层旁路、校准和放量过程都有数字。

[youtube]: https://research.google/pubs/recommending-what-video-to-watch-next-a-multitask-ranking-system/
[pal]: https://dl.acm.org/doi/10.1145/3298689.3347033
[topk]: https://arxiv.org/abs/1812.02353
[airbnb]: https://arxiv.org/abs/2002.05515
[dpin]: https://arxiv.org/abs/2106.05482
[jd]: https://arxiv.org/abs/2204.00270
[sste]: https://arxiv.org/abs/2302.03419
[walmart]: https://arxiv.org/abs/2304.09107
[hager]: https://arxiv.org/abs/2506.20501
[conalign]: https://arxiv.org/abs/2607.24092
[linkedin]: https://www.linkedin.com/blog/engineering/machine-learning/challenges-and-practical-lessons-from-building-a-deep-learning-b
