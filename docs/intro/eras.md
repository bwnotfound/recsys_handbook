---
title: 五个时代：全局时间线
module: 全局 · 五个时代
verified: '2026-11'
milestones:
  - year: 2003
    name: 物品协同过滤
    org: Amazon
    venue: IEEE Internet Computing
    link: https://ieeexplore.ieee.org/abstract/document/1167344
    summary: 离线计算物品相似度，线上查表。协同过滤由此可以用在海量数据上。
    key: true
  - year: 2009
    name: 矩阵分解
    org: Koren 等
    venue: IEEE Computer
    link: https://dl.acm.org/doi/10.1109/MC.2009.263
    summary: Netflix Prize 方案的总结。用户和物品各表示为一个向量，用内积预测偏好。
  - year: 2010
    name: FM
    org: Rendle
    venue: ICDM 2010
    link: https://dl.acm.org/doi/10.1109/ICDM.2010.127
    summary: 在稀疏特征上自动学习二阶交叉。
  - year: 2013
    name: FTRL
    org: Google
    venue: KDD 2013
    link: https://dl.acm.org/doi/10.1145/2487575.2488200
    summary: 广告点击预估的工业总结，线性模型在线学习的代表做法。
    key: true
  - year: 2014
    name: GBDT+LR
    org: Facebook
    venue: ADKDD 2014
    link: https://dl.acm.org/doi/10.1145/2648584.2648589
    summary: 用树模型生成交叉特征，再输入逻辑回归。
  - year: 2016
    name: Wide&Deep
    org: Google
    venue: arXiv
    link: https://arxiv.org/abs/1606.07792
    summary: 线性部分负责记忆，深度部分负责泛化，两者联合训练。在 Google Play 上线。
    key: true
  - year: 2017
    name: DIN
    org: 阿里
    venue: KDD 2018
    link: https://arxiv.org/abs/1706.06978
    summary: 由候选物品决定各条历史行为的权重，注意力机制进入精排。
    key: true
  - year: 2018
    name: MMoE
    org: Google
    venue: KDD 2018
    link: https://dl.acm.org/doi/10.1145/3219819.3220007
    summary: 多个专家网络加门控，用于多个预估目标之间的参数共享。
  - year: 2020
    name: SIM
    org: 阿里
    venue: CIKM 2020
    link: https://arxiv.org/abs/2006.05639
    summary: 先检索再建模，行为序列长度从千级增加到数万。
  - year: 2023
    name: TIGER
    org: Google
    venue: NeurIPS 2023
    link: https://arxiv.org/abs/2305.05065
    summary: 为物品生成带语义的离散编号，由模型直接生成编号完成召回。论文未报告线上部署。
  - year: 2024
    name: HSTU
    org: Meta
    venue: ICML 2024
    link: https://arxiv.org/abs/2402.17152
    summary: 报告推荐模型的效果随训练算力按幂律增长，跨三个数量级。
    key: true
  - year: 2025
    name: RankMixer
    org: 字节
    venue: arXiv
    link: https://arxiv.org/abs/2507.15551
    summary: 抖音精排模型的参数量扩大到一百倍并全量上线，推理时延基本不变。
---

# 五个时代：全局时间线

::: tip 本章要点
- 按主流做法划分，推荐系统大致经历了五个时代：协同过滤与矩阵分解、浅层模型加特征工程、深度学习化、结构精细化、大模型化与生成式。
- 各时代的效果提升主要来自不同的地方，依次是协同信号、人工特征、网络骨架、针对具体问题设计的结构，以及算力。工程师的主要工作也从特征工程转到结构设计，再转到算力和数据的使用。
- 一种方法能否成为主流，除了离线精度，还取决于上线和维护的成本。
:::

## 划分方式

![五个时代及各自的主要提升来源](./images/eras/levers.svg)
*图 1：五个时代，以及每个时代效果提升的主要来源。自绘。*

年份只是大致的分界，相邻时代的工作有重叠。例如阿里的 LS-PLM 属于第二个时代的方法，2012 年上线，论文 2017 年才发表。

这一章只介绍各时代的主流做法、推动力和局限，具体方法留给后面的章节。

## 时间线

<Timeline />

## 各个时代

### 协同过滤与矩阵分解（约 2003–2009）

这一时期的方法只使用一种信号，即用户对物品的历史反馈。Amazon 的[物品协同过滤][amazon]离线计算物品之间的相似度，线上直接查表。Netflix Prize 期间[矩阵分解][mf]成为标准做法，用户和物品各表示为一个向量，用内积预测偏好。

这个时代留下了两样沿用至今的东西。一是隐向量，也就是后来的 Embedding。二是离线计算、线上查表的分工方式。

Netflix Prize 的结局经常被引用。获奖的集成模型没有上线，Netflix 在 2012 年的[官方博客][netflix]里解释说，它带来的精度提升不足以抵消部署到生产环境的工程代价。

后来业务目标由预测评分变为预测点击和转化，可用的特征数量多而且稀疏，只靠用户和物品 ID 之间的协同信号已经不够。

### 浅层模型加特征工程（2010–2015）

主流模型是逻辑回归，输入是大量离散特征，特征之间的交叉由人工设计。[FM](../cards/fm.md) 提供了自动学习二阶交叉的方法。Google 的 [FTRL 论文][ftrl]总结了广告点击预估中线性模型的在线学习。Facebook 用 [GBDT 生成交叉特征][gbdt]，再输入逻辑回归。阿里的 [LS-PLM][lsplm] 从 2012 年起是其展示广告的主力模型。

这一阶段的推动力来自竞价广告。点击率预估直接影响收入，上面几项工业工作全部出自广告系统。特征交叉的概念、在线学习和预估值校准的工程实践都形成于这个时期。

它的局限是交叉特征要靠人工设计或者靠树模型搜索，数据量继续增长时效果难以同步提升。

### 深度学习化（2016–2017）

Embedding 加 MLP 取代逻辑回归成为基础结构。[YouTube DNN](../cards/youtube-dnn.md) 在召回和排序两个环节都使用了深度网络。[Wide&Deep](../cards/wide-deep.md) 在 Google Play 上线。[DeepFM][deepfm] 用 FM 替换了 Wide&Deep 中仍需人工交叉的线性部分。[DIN](../cards/din.md) 把注意力机制用在用户行为上。

深度学习框架和 GPU 在这一时期成熟，Embedding 可以直接处理稀疏特征。<Badge type="tip" text="共识" /> 这批论文大多把减少人工特征工程列为动机。

Embedding 加 MLP 的基础结构一直沿用到现在。基础结构稳定以后，通用结构能带来的提升变小，进一步的收益需要针对具体问题做设计。

### 结构精细化（2018–2022）

精排模型的各个部分被分别研究。多任务方向有 [MMoE](../cards/mmoe.md) 和 [PLE](../cards/ple.md)，行为序列方向从 DIN 发展到 [SIM](../cards/sim.md) 的终身序列，特征交叉方向有 [DCN V2](../cards/dcn-v2.md)。一个精排模型由多个专用模块组合而成。本书第二部分按子方向分章，对应的就是这一时期形成的格局。

背后的原因是业务目标增多，点击、转化、时长需要同时预估，场景也在增多，用户积累的行为越来越长。<Badge type="tip" text="共识" />

到这一阶段后期，各模块的改进收益逐渐变小。这些结构还有一个共同的问题：它们是在以 CPU 为主的条件下设计的。[RankMixer](../cards/rankmixer.md) 的论文提到，替换之前精排模型对 GPU 算力的有效利用率只有 4.5%。

### 大模型化与生成式（2023 至今）

目前有两个方向。

第一个方向是把精排模型做大。Meta 的 [HSTU](../cards/hstu.md) 和 [Wukong](../cards/wukong.md) 在 2024 年报告，推荐模型的效果可以随算力持续提升。字节的 [RankMixer][rankmixer] 把抖音精排模型的参数量扩大到原来的一百倍，算力利用率由 4.5% 提高到 45%，推理时延基本不变，已经全量。美团的 [MTGR](../cards/mtgr.md) 单样本计算量是原模型的 65 倍，承接了主流量。

第二个方向是生成式推荐。Google 的 [TIGER](../cards/tiger.md) 为每个物品生成一个带语义的离散编号，由模型直接生成编号来完成召回。快手的 [OneRec](../cards/onerec.md) 用一个端到端的生成模型代替多级链路，论文称它承接了快手 25% 的请求，运营成本是传统链路的 10.6%。

大语言模型的成功为这两个方向提供了方法和信心，推荐模型算力利用率低也是直接的动因。TIGER 发表于 2023 年，论文没有报告线上部署。工业界的全量案例在 2024 年 HSTU 和 Wukong 之后才集中出现，所以我把 2024 年看作实际的转折点。<Badge type="warning" text="判断" />

端到端生成能否完全取代多级链路还没有结论。第一个方向的线上案例更多，对精排工作的参考价值也更直接。<Badge type="warning" text="判断" />

## 跨时代的观察

工程师的主要工作发生过两次转移，先从特征工程转到结构设计，再转到算力和数据的使用。LS-PLM 和 DeepFM 的摘要都把省去特征工程列为动机。RankMixer 的摘要则指出，人工设计的交叉模块是 CPU 时代留下来的。

工程成本对一种方法能否被采用影响很大。Netflix 没有上线获奖模型。SIM 的线上版本选了离线效果略差但更省资源的 hard search（见 [2.5 节](../ranking/long-sequence.md)）。

第二到第四个时代的关键工作有不少来自广告系统。[FTRL](../cards/ftrl.md) 来自 Google 广告，[GBDT+LR](../cards/gbdt-lr.md) 来自 Facebook 广告，LS-PLM 和 DIN 来自阿里展示广告。广告精排的许多常规做法可以在这些论文里找到出处。

## 小结

| 时代 | 时间 | 提升主要来自 | 代表工作 | 留下了什么 |
|---|---|---|---|---|
| 协同过滤与矩阵分解 | 约 2003–2009 | 协同信号 | 物品协同过滤、矩阵分解 | 隐向量，离线计算加线上查表 |
| 浅层模型加特征工程 | 2010–2015 | 人工特征 | FM、FTRL、GBDT+LR | 特征交叉、在线学习、校准 |
| 深度学习化 | 2016–2017 | 网络骨架 | Wide&Deep、DIN | Embedding 加 MLP |
| 结构精细化 | 2018–2022 | 针对问题设计的结构 | MMoE、SIM | 各子方向的专用模块 |
| 大模型化与生成式 | 2023 至今 | 算力 | HSTU、RankMixer、OneRec | 尚无定论 |

**自测**

1. 从第二个时代到第三个时代，工程师的工作重心有什么变化？
2. 结构精细化时代的模块为什么在 2024 年之后成为改造对象？
3. 赢得 Netflix Prize 的模型为什么没有上线？

::: details 参考答案
1. 从人工设计特征交叉转向设计网络结构。Embedding 加 MLP 承担了大部分原先由特征工程完成的工作。
2. 这些模块为 CPU 设计，对 GPU 算力的利用率很低，各自的改进收益也已经变小。
3. 精度提升不足以抵消部署到生产环境的工程代价。
:::

## 参考

论文：

- [Amazon.com Recommendations: Item-to-Item Collaborative Filtering][amazon]，IEEE Internet Computing 2003
- [Matrix Factorization Techniques for Recommender Systems][mf]，IEEE Computer 2009
- [Factorization Machines][fm]，ICDM 2010
- [Ad Click Prediction: a View from the Trenches][ftrl]，KDD 2013
- [Practical Lessons from Predicting Clicks on Ads at Facebook][gbdt]，ADKDD 2014
- [LS-PLM][lsplm]：Learning Piece-wise Linear Models from Large Scale Data for Ad Click Prediction，arXiv 2017
- [Deep Neural Networks for YouTube Recommendations][ytdnn]，RecSys 2016
- [Wide & Deep Learning for Recommender Systems][wd]，arXiv 2016
- [DeepFM][deepfm]，IJCAI 2017
- [DIN][din]：Deep Interest Network for Click-Through Rate Prediction，KDD 2018
- [MMoE][mmoe]：Modeling Task Relationships in Multi-task Learning with Multi-gate Mixture-of-Experts，KDD 2018
- [PLE][ple]：Progressive Layered Extraction，RecSys 2020
- [SIM][sim]，CIKM 2020
- [DCN V2][dcnv2]，WWW 2021
- [TIGER][tiger]：Recommender Systems with Generative Retrieval，NeurIPS 2023
- [HSTU][hstu]：Actions Speak Louder than Words，ICML 2024
- [Wukong][wukong]：Towards a Scaling Law for Large-Scale Recommendation，ICML 2024
- [RankMixer][rankmixer]：Scaling Up Ranking Models in Industrial Recommenders，arXiv 2025
- [MTGR][mtgr]：Industrial-Scale Generative Recommendation Framework in Meituan，arXiv 2025
- [OneRec Technical Report][onerec]，arXiv 2025

文章：

- Netflix Tech Blog，[Netflix Recommendations: Beyond the 5 stars][netflix]。Netflix 对 Netflix Prize 的回顾，说明了获奖算法没有上线的原因。

[amazon]: https://ieeexplore.ieee.org/abstract/document/1167344
[mf]: https://dl.acm.org/doi/10.1109/MC.2009.263
[netflix]: https://netflixtechblog.com/netflix-recommendations-beyond-the-5-stars-part-1-55838468f429
[fm]: https://dl.acm.org/doi/10.1109/ICDM.2010.127
[ftrl]: https://dl.acm.org/doi/10.1145/2487575.2488200
[gbdt]: https://dl.acm.org/doi/10.1145/2648584.2648589
[lsplm]: https://arxiv.org/abs/1704.05194
[ytdnn]: https://dl.acm.org/doi/10.1145/2959100.2959190
[wd]: https://arxiv.org/abs/1606.07792
[deepfm]: https://arxiv.org/abs/1703.04247
[din]: https://arxiv.org/abs/1706.06978
[mmoe]: https://dl.acm.org/doi/10.1145/3219819.3220007
[ple]: https://dl.acm.org/doi/10.1145/3383313.3412236
[sim]: https://arxiv.org/abs/2006.05639
[dcnv2]: https://arxiv.org/abs/2008.13535
[tiger]: https://arxiv.org/abs/2305.05065
[hstu]: https://arxiv.org/abs/2402.17152
[wukong]: https://arxiv.org/abs/2403.02545
[rankmixer]: https://arxiv.org/abs/2507.15551
[mtgr]: https://arxiv.org/abs/2505.18654
[onerec]: https://arxiv.org/abs/2506.13695
