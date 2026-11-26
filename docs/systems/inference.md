---
title: 在线推理与向量检索
module: 系统 · 推理与检索
verified: '2026-11'
milestones:
  - year: 2016
    name: HNSW
    org: Malkov 等
    venue: arXiv
    link: https://arxiv.org/abs/1603.09320
    summary: 多层的近邻图，从上层往下逐步逼近目标。内存够用时最常用的向量索引。
    adoption: mainstream
    key: true
  - year: 2017
    name: Faiss
    org: Meta
    venue: arXiv
    link: https://arxiv.org/abs/2401.08281
    summary: 向量检索的工具库，包含倒排、乘积量化和 GPU 检索，是事实上的标准。
    adoption: mainstream
    key: true
  - year: 2021
    name: SPANN
    org: 微软
    venue: NeurIPS 2021
    link: https://arxiv.org/abs/2111.08566
    summary: 索引的大部分放在固态硬盘上，内存里只放聚类中心。用于内存放不下的规模。
    adoption: deployed
  - year: 2021
    name: 低精度推理
    org: Meta
    venue: arXiv
    link: https://arxiv.org/abs/2105.12676
    summary: Embedding 用 8 位甚至 4 位存储，模型大小减少近一半，精度基本不变。
    adoption: mainstream
  - year: 2023
    name: TransAct 的 GPU 推理
    org: Pinterest
    venue: KDD 2023
    link: https://arxiv.org/abs/2306.00248
    summary: 把含 Transformer 的精排模型从 CPU 迁到 GPU，公开了完整的时延和成本对比。
    adoption: deployed
    key: true
  - year: 2025
    name: OneTrans 的 KV cache
    org: 字节
    venue: WWW 2026
    link: https://arxiv.org/abs/2510.26104
    summary: 用户侧 token 的中间结果在候选之间、请求之间复用，推理时延下降近三成。
    adoption: deployed
    key: true
  - year: 2025
    name: SilverTorch
    org: Meta
    venue: SIGIR 2026
    link: https://arxiv.org/abs/2511.14881
    summary: 把近邻检索和过滤并进 GPU 上的模型，成本降到 CPU 方案的二十分之一。
    adoption: deployed
  - year: 2026
    name: Andromeda 二代
    org: Meta
    venue: 工程博客
    link: https://engineering.fb.com/2026/10/28/ml-applications/meta-andromeda-next-gen-ads-retrieval-gpu-co-design/
    summary: 广告召回对全部可投广告近乎逐个打分，单台 GPU 服务器每秒处理十亿条以上。
    adoption: emerging
---

# 在线推理与向量检索

::: tip 本章要点
- 线上成本的核心问题是每次请求要为多少个候选重复多少计算。精排的推理优化和召回的向量检索，都是在减少重复计算。
- 精排侧的主要手段是迁到 GPU、让同一请求的候选共享用户侧的计算、量化。共享计算要求模型的结构配合。
- 召回侧的向量索引按规模和内存选型。算力足够便宜以后，一些系统开始放弃近似检索，直接在 GPU 上对全部候选打分。
:::

## 成本的结构

模型加大并不必然导致时延增加。字节的 [RankMixer](../cards/rankmixer.md) 论文用一个近似式说明了这一点。

$$
\text{时延}\approx\frac{\text{参数量}\times\text{每个参数的计算量}}{\text{算力利用率}\times\text{硬件的理论峰值算力}}
$$

| 项 | 含义 |
|---|---|
| 参数量 × 每个参数的计算量 | 一次推理的总计算量 |
| 算力利用率 | 硬件的计算能力实际被用上的比例，即 MFU |
| 硬件的理论峰值算力 | 由硬件决定 |

RankMixer 的参数增加约 70 倍，总计算量增加约 20 倍，算力利用率从 4.47% 提高到 44.57%，三者相抵，时延从 14.5 毫秒变为 14.3 毫秒。原来的模型受内存访问限制，算力大部分闲置。

一次请求里，计算可以分成两部分：只与用户有关的部分，对所有候选都一样；与候选有关的部分，要逐个计算。优化的方向是把尽可能多的计算放进前一部分。

## 时间线

<Timeline />

## 精排模型的推理

### 从 CPU 到 GPU

Pinterest 的 [TransAct](../cards/transact.md) 论文给出了公开资料里最完整的对比。

| 配置 | 时延 | 成本 |
|---|---|---|
| 原模型，CPU | 22 毫秒 | 1 倍 |
| 加入序列模块，CPU | 712 毫秒 | 32 倍 |
| 加入序列模块，GPU | 8 毫秒 | 1 倍 |

LinkedIn 的 Feed 排序模型也从 CPU 迁到了 GPU，论文没有给绝对的时延和成本，给的是优化手段的效果：同一请求的约 500 个候选共享用户历史，Transformer 部分加速 80 倍。

### 用户侧计算的复用

| 做法 | 来源 | 公开的数字 |
|---|---|---|
| 候选分成小批并行，共享用户序列的计算 | Meta [HSTU](../cards/hstu.md) | 复杂 285 倍的模型，候选越多吞吐优势越大 |
| 跨候选、跨请求缓存用户侧的中间结果 | 字节 [OneTrans](../cards/onetrans.md) | 推理时延下降 29.6%，内存下降 52.9% |
| 把用户侧与候选侧的计算拆开 | 字节 [UG-Sep][ugsep] | 抖音时延下降 20%，线上指标无显著变化 |

复用有一个前提：用户侧的计算不能依赖候选。字节的 UG-Sep 论文指出，RankMixer 这类让所有特征充分混合的结构，很难直接使用缓存。模型的结构选择同时也是成本的选择。

::: details 延伸：几项优化各自贡献多少
OneTrans 的论文拆解了各项优化对推理时延的贡献。跨请求的缓存使时延下降 29.6%，混合精度再下降 69.1%，是服务侧最大的单项收益。FlashAttention 对训练的帮助大，对服务的帮助小，只有 12.3%。

抖音 [STCA](../cards/stca.md) 的请求级批处理常被说成降低了线上时延。原论文给的数字都在训练侧：带宽减少 77% 到 84%，训练吞吐提高到 2.2 倍，没有单独的线上时延数字。

Pinterest 的 TransAct V2 把序列特征在请求内去重，数据传输减少到八分之一，每台机器每秒处理约 2.9 万条样本。
:::

### 量化

Meta 的[论文][quant]说，Embedding 用 8 位整数存储已在生产模型中使用多年，模型大小减少近一半，精度没有明显下降。最大的一半表可以进一步用 4 位，再减少四到五成。他们的验收标准是精度下降不超过 0.05%。

这篇论文是 2021 年的。之后公开的量化资料很少，排序模型上能找到的只有个别论文里提到的 8 位权重量化。

## 向量检索

召回要从上亿个向量里找出与用户向量最接近的若干个。逐个比较太慢，需要索引。

| 方法 | 做法 | 适用情况 |
|---|---|---|
| 倒排加乘积量化 | 先把向量聚类，只在最近的几个类里找；向量压缩存储 | 规模大、内存紧 |
| 图索引（HNSW） | 把向量连成近邻图，沿着图逐步逼近 | 规模中等、内存充足、精度要求高 |
| 磁盘索引（DiskANN、SPANN） | 索引主体放固态硬盘 | 内存放不下 |

[Faiss][faiss] 的论文给了选型的经验：图索引一般用在百万以下、内存不受限的情况；超过千万，图索引的构建时间成为瓶颈；需要压缩才能放进内存时，只能用倒排。

近两年的变化是召回也在迁到 GPU。Meta 的 [SilverTorch][silvertorch] 把近邻检索和过滤并进 GPU 上的模型，每千次请求的成本是 CPU 方案的二十分之一。[Andromeda 二代][andromeda]更进一步，单台 GPU 服务器每秒可以给十亿条以上的广告打分，博客里没有再提近似检索。算力足够便宜的时候，直接打分比近似检索更简单，效果也更好。<Badge type="warning" text="判断" />

## 与精排的关系

召回送来多少候选，直接乘在精排候选侧的计算成本上。

精排的结构决定了能不能复用用户侧的计算。让用户特征和候选特征在底层充分交叉，效果可能更好，复用就难。先分开算再交互，复用容易，交互的深度受限。

## 对以完单为目标的物品 Feed 的参考

候选少的点位，用户侧计算在总开销里占比更高，复用的收益更大。<Badge type="warning" text="判断" />

UG-Sep 在字节的广告场景上线后，时延下降一到两成，线上指标没有显著变化。这类优化换来的是成本，要靠把省下的算力再投入模型才能转化成效果。

物品召回常常要按可售、可达、库存这些条件过滤。带过滤的近邻检索是个难点，公开的工程解法只有 Meta 的 SilverTorch 和 Andromeda。

## 小结

| 位置 | 手段 | 要点 |
|---|---|---|
| 精排 | GPU 推理 | 序列模型在 CPU 上成本高出几十倍 |
| 精排 | 用户侧计算复用 | 要求用户侧计算不依赖候选 |
| 精排 | 量化 | Embedding 用 8 位或 4 位是成熟做法 |
| 召回 | 向量索引 | 按规模和内存在倒排、图、磁盘索引之间选 |
| 召回 | GPU 上直接打分 | 算力足够时可以不做近似检索 |

**自测**

1. RankMixer 的参数增加了几十倍，时延为什么几乎没变？
2. 用户侧计算复用对模型结构有什么要求？
3. 图索引和倒排索引各适合什么规模？

::: details 参考答案
1. 算力利用率从 4.47% 提高到 44.57%，抵消了计算量的增加。原模型受内存访问限制，硬件的计算能力大部分没有用上。
2. 用户侧的计算不能依赖候选。用户与候选在底层充分交叉的结构难以复用。
3. 图索引适合百万级、内存充足的情况。规模到千万以上或者需要压缩才能放进内存时，用倒排加量化。
:::

## 参考

论文：

- [HNSW][hnsw]：Efficient and Robust Approximate Nearest Neighbor Search Using Hierarchical Navigable Small World Graphs，arXiv 2016
- [The Faiss Library][faiss]，Meta，arXiv 2024
- [SPANN][spann]：Highly-efficient Billion-scale Approximate Nearest Neighbor Search，NeurIPS 2021
- [Low-Precision Hardware Architectures Meet Recommendation Model Inference at Scale][quant]，Meta，arXiv 2021
- [TransAct][transact]，Pinterest，KDD 2023
- [OneTrans][onetrans]，字节，WWW 2026
- [SilverTorch][silvertorch]，Meta，SIGIR 2026
- [UG-Sep][ugsep]，字节，arXiv 2026

文章：

- Meta Engineering，[Meta Andromeda 二代][andromeda]，2026 年。

[hnsw]: https://arxiv.org/abs/1603.09320
[faiss]: https://arxiv.org/abs/2401.08281
[spann]: https://arxiv.org/abs/2111.08566
[quant]: https://arxiv.org/abs/2105.12676
[transact]: https://arxiv.org/abs/2306.00248
[onetrans]: https://arxiv.org/abs/2510.26104
[silvertorch]: https://arxiv.org/abs/2511.14881
[ugsep]: https://arxiv.org/abs/2602.10455
[andromeda]: https://engineering.fb.com/2026/10/28/ml-applications/meta-andromeda-next-gen-ads-retrieval-gpu-co-design/
