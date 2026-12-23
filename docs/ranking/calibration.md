---
title: 校准与预估准度
module: 精排 · 校准
depth: deep
verified: '2026-11'
milestones:
  - year: 2013
    name: Google 广告的校准层
    org: Google
    venue: KDD 2013
    link: https://research.google.com/pubs/archive/41159.pdf
    summary: 在模型输出之后接一层校准，用保序回归做分段线性映射，并按数据切片检查。
    adoption: mainstream
    key: true
  - year: 2014
    name: Facebook 广告点击预估
    org: Facebook
    venue: ADKDD 2014
    link: https://doi.org/10.1145/2648584.2648589
    summary: 提出归一化熵和校准比两个指标，给出负样本降采样之后还原预估值的公式。
    adoption: mainstream
    key: true
  - year: 2019
    name: Field-aware Calibration
    org: 中科院计算所等
    venue: WWW 2020
    link: https://arxiv.org/abs/1905.10713
    summary: 提出按特征取值分组衡量校准误差的指标，被后续工作普遍沿用。论文本身只有离线实验。
  - year: 2022
    name: AdaCalib
    org: 阿里
    venue: SIGIR 2022
    link: https://arxiv.org/abs/2205.07295
    summary: 为某个特征的每个取值各学一条保序的校准函数，分桶数随样本量调整。
    adoption: deployed
  - year: 2022
    name: 排序与校准联合训练
    org: Google
    venue: KDD 2022
    link: https://research.google/pubs/scale-calibration-of-deep-ranking-models/
    summary: 把排序损失和逐条的对数损失合在一起训练，在提升排序能力的同时保持预估值的尺度。
    adoption: mainstream
    key: true
  - year: 2022
    name: JRC
    org: 阿里
    venue: KDD 2023
    link: https://arxiv.org/abs/2208.06164
    summary: 模型输出两个 logit，同时满足排序和校准两个目标。阿里展示广告上线。
    adoption: deployed
  - year: 2024
    name: 稀疏正样本下的排序损失
    org: 腾讯
    venue: KDD 2024
    link: https://arxiv.org/abs/2403.14144
    summary: 发现正样本稀疏时加入少量排序损失，排序和校准都会变好。腾讯广告上线。
    adoption: deployed
    key: true
  - year: 2026
    name: Isotonic Layer
    org: LinkedIn
    venue: arXiv
    link: https://arxiv.org/abs/2603.06589
    summary: 把保序校准做成网络里的一层，与模型一起训练，取代模型之外的多套校准器。
    adoption: emerging
  - year: 2026
    name: MARCO
    org: Meta
    venue: arXiv
    link: https://arxiv.org/abs/2608.10562
    summary: 按点击意图拆分转化率的输出头。整体校准接近完美时，各意图上的偏差仍然很大。
    adoption: emerging
    key: true
---

# 校准与预估准度

::: tip 本章要点
- 校准指预估值在数值上与真实概率一致。预估转化率为 2% 的一批样本，实际转化率也应接近 2%。排序指标只看相对顺序，反映不出预估值是否准确。
- 广告的预估值要乘以出价参与竞价，数值偏差会直接改变哪条广告胜出，校准是广告精排的硬性要求。物品推荐里几个预估值相乘或加权融合时也需要校准，校准偏了，各项在排序分里的实际占比就偏了，见 [2.7 节](./fusion.md)。
- 校准方法的演变可以按两个维度看：放在模型之后还是并入模型，按整体做还是按分组做。分组越细，每组越准，样本也越少。
:::

## 为什么排得准还不够

AUC 这类排序指标只关心正样本是否排在负样本前面。把所有预估值乘以二，AUC 不变，但数值全错了。Facebook 在 2014 年的[论文][fb]里举过这个例子：模型整体高估两倍时，把预估值乘以 0.5，损失类指标明显改善，AUC 保持不变。

内容推荐主要使用排序结果，数值偏一些影响不大。广告不同，排序分通常是出价乘以预估的点击率和转化率，广告主按转化出价时，预估转化率偏高的广告会拿到更多流量，平台和其他广告主都受损。

衡量整体校准最常用的指标是预估值之和与实际值之和的比。

$$
\mathrm{PCOC}=\frac{\sum_i \hat{p}_i}{\sum_i y_i}
$$

| 符号 | 含义 |
|---|---|
| $\hat{p}_i$ | 第 $i$ 条样本的预估值 |
| $y_i$ | 第 $i$ 条样本的真实标签，转化为 1，否则为 0 |

比值为 1 表示整体无偏，大于 1 表示高估。它的缺点是不同分组的偏差会相互抵消。阿里妈妈的一篇[分享][alimama]举过例子：一组的比值是 0.5，另一组是 1.3，合起来正好是 1.0。

![校准曲线，以及整体准确而分组不准的例子](./images/calibration/calibration.svg)
*图 1：左边是校准曲线的示意，曲线偏离对角线的部分就是校准误差。右边是整体比值为 1、两个分组分别为 0.5 和 1.3 的例子。自绘。*

为了发现分组上的偏差，后来的指标改成按某个特征的每个取值分别计算偏差，再按样本量加权平均，如 [Field-RCE][field]。选哪个特征来分组需要结合业务，广告里常按广告主、计划、点位来看。

::: info 延伸专题
PCOC、ECE、Field-RCE、ECCE 各自的算法和会被什么情况误导，见[校准指标的算法与陷阱](./notes/calibration-metrics.md)。预估偏高或偏低对出价和成本的影响，见[校准误差的业务后果](./notes/calibration-business.md)。
:::

## 负采样之后的还原

训练时如果对负样本做了降采样，模型学到的是采样后的正样本率，需要还原。

$$
q=\frac{p}{p+(1-p)/w}
$$

| 符号 | 含义 |
|---|---|
| $p$ | 模型在采样后的数据上给出的预估值 |
| $w$ | 负样本的保留比例 |
| $q$ | 还原到原始分布的预估值 |

这个公式出自 Facebook 的论文。原文的例子是真实点击率 0.1%，负样本保留 1%，采样后的点击率约为 10%，用公式可以还原回去。

## 时间线

<Timeline />

## 演进过程

下图是本章各种做法之间的演进关系。箭头上写的是后一种做法针对的问题。

```mermaid
flowchart TD
  G["模型之后的全局校准<br/>保序回归"] -->|"分组上的偏差被掩盖"| F["分组校准<br/>SIR、AdaCalib、ConfCalib"]
  G -->|"加入排序损失后<br/>预估值的尺度漂移"| J["排序与校准联合训练<br/>JRC、Google、腾讯"]
  F -->|"独立的链路，<br/>每个任务和分组都要维护"| I["校准并入网络<br/>Isotonic Layer"]
  F -->|"单个输出无法<br/>在各分组上同时准确"| M["按意图拆分输出头<br/>MARCO"]
```

### 模型之后的全局校准（2013–2014）

Google 在[广告点击预估的论文][google13]里描述了最早的做法：模型输出之后接一个校准层，把预估值映射到校准后的值。映射用[保序回归](../cards/isotonic-regression.md)拟合，保证预估值的大小顺序不变。论文还要求按国家、查询主题等切片分别检查校准情况。

Facebook 的论文补充了两个指标和上面的[负采样还原](../cards/negative-sampling-correction.md)公式。这两篇论文确立的做法沿用至今。

### 模型之后的分组校准（2018–2024）

全局映射解决不了分组上的偏差。阿里从 2018 年起使用按分组做的平滑保序回归（SIR），对每个分组分别拟合校准函数。

[AdaCalib](../cards/adacalib.md) 在此基础上让分桶的数量随样本量变化，样本多的取值分得细，样本少的分得粗。它在阿里的转化率模块上与线上的 SIR 对比，转化率提升 5.05%，GMV 提升 5.47%。

分组校准的根本困难是样本量。分得越细，每组样本越少，统计出来的偏差越不可靠。华为的 ConfCalib 根据每组样本量的置信区间调整校准的力度，样本少的组少调一些。

::: info 延伸专题
阿里几代方法各自补了什么、AdaCalib 的消融、桶数和更新频率的取法，见[分组校准的细节](./notes/calibration-binning.md)。
:::

这一阶段有一个容易误解的地方。全局的保序校准基本不改变预估值的顺序，点击率的 AUC 变化很小，但乘以出价之后的排序会变。按分组做校准时，不同分组之间的相对顺序也会变。阿里的 [MBCT][mbct] 论文报告，只做保序回归，相对不做校准，线上 CTR 就提升了 8.8%。

### 排序与校准联合训练（2022–2024）

精排里加入成对或列表的排序损失可以提升排序能力，代价是预估值的尺度会漂移。Google 的[论文][scale]给过一个极端的数字：只用列表损失训练时，预估点击率整体偏离 99.6%。

解决办法是把两种损失合起来。Google 把排序损失和逐条的对数损失一起训练，预估值的偏差回到零，AUC 还提升了 0.9%，在搜索广告上线。阿里的 [JRC](../cards/jrc.md) 让模型输出两个 logit，一个对应点击，一个对应未点击，预估值由两者之差得到，在展示广告上 CTR 提升 4.4%。

腾讯的[论文][tencent]给出了不同的角度。他们发现正样本很稀疏时，对数损失给负样本的梯度非常小，模型学不好。加入少量排序损失以后，负样本的梯度变大，排序和校准同时改善。线上使用的损失是 0.9 倍的对数损失加 0.1 倍的成对损失，没有再做模型之后的校准，三个广告场景的 GMV 提升 0.55% 到 1.08%。

### 并入网络与分组自动化（2024–2026）

模型之后的校准器是一条独立的链路，每个任务、每个分组都要单独训练和维护。LinkedIn 的 [Isotonic Layer](../cards/isotonic-layer.md) 把保序映射做成网络的一层，每个分桶的权重由位置、设备、广告主等上下文生成，与主模型一起训练。论文提到，他们此前用过全局的 Platt 校准和十二个分任务的保序回归，线上都没有收益。

Meta 的 [MARCO](../cards/marco.md) 针对转化率。它发现不同类型的点击之后转化率相差近四倍，而监控显示整体校准几乎完美。把转化率的输出头按点击意图拆开后，每次点击的转化数提升 2.80%。论文还证明了一个结论：只输出一个数值的模型，无论怎样做事后校准，都无法在各个分组上同时准确。

## 实践评价

::: warning 说明
表中“落地情况”取自论文和官方资料。“主要问题”是我根据公开资料的归纳。
:::

| 做法 | 落地情况 | 主要问题 |
|---|---|---|
| 全局保序回归 | Google、Facebook 广告，至今常用 | 分组上的偏差被掩盖 |
| 分组保序回归（SIR、AdaCalib） | 阿里展示广告 | 分组细时样本少；独立链路要维护 |
| 排序损失加对数损失 | Google 搜索广告、阿里、腾讯广告 | 两项的权重要调；样本要按请求或会话组织 |
| 校准并入网络（Isotonic Layer） | LinkedIn 广告 | 与模型版本绑定，推理开销增加约 5% |
| 按意图拆分输出头（MARCO） | Meta 广告 | 需要先定义并预测意图类型 |

另外有几点经验。

新模型的校准器要用新模型自己的流量训练。LinkedIn 的[工程博客][linkedin]记录过，他们第一版深度模型的预估值比线性基线高约 40%，用旧模型流量训练的保序回归纠正不了。原因是模型只在自己选出的候选上有偏差。

校准器要比模型更新得更频繁。华为的 ConfCalib 约三十分钟重新拟合一次。

曝光样本上准不代表候选集上准。Meta 的一篇论文测量过，同一个粗排阶段的模型在曝光样本上的校准比是 1.01，在全部候选上是 1.27。

模型换成更大的主干以后校准有什么变化，我没有找到直接的工业测量。已知的间接证据是蒸馏会把教师模型的偏差带给学生模型，Meta 的 [ExFM](../cards/exfm.md) 为此专门设计了辅助的输出头。

::: info 延伸专题
排序损失、蒸馏、负采样、共用输出头对校准的影响各有多大，见[哪些训练做法会破坏校准](./notes/calibration-breakers.md)。
:::

## 对以完单为目标的物品 Feed 的参考

::: tip 说明
这一节是根据公开资料做的推断，不了解你们的排序公式和监控体系。
:::

物品推荐没有出价，校准的要求比广告低，但不能不管。预估值在三种情况下需要准确：几个预估值相乘或加权组成排序分；同一个模型的分数要在不同点位、不同品类之间比较；下游的混排或流量分配直接使用预估值。只在同一请求内按单个预估值排序时，校准的影响最小。<Badge type="warning" text="判断" />

整体的校准比不够用，至少要按品类或商家、点位、入口类型分别看。MARCO 的结果说明，不同入口进来的点击转化率可以相差数倍，整体指标完全看不出来。<Badge type="warning" text="判断" />

完单比点击稀疏得多，分组校准时样本量的问题更突出。可以采用按置信度收缩的做法，样本少的分组向整体靠拢。<Badge type="warning" text="判断" />

延迟反馈会让校准偏低。最近一段时间的完单还没有回流，用这段数据拟合校准器会低估转化率。校准用的数据要么等标签成熟，要么先按 [2.9 节](./delayed-feedback.md)的方法修正。<Badge type="warning" text="判断" />

腾讯关于排序损失的结论来自正样本率低于 2% 的点击率场景。完单更稀疏，这个做法可能同样适用，但没有公开的验证。

## 尚未解决的问题

分组校准与分组数量之间的矛盾没有通用解。分组要足够细才能发现偏差，又要足够粗才有样本。

模型之后校准和并入模型各有代价。前者要维护独立链路，后者与模型版本绑定，新模型上线时难以单独调整。

线上反馈回路让校准没有理论保证。模型的预估影响了哪些广告被展示，展示又决定了下一轮的训练数据。Google 在 2013 年的论文里就指出过这一点，至今仍是如此。

## 小结

| 阶段 | 时间 | 代表工作 | 做法 |
|---|---|---|---|
| 全局校准 | 2013–2014 | Google、Facebook | 模型之后接一条保序映射，负采样还原 |
| 分组校准 | 2018–2024 | SIR、AdaCalib | 按特征取值分别拟合校准函数 |
| 联合训练 | 2022–2024 | Google、JRC、腾讯 | 排序损失与对数损失合并 |
| 并入网络 | 2024–2026 | Isotonic Layer、MARCO | 校准成为网络的一部分，或按意图拆分输出头 |

**自测**

1. 负样本保留 1%，模型在采样数据上的预估值是 10%，还原后大约是多少？
2. 全局的保序校准基本不改变点击率的 AUC，为什么线上效果会变？
3. 整体校准比等于 1 时，为什么还要按分组检查？

::: details 参考答案
1. 代入公式，0.1 除以 0.1 加 0.9 除以 0.01，约为 0.11%。
2. 排序分是出价乘以预估值。校准改变了预估值的大小，不同出价的广告之间的排序随之改变。
3. 各分组的偏差可能一正一负相互抵消。MARCO 的例子里，整体接近完美，按点击意图分开后偏差很大。
:::

## 参考

论文：

- [Ad Click Prediction: a View from the Trenches][google13]，Google，KDD 2013
- [Practical Lessons from Predicting Clicks on Ads at Facebook][fb]，ADKDD 2014
- [Field-aware Calibration][field]，WWW 2020
- [MBCT][mbct]：Tree-Based Feature-Aware Binning for Individual Uncertainty Calibration，WWW 2022
- [AdaCalib][adacalib]：Doubly-Adaptive Calibration for Neural Predictions in Online Advertising，SIGIR 2022
- [Scale Calibration of Deep Ranking Models][scale]，Google，KDD 2022
- [JRC][jrc]：Joint Optimization of Ranking and Calibration with Contextualized Hybrid Model，KDD 2023
- [Understanding the Ranking Loss for Recommendation with Sparse User Feedback][tencent]，腾讯，KDD 2024
- [ConfCalib][confcalib]：Confidence-Aware Multi-Field Model Calibration，华为，arXiv 2024
- [UKDSL][ukdsl]：A Unified Knowledge-Distillation and Semi-Supervised Learning Framework to Improve Industrial Ads Delivery Systems，Meta，arXiv 2025
- [Isotonic Layer][isotonic]，LinkedIn，arXiv 2026
- [MARCO][marco]：Click-Intent Decomposition for Calibrated Ads Conversion Prediction，Meta，arXiv 2026

文章：

- 黄思光，[阿里妈妈展示广告预估校准技术演进之路][alimama]，2021 年。阿里展示广告几代校准方法和所用指标的回顾。
- LinkedIn Engineering，[Challenges and practical lessons from building a deep-learning-based ads CTR prediction model][linkedin]，2022 年。记录了深度模型高估和曝光偏差的问题及处理办法。

[google13]: https://research.google.com/pubs/archive/41159.pdf
[fb]: https://doi.org/10.1145/2648584.2648589
[field]: https://arxiv.org/abs/1905.10713
[mbct]: https://arxiv.org/abs/2202.04348
[adacalib]: https://arxiv.org/abs/2205.07295
[scale]: https://research.google/pubs/scale-calibration-of-deep-ranking-models/
[jrc]: https://arxiv.org/abs/2208.06164
[tencent]: https://arxiv.org/abs/2403.14144
[confcalib]: https://arxiv.org/abs/2402.17655
[ukdsl]: https://arxiv.org/abs/2502.06834
[isotonic]: https://arxiv.org/abs/2603.06589
[marco]: https://arxiv.org/abs/2608.10562
[alimama]: https://zhuanlan.zhihu.com/p/398235467
[linkedin]: https://www.linkedin.com/blog/engineering/machine-learning/challenges-and-practical-lessons-from-building-a-deep-learning-b
