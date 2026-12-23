---
title: 样本构造与标签
module: 数据与训练 · 样本
verified: '2026-11'
milestones:
  - year: 2013
    name: Google 广告点击预估
    org: Google
    venue: KDD 2013
    link: https://research.google.com/pubs/archive/41159.pdf
    summary: 对没有点击的请求按比例抽样，并给保留下来的样本加权来纠正偏差。
    adoption: mainstream
  - year: 2014
    name: Facebook 的在线样本拼接
    org: Facebook
    venue: ADKDD 2014
    link: https://quinonero.net/Publications/predicting-clicks-facebook.pdf
    summary: 把曝光流和点击流实时拼接成样本，等待窗口过后仍未点击的记为负样本。并给出负采样后的还原公式。
    adoption: mainstream
    key: true
  - year: 2016
    name: 特征时间旅行
    org: Netflix
    venue: 技术博客
    link: https://netflixtechblog.com/distributed-time-travel-for-feature-generation-389cccdd3907
    summary: 定期保存线上数据的快照，离线可以按任意历史时刻重算特征，避免用到未来的信息。
    adoption: mainstream
  - year: 2018
    name: 误点击的处理
    org: Yahoo
    venue: arXiv
    link: https://arxiv.org/abs/1804.06912
    summary: 按点击后的停留时长识别误点击。直接删除会让模型低估，后续工作改为给这些样本软标签。
    adoption: deployed
  - year: 2022
    name: Monolith 的样本拼接
    org: 字节
    venue: RecSys 2022 研讨会
    link: https://arxiv.org/abs/2209.07663
    summary: 用请求的唯一标识配对特征和行为。等待时间短的放内存，迟到几天的放磁盘。
    adoption: deployed
    key: true
  - year: 2025
    name: USD
    org: 阿里
    venue: arXiv
    link: https://arxiv.org/abs/2507.06503
    summary: 把“用户并没有留意到”的曝光识别出来，不再当作负样本。
    adoption: deployed
---

# 样本构造与标签

::: tip 本章要点
- 训练样本的定义决定了模型学到什么。什么算一次曝光、负样本怎么来、等多久才认定没有点击、哪些样本要过滤或加权，这些选择对效果的影响不亚于模型结构。
- 几乎所有的样本处理都会改变训练数据的分布，使它与线上的真实分布不同。差异要在某一处补回来：训练时加权，预估后还原，或者评估时保持原始分布。
- 这个主题的公开资料很少，许多关键问题没有公开的量化结果，例如真实曝光与下发曝光的差别。
:::

## 一条样本是怎样产生的

线上每展示一次物品，就产生一条曝光日志。用户之后的点击、转化产生行为日志。把两者按请求的标识配对，得到带标签的样本。

```mermaid
flowchart LR
  A["曝光日志"] --> J["拼接<br/>按请求标识配对"]
  B["点击与转化日志"] --> J
  J --> W["等待窗口"]
  W --> P["窗口内有行为<br/>正样本"]
  W --> N["窗口结束仍无行为<br/>负样本"]
```

负样本的含义是“等够了时间还没有点击”。等待的时间就是拼接窗口。窗口短，样本产出快、模型新，但一部分还没来得及发生的点击被错记成负样本。窗口长则相反，数据延迟大，缓存占用的内存也多。

Facebook 的[论文][fb]最早系统地描述了这种流式拼接。论文说，用可以接受的内存就能把窗口带来的偏差压到很小，而且这个偏差可以测量和修正。字节的 [Monolith](../cards/monolith.md) 提到用户可能几天后才购买，所以把等待时间短的特征放内存，等待过久的落到磁盘。

转化的等待时间比点击长得多，处理方法见 [2.9 节](../ranking/delayed-feedback.md)。

::: details 延伸：公开资料里关于窗口长度的说法
流传的一种说法是 Facebook 那篇论文研究了窗口长度的影响。实际上论文没有做窗口长度的实验，也没有给出具体时长。

一手资料里可以参照的数字只有 Twitter 的延迟反馈论文：它的评估集要等 9 小时才认为标签是干净的，训练每 10 分钟产出一个模型。从业者文章里提到点击的拼接窗口取十分钟左右，这属于个人经验。
:::

## 时间线

<Timeline />

## 几个关键的选择

### 什么算曝光

服务端把物品下发给客户端，不等于用户真的看到了它。用户可能没有滑到那个位置。把没被看到的物品当作负样本，会给模型带来噪声。

业界的做法是由客户端上报真实曝光，一般要求物品在屏幕上可见并停留一定时间。客户端上报更准确，代价是有秒到分钟级的延迟，上报链路也不如服务端日志可靠。

真实曝光相对下发曝光到底带来多少效果提升，我没有找到公开的量化结果。<Badge type="warning" text="判断" /> 阿里的 [USD][usd] 是近年少数把无效曝光作为主题的工业论文，它按用户的意图过滤掉用户没有留意的曝光。

### 负样本降采样

点击率只有百分之几甚至更低，负样本远多于正样本。只保留一部分负样本可以大幅减少训练量。

两篇早期论文给出了两种纠偏的位置。Google 的[论文][google]按请求抽样，对保留下来的未点击请求乘以抽样比例的倒数作为权重，在训练时纠偏。Facebook 按负样本抽样，训练时不管，预估之后再用公式还原，公式见 [2.11 节](../ranking/calibration.md)。

Facebook 试验了多个保留比例，效果最好的是 2.5%。它还报告，把全部数据均匀地只保留 10%，损失指标只变差 1%。

降采样对排序指标影响很小，对预估值的数值影响很大，纠偏的步骤不能省。

### 噪声样本

点击也有噪声。Yahoo 的[论文][yahoo]按点击后的停留时长识别误点击。它的后续工作指出，把误点击直接删掉会让模型低估点击率，更好的办法是保留它们，用一个辅助模型给出介于 0 和 1 之间的标签。

### 样本加权

给样本不同的权重可以改变模型优化的目标。最有名的例子是 YouTube 用观看时长给正样本加权，把点击模型变成了时长模型，见 [2.12 节](../ranking/losses.md)。

## 与精排的关系

精排的所有指标都建立在样本的定义上。同一个模型，换一种曝光的定义或者负采样的比例，AUC 和校准比都会变。

训练、评估、线上服务三处的样本分布往往各不相同。训练集做了降采样，评估集应当保持原始分布，线上面对的又是全部候选。精排工程师要清楚这三处各是什么。<Badge type="warning" text="判断" />

## 实践经验

**拼接出故障时要有保护。** Facebook 的论文记录了一种情况：点击日志因为基础设施故障延迟到达，拼接出来的样本几乎全是负样本，模型学到极低的点击率，进而减少了展示。论文的建议是训练数据的分布突然变化时，自动切断训练与拼接之间的连接。

**评估集不要降采样。** LinkedIn 的 Feed 排序论文说，在评估集上降采样负样本会抬高离线 AUC，并削弱它与线上指标的一致性。

**用离线流程重放线上的打分来核对。** 同一篇论文提到，他们用离线流程重新计算线上会话的分数，与线上日志里的分数对比，由此发现了大量线上系统的错误。

::: details 延伸：公开资料的空白
下面几个问题我检索之后没有找到公司层面的公开数据。

- 真实曝光替换下发曝光对离线和线上指标的影响。
- 机器流量、作弊点击的过滤对训练的影响。公开的只有误点击的两篇论文。
- 标签泄漏的官方案例。能找到的都是个人博客，其中一例是某个特征单独的 AUC 高达 0.96，排查后发现特征的统计窗口包含了样本当天。
- 2025 到 2026 年专门讨论拼接窗口或降采样比例的论文。
:::

## 对以完单为目标的物品 Feed 的参考

点击可以用短窗口拼接，完单需要长得多的窗口，两者不能共用一条样本流。<Badge type="warning" text="判断" />

点击本身可以分类型。Meta 的 [MARCO](../cards/marco.md) 在广告上发现，不同类型的点击之后转化率相差近四倍。物品 Feed 里从不同入口、卡片的不同区域进入详情页的点击，转化率也可能不同。可以考虑在样本里记录点击的入口或类型，见 [2.11 节](../ranking/calibration.md)。

## 小结

| 选择 | 影响 | 公开的做法 |
|---|---|---|
| 曝光的定义 | 负样本的噪声 | 客户端上报真实曝光；过滤无效曝光 |
| 拼接窗口 | 标签准确与数据新鲜的取舍 | 流式拼接，窗口外的迟到行为再补 |
| 负样本降采样 | 训练量与预估值的尺度 | 训练时加权，或预估后还原 |
| 噪声点击 | 标签的可信度 | 软标签，不直接删除 |
| 样本加权 | 优化的目标 | 按时长或价值加权 |

**自测**

1. 拼接窗口取长和取短各有什么代价？
2. 负样本降采样之后为什么必须纠偏，有哪两种位置可以做？
3. 误点击为什么不能直接删除？

::: details 参考答案
1. 窗口长，标签更准，但数据延迟大、占用缓存多。窗口短，模型更新快，但还没来得及发生的点击被错记成负样本。
2. 降采样抬高了训练数据里的正样本比例，预估值的数值会偏高。可以在训练时给保留的负样本加权，也可以在预估后用公式还原。
3. 删除后训练数据里的点击变少，模型会低估点击率。
:::

## 参考

论文：

- [Ad Click Prediction: a View from the Trenches][google]，Google，KDD 2013
- [Practical Lessons from Predicting Clicks on Ads at Facebook][fb]，ADKDD 2014
- [You Must Have Clicked on this Ad by Mistake!][yahoo]，Yahoo，arXiv 2018
- [Monolith][monolith]，字节，RecSys 2022 研讨会
- [USD][usd]，阿里，arXiv 2025
- [Feed SR][feedsr]：An Industrial-Scale Sequential Recommender for LinkedIn Feed Ranking，CIKM 2026

文章：

- Netflix Tech Blog，[Distributed Time Travel for Feature Generation][netflix]，2016 年。怎样保证特征只来自事件发生之前。

[google]: https://research.google.com/pubs/archive/41159.pdf
[fb]: https://quinonero.net/Publications/predicting-clicks-facebook.pdf
[yahoo]: https://arxiv.org/abs/1804.06912
[monolith]: https://arxiv.org/abs/2209.07663
[usd]: https://arxiv.org/abs/2507.06503
[feedsr]: https://arxiv.org/abs/2602.12354
[netflix]: https://netflixtechblog.com/distributed-time-travel-for-feature-generation-389cccdd3907
