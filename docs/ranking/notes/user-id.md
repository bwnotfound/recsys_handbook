---
title: 用户 ID 特征本身有多大用
module: 精排 · 特征与 Embedding
note: true
verified: '2026-11'
---

# 用户 ID 特征本身有多大用

本文是 [2.2 特征体系与 Embedding](../features-embedding.md) 的延伸专题。

## 要回答的问题

用户 ID 的 Embedding 对精排模型贡献多大，它带来的过拟合怎么处理，对高活和低活用户的作用有什么不同。

## 先说资料的边界

我没有找到“去掉用户 ID”的公开线上消融。近几年讨论特征取舍的几篇工业论文都没有做这个实验，美团 [MTGR](../../cards/mtgr.md) 的特征里甚至没有用户 ID。下面的证据主要来自物品 ID，它和用户 ID 同属高基数、每个取值样本很少的特征，结论可以参考，不能直接等同。

## 结论

**细粒度 ID 的价值要靠正则才能释放。** 阿里的 [DIN](../../cards/din.md) 论文在展示广告的数据上加入细粒度的商品 ID，比较了几种处理方式的相对提升。

| 处理方式 | 相对提升 |
|---|---|
| 不做任何正则 | 2.02% |
| Dropout | 3.19% |
| 按出现频次过滤，只保留约 3% 的 ID | 4.57% |
| 论文提出的按小批次出现情况调整的正则 | 9.68% |

同一个特征，处理得当时的收益是不做处理时的近五倍。

**过拟合集中在最稀疏的特征上。** 阿里的另一篇论文研究了精排模型训练到第二轮效果骤降的现象。他们发现这种过拟合来自物品 ID 这类最稀疏的特征。去掉这些特征，过拟合消失，但模型整体变差。把 Embedding 维度降到 1，过拟合仍然存在。Dropout、权重衰减、调整批大小都不起作用。工业界普遍只训练一轮，原因就在这里。

**低活用户更依赖内容和画像。** LinkedIn 的 Feed 排序模型加入由 LLM 生成的用户画像向量，对历史行为少于 10 次的用户，AUC 提升 2% 以上。这是我找到的唯一按用户活跃度分组的数字，而且它衡量的是画像向量，不是用户 ID 本身。

## 处理办法汇总

| 办法 | 来源 |
|---|---|
| 给较小的维度 | ShareChat 的用户 ID 只有 8 维 |
| 按频次准入，低频 ID 不建表项 | DIN 的频次过滤 |
| 针对稀疏特征的正则 | DIN |
| 淘汰旧 ID 时重置向量和优化器状态 | Meta 的 [MPZCH](../../cards/mpzch.md)，用户表 40 亿行，17 个任务里 14 个改善 |
| 只训练一轮 | 阿里关于过拟合的研究 |

## 实践上怎么用

下面是我的推断。<Badge type="warning" text="判断" />

转化稀疏的场景里，单个用户的正样本很少，用户 ID 的 Embedding 学到的更可能是对个别样本的记忆。值得做一组离线实验：去掉用户 ID、降低它的维度、提高它的准入门槛，分别看效果，并且按用户的活跃度分组看 GAUC。如果低活用户上去掉用户 ID 没有损失，可以只对高活用户保留。

## 存疑

- 高活与低活用户在用户 ID 上的差别，没有直接的公开证据。
- DIN 的数字针对的是商品 ID。

## 参考

- [DIN][din]，阿里，KDD 2018
- [Towards Understanding the Overfitting Phenomenon of Deep Click-Through Rate Prediction Models][overfit]，阿里，arXiv 2022
- [Dimension Mask Layer][dml]，ShareChat，arXiv 2025
- [MPZCH][mpzch]，Meta，RecSys 2026
- [Feed SR][feedsr]，LinkedIn，CIKM 2026

[din]: https://arxiv.org/abs/1706.06978
[overfit]: https://arxiv.org/abs/2209.06053
[dml]: https://arxiv.org/abs/2510.15308
[mpzch]: https://arxiv.org/abs/2602.17050
[feedsr]: https://arxiv.org/abs/2602.12354
