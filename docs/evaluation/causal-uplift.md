---
title: 因果推断与 uplift
module: 评估 · 因果与增量
verified: '2026-11'
milestones:
  - year: 2015
    name: Ghost Ads
    org: Google
    venue: MSI 工作论文
    link: https://thearf-org-unified-admin.s3.amazonaws.com/MSI/2020/06/MSI_Report_15-122.pdf
    summary: 对照组不展示广告，只记录“本来会展示的广告”，用来衡量广告带来的增量。
    adoption: mainstream
    key: true
  - year: 2017
    name: 元学习器
    org: 学界
    venue: arXiv
    link: https://arxiv.org/abs/1706.03461
    summary: 用任意的监督模型组合出个体处理效应的估计，包括 S、T、X 三种形式。
    adoption: mainstream
  - year: 2019
    name: 观测方法与随机实验的比较
    org: Meta
    venue: Marketing Science
    link: https://pubsonline.informs.org/doi/10.1287/mksc.2018.1135
    summary: 用 15 个大规模广告实验作真值，发现基于观测数据的方法普遍高估广告效果。
    adoption: mainstream
    key: true
  - year: 2020
    name: CausalML
    org: Uber
    venue: arXiv
    link: https://arxiv.org/abs/2002.11631
    summary: 开源工具包，汇集了元学习器、uplift 树等常用方法。
    adoption: mainstream
  - year: 2020
    name: 按增量出价
    org: CyberAgent
    venue: arXiv
    link: https://arxiv.org/abs/2007.04002
    summary: 按多一次曝光带来的增量转化出价，并纠正历史投放带来的偏差。
    adoption: deployed
  - year: 2022
    name: LBCF
    org: 快手
    venue: WWW 2022
    link: https://arxiv.org/abs/2201.12585
    summary: 在预算约束下改造因果森林的分裂准则，直接面向预算分配。
    adoption: deployed
  - year: 2022
    name: DPM
    org: 美团
    venue: AAAI 2023
    link: https://arxiv.org/abs/2211.15728
    summary: 不分别预估增量收益和增量成本，直接学习两者之比，用于补贴的分配。
    adoption: deployed
    key: true
  - year: 2023
    name: EFIN
    org: 腾讯
    venue: KDD 2023
    link: https://arxiv.org/abs/2306.00315
    summary: 在网络里显式地让处理特征与用户特征交互。常被用作深度 uplift 模型的基线。
    adoption: deployed
  - year: 2025
    name: Bi-DFCL
    org: 美团
    venue: NeurIPS 2025
    link: https://arxiv.org/abs/2510.19517
    summary: 用少量随机实验数据纠正大量观测数据的偏差，再面向分配目标训练。
    adoption: deployed
---

# 因果推断与 uplift

::: tip 本章要点
- 转化率预估回答“这个用户会不会转化”。补贴、发券、广告投放的决策需要另一个量：做了这件事比不做多带来多少转化。后者叫增量，或 uplift。
- 增量无法直接观测，同一个用户不可能既发券又不发券。无偏的训练数据只能来自随机实验，而随机实验的流量贵而且少。
- 预估增量只是第一步，预算有限时还要做分配。近几年工业界的方向是把预估和分配合在一起训练。
:::

## 预测与增量

$$
\tau(x) = \mathbb{E}\big[\,Y(1) - Y(0) \mid X = x\,\big]
$$

$Y(1)$ 是用户受到干预（发券、展示广告）时的结果，$Y(0)$ 是不干预时的结果，$x$ 是用户特征。$\tau(x)$ 是这类用户的平均增量。每个用户只能观测到 $Y(1)$ 和 $Y(0)$ 中的一个。

例如某类用户收到优惠时的转化率是 12%，不发优惠时是 10%，这类用户的增量是 2 个百分点。转化率模型给出的是 12%，从它看不出这 2 个百分点。

转化率高不等于增量高。按有无干预时是否转化，用户可以分成四类。<Badge type="tip" text="共识" />

| | 不干预也转化 | 不干预不转化 |
|---|---|---|
| **干预后转化** | 本来就会买，干预是浪费 | 被干预打动，干预的目标人群 |
| **干预后不转化** | 干预起了反作用 | 怎样都不买 |

转化率模型会把第一行的两类用户都排在前面。增量模型只要右上角的那一类。

## 时间线

<Timeline />

## 估计增量

最常用的是[元学习器][meta]，用普通的监督模型组合出增量的估计。

::: details 延伸：S、T、X 三种元学习器
- **S**：一个模型，把是否干预当作一个特征。预估时分别令这个特征为 1 和 0，两次输出相减。干预特征容易被其他特征淹没。
- **T**：实验组和对照组各训练一个模型，两个模型的输出相减。两个模型各自的误差会叠加。
- **X**：先按 T 的做法训练两个模型，用它们给每个样本补上没有观测到的那个结果，得到个体增量的估计值，再用模型去拟合这些估计值。适合两组样本量相差很大的情况。
:::

另一类是树模型，例如因果森林，分裂时直接以两组结果的差异最大为准则。

这些方法都要求训练数据里干预是随机分配的。美团的做法是做四周的随机实验，每天随机发放不同面额的优惠。快手用 0.1% 的流量做了两周。

## 从预估到分配

预算有限时，问题变成：把钱花在哪些用户、哪些面额上，总增量最大。这是一个背包问题。早期的做法分两步，先预估增量，再求解分配。

分配这一步的解有固定的形式：按每元钱带来的增量从高到低发，直到预算用完。最后发出去的那一份的比值是门槛，预算越紧门槛越高。<Badge type="tip" text="共识" />

例如每张券 5 元，预算 100 元，三组用户各 10 人。

| 组 | 发券后每人多下的单 | 每元的增量 |
|---|---|---|
| 甲 | 0.5 | 0.10 |
| 乙 | 0.25 | 0.05 |
| 丙 | 0.1 | 0.02 |

100 元发给甲和乙，多出 7.5 单，平均每元 0.075 单，门槛是 0.05。乙的效率低于平均水平，仍然应该发，它高于门槛。再追加 50 元只能发给丙，多出 1 单，每元 0.02 单。评估要不要追加预算时，要看新增的这一部分，不能用此前的平均效率来推。

广告的自动出价是同一个问题，门槛在那里变成了出价的系数，见[自动出价的最小必要知识](../scenarios/notes/bidding-basics.md)。

美团的系列工作指出预估准确不等于分配得好。

- [DPM][dpm] 直接学习增量收益与增量成本之比。线上四周，增量订单提升 14.3%。
- [DFCL][dfcl] 把分配的目标写进损失函数。
- [Bi-DFCL][bidfcl] 处理随机数据太少的问题，用随机实验数据训练一个纠偏的网络，再利用大量的观测数据。

快手的 [LBCF][lbcf] 是树模型的路线，把预算约束放进因果森林的分裂准则。

美团论文里的数字是按基线归一化之后的相对值。

通知的发送是同一类问题：发不发看增量，发多少受频次的约束。做法见 [7.8 节](../scenarios/push.md)。

## 评估的困难

个体的增量观测不到，不能像点击率那样逐条算误差。常用的指标是 AUUC 和 Qini：按预估的增量从高到低排序，看排在前面的用户里，实验组与对照组的实际差异累计起来有多大。

这些指标的问题不少。

- 方差大。Criteo 发布 uplift 数据集的[论文][criteo]指出，测试集要到百万量级，不同模型的 AUUC 置信区间才分得开。
- 结论不稳定。2024 年的一篇[基准研究][bench]比较了多个深度 uplift 模型，结论是没有稳定的最优模型。EFIN 在一个数据集上最好，在另一个数据集的随机实验测试集上很差。
- 只衡量排序。线上决策如果是“增量超过某个阈值就发券”，需要增量的绝对值准确，排序指标反映不了。

## 广告的增量衡量

衡量广告带来多少增量，要靠对照实验。Meta 的[研究][gordon]用 15 个大规模实验作真值，检验各种基于观测数据的方法，结论是观测方法普遍高估广告效果，加入大量用户行为变量也纠正不了。

[Ghost Ads][ghost] 是广告对照实验的标准设计。对照组的用户不展示广告，但系统记录下“本来会展示的广告”。这样两组可以在相同的条件下比较，也不用为对照组购买占位广告。

把增量用于出价的公开例子很少。CyberAgent 的[论文][lift]在一个广告主上线了一周。作者自己指出了阻力：广告平台按归因到的转化收费，按增量出价会减少平台的收入。

## 干扰

2026 年的一篇[论文][canni]指出，多商家的平台上，给一个商家发券带来的订单有一部分是从其他商家转移来的。单看被发券的商家会高估增量。这与 [5.2 节](./ab-testing.md)讲的实验干扰是同一类问题。

## 与精排的关系

增量模型的训练数据同样受精排影响。历史上谁看到了广告、谁收到了券，是排序和策略决定的，不是随机的。

精排的转化率预估高，不代表广告对这个用户有增量。两者需要不同的数据和不同的评估方法。

增量分可以作为排序公式里的一项，或者作为预算分配的输入。把增量用于广告竞价内部排序的公开资料，我没有找到。

## 对以完单为目标的物品 Feed 的参考

Feed 点位带来的完单里，有一部分是用户不看推荐也会下的，他们会通过搜索或其他入口完成。按完单数衡量点位的价值会高估。要知道推荐的真实增量，需要留出一小部分不展示或者随机展示的对照流量。<Badge type="warning" text="判断" />

如果点位上有补贴或优惠，美团和快手的流程可以直接参考：小流量随机实验收集数据，预估增量，在预算下分配。

增量模型的离线评估不可靠，上线前后都要依靠实验。

## 小结

| 问题 | 结论 |
|---|---|
| 增量与转化率的区别 | 增量是干预与不干预的差，转化率高的用户可能本来就会转化 |
| 训练数据 | 需要随机实验，流量通常在千分之几 |
| 预估之后 | 预算约束下的分配，近年倾向于与预估联合训练 |
| 评估 | AUUC、Qini 方差大，模型之间的排名不稳定 |
| 广告增量 | 观测方法高估，要用对照实验 |

**自测**

1. 为什么转化率模型不能代替增量模型？
2. 增量模型为什么需要随机实验的数据？
3. Ghost Ads 的对照组是怎样设计的？

::: details 参考答案
1. 转化率模型会把“本来就会买”的用户排在前面，对他们干预是浪费。增量模型要找的是干预后才转化的用户。
2. 历史上谁被干预是由策略决定的，被干预的用户与没被干预的用户本身就不同，直接比较得到的差异不是干预的效果。
3. 对照组不展示广告，但记录下系统本来会给他展示的广告，用这些记录与实验组里实际看到广告的用户比较。
:::

## 参考

论文：

- [Ghost Ads: Improving the Economics of Measuring Online Ad Effectiveness][ghost]，Google，2015
- [Meta-learners for Estimating Heterogeneous Treatment Effects using Machine Learning][meta]，arXiv 2017
- [A Comparison of Approaches to Advertising Measurement: Evidence from Big Field Experiments at Facebook][gordon]，Marketing Science 2019
- [CausalML: Python Package for Causal Machine Learning][causalml]，Uber，arXiv 2020
- [Unbiased Lift-based Bidding System][lift]，CyberAgent，arXiv 2020
- [A Large Scale Benchmark for Individual Treatment Effect Prediction and Uplift Modeling][criteo]，Criteo，arXiv 2021
- [LBCF: A Large-Scale Budget-Constrained Causal Forest Algorithm][lbcf]，快手，WWW 2022
- [Direct Heterogeneous Causal Learning for Resource Allocation Problems in Marketing][dpm]，美团，AAAI 2023
- [Explicit Feature Interaction-aware Uplift Network for Online Marketing][efin]，腾讯，KDD 2023
- [Decision Focused Causal Learning for Direct Counterfactual Marketing Optimization][dfcl]，美团，KDD 2024
- [Benchmarking for Deep Uplift Modeling in Online Marketing][bench]，arXiv 2024
- [Bi-Level Decision-Focused Causal Learning for Large-Scale Marketing Optimization][bidfcl]，美团，NeurIPS 2025
- [CanniUplift][canni]，KDD 2026

[ghost]: https://thearf-org-unified-admin.s3.amazonaws.com/MSI/2020/06/MSI_Report_15-122.pdf
[meta]: https://arxiv.org/abs/1706.03461
[gordon]: https://pubsonline.informs.org/doi/10.1287/mksc.2018.1135
[causalml]: https://arxiv.org/abs/2002.11631
[lift]: https://arxiv.org/abs/2007.04002
[criteo]: https://arxiv.org/abs/2111.10106
[lbcf]: https://arxiv.org/abs/2201.12585
[dpm]: https://arxiv.org/abs/2211.15728
[efin]: https://arxiv.org/abs/2306.00315
[dfcl]: https://arxiv.org/abs/2407.13664
[bench]: https://arxiv.org/abs/2406.00335
[bidfcl]: https://arxiv.org/abs/2510.19517
[canni]: https://arxiv.org/abs/2607.05242
