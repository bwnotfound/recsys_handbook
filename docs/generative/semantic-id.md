---
title: 语义 ID 与物品的 token 化
module: 生成式 · 语义 ID
verified: '2026-11'
milestones:
  - year: 2023
    name: TIGER
    org: Google
    venue: NeurIPS 2023
    link: https://arxiv.org/abs/2305.05065
    summary: 用内容向量经残差量化得到物品编号，让模型直接生成编号来完成召回。只有公开数据上的结果。
    key: true
  - year: 2024
    name: QARM
    org: 快手
    venue: arXiv
    link: https://arxiv.org/abs/2411.11739
    summary: 先用行为数据把多模态表示对齐到推荐目标，再做量化。2024 年 3 月起在快手上线。
    adoption: deployed
    key: true
  - year: 2025
    name: Meta 的语义 ID
    org: Meta
    venue: RecSys 2025
    link: https://arxiv.org/abs/2504.02137
    summary: 只用内容信号构造编号，用于广告精排，线上运行一年以上。
    adoption: deployed
  - year: 2025
    name: OneRec 的 tokenizer
    org: 快手
    venue: arXiv
    link: https://arxiv.org/abs/2506.13695
    summary: 量化方法用残差 K-means，重建误差和码本利用率都优于 RQ-VAE。
    adoption: deployed
    key: true
  - year: 2025
    name: FORGE
    org: 阿里
    venue: KDD 2026
    link: https://arxiv.org/abs/2509.20904
    summary: 在淘宝的数据上系统比较了编号的构造方法和冲突的处理办法。
    adoption: deployed
  - year: 2025
    name: PLUM
    org: Google
    venue: WWW 2026
    link: https://arxiv.org/abs/2510.07784
    summary: YouTube 的生成式召回。编号用内容向量构造，协同信号通过共现的对比损失加入。作为新增的一路上线。
    adoption: deployed
  - year: 2026
    name: Snapchat 的语义 ID
    org: Snap
    venue: SIGIR 2026
    link: https://arxiv.org/abs/2604.03949
    summary: 总结了语义 ID 在排序和召回里的用法，以及同编号物品怎样取舍的经验。
    adoption: deployed
---

# 语义 ID 与物品的 token 化

::: tip 本章要点
- 语义 ID 把一个物品表示成一小串离散编号，内容相近的物品编号的前几位相同。有了它，生成式模型可以像生成文字一样逐位生成物品。
- 编号怎么构造有两个要权衡的地方。只用内容信号，编号稳定、对新物品友好，但与推荐目标不完全一致。加入行为信号更贴近目标，却会随行为变化而过期。
- 多个物品得到同一个编号是常态。排序里这是泛化的来源，生成式召回里则要额外决定同编号的物品谁先出。
:::

::: info 与精排做大一章的分工
[2.11 节](../ranking/scaling.md)也讲 token，那里的 token 是精排模型输入的容器，由一组特征或一条行为拼成，是连续的向量，任务仍然是给候选打分。这一部分的 token 是输出的词表，一个物品被编码成几个离散的编号，模型逐位把物品生成出来。两处的对照表在那一节的开头。
:::

## 语义 ID 怎样得到

[2.2 节](../ranking/features-embedding.md)介绍过语义 ID 作为精排特征的用法，这一章讲它怎样构造，以及在生成式召回里的角色。

最常用的构造方法是残差量化。先用一个内容模型把物品变成向量，再分若干层逐步逼近这个向量。

$$
\mathbf{r}_0=\mathbf{x},\qquad c_l=\text{第 } l \text{ 层码本里离 } \mathbf{r}_{l-1} \text{ 最近的码字},\qquad \mathbf{r}_l=\mathbf{r}_{l-1}-c_l
$$

| 符号 | 含义 |
|---|---|
| $\mathbf{x}$ | 物品的内容向量 |
| $c_l$ | 第 $l$ 层选中的码字，它在码本里的序号就是编号的第 $l$ 位 |
| $\mathbf{r}_l$ | 减去前 $l$ 层码字之后剩下的残差 |

第一层决定大类，后面每一层在前一层的基础上细分。假如有三层，两个相近的物品可能分别得到 (12, 7, 3) 和 (12, 7, 9)，前两位相同。

用一维的数字可以看清残差的含义。要表示 7.3，第一层码本是 {0, 4, 8}，最近的是 8，残差是 −0.7。第二层码本是 {−1, 0, 1}，最近的是 −1，残差是 0.3。两层合起来表示的是 8 − 1 = 7，编号是 (3, 1)。每加一层，剩下的误差就小一些。

得到码本有两种办法。RQ-VAE 把码本和一个自编码器一起训练。残差 K-means 直接对每一层的残差做聚类。Google 的 [TIGER](../cards/tiger.md) 用的是前者，快手的 [QARM](../cards/qarm.md) 和 [OneRec](../cards/onerec.md) 用的是后者。Snap 开源的 [GRID][grid] 在公开数据集上逐个部件做了消融，其中一条结论是残差 K-means 的推荐效果好于 RQ-VAE。<Badge type="info" text="仅离线" />

## 时间线

<Timeline />

## 演进过程

### 验证可行（2023）

Google 的 [TIGER][tiger] 提出了完整的做法：用文本模型得到物品向量，经三层量化得到编号，再训练一个序列模型，根据用户历史行为的编号序列逐位生成下一个物品的编号。

这篇论文只在三个公开数据集上做了实验，没有线上数据。 <Badge type="info" text="仅离线" />作者自己指出了两个问题：逐位生成比向量近邻检索慢；模型生成的编号有一小部分不对应任何物品。

### 加入行为信号（2024–2025）

只用内容构造的编号与推荐目标不完全一致。两个内容相似的物品，受众可能很不一样。

快手的 [QARM][qarm] 在量化之前加了一步。先用用户到物品、物品到物品的行为数据做对比学习，把多模态模型的输出对齐到推荐目标上，再对对齐后的向量做量化。[OneRec][onerec] 沿用了这个做法，并报告残差 K-means 的重建误差低于 RQ-VAE，码本的每个码字都被用到。

YouTube 的 [PLUM][plum] 也加入了行为信号，方式是在训练编号时加一个基于共现的对比损失。论文解释了为什么不直接把协同过滤的向量拿来量化：这类向量随物品热度变化，需要频繁重训。线上它作为新增的一路召回，对照组是给原来最好的一路增加同样的配额：短视频的点击率 +4.96%，长视频的观看次数 +0.80%。模型每次激活约 9 亿参数，总参数约 42 亿。

也有只用内容的做法。[Meta][meta-sid] 用于广告精排的编号只用内容信号，量化模型训练好以后冻结，新广告创建时直接算出编号。Spotify 用于播客召回的编号同样只用内容，理由是协同向量要有足够的交互量才稳定。

### 冲突与维护（2025–2026）

多个物品得到同一个编号时怎么办，各家的做法都是经验性的。

| 来源 | 做法 |
|---|---|
| TIGER | 给同编号的物品追加一位序号 |
| Snap | 按累计观看时长或新鲜度排序 |
| Spotify | 取最热门且符合条件的一个，每天刷新 |
| 淘宝 FORGE | 把冲突的物品重新分配到其他编号。合并编号反而更差 |
| 快手（2026） | 一个大的语义码加一个哈希消歧码 |

编号的维护是另一个问题。物品在增加，行为在变化，码本需要更新，而码本一变，下游模型里与编号对应的参数就失效了。快手 2026 年的一篇[论文][ks-dynamic]每天更新码本，同时惩罚高曝光物品更换编号。Meta 的做法是冻结量化模型。

2026 年的一项[复现研究][repro]比较了几种量化方法，认为残差 K-means 总体上最均衡。

## 与精排的关系

语义 ID 对精排有两方面的意义。

作为特征，它让新物品和长尾物品共享表示，见 [2.2 节](../ranking/features-embedding.md)。

作为生成式召回的基础，它决定了召回送来的候选的质量。同编号的多个物品谁先出，常常要借助精排的分数或热度来决定。

需要注意的是，同一套编号如果重建，精排里按编号查表的 Embedding 会全部失效。上线之前要先确定编号的更新策略。<Badge type="warning" text="判断" />

## 对以完单为目标的物品 Feed 的参考

内容编号用于新物品的冷启动已经有线上证据，Meta 的广告精排和快手的 QARM 都是例子。

如果想让编号反映转化目标，公开资料里可以借鉴的做法是用与转化相关的物品对做对比对齐，再量化。快手电商的 [QuaSID][quasid] 这样做以后，生成式召回和排序两处的完单量各提升约 0.2%。<Badge type="warning" text="判断" />

## 小结

| 问题 | 选择 | 代表 |
|---|---|---|
| 量化方法 | RQ-VAE，或残差 K-means | Meta、Snap 用前者；快手、Spotify 用后者 |
| 用什么信号 | 只用内容，或先用行为对齐再量化 | Meta、Spotify 只用内容；快手、YouTube 加入行为 |
| 冲突处理 | 追加序号、按热度取、重新分配、加消歧码 | 见上表 |
| 更新策略 | 冻结，或定期更新并限制换码 | Meta 冻结；快手每日更新 |

**自测**

1. 残差量化得到的编号为什么能让相近的物品共享前缀？
2. YouTube 为什么不直接量化协同过滤的向量？
3. 编号重建会给精排带来什么问题？

::: details 参考答案
1. 第一层选的是离整个向量最近的码字，相近的物品会选中同一个；后面各层只是在残差上细分。
2. 协同向量随物品热度变化，要频繁重训，编号也会跟着变。他们改用共现的对比损失把行为信号加进去。
3. 精排里按编号查表的 Embedding 与旧编号对应，编号一变就全部失效。
:::

## 参考

论文：

- [TIGER][tiger]：Recommender Systems with Generative Retrieval，NeurIPS 2023
- [QARM][qarm]：Quantitative Alignment Multi-Modal Recommendation at Kuaishou，arXiv 2024
- [Enhancing Embedding Representation Stability in Recommendation Systems with Semantic ID][meta-sid]，Meta，RecSys 2025
- [OneRec Technical Report][onerec]，快手，arXiv 2025
- [GRID][grid]：Generative Recommendation with Semantic IDs: A Practitioner's Handbook，Snap，arXiv 2025
- [FORGE][forge]：Forming Semantic Identifiers for Generative Retrieval in Industrial Datasets，KDD 2026
- [PLUM][plum]：Adapting Pre-trained Language Models for Industrial-scale Generative Recommendations，WWW 2026
- [QuaSID][quasid]：Qualification-Aware Semantic ID Learning for Recommendation at Industrial Scale，快手，arXiv 2026
- [Deploying Semantic ID-based Generative Retrieval for Large-Scale Podcast Discovery at Spotify][spotify]，arXiv 2026
- [Semantic IDs for Recommender Systems at Snapchat][snap]，SIGIR 2026
- [From a Static Multi-Level Small Semantic Codebook to a Dynamic Single-Level Large Semantic Codebook][ks-dynamic]，快手，arXiv 2026
- [语义 ID 量化方法的复现研究][repro]，SIGIR-AP 2026

文章：

- Eugene Yan，[Semantic IDs][yan]，2025 年。从量化编码到微调语言模型的完整动手记录，适合用来理解整个流程。

[tiger]: https://arxiv.org/abs/2305.05065
[qarm]: https://arxiv.org/abs/2411.11739
[meta-sid]: https://arxiv.org/abs/2504.02137
[onerec]: https://arxiv.org/abs/2506.13695
[forge]: https://arxiv.org/abs/2509.20904
[plum]: https://arxiv.org/abs/2510.07784
[quasid]: https://arxiv.org/abs/2603.00632
[spotify]: https://arxiv.org/abs/2603.17540
[snap]: https://arxiv.org/abs/2604.03949
[ks-dynamic]: https://arxiv.org/abs/2608.21012
[repro]: https://arxiv.org/abs/2609.24430
[yan]: https://eugeneyan.com/writing/semantic-ids
[grid]: https://arxiv.org/abs/2507.22224
