---
title: 特征表示与 Embedding
module: 精排 · 特征与 Embedding
depth: deep
verified: '2026-11'
milestones:
  - year: 2009
    name: 特征哈希
    org: Yahoo
    venue: ICML 2009
    link: https://arxiv.org/abs/0902.2206
    summary: 用哈希把海量特征映射到固定大小的空间，是处理高基数 ID 的默认做法。
    adoption: mainstream
    key: true
  - year: 2014
    name: Facebook 广告点击预估
    org: Facebook
    venue: ADKDD 2014
    link: https://dl.acm.org/doi/10.1145/2648584.2648589
    summary: 比较了历史统计特征和上下文特征的作用，最重要的十个特征全是历史统计。
    adoption: mainstream
  - year: 2020
    name: AutoDis
    org: 华为
    venue: KDD 2021
    link: https://arxiv.org/abs/2012.08986
    summary: 让模型自己学习数值特征的分桶方式，替代人工设定的分桶规则。
    adoption: deployed
  - year: 2022
    name: Monolith
    org: 字节
    venue: RecSys 2022 研讨会
    link: https://arxiv.org/abs/2209.07663
    summary: 无冲突的动态 Embedding 表，带准入过滤和过期淘汰，稀疏参数分钟级更新。
    adoption: deployed
    key: true
  - year: 2023
    name: Unified Embedding
    org: Google
    venue: NeurIPS 2023
    link: https://arxiv.org/abs/2305.12102
    summary: 保留哈希，让多个特征共用一张表。在 Google 十几个系统上线。
    adoption: deployed
  - year: 2023
    name: 语义 ID 用于排序
    org: Google
    venue: RecSys 2024
    link: https://arxiv.org/abs/2306.08121
    summary: 用内容向量生成的离散编码替代随机哈希的视频 ID。论文只有离线结果。
  - year: 2023
    name: 多套 Embedding
    org: 腾讯
    venue: ICML 2024
    link: https://arxiv.org/abs/2310.04400
    summary: 发现加大 Embedding 维度会出现坍缩，改为每个特征使用多套 Embedding。腾讯广告上线。
    adoption: deployed
  - year: 2024
    name: 淘宝展示广告的多模态表示
    org: 阿里
    venue: CIKM 2024
    link: https://arxiv.org/abs/2407.19467
    summary: 把图像表示转成候选与历史行为的相似度特征再输入精排，收益集中在新广告上。
    adoption: deployed
    key: true
  - year: 2025
    name: 语义 ID 用于广告精排
    org: Meta
    venue: RecSys 2025
    link: https://arxiv.org/abs/2504.02137
    summary: 语义 ID 在 Meta 广告精排上线一年以上，新旧广告共享表示，预测更稳定。
    adoption: deployed
    key: true
  - year: 2026
    name: MPZCH
    org: Meta
    venue: RecSys 2026
    link: https://arxiv.org/abs/2602.17050
    summary: 零冲突哈希表，淘汰旧 ID 时重置 Embedding 和优化器状态。Meta 由此从随机哈希转向无冲突。
    adoption: emerging
---

# 特征表示与 Embedding

::: tip 本章要点
- 精排的输入可以分成 ID、统计、上下文、序列、内容几类特征。它们的分工不同：ID 负责记住具体的用户和物品，统计特征提供现成的历史汇总，内容特征照顾新物品和长尾。
- Embedding 表的设计要回答一个问题：一个 ID 的信息存在哪里、和谁共用。无冲突表让每个 ID 独占一行，哈希让 ID 随机共用，语义 ID 让内容相近的物品共用。三种做法目前并存。
- 模型加大以后，多数人工特征可以去掉。用户与物品的历史统计、实时窗口统计和物品热度这几类在多数公开结果里仍然有用，也有全部去掉以后线上仍然上涨的例子。
:::

这一章讲特征进了模型以后怎样表示。特征从哪里来、多久更新、线上怎样取，见 [3.2 节](../data-training/feature-production.md)。进模型之前怎样处理、一个特征该不该留，见 [3.3 节](../data-training/feature-processing.md)。

## 特征的种类

| 类别 | 例子 | 作用 |
|---|---|---|
| ID | 用户 ID、物品 ID、广告主 ID | 记住具体对象的偏好和特性 |
| 统计 | 物品近 7 天点击率、用户对某类目的历史转化率 | 把历史行为的汇总直接交给模型 |
| 上下文 | 时间、位置、设备、点位 | 描述请求发生的环境 |
| 序列 | 用户最近点击的物品列表 | 保留行为的原始形态，由模型自己提取 |
| 内容 | 标题、图像的向量 | 让没有历史数据的新物品也有表示 |

Facebook 在 2014 年的[论文][fb]里比较过统计特征和上下文特征。按重要性排序，前十个特征全部是历史统计。只用上下文特征时效果下降约 4.5%，只用统计特征时下降不到 1%。论文同时指出，对新用户和新广告，上下文特征不可缺少。

## 信息存在哪里

一个 ID 的信息可以有四种存放方式。

![一个 ID 的信息的四种存放方式](./images/features-embedding/four-ways.svg)
*图 1：一个 ID 的信息的四种存放方式。自绘。*

用哈希时，ID 对应的行号由下面的式子决定。

$$
\text{行号}=\mathrm{hash}(\text{ID}) \bmod M
$$

$M$ 是表的行数。ID 的数量超过 $M$ 时，必然有多个 ID 落在同一行，共用同一个向量，这称为冲突。

后面介绍的各种做法，都是在这四种方式之间调整比例。

## 时间线

<Timeline />

## Embedding 表的做法

下图是本章几种做法之间的关系。箭头上写的是后一种做法针对的问题。

```mermaid
flowchart TD
  H["特征哈希<br/>固定大小的表"] -->|"冲突：不相关的 ID<br/>共用一行"| Z["无冲突的动态表<br/>Monolith、MPZCH"]
  H -->|"各特征单独配表，<br/>容量难分配"| U["多个特征共用一张大表<br/>Unified Embedding"]
  Z -->|"加大维度没有收益"| ME["多套 Embedding"]
  Z -->|"新物品的 ID 向量<br/>还没学好"| C["内容表示、语义 ID"]
```

### 哈希

[特征哈希][hashing]从线性模型时代沿用下来，实现简单，表的大小固定。YouTube 的排序模型用大约一千万个桶来放上亿个视频。Meta 长期默认使用随机哈希，按 [MPZCH](../cards/mpzch.md) 论文的测算，1.5 亿个 ID 放进 2 亿行的表，冲突率接近 30%。

冲突带来两个问题。不相关的 ID 相互干扰。旧 ID 不再出现以后，新 ID 落到同一行，会继承旧 ID 的向量。

### 无冲突的动态表

字节的 [Monolith](../cards/monolith.md) 用一种无冲突的哈希表，每个 ID 独占一行，表随 ID 的增加而增长。为了控制规模，它设了两道机制：ID 出现次数达到阈值才建表项，长期不活跃的 ID 定期淘汰。稀疏参数每隔几分钟同步到线上，稠密参数每天同步。

这篇论文的证据比通常转述的要弱。部署处只写了字节对外的推荐产品，没有提到抖音。无冲突表与哈希的线上对比只给了曲线，没有数字。

::: info 延伸专题
各家公开的准入阈值和过期时间，见[Embedding 表的准入与淘汰](./notes/admission-eviction.md)。
:::

Meta 在 2026 年的 [MPZCH][mpzch] 里转向了零冲突，并给出了具体的数字。用于视频精排的用户表有 40 亿行，十七个任务里有十四个的指标改善。论文认为新鲜度提升的主要原因在于淘汰旧 ID 时同时重置了向量和优化器状态，新 ID 不再继承旧 ID 的信息。

### 保留哈希，多个特征共用一张表

Google 的 [Unified Embedding](../cards/unified-embedding.md) 走了另一条路。它保留哈希，让多个特征共用一张大表，每个特征在表里查若干行再拼接。这种做法已在 Google 十几个系统上线，其中一个应用转化率模型的线上指标提升 0.44%。

哈希和无冲突表目前是并存的，没有哪一种完全取代另一种。<Badge type="warning" text="判断" />

### 维度与坍缩

直接加大 Embedding 的维度往往没有收益。腾讯的[论文][collapse]发现向量会集中在少数几个方向上，新增的维度没有被利用。改成每个特征使用[多套 Embedding](../cards/multi-embedding.md)、各自接不同的交互模块以后，朋友圈广告点击模型的 GMV 提升 3.9%。

::: info 延伸专题
用户 ID、物品 ID 这类特征的维度取多大、公开的生产配置是什么，见[高基数 ID 的 Embedding 维度怎么定](./notes/embedding-dimension.md)。用户 ID 本身的作用和过拟合问题，见[用户 ID 特征本身有多大用](./notes/user-id.md)。
:::

## 数值特征

价格、距离、统计值这类数值特征不能直接查表。工业界的基线做法是分桶，把数值切成若干区间，每个区间当作一个离散特征。YouTube 的论文则是把数值按分位数归一化，再加上平方和开方两项一起输入。

各种处理方式的对照和公开的对比数字见 [3.3 节](../data-training/feature-processing.md)，结论是它们之间的差距通常很小。

华为的 [AutoDis](../cards/autodis.md) 让模型学习分桶，每个数值软性地归属到多个桶，再加权得到向量。线上对照组是人工设定的分桶规则，CTR 提升 2.1%。2026 年的一篇[论文][daes]指出，流式训练时数值的分布在变，分桶边界跟着变，同一个桶的含义会漂移。

## 内容表示与语义 ID

内容表示的价值在于新物品。新物品没有历史行为，ID 的向量还没学好，但图像和文本是现成的。

阿里的[论文][taobao]记录了淘宝展示广告的做法。把图像向量直接拼到模型输入里效果并不好。他们改为先计算候选与用户历史行为的图像相似度，把相似度分成几档并统计每一档的数量，再把这些计数作为特征。CTR 提升 3.5%，其中上线 24 小时内的新广告提升 6.9%。

语义 ID 是另一种用法。先用内容向量把物品编码成一串离散的编号，内容相近的物品编号的前几位相同，再用编号去查 Embedding 表。这样内容相近的物品共用一部分表示。

Google 的[论文][sid-google]最早把语义 ID 用于排序模型，实验数据来自 YouTube 的生产模型，但只有离线结果。 <Badge type="info" text="仅离线" />论文里有两个值得注意的发现：直接用内容向量替换视频 ID，效果反而变差；语义 ID 要切成合适的片段去查表才有效。

有线上证据的是 Meta 的[论文][sid-meta]。语义 ID 在 Meta 广告精排上线一年以上，核心指标提升 0.15%。它还解决了一个实际问题：同一条广告的多个副本原先因为随机哈希得到不同的预测，使用语义 ID 后这种差异下降 43%。快手的 [QARM](../cards/qarm.md) 报告，冷启动广告的收入提升 9.7%，其余广告提升 3.1%。

三项工作的共同点是收益集中在新物品和长尾上。

## 统计特征还要不要

模型换成大的统一主干以后，人工构造的特征是否多余，2025 年以来有几项公开的结果。

美团的 [MTGR](../cards/mtgr.md) 保留了一类人工统计特征，例如用户对当前候选的历史点击率。在小规模版本上去掉这类特征，转化指标从 0.6603 降到 0.6514，低于原有模型的 0.6550。论文据此认为加大模型弥补不了这个损失，不过它没有训练去掉这类特征的大规模版本，这个结论是推断。

小红书的 [GenRank](../cards/genrank.md) 发现多数特征可以去掉，但实时的窗口统计特征仍然明显有效。LinkedIn 的 Feed 排序模型去掉了约八成的特征，保留下来的物品热度特征仍然贡献了 2.5% 的 AUC。

也有相反的例子。Airbnb 2026 年的 [JourneyFormer][journeyformer] 说原来的排序模型用了几百个特征，其中有很多人工的统计和交叉特征，维护越来越难。新模型只用不到一百个原始的属性和 ID，加上两条行为序列，三周的线上实验里预订的用户数提升 0.55%。这篇论文没有做“保留统计特征”的对照。

前三家的结论方向一致：大部分人工特征可以由模型从序列里学到，用户与物品之间的历史统计、实时窗口统计和物品热度这三类不行。Airbnb 的结果说明这不是定论。几家的候选数、序列的构成、统计特征的维护成本都不同，哪些特征能去掉要在自己的模型上逐个验证。<Badge type="warning" text="判断" />

::: info 延伸专题
各篇论文的消融数字，以及哪类统计特征可以被序列替代，见[统计特征与行为序列的替代关系](./notes/stats-vs-sequence.md)。
:::

## 实践评价

::: warning 说明
表中“落地情况”取自论文和官方资料。“主要问题”是我根据公开资料的归纳。
:::

| 做法 | 落地情况 | 主要问题 |
|---|---|---|
| 随机哈希 | YouTube、Meta 长期使用 | 冲突带来噪声，新 ID 继承旧 ID 的向量 |
| 无冲突动态表 | 字节、美团、Meta（2026） | 表持续增长，需要准入和淘汰机制 |
| 多特征共用哈希表 | Google 十几个系统 | 仍有冲突 |
| 人工分桶 | 各家的基线 | 边界靠经验，分布变化时要重新设 |
| 多模态相似度特征 | 淘宝展示广告 | 表示的训练目标与推荐目标不一致 |
| 语义 ID | Meta 广告精排、快手 | 记忆具体物品的能力弱于独立 ID |

另外有几点经验。

低频 ID 不值得建表项。Google 在 2013 年的广告论文里提到，一半的特征只出现过一次，用概率过滤的办法挡掉以后，内存节省 66%，效果几乎不受影响。

淘汰旧 ID 时要重置状态。MPZCH 的结果说明，只腾出位置而不重置向量，新 ID 会被旧信息干扰。

统计特征要防止穿越。统计的时间窗口必须截止在样本的请求时刻之前，离线回溯计算时最容易出错。<Badge type="tip" text="共识" />

实时性有价值也有成本。YouTube 的论文称秒级更新的曝光和观看历史至关重要。Monolith 的实验显示参数同步越频繁效果越好。

## 对以完单为目标的物品 Feed 的参考

::: tip 说明
这一节是根据公开资料做的推断，不了解你们的特征体系。
:::

转化稀疏时，用户与商家、用户与品类之间的历史转化统计是最直接的信号，MTGR 保留的就是这一类。更换模型主干之前先保留这些特征，再逐个做消融。<Badge type="warning" text="判断" />

物品更替快时，新物品的 ID 向量来不及学好。Meta、淘宝、快手的收益都集中在新物品上。可以给新物品配内容向量或语义 ID，同时让 ID 表开启淘汰并重置状态。<Badge type="warning" text="判断" />

实时窗口内的转化统计会受延迟反馈的影响。完单回流有延迟，最近窗口里的转化数偏低，用它做特征时要和 [2.9 节](./delayed-feedback.md)的处理方式保持一致。<Badge type="warning" text="判断" />

数值特征先用分位数分桶作为基线。流式训练并且分布变化大时，再考虑让模型学习分桶。

## 尚未解决的问题

哪些统计特征可以被序列替代，没有系统的结论。现有的证据都是各家在自己业务上的消融。

内容表示的训练目标与推荐目标不一致。淘宝用“搜索后购买”的行为来训练图像表示，字节的 LEMUR 尝试把内容模型和排序模型一起训练，代价是计算量超过了排序模型本身。

语义 ID 和独立 ID 怎样配合使用，各家做法不同，没有统一的做法。

## 小结

| 存放方式 | 代表做法 | 优点 | 代价 |
|---|---|---|---|
| 独占一行 | Monolith、MPZCH | 对具体 ID 记得最准 | 表持续增长，长尾学不好 |
| 随机共享 | 特征哈希、Unified Embedding | 内存固定 | 冲突带来噪声 |
| 按内容共享 | 语义 ID、多模态特征 | 新物品和长尾受益 | 对具体物品的记忆弱 |
| 模型外的统计 | 历史点击率、窗口计数 | 直接可用，信号强 | 要人工维护，要防穿越 |

**自测**

1. 哈希表里的冲突会造成哪两个问题？
2. 淘宝为什么不把图像向量直接拼到模型输入里？
3. 模型加大以后，哪几类人工特征仍然有用？

::: details 参考答案
1. 不相关的 ID 共用一个向量，相互干扰。旧 ID 消失后，落到同一行的新 ID 会继承旧 ID 的向量。
2. 直接拼接效果不好。他们改为计算候选与用户历史行为的图像相似度，把分档后的计数作为特征。
3. 多数公开结果里是用户与物品之间的历史统计、实时窗口统计、物品热度。Airbnb 的 JourneyFormer 是一个全部去掉仍然上涨的例子，所以要在自己的模型上验证。
:::

## 参考

论文：

- [Feature Hashing for Large Scale Multitask Learning][hashing]，ICML 2009
- [Practical Lessons from Predicting Clicks on Ads at Facebook][fb]，ADKDD 2014
- [AutoDis][autodis]：An Embedding Learning Framework for Numerical Features in CTR Prediction，KDD 2021
- [Monolith][monolith]：Real Time Recommendation System With Collisionless Embedding Table，RecSys 2022 研讨会
- [Unified Embedding][unified]：Battle-Tested Feature Representations for Web-Scale ML Systems，NeurIPS 2023
- [Better Generalization with Semantic IDs][sid-google]：A Case Study in Ranking for Recommendations，RecSys 2024
- [On the Embedding Collapse when Scaling up Recommendation Models][collapse]，ICML 2024
- [Enhancing Taobao Display Advertising with Multimodal Representations][taobao]，CIKM 2024
- [QARM][qarm]：Quantitative Alignment Multi-Modal Recommendation at Kuaishou，arXiv 2024
- [Enhancing Embedding Representation Stability in Recommendation Systems with Semantic ID][sid-meta]，Meta，RecSys 2025
- [MTGR][mtgr]，美团，CIKM 2025
- [GenRank][genrank]：Towards Large-scale Generative Ranking，小红书，arXiv 2025
- [JourneyFormer][journeyformer]：Encoding Airbnb Guest Journey with Sequence Modeling，Airbnb，KDD 2026
- [DAES][daes]：Distribution-Aware End-to-End Embedding for Streaming Numerical Features，arXiv 2026
- [MPZCH][mpzch]：Multi-Probe Zero Collision Hash，Meta，RecSys 2026

文章：

- 美团技术团队，[TensorFlow 在推荐系统中的分布式训练优化实践][meituan]，2021 年。用哈希表替代固定大小的变量、做低频过滤的工程记录。链接为转载。
- 百度，[百度推荐排序技术的思考与实践][baidu]，2024 年。讲到动态维度、建表阈值和统计特征穿越的问题。

[hashing]: https://arxiv.org/abs/0902.2206
[fb]: https://dl.acm.org/doi/10.1145/2648584.2648589
[autodis]: https://arxiv.org/abs/2012.08986
[monolith]: https://arxiv.org/abs/2209.07663
[unified]: https://arxiv.org/abs/2305.12102
[sid-google]: https://arxiv.org/abs/2306.08121
[collapse]: https://arxiv.org/abs/2310.04400
[taobao]: https://arxiv.org/abs/2407.19467
[qarm]: https://arxiv.org/abs/2411.11739
[sid-meta]: https://arxiv.org/abs/2504.02137
[mtgr]: https://arxiv.org/abs/2505.18654
[genrank]: https://arxiv.org/abs/2505.04180
[journeyformer]: https://arxiv.org/abs/2606.19108
[daes]: https://arxiv.org/abs/2602.03223
[mpzch]: https://arxiv.org/abs/2602.17050
[meituan]: https://segmentfault.com/a/1190000041109400
[baidu]: https://hub.baai.ac.cn/view/34144
