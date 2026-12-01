---
title: 转化预估：选择偏差、延迟反馈与稀疏正样本
module: 精排 · 转化预估
depth: deep
verified: '2026-11'
milestones:
  - year: 2014
    name: DFM
    org: Criteo
    venue: KDD 2014
    link: https://doi.org/10.1145/2623330.2623634
    summary: 把是否转化和多久之后转化放在一起建模，是延迟反馈方向的起点。
    key: true
  - year: 2018
    name: ESMM
    org: 阿里
    venue: SIGIR 2018
    link: https://arxiv.org/abs/1804.07931
    summary: 在全部曝光样本上学习点击率和“点击且转化”的概率，转化率作为中间量得到。
    adoption: mainstream
    key: true
  - year: 2019
    name: FNW
    org: Twitter
    venue: RecSys 2019
    link: https://arxiv.org/abs/1907.06558
    summary: 样本先按负样本进入训练，正反馈到达后再补一条正样本，用加权纠正偏差。
    adoption: deployed
  - year: 2019
    name: ESM²
    org: 阿里
    venue: SIGIR 2020
    link: https://arxiv.org/abs/1910.07099
    summary: 在点击和购买之间加入加购、收藏等中间行为，缓解购买样本稀疏。
    adoption: deployed
  - year: 2021
    name: DEFER
    org: 阿里
    venue: KDD 2021
    link: https://arxiv.org/abs/2104.14121
    summary: 短观察窗加样本回补，归因窗结束后把确认未转化的样本也补一次。
    adoption: mainstream
    key: true
  - year: 2021
    name: AITM
    org: 美团
    venue: KDD 2021
    link: https://arxiv.org/abs/2105.08489
    summary: 五步转化链路的多任务建模，相邻两步之间传递信息，并约束后一步概率不高于前一步。
    adoption: deployed
  - year: 2022
    name: ESCM²
    org: 蚂蚁
    venue: SIGIR 2022
    link: https://arxiv.org/abs/2204.05125
    summary: 在 ESMM 上加入反事实的正则项，从因果角度修正偏差。线上证据有正有负。
    adoption: deployed
  - year: 2023
    name: ECAD
    org: 阿里
    venue: CIKM 2023
    link: https://arxiv.org/abs/2308.04768
    summary: 以“购买且不退款”为目标，转化率和退款率级联建模，两级都处理延迟。
    adoption: deployed
    key: true
  - year: 2026
    name: TWICE
    org: 快手
    venue: arXiv
    link: https://arxiv.org/abs/2607.25404
    summary: 针对三十天的长周期转化，把转化率拆成最终转化概率和延迟分布两部分。
    adoption: emerging
---

# 转化预估：选择偏差、延迟反馈与稀疏正样本

::: tip 本章要点
- 转化预估比点击预估多出三个问题。转化模型只能在点击样本上训练，却要给全部曝光打分；转化发生得晚，训练时标签还不完整；转化的正样本少。
- 三个问题有共同的结构。真实的转化标签准确，但覆盖窄、到得晚、数量少。借用未点击的样本、尚未成熟的样本和更浅的行为可以弥补，这些信号有偏差，需要纠正。
- 近两年的工作重点从怎样纠偏转向怎样定义标签，包括净转化、长周期转化和多种归因口径。
:::

## 三个问题

点击之后才可能有转化，转化率模型的训练样本因此只有点击样本。线上打分时，模型面对的是全部候选，其中大部分不会被点击。训练和使用时的样本分布不同，这是样本选择偏差。

转化可能在点击后几分钟发生，也可能在几天后发生。模型如果每隔几分钟更新一次，新样本进入训练时大多还没有转化，只能暂时当作负样本。这是延迟反馈。

链路越往后正样本越少。点击里只有一小部分下单，下单里又只有一部分最终完成。这是正样本稀疏。

![转化预估中的样本空间不一致和标签滞后](./images/conversion/two-gaps.svg)
*图 1：左边是样本空间不一致，右边是标签滞后。自绘。*

## 时间线

<Timeline />

## 演进过程

下图是本章各种做法之间的演进关系。箭头上写的是后一种做法针对的问题。

```mermaid
flowchart TD
  B["只在点击样本上训练转化率"] -->|"线上要给全部曝光打分"| ESMM["ESMM<br/>在全部曝光样本上训练"]
  B -->|"转化有延迟，<br/>还没转化的被当成负样本"| DFM["DFM<br/>同时学转化率和延迟分布"]
  ESMM -->|"购买样本太少"| ESM2["ESM²、AITM<br/>借助加购等中间行为"]
  ESMM -->|"没有无偏性的保证"| ESCM["ESCM²<br/>逆倾向加权、双重稳健"]
  DFM -->|"批量训练，模型不够新"| FNW["FNW、ES-DFM、DEFER<br/>流式训练，观察窗加回补"]
  FNW -->|"转化后会退款；<br/>归因窗长达三十天"| NEW["ECAD、TWICE<br/>重新定义预估的目标"]
```

### 样本选择偏差：ESMM（2018）

[ESMM](../cards/esmm.md) 利用了一个恒等式。

$$
p_{\text{ctcvr}}=p_{\text{ctr}}\times p_{\text{cvr}}
$$

| 符号 | 含义 |
|---|---|
| $p_{\text{ctr}}$ | 曝光后被点击的概率 |
| $p_{\text{cvr}}$ | 点击后发生转化的概率 |
| $p_{\text{ctcvr}}$ | 曝光后既被点击又发生转化的概率 |

点击和“点击且转化”这两个标签在全部曝光样本上都有定义。ESMM 用两个共享 Embedding 的网络分别输出 $p_{\text{ctr}}$ 和 $p_{\text{cvr}}$，损失只加在 $p_{\text{ctr}}$ 和两者的乘积上。转化率网络没有直接的监督，但它在全部曝光样本上得到了训练。

ESMM 的原论文只有离线结果。它在线上的效果是由后续论文间接给出的，例如 [ESM²](../cards/esm2.md) 以它为线上对照组。

### 延迟反馈：从 DFM 到 DEFER（2014–2021）

Criteo 的 [DFM](../cards/defer.md) 最早系统地处理这个问题。它的出发点可以写成一个式子。

$$
P(\text{已观察到转化}\mid e)=p_{\text{cvr}}\times F(e)
$$

| 符号 | 含义 |
|---|---|
| $e$ | 从点击到当前时刻经过的时间 |
| $p_{\text{cvr}}$ | 最终会转化的概率 |
| $F(e)$ | 延迟分布的累积函数，即最终会转化的样本里，在 $e$ 时间内已经完成转化的比例 |

例如某类样本最终的转化率是 2%，其中 60% 的转化发生在点击后一小时内。点击后一小时去看，只能观察到 1.2% 的转化。这时把还没转化的样本都当成负样本，转化率就被低估了四成。

一条样本现在还没转化，可能是它不会转化，也可能是时间还不够。DFM 同时学习 $p_{\text{cvr}}$ 和延迟分布。论文在 Criteo 的日志上测算，如果把尚未转化的样本直接当作负样本，转化率平均被低估 21%。

DFM 是批量训练的方法。流式训练下的做法由 Twitter 的 [FNW](../cards/fnw.md) 开始：每条样本立即以负样本进入训练，正反馈到达后再补一条正样本，并用[重要性加权](../cards/importance-weighting.md)纠正由此带来的偏差。这篇论文强调了模型新鲜度的价值，它提到模型更新哪怕延迟五分钟，损失也很明显。

阿里随后的两项工作确立了现在常用的做法。ES-DFM 设一个较短的观察窗，窗内转化的记为正样本，窗外才转化的事后回补。[DEFER][defer] 在此基础上多做了一步：归因窗结束后，把确认没有转化的样本也回补一次，使训练数据的分布与真实分布一致。它在阿里展示广告上线，以加购为目标时转化率提升 8.5%，以购买为目标时提升 6%。两个数字的对照组分别是不做持续训练的模型和不做延迟修正的模型，不是 ES-DFM。

代价是存储和计算。回补需要缓存样本直到归因窗结束，训练样本量接近翻倍。

::: info 延伸专题
几种方法在样本流、权重和假设上的差别，以及各自的离线和线上数字，见[延迟反馈各方法的损失、假设与数字对照](./notes/delayed-feedback-losses.md)。公开的延迟分布和各家的窗口取值，见[观察窗与归因窗](./notes/conversion-windows.md)。
:::

### 借助浅层行为：ESM² 与 AITM（2019–2021）

购买样本太少时，可以利用点击和购买之间的中间行为。阿里的 [ESM²][esm2] 加入了加购、收藏这些节点，各步都在全部曝光样本上建模，线上转化率比 ESMM 高 3%。

美团的 [AITM](../cards/aitm.md) 处理更长的链路。它的场景是联名信用卡，用户要经过曝光、点击、申请、核卡、激活五步。AITM 让相邻两步之间传递信息，并约束后一步的概率不高于前一步。论文提到一个实际困难，这个业务的标签完整回收需要四周，线上实验的周期很长。

### 因果修正：ESCM² 及后续（2022–2024）

ESMM 没有无偏性的保证。蚂蚁的 [ESCM²](../cards/escm2.md) 在它的基础上加入了逆倾向加权和双重稳健两种正则项。在蚂蚁的保险场景，订单量比 ESMM 高 2.84% 到 4.26%。

这条路线的线上证据并不一致。蚂蚁后来的 [DCMT][dcmt] 在支付宝搜索做实验，其中复现的 ESCM² 两个版本转化率分别是 −0.22% 和 −0.02%，DCMT 自己是 +0.75%。那次的 ESCM² 由 DCMT 的作者复现，场景也不同，不能据此说它无效。可以确定的是，这类方法的效果依赖场景，倾向分很小的时候估计的方差会很大。<Badge type="warning" text="判断" />

::: info 延伸专题
两种正则的公式、实现细节和证据的强度，见 [ESMM 的已知问题与 ESCM² 的修正](./notes/esmm-issues.md)。
:::

### 重新定义标签：ECAD 与 TWICE（2023–2026）

近两年的工作更多在讨论预估的目标本身。

阿里的 [ECAD](../cards/ecad.md) 把目标定为有效转化，即购买且不退款。它用转化率和退款率两级来建模，每一级各自处理延迟，线上有效转化率提升 5.21%。2026 年的 [CASCADE][cascade] 提供了这个问题的公开数据集，并得到一个结论：两级分别建模再相乘，好于直接预估净转化率。 <Badge type="info" text="仅离线" />

快手的 [TWICE](../cards/twice.md) 针对归因窗长达三十天的转化。它沿用 DFM 的拆分，把预估值写成最终转化概率乘以延迟分布，用点击流和转化流分别更新。线上转化量提升 2.06%，预估值与实际值之比从 0.961 改善到 0.990，已经全量。

淘天的 [MAL][mal] 处理归因口径的问题。同一笔转化在不同的归因规则下会记到不同的点击上，MAL 让模型同时学习多种口径的标签，GMV 提升 2.7%。

::: info 延伸专题
浅层行为、辅助标签和退款建模的具体数字，见[正样本稀疏与转化后撤销](./notes/sparse-and-cancel.md)。
:::

## 实践评价

::: warning 说明
表中“落地情况”取自论文。“主要问题”是我根据公开资料的归纳。
:::

| 做法 | 落地情况 | 主要问题 |
|---|---|---|
| 全空间多任务（ESMM、ESM²） | 淘宝推荐，各家的常用基线 | 没有无偏保证；依赖中间行为与目标的相关性 |
| 观察窗加回补（ES-DFM、DEFER） | 阿里展示广告 | 需要缓存样本，训练量接近翻倍 |
| 转化概率乘延迟分布（DFM、TWICE） | 快手广告全量 | 要对延迟分布的形式做假设 |
| 长链路多任务（AITM） | 美团联名信用卡 | 标签回收周期长，实验慢 |
| 因果修正（ESCM²、DCMT） | 蚂蚁保险、支付宝搜索 | 效果因场景而异，方差大 |
| 净转化级联（ECAD） | 阿里某推荐场景 | 两级都有延迟，链路更复杂 |

另外有几点经验。

观察窗的长度需要自己测。公开的定量结论都来自离线实验。ES-DFM 在 Criteo 数据上的最优窗口约 15 分钟，这时能看到约 35% 的转化，超过 1 小时效果明显变差。 <Badge type="info" text="仅离线" />我没有找到公开的线上实验给出窗口长度与效果的关系。

转化类型多的时候要分组。腾讯广告的[论文][tencent-ads]提到，他们有一百多种转化类型，分到大约三十个输出塔里，样本少的转化类型从中受益更多。

离线指标与线上效果的对应关系比点击预估更弱。Pinterest 的转化模型[论文][dhen]明确写到，离线 AUC 的提升不一定带来线上收益。

转化率的数值要准。广告里预估值直接进入出价和计费，TWICE 和 Snap 的资料都把校准作为专门的环节。物品推荐里转化率要与点击率相乘，同样需要校准，见 [2.10 节](./calibration.md)。

## 对以完单为目标的物品 Feed 的参考

::: tip 说明
这一节是根据公开论文做的推断，不了解你们业务的具体链路和数据情况。
:::

完单与“购买且不退款”的结构相同，下单后取消对应购买后退款。可以参考 ECAD 的级联写法，把目标拆成点击率、点击后下单的概率、下单后完成的概率三级，后两级各自处理延迟。CASCADE 的结论支持分级建模而不是直接预估完单率。<Badge type="warning" text="判断" />

先统计自己业务里从点击到完单的延迟分布。如果大部分完单在一小时内发生，短观察窗加回补就够用。如果预约单这类长延迟的订单占比高，可以参考 TWICE 的拆分方式。<Badge type="warning" text="判断" />

链路各级的概率应当单调，完单的概率不应高于下单的概率。可以借用 AITM 的约束项。

完单样本不够时，先把点击和下单作为辅助任务。因果修正类的方法建议先用小流量验证，公开的线上结果有正有负。<Badge type="warning" text="判断" />

## 尚未解决的问题

观察窗长度与模型新鲜度之间怎样取舍，缺少公开的线上数据。腾讯的论文提到按转化的方差动态设置等待时间，新广告的预估偏差从 10% 以上降到 1% 以内，但没有公开具体的等待时长。

标签的定义还在变化。广告主只回传一部分转化类型时标签不完整，华为在 2025 年底的论文专门处理这个问题。归因规则变化时，历史样本的标签也会随之改变。

长周期转化的实验周期很长，怎样用较早的信号可靠地判断实验结果，没有通用的办法。

## 小结

| 问题 | 原因 | 主要做法 | 代表工作 |
|---|---|---|---|
| 样本选择偏差 | 只在点击样本上训练，却给全部曝光打分 | 在全部曝光上学习点击率与两者的乘积 | ESMM |
| 延迟反馈 | 训练时转化还没发生 | 短观察窗加回补；或同时学习延迟分布 | DEFER、TWICE |
| 正样本稀疏 | 链路越深样本越少 | 利用中间行为和多步约束 | ESM²、AITM |
| 目标定义 | 取消、退款、归因口径 | 级联建模净转化；多口径标签 | ECAD、MAL |

**自测**

1. ESMM 的转化率网络没有直接的监督信号，它是怎样得到训练的？
2. 把尚未转化的样本直接当作负样本，会造成什么后果？
3. DEFER 比 ES-DFM 多做了什么，为什么？

::: details 参考答案
1. 损失加在点击率和“点击率乘转化率”上，这两个标签在全部曝光样本上都有。梯度通过乘积传到转化率网络。
2. 转化率被系统性低估。DFM 在 Criteo 日志上的测算是平均低估 21%。
3. 归因窗结束后把确认未转化的样本也回补一次。这样正负样本都经过回补，训练数据的分布与真实分布一致。
:::

## 参考

论文：

- [DFM][dfm]：Modeling Delayed Feedback in Display Advertising，KDD 2014
- [ESMM][esmm]：Entire Space Multi-Task Model，SIGIR 2018
- [FNW][fnw]：Addressing Delayed Feedback for Continuous Training with Neural Networks in CTR prediction，RecSys 2019
- [ESM²][esm2]：Entire Space Multi-Task Modeling via Post-Click Behavior Decomposition，SIGIR 2020
- [ES-DFM][esdfm]：Capturing Delayed Feedback in Conversion Rate Prediction via Elapsed-Time Sampling，AAAI 2021
- [DEFER][defer]：Real Negatives Matter，KDD 2021
- [AITM][aitm]：Modeling the Sequential Dependence among Audience Multi-step Conversions with Multi-task Learning，KDD 2021
- [ESCM²][escm2]：Entire Space Counterfactual Multi-Task Model，SIGIR 2022
- [DCMT][dcmt]：A Direct Entire-Space Causal Multi-Task Framework，ICDE 2023
- [ECAD][ecad]：Entire Space Cascade Delayed Feedback Modeling for Effective Conversion Rate Prediction，CIKM 2023
- [Ads Recommendation in a Collapsed and Entangled World][tencent-ads]，腾讯广告，KDD 2024
- [DHEN 在广告转化预估中的实践][dhen]，Pinterest，WWW 2025
- [MAL][mal]：Multi-Attribution Learning Leads to Better Conversion Rate Prediction，CIKM 2025
- [CASCADE][cascade]：Modeling Cascaded Delay Feedback for Online Net Conversion Rate Prediction，WWW 2026
- [TWICE][twice]：Two-Clock, Two-Window Learning for Long-Horizon Conversion Prediction，arXiv 2026

文章：

- Snap Engineering，[Machine Learning for Snapchat Ad Ranking][snap]，2022 年。从一线角度讲等待标签成熟与模型陈旧之间的取舍。
- TangShusen，[搜广推之延迟反馈建模][tang]，2024 年。延迟反馈各类方法的分类和实现要点。

[dfm]: https://doi.org/10.1145/2623330.2623634
[esmm]: https://arxiv.org/abs/1804.07931
[fnw]: https://arxiv.org/abs/1907.06558
[esm2]: https://arxiv.org/abs/1910.07099
[esdfm]: https://arxiv.org/abs/2012.03245
[defer]: https://arxiv.org/abs/2104.14121
[aitm]: https://arxiv.org/abs/2105.08489
[escm2]: https://arxiv.org/abs/2204.05125
[dcmt]: https://arxiv.org/abs/2302.06141
[ecad]: https://arxiv.org/abs/2308.04768
[tencent-ads]: https://arxiv.org/abs/2403.00793
[dhen]: https://arxiv.org/abs/2504.08169
[mal]: https://arxiv.org/abs/2508.15217
[cascade]: https://arxiv.org/abs/2601.19965
[twice]: https://arxiv.org/abs/2607.25404
[snap]: https://eng.snap.com/machine-learning-snap-ad-ranking
[tang]: https://tangshusen.me/2024/03/24/delay-feedback/
