---
title: Embedding 表的准入与淘汰
module: 精排 · 特征与 Embedding
note: true
verified: '2026-11'
---

# Embedding 表的准入与淘汰

本文是 [2.2 特征体系与 Embedding](../features-embedding.md) 的延伸专题。

## 要回答的问题

一个新出现的 ID 什么时候才值得在 Embedding 表里占一行，不再出现的 ID 什么时候清掉。各家的参数怎么设，对效果和内存有多大影响。

## 结论

**公开的具体数值很少。** 多数论文只说明有准入和淘汰机制，参数可以按模型或按表调整，没有给出取值。下表是能够核实的全部数字。

| 来源 | 机制 | 公开的数字 |
|---|---|---|
| Google 2013 | 概率过滤，出现两次以上才建表项 | 约一半的特征只出现过一次。内存节省 66%，AUC 损失 0.008% |
| Twitter 2020 | 出现最多的 ID 独占一行，其余用两次哈希共享 | 广告模型取前 12 万个 ID 独占，模型缩小到 11.3%，效果指标 11.996 对 11.988 |
| 阿里 [DIN](../../cards/din.md) | 按频次过滤 | 6 亿个商品 ID 只保留约 2000 万个 |
| Meta [MPZCH](../../cards/mpzch.md) | 按特征设定过期时间 | 帖子 ID 24 小时，作者 ID 72 小时 |
| 字节 [Monolith](../../cards/monolith.md) | 出现次数阈值加概率过滤，按表设过期时间 | 论文没有给出取值 |
| 阿里 DeepRec | 计数过滤或布隆过滤，按步数或权重大小淘汰 | 开源的默认配置是全部关闭 |

**过期时间应当按特征来设。** Meta 的做法是内容类的 ID 过期快，作者类的 ID 过期慢，因为两者的生命周期不同。

**淘汰时要重置状态。** 这一点在正文里提过。Meta 认为新鲜度的提升主要来自淘汰旧 ID 时同时清掉了向量和优化器的状态。

**两种过滤器的内存开销不同。** 阿里 DeepRec 的文档说明，计数过滤在低频 ID 很多时更耗内存，布隆过滤在高频 ID 很多时更耗内存。

## 实践上怎么用

资料能支持的做法：低频 ID 不建表项，损失很小而内存节省很大；过期时间按特征的生命周期区分；淘汰时重置状态。

具体的阈值需要自己测。<Badge type="warning" text="判断" /> 一个可行的起点是统计各特征取值的出现次数分布，看只出现一两次的取值占多大比例，以此估算准入阈值能省下的内存，再用离线实验确认效果的损失。生命周期短的物品 ID，过期时间应当比用户 ID 短得多。

## 存疑

- 字节、Meta 的准入阈值没有公开。
- TorchRec、HugeCTR 等框架的默认值我没有读到。

## 参考

- [Ad Click Prediction: a View from the Trenches][google]，Google，KDD 2013
- [Model Size Reduction Using Frequency Based Double Hashing for Recommender Systems][twitter]，Twitter，RecSys 2020
- [DIN][din]，阿里，KDD 2018
- [Monolith][monolith]，字节，RecSys 2022 研讨会
- [MPZCH][mpzch]，Meta，RecSys 2026

[google]: https://research.google.com/pubs/archive/41159.pdf
[twitter]: https://arxiv.org/abs/2007.14523
[din]: https://arxiv.org/abs/1706.06978
[monolith]: https://arxiv.org/abs/2209.07663
[mpzch]: https://arxiv.org/abs/2602.17050
