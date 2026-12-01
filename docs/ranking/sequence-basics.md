---
title: 行为序列建模（上）：从 pooling 到 target attention
module: 精排 · 短序列
depth: deep
verified: '2026-11'
milestones:
  - year: 2016
    name: YouTube DNN
    org: Google
    venue: RecSys 2016
    link: https://research.google/pubs/deep-neural-networks-for-youtube-recommendations/
    summary: 把观看和搜索历史的 Embedding 取平均，作为用户表示的一部分。
    adoption: superseded
  - year: 2017
    name: DIN
    org: 阿里
    venue: KDD 2018
    link: https://arxiv.org/abs/1706.06978
    summary: 用候选物品给每条历史行为打分，再加权求和。target attention 由此成为默认做法。
    adoption: mainstream
    key: true
  - year: 2018
    name: DIEN
    org: 阿里
    venue: AAAI 2019
    link: https://arxiv.org/abs/1809.03672
    summary: 用两层 GRU 建模兴趣随时间的变化。效果好，计算代价高。
    adoption: superseded
  - year: 2019
    name: BST
    org: 阿里
    venue: DLP-KDD 2019
    link: https://arxiv.org/abs/1905.06874
    summary: 把候选放进序列，用一层 Transformer 建模。用时间差代替位置编码。
    adoption: deployed
    key: true
  - year: 2020
    name: DFN
    org: 腾讯
    venue: IJCAI 2020
    link: https://ijcai.org/proceedings/2020/349
    summary: 点击、曝光未点击、不喜欢三条序列分别建模，引入负反馈。
  - year: 2023
    name: TransAct
    org: Pinterest
    venue: KDD 2023
    link: https://arxiv.org/abs/2306.00248
    summary: 最近一百条实时行为，token 里包含行为类型和时间，候选拼进每个 token。
    adoption: mainstream
    key: true
  - year: 2023
    name: TIN
    org: 腾讯
    venue: WWW 2024
    link: https://arxiv.org/abs/2308.08487
    summary: 时间信息相对于候选来编码，让模型学到行为的语义与时间之间的关联。
    adoption: deployed
  - year: 2026
    name: GRAB
    org: 百度
    venue: arXiv
    link: https://arxiv.org/abs/2602.01865
    summary: 以序列为主的点击率模型，行为类型和时间作为相对偏置进入 attention。
    adoption: emerging
---

# 行为序列建模（上）：从 pooling 到 target attention

::: tip 本章要点
- 这一章讨论几十到一百来条的短序列。最关键的一步是 DIN 的 [target attention](../cards/target-attention.md)，由候选物品决定每条历史行为的权重。
- DIN 之后的改进分两类。一类是在序列内部做更复杂的建模，如 GRU 和 self-attention，计算代价高，单独使用时收益不稳定。另一类是丰富每个 token 的信息，加入时间、行为类型和负反馈，收益比较确定。
- 2025 年以后，短序列逐渐不再是独立模块，而是统一主干里的一组 token。
:::

## 把变长序列变成定长输入

每个用户的历史行为条数不同，MLP 需要固定长度的输入。最简单的办法是 pooling，把所有行为的向量取平均。

$$
\mathbf{v}_u=\frac{1}{L}\sum_{i=1}^{L}\mathbf{e}_i
$$

这样得到的用户向量对所有候选都相同。DIN 改成由候选来决定权重。

$$
\mathbf{v}_u(t)=\sum_{i=1}^{L} a(\mathbf{e}_i,\mathbf{e}_t)\,\mathbf{e}_i
$$

| 符号 | 含义 |
|---|---|
| $L$ | 序列长度 |
| $\mathbf{e}_i$ | 第 $i$ 条历史行为的向量 |
| $\mathbf{e}_t$ | 候选物品 $t$ 的向量 |
| $a(\cdot,\cdot)$ | 一个小网络，输入一条行为和候选，输出这条行为的权重 |
| $\mathbf{v}_u(t)$ | 用户对候选 $t$ 的兴趣向量 |

按论文的说法，DIN 没有对权重做 softmax 归一化。权重之和的大小本身就是信息，它反映了用户对这类候选的兴趣强弱。作者公开的代码里是做了 softmax 的，两者不一致。

::: info 延伸专题
公开代码里的打分公式，以及 DIN 相对平均池化的收益主要来自哪里，见[目标注意力的具体形式](./notes/target-attention-form.md)。
:::

![pooling 与 target attention 的对比](./images/sequence-basics/pooling-vs-attention.svg)
*图 1：pooling 对所有候选给出同一个用户向量；target attention 的权重由候选决定。自绘。*

后面的工作可以按两个方向来看。一个方向是序列内部的建模，处理行为与行为之间的关系，计算结果与候选无关。另一个方向是面向候选的读取，处理候选与各条行为之间的关系。DIN 属于后者。

## 时间线

<Timeline />

## 演进过程

下图是本章各种做法之间的演进关系。箭头上写的是后一种做法针对的问题。

```mermaid
flowchart TD
  P["平均池化<br/>YouTube DNN"] -->|"一个固定的向量<br/>表达不了多种兴趣"| DIN["DIN<br/>按候选给每条行为加权"]
  DIN -->|"不考虑行为的顺序"| S["DIEN、BST<br/>GRU 或 Transformer"]
  DIN -->|"不考虑时间、<br/>行为类型和负反馈"| T["DFN、TransAct、TIN<br/>丰富每条行为的信息"]
  S -->|"计算量大，序列难以加长"| L["长序列的专门方案<br/>见 2.5 节"]
  T -->|"序列和其他特征分开建模"| U["并入统一主干<br/>OneTrans、MTGR"]
```

### Pooling：YouTube DNN（2016）

YouTube 的[论文][ytdnn]把用户观看过的视频和搜索过的词各自取平均，作为网络的输入。论文提到，在求和、逐维取最大等几种方式里，取平均的效果最好。

DIN 的论文指出了这种做法的局限：一个固定长度的向量要表达用户的全部兴趣，会成为瓶颈。

### Target attention：DIN（2017）

[DIN](../cards/din.md) 来自阿里展示广告。用户的兴趣是多样的，面对一个具体的候选，只有一部分历史行为与它相关。

![DIN 对各条历史行为给出的权重](./images/sequence-basics/din-attention-weights.png)
*图 2：候选是右侧的羽绒服时，DIN 给用户各条历史行为的权重。外套类商品的权重明显更高。来源：DIN 论文。*

论文报告线上 CTR 最多提升 10.0%，千次展示收入提升 3.8%，并已服务主流量。这组数字包含了论文同时提出的另外两项改动，一种正则化方法和一种激活函数。按论文的离线结果，只加 attention 的相对提升是 6.08%，三项都加是 11.65%。

DIN 不考虑行为的顺序和发生时间，这是后续工作的出发点。

### 序列内部的结构：DIEN 与 BST（2018–2019）

[DIEN](../cards/dien.md) 用两层 GRU 处理序列。第一层配合一个辅助损失提取每一步的兴趣，第二层根据候选建模兴趣的变化。在淘宝展示广告上，相对基础模型 CTR 提升 20.7%，同一张表里 DIN 是 8.9%。

代价是计算量。阿里团队在 2019 年的一篇[文章][alimama]里写到，受线上性能限制，DIN 和 DIEN 都只用了 50 条行为；用 DIEN 处理 1000 条行为，在 500 QPS 下耗时 200 毫秒。GRU 是串行计算，难以加长，这也是阿里随后转向 [MIMN](../cards/mimn.md) 和 [SIM](../cards/sim.md) 的原因之一。

[BST](../cards/bst.md) 把候选物品放进行为序列，用一层 Transformer 建模，序列长度 20。它用行为与候选的时间差代替常规的位置编码。论文报告线上 CTR 提升 7.57%，同一实验里 DIN 是 4.55%，响应时间从 16 毫秒增加到 20 毫秒。

::: info 延伸专题
自注意力在什么条件下有收益、层数和输出的取法，见[自注意力在短序列上有没有用](./notes/self-attention-short.md)。
:::

同一时期的 DSIN 把序列按会话切分后分别建模。它没有线上实验，离线指标只比 DIEN 高千分之三到四，这条路线缺少工业证据。 <Badge type="info" text="仅离线" />

### token 里放什么：DFN、TransAct、TIN（2020–2023）

这一阶段的工作不再主要改结构，而是改每个 token 携带的信息。

腾讯的 [DFN](../cards/dfn.md) 用于微信看一看，引入了负反馈。它把点击、曝光未点击、点了“不喜欢”三种行为分成三条序列。对比 DIN 的线上实验里，CTR 提升 1.17%，不喜欢率下降 33.17%。

Pinterest 的 [TransAct](../cards/transact.md) 使用最近 100 条实时行为。每个 token 由物品向量、行为类型和时间组成，候选的向量被拼接到每个 token 上，这样候选在进入 Transformer 之前就参与了计算。首页 Feed 的收藏量提升 11.0%，隐藏量下降 10.0%，之后在 Pinterest 的多个场景上线。论文的对比实验里有一个值得注意的结果：BST 混入全部类型的行为但不区分类型时，对“隐藏”的预测反而变差。

腾讯广告的 [TIN](../cards/tin.md) 处理时间信息。它发现 DIN、BST 这些模型学不到行为语义与时间之间的关联，例如刚看过的同类商品与很久以前看过的同类商品应该有不同的权重。TIN 把时间编码成相对于候选的位置或间隔，并让它同时进入 attention 的打分和行为的表示。它在微信朋友圈广告上线，GMV 提升 1.93%。

::: info 延伸专题
行为类型、位置编码、几种时间编码各自的消融，见[序列的 token 里放什么，时间怎么编码](./notes/token-content-time.md)。点击、完单、负反馈合成一条还是分开，见[多种行为的序列怎样组织](./notes/multi-behavior.md)。
:::

### 并入统一主干（2025–2026）

2025 年以后，短序列不再由一个独立模块处理。字节的 [OneTrans](../cards/onetrans.md)、美团的 [MTGR](../cards/mtgr.md) 把近期行为作为一组 token，与其他特征一起送入同一个 Transformer，见 [2.12 节](./scaling.md)。

百度的 [GRAB][grab] 是一个以序列为主的点击率模型，行为类型和时间都作为相对偏置进入 attention。它在百度首页 Feed 广告上做了约一个月的实验，CTR 提升 3.49%。

OneTrans 的一项消融与多种行为序列的组织方式有关。把不同类型的行为按时间交错排成一条序列，效果好于按类型分段拼接。改成按类型拼接后，CTR 的 AUC 下降 0.09%，CVR 的 AUC 下降 0.20%，对转化的影响更大。

## 两类建模各自的贡献

序列内部的 self-attention 和面向候选的 target attention 各贡献多少，公开的对比不多，结论大体一致。

| 来源 | 对比 | 结果 |
|---|---|---|
| 美团搜索，2020 | Transformer 后接求和 pooling | 离线与基线持平 |
| 美团搜索，2020 | 再叠加 DIN 式的 attention pooling | 线上稳定提升 |
| OneTrans，2025 | 同一主干上分别加 DIN 和 Transformer | 离线 +0.27% 与 +0.57% |
| ReST，2026 | DIN 与 self-attention | 离线 +0.23% 与 +0.53% |

美团的[实践文章][meituan]记录了三个版本。第一版只用 Transformer 编码序列，输出取求和，离线没有提升。第二版把候选放进序列，离线有提升，上线后效果波动。第三版在 Transformer 之后再接 DIN 式的读取，线上才稳定提升。

综合来看，面向候选的读取是基础，在此之上 self-attention 可以再带来收益。<Badge type="warning" text="判断" /> 到了长序列，结论又有不同，抖音的 [STCA](../cards/stca.md) 认为历史行为之间的关系信息量较少，直接去掉了 self-attention，见[下一章](./long-sequence.md)。

学术界的序列推荐模型，如 GRU4Rec、SASRec、BERT4Rec，研究的是预测下一个物品，问题设定与精排不同。它们对工业精排的影响主要是提供结构上的参考，BST 和 TransAct 都引用了 SASRec。<Badge type="warning" text="判断" />

## 实践评价

::: warning 说明
表中“落地情况”取自论文。“主要问题”是我根据公开资料的归纳，没有一线经验作依据。
:::

| 做法 | 落地情况 | 主要问题 |
|---|---|---|
| target attention（DIN） | 阿里展示广告主流量，后来成为各家的默认基线 | 不含顺序和时间信息 |
| GRU 建模兴趣变化（DIEN） | 淘宝展示广告，到 2019 年仍是阿里线上最好的模型 | 串行计算，序列难以加长 |
| Transformer 加候选早期参与（BST、TransAct） | 淘宝推荐、Pinterest 多个场景 | 计算量大，TransAct 在 CPU 上要 712 毫秒，GPU 上 8 毫秒 |
| 负反馈序列（DFN） | 微信看一看的线上实验 | 主要改善负向指标，正向指标涨幅小 |
| 相对候选的时间编码（TIN） | 微信朋友圈广告 | 需要按候选计算，不能预先算好 |

另外有几点经验。

时间信息比位置信息重要。BST 用时间差代替位置编码后效果更好。GRAB 的消融里，去掉相对时间使 AUC 下降 0.00029，去掉相对位置只下降 0.00004。美团的文章则报告正余弦位置编码没有效果。

混入多种行为时要标明行为类型。TransAct 的实验说明，不区分类型地混入负反馈会让模型变差。

实时序列会让推荐结果变窄。TransAct 用全部近期行为训练时，推荐的多样性下降 2% 到 3%。论文的办法是训练时随机遮掉一段近期行为，多样性的损失降到约 1%，收藏量不受影响。

序列模型需要频繁更新。TransAct 每周从头重训两次，论文说否则几天之内效果就会衰减。

::: info 延伸专题
序列从天级更新到实时更新的公开收益，以及与重训频率的关系，见[序列的实时性与重训频率](./notes/sequence-freshness.md)。
:::

成本需要提前评估。LinkedIn 在 Feed 排序里引入类似 TransAct 的结构，带来 1.66% 的收益，代价是 p90 时延增加 52%，最后把序列长度定在 50。

## 对以完单为目标的物品 Feed 的参考

::: tip 说明
这一节是根据公开论文做的推断，不了解你们系统的具体约束。
:::

完单行为稀疏，序列的主体仍会是浏览和点击。可以把完单作为一种行为类型放进同一条序列，按时间与其他行为交错排列，并在 token 里标明类型。OneTrans 的消融显示，这种排列方式对转化率预估的影响大于对点击率的影响。<Badge type="warning" text="判断" />

完单有时段性和周期性。时间特征建议编码成相对于当前请求的间隔，可以同时使用几种粒度，如小时、星期。TIN 和 ReST 都报告了相对时间编码的收益。<Badge type="warning" text="判断" />

曝光未点击的数据量大，噪声也大。公开结果里它主要用来降低负向指标，对正向指标帮助有限。如果要用，先把它作为一种带标记的行为类型小规模试验。<Badge type="warning" text="判断" />

候选早期参与计算的成本正比于候选数，候选不多时可以接受。序列内部的 self-attention 可以根据时延预算再决定是否加。

## 尚未解决的问题

短序列模块和长序列模块怎样分工还没有定论。Pinterest 在引入终身序列以后仍然保留了独立的实时序列，理由是最近的行为不管与候选是否相似都有用。抖音的 [SequenceO1](../cards/sequenceo1.md) 则把最近一万条和更远的历史放在同一个模型里处理。

短序列并入统一主干以后，原来为它专门设计的结构（时间编码、行为类型、负反馈）怎样在通用的 token 形式下保留，各家的做法还不一致。

## 小结

| 阶段 | 时间 | 代表工作 | 做法 |
|---|---|---|---|
| Pooling | 2016 | [YouTube DNN](../cards/youtube-dnn.md) | 行为向量取平均，与候选无关 |
| Target attention | 2017 | DIN | 候选决定每条行为的权重 |
| 序列内部的结构 | 2018–2019 | DIEN、BST | GRU 或 Transformer 建模行为之间的关系 |
| token 的信息 | 2020–2023 | DFN、TransAct、TIN | 加入负反馈、行为类型、相对时间 |
| 并入统一主干 | 2025–2026 | OneTrans、GRAB | 近期行为作为统一 Transformer 的一组 token |

**自测**

1. DIN 为什么不对 attention 权重做 softmax 归一化？
2. 美团搜索的三个版本说明了 self-attention 和 target attention 之间怎样的关系？
3. 把多种行为混进同一条序列时，需要注意什么？

::: details 参考答案
1. 权重之和的大小反映用户对这类候选的兴趣强弱，归一化会丢掉这个信息。
2. 只用 self-attention 编码序列没有收益，加上面向候选的读取后才稳定提升。面向候选的读取是基础。
3. 要在 token 里标明行为类型，否则负反馈会被当作正向信号。排列上按时间交错优于按类型分段。
:::

## 参考

论文：

- [Deep Neural Networks for YouTube Recommendations][ytdnn]，RecSys 2016
- [DIN][din]：Deep Interest Network for Click-Through Rate Prediction，KDD 2018
- [DIEN][dien]：Deep Interest Evolution Network for Click-Through Rate Prediction，AAAI 2019
- [BST][bst]：Behavior Sequence Transformer for E-commerce Recommendation in Alibaba，DLP-KDD 2019
- [DFN][dfn]：Deep Feedback Network for Recommendation，IJCAI 2020
- [TransAct][transact]：Transformer-based Realtime User Action Model for Recommendation at Pinterest，KDD 2023
- [TIN][tin]：Temporal Interest Network for User Response Prediction，WWW 2024
- [LiRank][lirank]：Industrial Large Scale Ranking Models at LinkedIn，arXiv 2024
- [OneTrans][onetrans]，WWW 2026
- [GRAB][grab]，arXiv 2026
- [ReST][rest]，arXiv 2026

文章：

- 美团技术团队，[Transformer 在美团搜索排序中的实践][meituan]，2020 年。记录了三个版本的尝试，包括没有效果的两版。链接为转载。
- 阿里妈妈团队，[当个不“佛系”的推荐系统][alimama]，2019 年。阿里自己对 DIN 到 MIMN 这一段的回顾，讲了线上性能对模型的限制。

[ytdnn]: https://research.google/pubs/deep-neural-networks-for-youtube-recommendations/
[din]: https://arxiv.org/abs/1706.06978
[dien]: https://arxiv.org/abs/1809.03672
[bst]: https://arxiv.org/abs/1905.06874
[dfn]: https://ijcai.org/proceedings/2020/349
[transact]: https://arxiv.org/abs/2306.00248
[tin]: https://arxiv.org/abs/2308.08487
[lirank]: https://arxiv.org/abs/2402.06859
[onetrans]: https://arxiv.org/abs/2510.26104
[grab]: https://arxiv.org/abs/2602.01865
[rest]: https://arxiv.org/abs/2609.01240
[meituan]: https://cloud.tencent.com/developer/news/614894
[alimama]: https://developer.aliyun.com/article/714558
