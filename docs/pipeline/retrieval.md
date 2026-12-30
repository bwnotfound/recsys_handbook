---
title: 召回
module: 主链路 · 召回
verified: '2026-11'
milestones:
  - year: 2016
    name: YouTube DNN
    org: Google
    venue: RecSys 2016
    link: https://doi.org/10.1145/2959100.2959190
    summary: 用户侧的网络输出一个向量，线上用近邻检索取出几百条候选。双塔召回的起点。
    adoption: mainstream
    key: true
  - year: 2018
    name: TDM
    org: 阿里
    venue: KDD 2018
    link: https://arxiv.org/abs/1801.02294
    summary: 把物品组织成树，沿树逐层检索，让召回也能用复杂模型打分。
    adoption: deployed
  - year: 2019
    name: MIND
    org: 阿里
    venue: CIKM 2019
    link: https://arxiv.org/abs/1904.08030
    summary: 每个用户用多个向量表示不同的兴趣，各自检索。多兴趣召回的原型。
    adoption: deployed
  - year: 2019
    name: 采样偏差纠正
    org: Google
    venue: RecSys 2019
    link: https://research.google/pubs/sampling-bias-corrected-neural-modeling-for-large-corpus-item-recommendations/
    summary: 批内负采样会让热门物品过多地成为负样本，从分数里减去采样概率的对数来纠正。
    adoption: mainstream
    key: true
  - year: 2020
    name: EBR
    org: Facebook
    venue: KDD 2020
    link: https://arxiv.org/abs/2006.11632
    summary: Facebook 搜索的向量召回，系统总结了负样本的选法和难负样本的用法。
    adoption: mainstream
    key: true
  - year: 2020
    name: Swing
    org: 阿里
    venue: arXiv
    link: https://arxiv.org/abs/2010.05525
    summary: 物品协同过滤的改进，用“两个用户共同点击两个物品”的结构计算相似度。
    adoption: mainstream
  - year: 2024
    name: KuaiFormer
    org: 快手
    venue: arXiv
    link: https://arxiv.org/abs/2411.10057
    summary: 用户侧换成 Transformer，输出多个兴趣向量。作为新增的一路与原有各路并存。
    adoption: deployed
  - year: 2025
    name: Streaming VQ
    org: 字节
    venue: arXiv
    link: https://arxiv.org/abs/2501.08695
    summary: 量化索引随训练实时更新，不需要定期重建。替换了抖音和抖音极速版的全部主要召回。
    adoption: deployed
    key: true
  - year: 2025
    name: BAR
    org: 阿里
    venue: CIKM 2026
    link: https://arxiv.org/abs/2508.05206
    summary: 广告召回直接预估点击率与出价的乘积，让召回的标准向最终的排序分靠拢。
    adoption: deployed
    key: true
---

# 召回

::: tip 本章要点
- 召回从百万到上亿的物品里选出上万条候选，要求单条计算量极小。工业系统普遍采用多路并存的方式，协同过滤、双塔向量检索、多兴趣等各走一路，结果合并后交给粗排。
- 召回的训练目标与精排不同。召回要在全库里找出值得进一步排序的物品，训练数据却主要来自曝光过的物品。负样本怎么选、采样带来的偏差怎么纠正，是召回建模的核心问题。
- 近几年的趋势是让召回的标准向下游靠拢。广告召回开始直接预估带出价的价值，召回与粗排联合训练也有了线上案例。
:::

## 召回要解决的问题

召回面对的是全部物品，不可能逐个用模型打分。假设一次打分要 1 毫秒，一亿个物品逐个算一遍需要将近 28 小时。可行的做法有两类。一类是提前算好，例如为每个物品算好相似物品的列表，线上直接查表。另一类是把用户和物品都表示成向量，线上用近邻检索找出与用户向量最接近的物品。

第二类做法要求用户向量和物品向量分开计算，两者之间只能做内积这样的简单运算。这就是双塔结构，也是召回模型表达能力受限的原因。

```mermaid
flowchart LR
  A["协同过滤<br/>查相似物品表"] --> M["合并去重"]
  B["双塔<br/>向量近邻检索"] --> M
  C["多兴趣<br/>多个向量各自检索"] --> M
  D["其他各路"] --> M
  M --> P["粗排"]
```

## 时间线

<Timeline />

## 演进过程

### 协同过滤

物品协同过滤根据“同时被哪些用户点击”计算物品之间的相似度，离线算好相似物品表。阿里的 [Swing](../cards/swing.md) 是它的改进，用更严格的共现结构来降低噪声，在淘宝的一个场景上相对普通的协同过滤 CTR 最高提升 9.3%。

这类方法不使用特征，对新物品无能为力，但实现简单、效果稳定，至今仍是多路召回中的一路。

### 双塔与负样本

[YouTube DNN](../cards/youtube-dnn.md) 确立了向量召回的做法。之后的工作主要围绕负样本展开，因为召回模型没有天然的负样本：用户没有点击的曝光物品是精排的负样本，对召回却不合适。

Facebook 的 [EBR](../cards/ebr.md) 论文给过一个数字。把未点击的曝光当作负样本，召回率下降 55%。原因是这些物品已经通过了上游的筛选，本身就是比较相关的，用它们当负样本，模型学不会区分完全不相关的物品。召回的负样本应当主要来自随机采样，再配少量难负样本。

实际训练时通常用同一批次里其他样本的物品当负样本，这样做很省，但热门物品出现得多，被当作负样本的次数也多，模型会不公平地压低它们。Google 的[论文][logq]用下面的办法纠正。

$$
s'(u,i)=s(u,i)-\log p_i
$$

| 符号 | 含义 |
|---|---|
| $s(u,i)$ | 模型给用户 $u$ 和物品 $i$ 算出的原始分数 |
| $p_i$ | 物品 $i$ 在一个批次里被采到的概率，热门物品更大 |
| $s'(u,i)$ | 纠正后用于计算损失的分数 |

这个做法已成为双塔训练的标准配置。

### 突破单向量和内积的限制

一个向量难以表达用户的多种兴趣。阿里的 [MIND](../cards/mind.md) 为每个用户生成多个兴趣向量，各自检索。后来的 ComiRec 是同类工作，在学术界引用很多，但论文只有离线结果。 <Badge type="info" text="仅离线" />

多兴趣也可以用统计的办法补。抖音的 [Trinity][trinity-dy] 把用户的长期行为映射到实时聚类得到的簇上，统计出一张兴趣的直方图，据此找出还没有被满足的主题。由它派生的几路召回已经上线，论文表格里观看时长的提升在 0.05% 到 0.18% 之间。它与 [3.5 节](../data-training/online-learning.md)里微软的 Trinity 同名，不是同一项工作。

另一个方向是替换内积检索。阿里的 [TDM](../cards/tdm.md) 把物品组织成一棵树，从根到叶逐层筛选，每一步可以用任意复杂的模型打分。它在淘宝展示广告上 CTR 提升 2.1%，但线上只替换了多路召回中的一路。字节的 [Deep Retrieval][dr] 是同类思路。

这条路线之后还有两次公开的部署。阿里 2022 年的 [NANN][nann] 不再建树，改在物品的相似图上做贪心游走，每一步同样可以用任意的模型打分，并用对抗训练弥合建图用的相似度与打分模型之间的差别。它在淘宝展示广告全量上线，替换的是 TDM 这一路，一个多月的线上实验里点击率最高 +2.4%，千次展示收入 +3.1%。字节 2025 年的 [Streaming VQ][svq] 处理的是索引的时效：物品属于哪个簇随训练实时更新，不需要定期重建索引。论文说它已经替换了抖音和抖音极速版的全部主要召回。这些召回原来用 HNSW 或 Deep Retrieval 做索引，换成量化索引以后，上面先接双塔，再换成更复杂的模型。论文表格里，单路替换带来的观看时长提升多在 0.03% 到 0.13% 之间。

### 向下游靠拢（2024–2026）

快手的 [KuaiFormer](../cards/kuaiformer.md) 把用户侧换成 Transformer。论文明确说它是新增的一路，与协同过滤、图召回、多兴趣召回等并存。快手另一篇论文处理多路之间的配额分配，按用户动态决定每一路取多少条。

到 2026 年，工业界的召回仍是多路并存，双塔被不断升级，没有被取代。抖音换掉的是索引，论文说它的召回阶段有上百路同时在线。<Badge type="warning" text="判断" />

变化在于召回的目标。阿里展示广告的 [BAR][bar] 让召回直接预估点击率与出价的乘积。这一路只占召回总量的 10%，却贡献了一半以上的最终曝光，收入提升 4.32%。快手广告的 [LCRON](../cards/lcron.md) 把召回和粗排放在一起训练，收入提升 4.1%，转化提升 1.6%。

## 从主站的商品找到附近的货

一个人在主站看了两款咖啡机。到了即时零售频道，要从附近店里找什么？可以沿着三种不同的关系走。

| 起点和终点 | 关联从哪里来 | 能找到什么 |
|---|---|---|
| 本频道的商品到商品 | 同次浏览、同单购买分别统计 | 经常一起比较的型号，或常搭配的耗材 |
| 主站商品到本频道商品 | 同一批用户在两个场景的行为 | 看咖啡机的人在附近买过的咖啡豆 |
| 主站类目到本频道类目 | 把商品关系汇总到类目 | 某个新包装还没订单时，也能借到类目的关系 |

[京东的 LBS 实践][more-jj]里还有一条间接路径。主站召回已经为这个人找到了若干商品，再把这些结果映射到即时零售的相近商品。和直接从历史行为出发相比，它能借到主站推荐模型的能力，也会继承主站已经做过的截断。主站根本没想到用户此刻需要一块电池，映射这一步也很难补上。

关联表可以离线建，具体哪家店能送要在线查。若先按门店取前五十家，再到店内找货，可以在回放时把范围扩大到一百家，固定后面各级的模型，统计新进精排前排的商品来自哪部分门店。直接从商品出发的通道还要检查同款多店占掉了几个名额。按门店商品对算的覆盖率可能提高，按不同商品算却没变。<Badge type="warning" text="判断" />

怎样区分共购和互补，见[相关推荐](../scenarios/related-items.md)。门店预筛带来的损失，见[层级推荐](../scenarios/store-item.md)。

## 与精排的关系

召回决定了精排能看到什么。快手公开的 [RecFlow][recflow] 数据集给出了具体的数字：约 89% 的视频从未曝光；每次请求最多有 6 条曝光样本可以用于训练，而精排要给 500 条候选打分。精排的训练数据只是它线上打分范围的一小部分，这是 [2.8 节](../ranking/conversion.md)样本选择偏差的来源之一。

反过来，召回的某一路上线或配额调整，会改变精排线上面对的候选分布。精排的线上效果变化，有时原因在上游。<Badge type="warning" text="判断" />

## 实践经验

负样本的难易比例要控制。EBR 的经验是以随机负样本为主，难负样本只占很小的比例，易与难的比例可以到一百比一。

多路合并对各路的权重很敏感。各路的分数不可比，合并通常靠配额或简单的规则，粗排再统一打分。

召回模型每次重训后，近邻检索的参数可能需要重新调。

## 对以完单为目标的物品 Feed 的参考

以转化为目标的召回，公开的证据很少。能找到的只有 LCRON 的转化提升 1.6% 和 Meta 广告召回博客里的一个转化数字，都不是专门针对深层转化设计的。

召回的目标要与精排一致。精排按完单排序而召回只按点击训练时，完单率高但点击率一般的物品进不了候选。<Badge type="warning" text="判断" />

物品池不大的点位，召回可能非常简单，甚至只是按可售、可达这些条件过滤。这时精排承担了几乎全部的筛选工作，上面关于候选分布的问题也相对小。<Badge type="warning" text="判断" />

## 小结

| 路线 | 代表工作 | 现状 |
|---|---|---|
| 协同过滤 | Swing | 仍是多路中的一路 |
| 双塔向量检索 | YouTube DNN、EBR | 主力，持续升级 |
| 多兴趣 | MIND、KuaiFormer | 常见的一路 |
| 树、图与量化索引 | TDM、NANN、Streaming VQ | 仍有新的部署，抖音的主要召回已经换成量化索引 |
| 带价值的广告召回 | BAR | 广告场景的新方向 |

**自测**

1. 为什么不能把未点击的曝光直接当作召回的负样本？
2. 批内负采样为什么需要纠正，怎样纠正？
3. 召回对精排的训练数据有什么影响？

::: details 参考答案
1. 这些物品已经通过了上游的筛选，本身比较相关。只用它们当负样本，模型学不会区分完全不相关的物品。EBR 的实验里召回率因此下降 55%。
2. 热门物品在批次里出现得多，被当作负样本的次数也多，会被过度压低。做法是从分数里减去物品采样概率的对数。
3. 精排只能在召回放行并最终曝光的物品上训练，而它线上要给全部候选打分，训练和使用时的分布不一致。
:::

## 参考

论文：

- [Deep Neural Networks for YouTube Recommendations][ytdnn]，RecSys 2016
- [TDM][tdm]：Learning Tree-based Deep Model for Recommender Systems，KDD 2018
- [MIND][mind]：Multi-Interest Network with Dynamic Routing for Recommendation at Tmall，arXiv 2019
- [Sampling-Bias-Corrected Neural Modeling for Large Corpus Item Recommendations][logq]，Google，RecSys 2019
- [EBR][ebr]：Embedding-based Retrieval in Facebook Search，KDD 2020
- [Deep Retrieval][dr]：Learning A Retrievable Structure for Large-Scale Recommendations，arXiv 2020
- [Swing][swing]：Large Scale Product Graph Construction for Recommendation in E-commerce，arXiv 2020
- [NANN][nann]：Approximate Nearest Neighbor Search under Neural Similarity Metric for Large-Scale Recommendation，阿里，arXiv 2022
- [Trinity][trinity-dy]：Syncretizing Multi-/Long-tail/Long-term Interests All in One，抖音，arXiv 2024
- [Streaming VQ][svq]：Real-time Indexing for Large-scale Recommendation by Streaming Vector Quantization Retriever，字节，arXiv 2025
- [RecFlow][recflow]：An Industrial Full Flow Recommendation Dataset，ICLR 2025
- [KuaiFormer][kuaiformer]：Transformer-Based Retrieval at Kuaishou，arXiv 2024
- [LCRON][lcron]：Learning Cascade Ranking as One Network，ICML 2025
- [MPFormer][mpformer]，快手，CIKM 2025
- [BAR][bar]：Bidding-Aware Retrieval for Multi-Stage Consistency in Online Advertising，CIKM 2026

文章：

- [京东，京东 LBS 推荐算法实践][more-jj]
- Meta Engineering，[Meta Andromeda][andromeda]，2024 年。Meta 广告召回系统的官方介绍，召回模型与分层索引联合训练。

[ytdnn]: https://doi.org/10.1145/2959100.2959190
[tdm]: https://arxiv.org/abs/1801.02294
[mind]: https://arxiv.org/abs/1904.08030
[logq]: https://research.google/pubs/sampling-bias-corrected-neural-modeling-for-large-corpus-item-recommendations/
[ebr]: https://arxiv.org/abs/2006.11632
[dr]: https://arxiv.org/abs/2007.07203
[swing]: https://arxiv.org/abs/2010.05525
[recflow]: https://arxiv.org/abs/2410.20868
[kuaiformer]: https://arxiv.org/abs/2411.10057
[lcron]: https://arxiv.org/abs/2503.09492
[mpformer]: https://arxiv.org/abs/2508.20400
[bar]: https://arxiv.org/abs/2508.05206
[andromeda]: https://engineering.fb.com/2024/12/02/production-engineering/meta-andromeda-advantage-automation-next-gen-personalized-ads-retrieval-engine/
[nann]: https://arxiv.org/abs/2202.10226
[trinity-dy]: https://arxiv.org/abs/2402.02842
[svq]: https://arxiv.org/abs/2501.08695
[more-jj]: https://segmentfault.com/a/1190000043632802
