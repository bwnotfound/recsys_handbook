---
title: 精排模型的 scaling：从 MLP 到统一 Transformer
module: 精排 · scaling
depth: deep
verified: '2026-11'
milestones:
  - year: 2022
    name: DLRM 的 scaling 研究
    org: Meta
    venue: arXiv
    link: https://arxiv.org/abs/2208.08489
    summary: 在数据量、参数量、算力三个维度上测量 DLRM 的收益，结论是加参数的收益已接近耗尽。
  - year: 2024
    name: HSTU
    org: Meta
    venue: ICML 2024
    link: https://arxiv.org/abs/2402.17152
    summary: 序列式的统一主干。效果随训练算力按幂律增长，跨三个数量级，线上排序指标提升 12.4%。
    adoption: deployed
    key: true
  - year: 2024
    name: Wukong
    org: Meta
    venue: ICML 2024
    link: https://arxiv.org/abs/2403.02545
    summary: 堆叠 FM 构成可以放大的交叉主干。离线实验中算力跨两个数量级仍有收益，论文未声明线上部署。
  - year: 2025
    name: ExFM
    org: Meta
    venue: WWW 2025
    link: https://arxiv.org/abs/2502.17494
    summary: 万亿参数的模型离线运行，线上的小模型通过蒸馏学习它的输出。
    adoption: deployed
  - year: 2025
    name: MTGR
    org: 美团
    venue: CIKM 2025
    venueUnverified: true
    link: https://arxiv.org/abs/2505.18654
    summary: 在 HSTU 主干上保留原有的交叉特征，单样本计算量为原模型的 65 倍，外卖主流量上线。
    adoption: deployed
  - year: 2025
    name: RankMixer
    org: 字节
    venue: CIKM 2025
    venueUnverified: true
    link: https://arxiv.org/abs/2507.15551
    summary: 特征切成 token，结构针对 GPU 设计。参数从 1580 万加到 11 亿，时延基本不变，抖音全量。
    adoption: mainstream
    key: true
  - year: 2025
    name: OneTrans
    org: 字节
    venue: WWW 2026
    link: https://arxiv.org/abs/2510.26104
    summary: 序列特征和非序列特征进入同一个 Transformer，配合跨请求的 KV cache。
    adoption: deployed
    key: true
  - year: 2026
    name: ULTRA-HSTU
    org: Meta
    venue: arXiv
    link: https://arxiv.org/abs/2602.16986
    summary: HSTU 的下一代。物品与动作合成一个 token，注意力改成稀疏形式，后面的层只处理最近的一段序列。全量上线。
    adoption: deployed
  - year: 2026
    name: Kunlun
    org: Meta
    venue: arXiv
    link: https://arxiv.org/abs/2602.10016
    summary: 每层包含一个序列块和一个交互块，两者交换信息。用于 Meta 广告。
    adoption: emerging
  - year: 2026
    name: TokenMixer-Large
    org: 字节
    venue: arXiv
    link: https://arxiv.org/abs/2602.06563
    summary: RankMixer 的加深版本，解决加深后的训练问题，线上模型 70 亿参数。
    adoption: emerging
---

# 精排模型的 scaling：从 MLP 到统一 Transformer

::: tip 本章要点
- 2024 年以前，加大精排模型的稠密部分（Embedding 之上的网络）基本没有收益。原因有三个：交叉模块堆叠后效果不升，Embedding 加大后出现坍缩，模型对 GPU 的利用率很低。
- 2024 年之后的工作找到了可以重复堆叠、在 GPU 上高效运行的计算单元，并把特征交叉和序列建模合并到同一个主干。各家方案的主要差别在于怎样把异构的输入切成 token，以及哪些参数共享。
- 公开的 scaling 证据比通常印象里的弱。多数实验的横轴只跨一到两个数量级，收益是零点几个百分点的离线指标。转化类和中等规模的场景里，加大模型的收益明显更小，数据不足时可能为负。
:::

## 以前为什么加大没有用

精排模型的参数绝大部分在 Embedding 表里。Embedding 之上的网络长期只有千万级参数，多次尝试加大都没有稳定的收益。Meta 在 2022 年做过一次[系统的测量][ardalani]，在数据量、参数量、算力三个维度上拟合 DLRM 的收益曲线，结论是加参数的收益已接近耗尽，继续提升要靠增加数据。

后来的论文给出了几方面的原因。

交叉模块本身不适合堆叠。[DCN V2](../cards/dcn-v2.md) 这类结构加深加宽以后效果不再提升，有的还出现训练不稳定。

Embedding 存在坍缩。腾讯的一篇[论文][collapse]（ICML 2024）发现，直接加大 Embedding 维度时，向量会集中在少数几个方向上，增加的维度没有被用起来，效果甚至下降。

模型对 GPU 的利用率很低。衡量这一点的指标是 MFU（Model FLOPs Utilization），即模型实际执行的浮点运算量占硬件理论峰值的比例。[RankMixer](../cards/rankmixer.md) 的论文报告，替换之前抖音精排模型的 MFU 只有 4.5%。[Kunlun](../cards/kunlun.md) 的论文说 Meta 广告的旧模型在 3% 到 15% 之间。这些模型的速度受内存访问限制，加算力也用不上。

这些问题有共同的根源。精排的输入是几百个含义各不相同的特征域，加上若干条行为序列。能够随算力变好的模型需要一种可以重复堆叠的统一计算单元，而它要求输入是形式一致的 token。早期的做法要么保留了输入的差异但堆不高，要么为了统一形式丢掉了信息。2024 年以后的工作都在处理这个矛盾。

![专用模块组合与统一主干的结构对比](./images/scaling/backbone.svg)
*图 1：左边是 2018 到 2023 年常见的结构，交叉和序列各有专用模块。右边是统一主干，所有输入切成 token 后进入同一种计算块。自绘。*

## 时间线

<Timeline />

## 演进过程

下图是本章各种做法之间的演进关系。箭头上写的是后一种做法针对的问题。

```mermaid
flowchart TD
  OLD["Embedding 加 MLP<br/>加大没有收益"] -->|"旧的交叉结构<br/>放大后不再提升"| WK["Wukong<br/>堆叠 FM，证明可以放大"]
  OLD -->|"输入形式不统一，<br/>结构堆不高"| HSTU["HSTU<br/>全部表示成一条序列"]
  WK -->|"只有离线结果；<br/>GPU 利用率低"| RM["RankMixer<br/>面向 GPU 的 token 主干"]
  HSTU -->|"丢掉了人工特征，成本高"| MTGR["MTGR<br/>保留原有特征，压缩样本"]
  RM -->|"序列和特征交叉各自放大"| ONE["OneTrans、Kunlun<br/>统一主干"]
  MTGR --> ONE
  ONE -->|"请求链路里<br/>算不动最大的模型"| DIST["蒸馏、异步的上游模型<br/>ExFM、LLaTTE"]
```

### 证明可以放大：Wukong 与 HSTU（2024）

Meta 在 2024 年的两篇论文分别从特征交叉和序列两个方向证明了推荐模型可以随算力变好。

[Wukong](../cards/wukong.md) 用堆叠的 [FM](../cards/fm.md) 作为交叉主干，宽度和深度一起放大。在一个 1460 亿样本的内部数据集上，单样本算力跨两个数量级后仍有收益，模型复杂度每增加到 4 倍，离线指标提升约 0.1%。作为对照的旧结构在算力增加到一定程度后不再提升。这篇论文只有离线结果。 <Badge type="info" text="仅离线" />

[HSTU](../cards/hstu.md) 把各类特征统一表示成一条行为序列，用同一个序列模型完成召回和排序。模型有 1.5 万亿参数，线上排序指标提升 12.4%，效果随训练算力按幂律增长，跨了三个数量级。它还提出让同一请求的多个候选共享大部分计算，按论文的说法，同样的推理预算下可以服务复杂 285 倍的模型。

两篇论文留下的问题不同。Wukong 没有线上数据。HSTU 丢掉了原有模型里人工构造的特征，成本也高。

### 可以上线的大模型：RankMixer 与 MTGR（2025）

字节的 [RankMixer][rankmixer] 从硬件利用率入手。特征被切成若干 token，token 之间用一种没有参数的混合操作交换信息，每个 token 再经过各自独立的前馈网络。整个结构没有 self-attention，适合 GPU 并行。替换之后 MFU 从 4.47% 提高到 44.57%，参数从 1580 万增加到 11 亿，推理时延从 14.5 毫秒变为 14.3 毫秒。它在抖音全量，活跃天数提升 0.29%，在广告场景也有收益。之后很多论文把它当作基线。

::: info 延伸专题
切 token、混合、独立前馈网络各自贡献多少，后续的 TokenMixer-Large 和 RankUp 改了什么，见 [RankMixer 一系主干的结构细节与消融](./notes/token-mixing-details.md)。MFU 的算法、各家的数字和提高的办法，见 [MFU：定义、公开数字与提高的办法](./notes/mfu.md)。
:::

美团的 [MTGR](../cards/mtgr.md) 说明了特征不能丢。它采用 HSTU 的主干，同时保留原有模型里人工统计的特征，例如用户对当前候选的历史点击率。论文在小规模版本上做了消融，去掉这类特征后效果低于原有模型。MTGR 的单样本计算量是原模型的 65 倍，靠按用户压缩样本，训练成本持平，推理成本下降 12%，在美团外卖主流量上线。

HSTU 在 Meta 也有了下一代。2026 年的 [ULTRA-HSTU][ultrahstu] 把物品和动作合成一个 token，注意力改成稀疏的形式，后面的层只处理最近的一段序列。线上的 HSTU 已经升级成它，18 层，序列长度 1.6 万。按论文定义的 scaling 效率，训练是原来的 5 倍，推理是 21 倍，线上的消费和互动指标提升 4% 到 8%。细节见 [HSTU](../cards/hstu.md) 卡片的后续部分。小红书的 [GenRank](../cards/genrank.md) 更早做了同样的合并，并用实验说明生成式排序的收益主要来自结构，与样本怎样组织关系不大。

### 统一主干：OneTrans 与 Kunlun（2025–2026）

到这时序列和特征交叉仍是各自放大，算力分成两份。接下来的工作把两者合并。

字节的 [OneTrans](../cards/onetrans.md) 让序列 token 和非序列 token 进入同一个 Transformer。序列 token 之间共享参数，非序列 token 各用专属的参数。用户侧的计算结果通过 [KV cache](../cards/user-side-reuse.md) 跨请求复用。它在电商 Feed 上线，人均订单提升 4.35%，模型 3.3 亿参数，p99 时延 13.2 毫秒，低于基线的 13.6 毫秒。

Meta 的 [Kunlun][kunlun] 用于广告。每一层包含一个序列块和一个交互块，两者相互交换信息。论文报告 MFU 从 17% 提高到 37%，核心业务指标提升 1.2%。

字节随后的 [TokenMixer-Large][tml] 解决了 RankMixer 加深后的训练问题，线上模型达到 70 亿参数。

统一主干的各种方案在几个设计点上有分歧。token 之间用 self-attention、无参数的混合还是 FM 来交换信息。是否允许所有 token 相互可见，这决定了用户侧的计算能不能在候选之间复用。不同 token 的参数是共享、分组还是各自独立。目前没有公认的答案。<Badge type="warning" text="判断" />

## 大模型怎样上线

模型加大以后，与候选相关的那部分计算最贵，因为它要对每个候选重复一次。公开的上线方式有四种，都是在减少这部分计算。

| 方式 | 做法 | 公开的数字 |
|---|---|---|
| 直接服务 | 结构针对 GPU 设计，提高算力利用率 | RankMixer 参数增加约 70 倍，时延不变 |
| 用户侧计算复用 | 同一请求的候选共享用户侧结果，或跨请求缓存 | OneTrans 的 KV cache 使推理 p99 下降 29.6% |
| 离线教师蒸馏 | 大模型离线运行，线上小模型学习它的输出 | [ExFM](../cards/exfm.md) 的教师是学生的 15 到 600 倍；Meta 的另一篇[论文][fe]称蒸馏只能传递 10% 到 25% 的收益 |
| 异步上游模型 | 大模型异步产出用户表示，精排当作特征使用 | [LLaTTE](../cards/llatte.md) 约一半的收益能传到下游，p99 无可测变化 |

后两种方式把大模型移出了请求链路，代价是收益有损耗、表示有延迟。Meta 的那篇论文测量过，上游产出的用户表示陈旧 1、6、24 小时，下游模型的归一化熵分别变差 0.10%、0.27%、0.55%。

::: info 延伸专题
蒸馏和异步上游各自传递什么信号、能传过去多少、适合什么条件，见[蒸馏与异步上游模型的细节](./notes/distill-upstream.md)。
:::

## scaling 证据有多强

“推荐模型也有 scaling law”这个说法需要看具体数字。

| 工作 | 横轴 | 跨度 | 报告的收益 |
|---|---|---|---|
| HSTU | 训练算力 | 三个数量级 | 幂律增长，线上 +12.4% |
| Wukong | 单样本算力 | 两个数量级 | 每增至 4 倍约 +0.1%，离线 |
| RankMixer | 稠密参数量 | 约 70 倍 | 活跃天数 +0.29% |
| TokenMixer-Large | 稠密参数量 | 约 8 倍 | 离线 AUC 增益从 0.10% 到 0.30% |

除 HSTU 外，横轴的跨度都在两个数量级以内，收益是零点几个百分点。这与语言模型跨越多个数量级的规律不是一回事。<Badge type="warning" text="判断" />

::: info 延伸专题
各家曲线的横轴、范围、斜率和数据量的对照，以及加大后没有收益的记录，见[各家的 scaling 曲线对照](./notes/scaling-curves.md)。
:::

还有两个现象值得注意。统一主干叠加在已经放大的模型上时，线上增量很小。[MixFormer][mixformer] 对比的是 10 亿参数以上的基线，抖音活跃天数只提升 0.04%。另外，RankMixer 的收益主要来自低活跃用户，高活跃用户的活跃天数提升 0.14%，低活跃用户提升 1.74%。

## 实践中的经验

先提高算力利用率，再加参数。RankMixer 和 Kunlun 的收益有相当一部分来自把原来闲置的 GPU 算力用起来，这部分不增加成本。

更换主干时保留原有特征。除了 MTGR 的消融，LinkedIn 的 [Feed 排序论文][feedsr]也把计数类特征保留下来，在 Transformer 之后再融合，理由是物品热度信号仍然重要。

数据量要跟得上。TokenMixer-Large 的论文提到，从 5 亿参数加到 20 亿参数需要 60 天的样本才能收敛。美团的 [SUAN][suan] 发现，数据量固定时模型的 AUC 存在上限。

参数量、计算量与线上时延不总是同向变化。淘宝闪购的文章举过一个例子，某个方案计算量更小，线上响应时间反而增加、吞吐下降。结构改动要以线上实测为准。

LLaTTE 提出语义特征是模型加大后仍有收益的前提。这个结论的实验范围比较窄，对比的是 1 层和 4 层的纯 ID 模型，序列部分的参数在千万级以下。结合 MTGR 的结果，更稳妥的理解是原有的各类特征都不能丢，语义特征是其中之一。<Badge type="warning" text="判断" />

## 对以完单为目标的物品 Feed 的参考

::: tip 说明
这一节的事实取自公开论文和文章，建议部分是我的推断，不了解你们系统的具体约束。
:::

转化类场景公开的模型规模远小于抖音。腾讯的 [RankUp][rankup] 用于微信视频号、公众号和朋友圈的转化率模型，每个场景的参数从约 1000 万加到 1 亿，GMV 提升 2% 到 5%。阿里技术的一篇[实践文章][shangou]逐期记录了淘宝闪购一个频道的精排改造。一期把主干换成 RankMixer，稠密参数从 8500 万到 1.07 亿，页面访购率提升 0.97%。三期把参数加到 2.43 亿，页面访购率提升 0.44%，但按大盘回放口径，人均订单只提升 0.03%，“人均净 G”为 −0.00%。文章还记录了几项没有收益的尝试：用 HSTU 替换序列层，AUC 下降 0.44%；用 [STCA](../cards/stca.md) 替换，下降 0.32%；稀疏 MoE 在当时的配置下没有超过普通的稠密结构。

::: info 延伸专题
淘宝闪购三期改造里每一项成功和失败的尝试，见[中等规模业务的 scaling 实践记录](./notes/mid-scale-practice.md)。
:::

数据不足时大模型可能更差。阿里国际的 [GPSD][gpsd]（KDD 2025）报告，从零开始训练时，大模型的 CTR 和 CVR 的 AUC 都低于小模型，原因是稀疏数据上的过拟合，论文用生成式预训练来缓解。

据此有几点推断。<Badge type="warning" text="判断" />

收益可能主要来自更换主干，而不是参数量。可以先换成统一 token 的主干并提高算力利用率，再根据数据量小步增加参数，每一步都看线上结果。

评估是否值得做之前，可以先比较数据规模。TokenMixer-Large 提到的电商场景每天约 4 亿条样本，自己的日样本量与它差几个数量级，大致决定了模型能加到多大。

候选数少的点位，用户侧计算复用的收益更大，因为用户侧计算在总开销里占比更高。

异步上游模型在转化指标上有公开的收益（LLaTTE 整套方案累计提升 4.3%），但这些工作都依赖跨业务汇集的大量数据，单个点位的数据难以支撑。

## 尚未解决的问题

中小规模场景加大模型是否划算，公开的证据很少，现有的几个案例结论并不乐观。

统一主干内部的设计还没有收敛，各家的结构差别很大。

蒸馏和异步两种方式的损耗都不小，怎样把大模型的收益更完整地传到线上仍在探索。

2026 年的 [Predictable Scaling][ps] 尝试用小规模实验预测全量模型的效果，以减少试错的算力开销。行业的关注点正在从能否放大转向放大是否划算。<Badge type="warning" text="判断" />

## 小结

| 阶段 | 时间 | 代表工作 | 解决的问题 |
|---|---|---|---|
| 加大没有用 | 2023 年以前 | DLRM 的 scaling 研究 | 确认了参数方向的收益已经耗尽 |
| 证明可以放大 | 2024 | Wukong、HSTU | 找到随算力变好的结构 |
| 可以上线 | 2025 | RankMixer、MTGR | 时延和成本，保留原有特征 |
| 统一主干 | 2025–2026 | OneTrans、Kunlun | 序列与交叉合并，算力不再分成两份 |

**自测**

1. 2024 年以前加大精排模型的稠密部分为什么没有收益？
2. MTGR 的消融实验说明了什么？
3. 大模型的四种上线方式里，哪两种把模型移出了请求链路，代价是什么？

::: details 参考答案
1. 交叉模块堆叠后效果不升，Embedding 加大后坍缩，模型受内存访问限制、对 GPU 的利用率很低。
2. 在小规模版本上去掉人工统计特征后，效果低于原有模型。更换主干不能以丢掉特征为代价。
3. 离线教师蒸馏和异步上游模型。代价是收益只能部分传到线上，并且用户表示会有延迟。
:::

## 参考

论文：

- [Understanding Scaling Laws for Recommendation Models][ardalani]，arXiv 2022
- [On the Embedding Collapse when Scaling up Recommendation Models][collapse]，ICML 2024
- [HSTU][hstu]：Actions Speak Louder than Words，ICML 2024
- [Wukong][wukong]：Towards a Scaling Law for Large-Scale Recommendation，ICML 2024
- [ExFM][exfm]：External Large Foundation Model，WWW 2025
- [MTGR][mtgr]：Industrial-Scale Generative Recommendation Framework in Meituan，CIKM 2025
- [ULTRA-HSTU][ultrahstu]：Bending the Scaling Law Curve in Large-Scale Recommendation Systems，Meta，arXiv 2026
- [RankMixer][rankmixer]：Scaling Up Ranking Models in Industrial Recommenders，CIKM 2025
- [OneTrans][onetrans]：Unified Feature Interaction and Sequence Modeling with One Transformer in Industrial Recommender，WWW 2026
- [Foundation-Expert][fe]：Realizing Scaling Laws in Recommender Systems，arXiv 2025
- [GPSD][gpsd]：Scaling Transformers for Discriminative Recommendation via Generative Pretraining，KDD 2025
- [SUAN][suan]：Exploring Scaling Laws of CTR Model for Online Performance Improvement，RecSys 2025
- [Kunlun][kunlun]：Establishing Scaling Laws for Massive-Scale Recommendation Systems through Unified Architecture Design，arXiv 2026
- [TokenMixer-Large][tml]：Scaling Up Large Ranking Models in Industrial Recommenders，arXiv 2026
- [MixFormer][mixformer]：Co-Scaling Up Dense and Sequence in Industrial Recommenders，KDD 2026
- [Feed SR][feedsr]：An Industrial-Scale Sequential Recommender for LinkedIn Feed Ranking，CIKM 2026
- [RankUp][rankup]：Towards High-rank Representations for Large Scale Advertising Recommender Systems，arXiv 2026
- [Predictable Scaling][ps]：Efficient Model Exploration via Scaling-Law Prediction，arXiv 2026

文章：

- 阿里技术，[淘宝闪购-爆品团精排 Scaling Up 迭代实践][shangou]，2026 年 7 月。一个频道的精排逐期改造记录，包含没有收益的尝试。
- Meta Engineering，[Meta's Generative Ads Model (GEM)][gem]，2025 年 11 月。Meta 广告基础模型的官方介绍，说明了大模型的收益怎样传给各个下游模型。

[ardalani]: https://arxiv.org/abs/2208.08489
[collapse]: https://arxiv.org/abs/2310.04400
[hstu]: https://arxiv.org/abs/2402.17152
[wukong]: https://arxiv.org/abs/2403.02545
[exfm]: https://arxiv.org/abs/2502.17494
[mtgr]: https://arxiv.org/abs/2505.18654
[rankmixer]: https://arxiv.org/abs/2507.15551
[onetrans]: https://arxiv.org/abs/2510.26104
[fe]: https://arxiv.org/abs/2508.02929
[gpsd]: https://arxiv.org/abs/2506.03699
[suan]: https://arxiv.org/abs/2508.15326
[kunlun]: https://arxiv.org/abs/2602.10016
[tml]: https://arxiv.org/abs/2602.06563
[mixformer]: https://arxiv.org/abs/2602.14110
[feedsr]: https://arxiv.org/abs/2602.12354
[rankup]: https://arxiv.org/abs/2604.17878
[ps]: https://arxiv.org/abs/2610.23453
[shangou]: https://news.qq.com/rain/a/20260716A02VWW00
[gem]: https://engineering.fb.com/2025/11/10/ml-applications/metas-generative-ads-model-gem-the-central-brain-accelerating-ads-recommendation-ai-innovation/
[ultrahstu]: https://arxiv.org/abs/2602.16986
