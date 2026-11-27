---
title: 高基数 ID 的 Embedding 维度怎么定
module: 精排 · 特征与 Embedding
note: true
verified: '2026-11'
---

# 高基数 ID 的 Embedding 维度怎么定

本文是 [2.2 特征体系与 Embedding](../features-embedding.md) 的延伸专题。

## 要回答的问题

用户 ID、物品 ID、广告 ID 这类取值上亿的特征，Embedding 维度取多大合适。维度与效果是什么关系，加大到什么程度不再有收益。

## 先说资料的边界

我没有找到公开的、分别针对用户 ID 或物品 ID 的“维度对应指标”的曲线或消融表。下面的结论来自几类间接证据：整体维度放大的实验，生产模型公开的维度配置，以及自动分配维度的方法学出来的结果。

## 结论

**统一加大所有特征的维度，基本没有收益。** 腾讯的论文在公开数据集上把 Embedding 整体放大到 2 倍、3 倍、4 倍、10 倍。放大 10 倍时，普通 DNN 的 AUC 从 0.81228 降到 0.81142，[DCN-V2](../../cards/dcn-v2.md) 从 0.81339 变为 0.81357，几乎不变。 <Badge type="info" text="仅离线" />

**原因是坍缩，不是容量不够。** 论文用一个指标衡量 Embedding 矩阵实际用了多少个方向：全部奇异值之和除以最大的奇异值。维度从 5 加到 10 再到 40，这个指标只从 3.29 升到 4.73、6.64，远远跟不上维度的增长。新增的维度大部分没有被用起来。改用[多套 Embedding](../../cards/multi-embedding.md) 以后，同样 40 维，指标升到 7.64。

**基数越大的特征，生产里给的维度往往越小。** ShareChat 公开的生产模型里，多数 ID 特征是 48 维，用户 ID 只有 8 维。他们用一种可以自动学习维度的方法重新训练：限制用户 ID 时，全部特征的维度之和从 2431 降到 1164，点击的 AUC 从 0.8042 变为 0.8038；不限制用户 ID 时，它自己学出了 43 维，AUC 是 0.8040，三者几乎没有差别。论文的结论是把用户 ID 的维度压小对控制模型体积很关键。

**模型主干加大以后，维度基本不跟着变。** Meta 的 [Wukong](../../cards/wukong.md) 在内部数据上把维度固定在 160，只放大上面的网络，论文说单纯加大 Embedding 表的基础设施成本过高。LinkedIn 的 Feed 排序模型试过 16、32、64 三档，结论是只加维度或只加深度都是增加容量而没有增加信息，要多个方面一起放大。

## 证据一览

| 来源 | 配置或做法 | 结果 | 性质 |
|---|---|---|---|
| 阿里 [DIN](../../cards/din.md) | 全部 16 组特征统一 12 维 | 论文的默认配置 | 论文配置 |
| ShareChat | 多数 ID 特征 48 维，用户 ID 8 维 | 自动学习后总维度减半，AUC 基本不变 | 14 天线上实验 |
| Meta Wukong | 固定 160 维 | 放大的是上层网络 | 内部数据 |
| 腾讯微信 SSEDS | 自动搜索每个特征的维度 | 参数减少 90%，线上 CTR 约 +4% | 7 天线上实验 |
| Facebook 混合维度 | 维度按出现概率的 0.3 到 0.4 次方分配 | 用 1/16 的参数追平统一 32 维 | 公开数据集 |
| TensorFlow 官方博客 | 维度取类别数的四次方根 | 文中说只是一般性的参考 | 经验规则 |

腾讯的 SSEDS 是我找到的唯一有线上证据的自动分配方法。它学出来的结果里，多数特征被分到很小的维度，有的直接是 0。

## 实践上怎么用

资料能直接支持的做法有三条。

- 给用户 ID 这类高基数特征较小的维度，是生产里常见的做法。
- 想靠加大维度提升效果之前，先检查 Embedding 是否坍缩。如果坍缩了，多套 Embedding 比加维度有效。
- 维度的选择要和哈希、准入策略一起考虑，它们共同决定了表的大小。

下面是我的推断。<Badge type="warning" text="判断" /> 可以把特征按基数和出现频次分成几档，例如 8、16、32、64，对用户 ID 和高频的物品 ID 分别做实验，再决定是否值得上多套 Embedding。四次方根的规则对一亿个取值给出的是 100 维，按上面的证据看偏大，只适合作为起点。

转化稀疏的场景里，用户 ID 每个取值对应的正样本很少，大维度更可能带来记忆而不是泛化。

## 存疑

- 腾讯论文里 DNN 的下降幅度，正文和表格的数字不一致，这里采用表格。
- ShareChat 论文只给了 AUC 和资源消耗的变化，没有给业务指标。
- LinkedIn 的论文没有给出三档维度各自的 AUC。

## 参考

- [On the Embedding Collapse when Scaling up Recommendation Models][collapse]，腾讯，ICML 2024
- [Dimension Mask Layer][dml]，ShareChat，arXiv 2025
- [Single-shot Embedding Dimension Search in Recommender System][sseds]，腾讯，arXiv 2022
- [Mixed Dimension Embeddings with Application to Memory-Efficient Recommendation Systems][mixed]，Facebook，arXiv 2019
- [Wukong][wukong]，Meta，ICML 2024
- [Feed SR][feedsr]，LinkedIn，CIKM 2026

[collapse]: https://arxiv.org/abs/2310.04400
[dml]: https://arxiv.org/abs/2510.15308
[sseds]: https://arxiv.org/abs/2204.03281
[mixed]: https://arxiv.org/abs/1909.11810
[wukong]: https://arxiv.org/abs/2403.02545
[feedsr]: https://arxiv.org/abs/2602.12354
