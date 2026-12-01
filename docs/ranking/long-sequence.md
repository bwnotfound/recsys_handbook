---
title: 行为序列建模（下）：长序列与终身序列
module: 精排 · 长序列
depth: deep
verified: '2026-11'
milestones:
  - year: 2019
    name: MIMN
    org: 阿里
    venue: KDD 2019
    link: https://arxiv.org/abs/1905.09248
    summary: 用记忆网络把序列写入固定大小的记忆，由独立服务异步更新。序列长度到千级。
    adoption: superseded
    key: true
  - year: 2020
    name: SIM
    org: 阿里
    venue: CIKM 2020
    link: https://arxiv.org/abs/2006.05639
    summary: 先按类目检索出几百条相关行为，再做 target attention。线上最大长度 5.4 万。
    adoption: mainstream
    key: true
  - year: 2021
    name: ETA
    org: 阿里
    venue: arXiv
    link: https://arxiv.org/abs/2108.04468
    summary: 用哈希签名的汉明距离做检索，签名由主模型的 Embedding 生成，端到端训练。
    adoption: deployed
  - year: 2022
    name: SDIM
    org: 美团
    venue: CIKM 2022
    link: https://arxiv.org/abs/2205.10249
    summary: 取消检索阶段，直接聚合与候选落入同一哈希桶的行为，近似 target attention。
    adoption: deployed
  - year: 2023
    name: TWIN
    org: 快手
    venue: KDD 2023
    link: https://arxiv.org/abs/2302.02352
    summary: 检索阶段使用与精排阶段相同的 target attention 打分。检索范围到十万级。
    adoption: mainstream
    key: true
  - year: 2024
    name: TWIN V2
    org: 快手
    venue: CIKM 2024
    link: https://arxiv.org/abs/2407.16357
    summary: 离线把相似行为聚成簇再检索，覆盖百万级的全生命周期行为。
    adoption: deployed
  - year: 2025
    name: LONGER
    org: 字节
    venue: RecSys 2025
    link: https://arxiv.org/abs/2505.04421
    summary: 面向 GPU 的长序列 Transformer，端到端训练，在字节十多个场景全量。
    adoption: deployed
    key: true
  - year: 2025
    name: STCA
    org: 字节（抖音）
    venue: WWW 2026
    link: https://arxiv.org/abs/2511.06077
    summary: 只保留候选对历史的 cross attention，复杂度为线性。抖音全量，长度一万。
    adoption: deployed
  - year: 2026
    name: LLaTTE
    org: Meta
    venue: arXiv
    link: https://arxiv.org/abs/2601.20083
    summary: 大的序列模型放在异步的上游用户模型里，精排只使用其输出。论文报告整套方案多次上线累计的转化提升 4.3%。
    adoption: emerging
  - year: 2026
    name: SequenceO1
    org: 字节（抖音）
    venue: RecSys 2026
    link: https://arxiv.org/abs/2609.08443
    summary: 十万条历史压缩成固定大小的摘要并缓存，与最近一万条原始行为一起做 attention。
    adoption: emerging
    key: true
---

# 行为序列建模（下）：长序列与终身序列

::: tip 本章要点
- 加长行为序列是精排里收益比较确定的方向，主要障碍是成本。[target attention](../cards/target-attention.md) 的计算量随序列长度线性增长，并且依赖候选物品，无法预先计算。
- 2019 年以来的方案可以按一个维度区分：用户兴趣的表示是否依赖候选。依赖候选的精度高，但要在线计算；不依赖候选的可以离线算好再缓存，精度有损失。
- 主流方案先后经历了记忆压缩、两阶段检索、一致性检索和端到端建模。序列到十万级以后，2026 年的工作重新用上了压缩，与端到端建模搭配使用。
:::

## 成本从哪里来

[DIN](../cards/din.md)（见上一章）用 target attention 提取用户兴趣。对每个候选物品，模型给每条历史行为算一个权重，再把行为向量加权求和。

$$
\mathbf{v}_u(t)=\sum_{i=1}^{L} w_i(t)\,\mathbf{e}_i
$$

| 符号 | 含义 |
|---|---|
| $L$ | 序列长度，即使用的历史行为条数 |
| $\mathbf{e}_i$ | 第 $i$ 条历史行为的向量 |
| $t$ | 当前要打分的候选物品 |
| $w_i(t)$ | 第 $i$ 条行为对候选 $t$ 的权重，由两者的相关性决定 |
| $\mathbf{v}_u(t)$ | 用户对候选 $t$ 的兴趣向量 |

权重 $w_i(t)$ 依赖候选 $t$，而候选到请求时才确定，所以这一步无法提前算好。一次请求有 $B$ 个候选，在线计算量正比于 $B \times L$。序列从一百条加到一万条，这部分开销增加一百倍。序列特征的存储、请求时的传输和训练样本的体积也随 $L$ 增长。

各种方案因此都要做同一个取舍。兴趣表示依赖候选时精度高，计算必须放在线上。不依赖候选时可以离线算好并缓存，对具体候选的针对性会变差。图 1 按这个维度标出了各阶段方案的位置。

![各阶段方案在“是否依赖候选”维度上的位置](./images/long-sequence/pendulum.svg)
*图 1：各阶段方案在“是否依赖候选”这个维度上的位置。自绘。*

## 时间线

<Timeline />

## 演进过程

下图是本章各种做法之间的演进关系。箭头上写的是后一种做法针对的问题。

```mermaid
flowchart TD
  A["DIN、DIEN<br/>几十到上百条"] -->|"在线计算量随长度增长"| B["MIMN<br/>压缩成固定大小的记忆"]
  B -->|"记忆不依赖候选，<br/>序列越长信息越被冲淡"| C["SIM<br/>先检索，再对几百条做注意力"]
  C -->|"检索和注意力<br/>判断相关性的标准不同"| D["ETA、SDIM、TWIN<br/>两个阶段用同一种标准"]
  D -->|"仍是近似，<br/>预计算和缓存的链路复杂"| E["LONGER、STCA<br/>在完整序列上端到端建模"]
  E -->|"到十万条时<br/>存储和传输成为瓶颈"| F["SequenceO1、LLaTTE<br/>远期压缩，近期保留原始序列"]
```

### 记忆压缩：MIMN（2019）

阿里展示广告团队的 [MIMN](../cards/mimn.md) 把序列建模从请求链路里移了出去。系统上新增一个用户兴趣中心（UIC）服务，用户每产生一次行为就触发一次更新，预估服务在请求时只读取现成的兴趣状态，时延因此与序列长度无关。模型上用记忆网络把整条序列写入固定数量的记忆槽。

论文报告序列长度可以到千级。对比 [DIEN](../cards/dien.md)，线上 CTR 提升 7.5%，千次展示收入提升 6%。

MIMN 的兴趣表示完全不依赖候选。记忆容量固定，写入时也不知道之后会遇到什么候选，序列越长，与某个具体候选有关的信息越容易被冲淡。[SIM](../cards/sim.md) 的论文指出，序列再长十倍以上时，MIMN 难以准确刻画针对候选的兴趣。

### 两阶段检索：SIM（2020）

[SIM][sim] 先从全量历史里找出与候选相关的一小部分，再只对这部分做 target attention。

```mermaid
flowchart LR
  H["全量历史<br/>上万条"] --> G["GSU 检索"]
  T["候选物品"] --> G
  G --> S["相关的几百条"]
  S --> E["ESU<br/>target attention"]
  T --> E
  E --> V["兴趣向量"]
```

检索阶段称为 GSU，论文给了两种实现。hard search 直接取与候选同类目的行为，依靠一个离线建好的两级索引，第一级是用户，第二级是类目。soft search 用行为和候选的 Embedding 做近邻检索。soft search 的离线效果略好，线上部署的是 hard search，作者的说明是综合考虑了效果增益和资源消耗。

SIM 线上使用的最大序列长度是 5.4 万，CTR 提升 7.1%，千次展示收入提升 4.4%。

这个方案保留了对候选的依赖，同时把参与 attention 的行为从上万条减到几百条。它对原有系统的改动也小，新增一个索引服务即可，主模型基本不变。我认为这是它被广泛采用的主要原因。<Badge type="warning" text="判断" />

它的问题是两个阶段判断相关性的标准不同。GSU 按类目或者辅助任务学到的 Embedding 来筛选，ESU 按 attention 来计算。被 GSU 筛掉的行为，ESU 没有机会再用到。

::: info 延伸专题
索引的结构、两种检索的差距、向量怎样与主模型同步、类目以外的检索键，见[两阶段检索的实现细节](./notes/two-stage-retrieval.md)。
:::

### 一致性检索：ETA、SDIM、TWIN（2021–2024）

之后几项工作都在解决两阶段标准不一致的问题。

| 工作 | 做法 | 部署情况 |
|---|---|---|
| [ETA](../cards/eta.md)（阿里，2021） | 用 SimHash 把 Embedding 转成二进制签名，按汉明距离选出最相近的行为。签名由主模型的 Embedding 生成，随训练同步更新 | 某大型电商。相对不用长序列的模型 GMV +9.7%，同样条件下 SIM 是 +6.6% |
| [SDIM](../cards/sdim.md)（美团，2022） | 取消检索阶段。用多组哈希，把与候选落入同一个桶的行为直接聚合，近似 target attention | 美团搜索。哈希计算放在独立服务里，不增加预估时延 |
| [TWIN](../cards/twin.md)（快手，2023） | 检索阶段直接使用精排阶段的 target attention 打分 | 快手主流量。参与 attention 的长度从 $10^2$ 扩大到 $10^4$–$10^5$ |

TWIN 需要解决一个具体困难：target attention 计算量大，直接用在十万条行为上不可行。它把行为特征分成两类处理。物品自身的特征与用户、候选都无关，其投影可以预先算好并缓存。用户与物品的交叉特征被压缩成 attention 分数里的一个偏置项。

2024 年的 [TWIN V2][twin2] 继续加长序列。它在离线阶段把相似的行为聚成簇，用簇代替单条行为参与检索。论文称可以覆盖到 $10^6$ 量级，实验用的数据截断在十万条。

这类方案仍然是对完整 attention 的近似。为了把 attention 用到检索阶段，可用的特征受到限制，预计算和缓存的链路也变得复杂。

::: info 延伸专题
TWIN 的特征拆分与注意力公式、TWIN V2 的聚类参数和压缩比，见 [TWIN 与 TWIN V2 的细节](./notes/twin-details.md)。
:::

### 端到端建模：LONGER、STCA（2025）

2025 年字节的两篇论文不再做检索，直接在完整序列上建模。

[LONGER](../cards/longer.md) 是一个面向 GPU 的长序列 Transformer。它把多个行为合并成一个 token 以缩短序列，训练时使用混合精度，服务时使用 [KV cache](../cards/user-side-reuse.md)。论文在动机部分明确提到两阶段方案存在上下游不一致。LONGER 已在字节十多个场景全量。

[STCA](../cards/stca.md) 来自抖音。它去掉了历史行为之间的 self-attention，只保留候选对历史的 cross attention 并堆叠多层，复杂度由平方降为线性。同一请求的多个候选共享一次用户侧编码。训练使用较短的窗口，推理使用更长的窗口。STCA 在抖音全量，序列长度为一万。

这一步能走通依赖几个条件。推荐模型的训练和推理已经迁到 GPU。同一请求内的多个候选可以共享用户侧的计算。Meta 的 [HSTU](../cards/hstu.md) 等工作在 2024 年报告了效果随算力持续增长，为增加算力投入提供了依据。<Badge type="warning" text="判断" />

端到端建模的兴趣表示完全依赖候选，成本由 GPU 和线性复杂度的结构来承担。长度继续增加到十万时，attention 之外的开销变得突出，原始序列的存储、传输和训练吞吐都随长度增长。

::: info 延伸专题
请求级批处理、KV cache、短窗口训练、token 合并各自省多少、有什么前提，见[端到端长序列的工程手段](./notes/long-seq-engineering.md)。
:::

### 压缩与端到端混合：SequenceO1、LLaTTE（2026）

[SequenceO1](../cards/sequenceo1.md)（抖音）把历史分成两段处理。较远的十万条历史用几百到几千个可学习的原型压缩成固定大小的摘要，摘要不依赖候选，可以缓存。最近的一万条保留原始序列。候选对这两部分一起做 attention。按论文的说法，它在线上替换了原先负责终身序列的 TWIN V2 模块。

[LLaTTE](../cards/llatte.md)（Meta 广告）采用另一种分工。规模大、序列长的模型放在异步运行的上游用户模型里，精排模型只使用它的输出。论文报告 Facebook Feed 和 Reels 的转化提升 4.3%，这是整套方案多次上线累计的结果，不是单独加长序列的收益。论文还指出语义特征是模型加大后仍有收益的前提。

这两项工作对较远的历史都放弃了对候选的依赖。SequenceO1 的摘要与 MIMN 的记忆在形式上相近，都是固定大小、不依赖候选、可以异步更新。差别在于摘要的容量大得多，并且与下游的 attention 一起端到端训练，近期行为也仍以原始序列参与计算。<Badge type="warning" text="判断" />

::: info 延伸专题
各家把序列从多长加到多长、指标变了多少，收益曲线的形状，见[序列长度与收益的关系](./notes/sequence-length-gains.md)。
:::

## 实践评价

::: warning 说明
表中“落地情况”取自论文。“主要问题”和“适用情况”是我根据公开资料的归纳，没有一线经验作依据，请结合你自己的经验判断。
:::

| 路线 | 落地情况 | 主要问题 | 适用情况 |
|---|---|---|---|
| 两阶段检索，hard search（SIM） | 阿里展示广告全量 | 依赖一个质量稳定的离散 key，key 选得不合适检索就失效 | 序列刚从几百条往上加，工程资源有限 |
| 一致性检索（ETA、SDIM、TWIN） | 阿里电商、美团搜索、快手主流量 | 哈希有近似误差，预计算和缓存链路复杂 | 已有两阶段方案，检索阶段成为瓶颈 |
| 端到端（LONGER、STCA） | 字节多个场景全量 | 需要 GPU 训练和推理、KV cache、请求级批处理等配套 | 基础设施具备，时延预算允许 |
| 压缩加缓存（LLaTTE、SequenceO1） | Meta 广告、抖音全量 | 缓存的用户表示可能滞后，上下游模型的版本相互耦合 | 序列到十万级，或在线算力紧张 |
| 记忆网络（MIMN） | 已被替代 | 容量固定，不依赖候选 | 不建议采用 |

另外有几点经验。

序列里包含哪些信息，对效果的影响往往不亚于模型结构。行为类型、时间间隔、行为发生时的上下文都可以作为 token 的一部分。腾讯广告的[长序列论文][tencent]用了不少篇幅处理这些附加信息之间的相互干扰。<Badge type="warning" text="判断" />

离线拼接样本时要防止特征穿越，序列必须截止在该样本的请求时刻之前。长序列通常由离线数据和实时流两段拼成，两段的衔接处容易出错。<Badge type="tip" text="共识" />

异步更新的用户表示存在与预估服务不同步的风险。MIMN 的论文提到过这一点，压缩加缓存的方案同样需要注意。

## 对以完单为目标的物品 Feed 的参考

::: tip 说明
这一节是根据公开论文做的推断。我不了解你们系统的具体约束，这些内容只适合作为讨论的起点。
:::

转化行为稀疏，单个点位的行为不足以构成长序列。腾讯广告面对同样的问题，做法是把多个广告场景和内容域的行为合并成一条序列，再处理合并带来的问题，包括各域的特征体系不一致、不相关的特征相互干扰、不同转化目标相互干扰。对以完单为目标的点位，可以考虑把端内其他业务和其他页面的行为并入序列。

检索用的 key 不一定是类目。SIM 用类目，是因为电商场景里同类目的行为与候选高度相关。出行和本地生活场景里，时段、星期、起终点区域可能是更合适的 key，因为完单行为有明显的周期性。<Badge type="warning" text="判断" />

在线计算量正比于 $B \times L$。点位的候选数 $B$ 如果不大，同样的时延预算就能支持更长的序列，不一定要先上两阶段检索。<Badge type="warning" text="判断" />

在线算力紧张时，可以参考 LLaTTE 把计算量大的序列模型放到异步上游的做法。该论文报告的是转化指标，精排的在线开销增加很小。

## 尚未解决的问题

端到端、压缩加缓存、检索这几种路线目前并存。同样在 2026 年、同样面向十万级长度，SequenceO1 用压缩加缓存，[ECHO][echo] 仍然用检索。ECHO 用一个能看到全量历史的教师模型蒸馏出选择器，在快手做了线上实验，论文称序列分支的在线计算量比有代表性的端到端模型低约 160 倍。哪一种会成为默认方案，现在还看不出来。

STCA 用短窗口训练、长窗口推理来节省训练成本。这种外推在多长的序列上仍然有效，目前没有公开结论。

序列建模和特征交叉正在合并到同一个主干里，见 [2.12 节](./scaling.md)。

## 小结

| 阶段 | 时间 | 代表工作 | 长度 | 做法 |
|---|---|---|---|---|
| 记忆压缩 | 2019 | MIMN | 千级 | 序列写入固定大小的记忆，异步更新 |
| 两阶段检索 | 2020 | SIM | 5.4 万 | 按类目检索出几百条，再做 target attention |
| 一致性检索 | 2021–2024 | ETA、SDIM、TWIN | 十万级（TWIN） | 检索与精排使用一致的相关性标准 |
| 端到端 | 2025 | LONGER、STCA | 一万（STCA） | 在 GPU 上对完整序列建模，复杂度为线性 |
| 混合 | 2026 | SequenceO1、LLaTTE | 十万（SequenceO1） | 远期历史压缩后缓存，近期历史端到端 |

**自测**

1. 为什么 target attention 不能预先计算？
2. SIM 的 soft search 离线效果更好，线上为什么部署了 hard search？
3. SequenceO1 的摘要与 MIMN 的记忆有哪些相同和不同？

::: details 参考答案
1. 权重依赖候选物品，候选在请求到来之前未知。
2. soft search 需要在线做近邻检索，hard search 只查询一个离线建好的两级索引。作者综合效果增益和资源消耗后选择了后者。
3. 相同之处是固定大小、不依赖候选、可以异步更新。不同之处是摘要容量大得多，与下游的 target attention 一起端到端训练，并且近期行为仍保留原始序列。
:::

## 参考

论文（均有线上部署，按出现顺序）：

- [MIMN][mimn]：Practice on Long Sequential User Behavior Modeling for Click-Through Rate Prediction，KDD 2019
- [SIM][sim]：Search-based User Interest Modeling with Lifelong Sequential Behavior Data for Click-Through Rate Prediction，CIKM 2020
- [ETA][eta]：End-to-End User Behavior Retrieval in Click-Through Rate Prediction Model，arXiv 2021
- [SDIM][sdim]：Sampling Is All You Need on Modeling Long-Term User Behaviors for CTR Prediction，CIKM 2022
- [TWIN][twin]：TWo-stage Interest Network for Lifelong User Behavior Modeling in CTR Prediction at Kuaishou，KDD 2023
- [TWIN V2][twin2]：Scaling Ultra-Long User Behavior Sequence Modeling for Enhanced CTR Prediction at Kuaishou，CIKM 2024
- [HSTU][hstu]：Actions Speak Louder than Words: Trillion-Parameter Sequential Transducers for Generative Recommendations，ICML 2024
- [LONGER][longer]：Scaling Up Long Sequence Modeling in Industrial Recommenders，RecSys 2025
- [STCA][stca]：Make It Long, Keep It Fast: End-to-End 10K Long User Behavior Sequence Modeling for Billion-Scale Douyin Recommendation，WWW 2026
- [腾讯广告][tencent]：Practice on Long Behavior Sequence Modeling in Tencent Advertising，arXiv 2025
- [LLaTTE][llatte]：Scaling Laws for Multi-Stage Sequence Modeling in Large-Scale Ads Recommendation，arXiv 2026
- [SequenceO1][seqo1]：End-to-End Ultra-Long (100K) Sequence Modeling in Recommendation with Low-Rank Caching，RecSys 2026
- [ECHO][echo]：Efficient Cascade with Homogeneous Operators for Distillation-Guided 100K-Sequence Modeling，arXiv 2026

文章：

- Pinterest Engineering，[Next-Level Personalization: How 16k+ Lifelong User Actions Supercharge Pinterest's Recommendations][pinterest]。记录了 Pinterest 把首页精排的序列加到一万六千条的过程，重点在线上服务如何承受这个长度。

[mimn]: https://arxiv.org/abs/1905.09248
[sim]: https://arxiv.org/abs/2006.05639
[eta]: https://arxiv.org/abs/2108.04468
[sdim]: https://arxiv.org/abs/2205.10249
[twin]: https://arxiv.org/abs/2302.02352
[twin2]: https://arxiv.org/abs/2407.16357
[hstu]: https://arxiv.org/abs/2402.17152
[longer]: https://arxiv.org/abs/2505.04421
[stca]: https://arxiv.org/abs/2511.06077
[tencent]: https://arxiv.org/abs/2510.21714
[llatte]: https://arxiv.org/abs/2601.20083
[seqo1]: https://arxiv.org/abs/2609.08443
[echo]: https://arxiv.org/abs/2610.28569
[pinterest]: https://medium.com/pinterest-engineering/next-level-personalization-how-16k-lifelong-user-actions-supercharge-pinterests-recommendations-bd5989f8f5d3
