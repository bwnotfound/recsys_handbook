---
title: 人工交叉特征与模型自动交叉
module: 精排 · 特征交叉
note: true
verified: '2026-11'
---

# 人工交叉特征与模型自动交叉

本文是 [2.3 特征交叉](../feature-interaction.md) 的延伸专题。

## 要回答的问题

哪些交叉是模型自己学不出来、必须人工构造或用专门模块提供的。人工交叉的代价是什么，有没有替代。

## 两种不同的“交叉”

讨论之前要分清两件事。

- **计算式的交叉**：模型在 Embedding 上做乘法、注意力等运算。[FM](../../cards/fm.md)、DCN、各种交叉层都属于这一类。[上一个专题](./explicit-vs-mlp.md)的结论是它们之间差别很小。
- **记忆式的交叉**：给具体的特征组合单独的参数，或者直接提供这个组合的统计值。笛卡尔积特征、用户对候选的历史点击率属于这一类。

记忆式的交叉提供的是另一种信息：这个具体的组合历史上表现如何。计算式的交叉从两个特征各自的 Embedding 里推不出这个信息。

## 阿里 CAN 的消融

[CAN](../../cards/can.md) 的论文比较了笛卡尔积特征和它提出的模块。

| 配置 | Amazon | Taobao | Avazu |
|---|---|---|---|
| DNN | 0.7640 | 0.8470 | 0.7624 |
| 加笛卡尔积特征 | 0.7891 | 0.8863 | 0.8041 |
| 加 CAN | 0.7935 | 0.8828 | 0.8037 |
| 两者都加 | 0.8054 | 0.8967 | 0.8120 |

笛卡尔积特征带来的提升很大，在 Avazu 上超过 4 个百分点。CAN 单独使用与它相当。两者同时使用最好，说明它们是互补的，CAN 不能完全取代笛卡尔积。 <Badge type="info" text="仅离线" />

代价是参数量。

| | 参数量相对 DNN 的倍数 |
|---|---|
| 笛卡尔积特征 | 16.5 到 21 倍 |
| CAN | 2.6 到 3.3 倍 |

笛卡尔积的参数量是 $O(N^2 D)$，$N$ 是特征的取值数，$D$ 是 Embedding 的维度。两个各有百万取值的特征做笛卡尔积，表的行数是百万的平方。

CAN 线上在阿里展示广告的两个场景 CTR +11.4% 和 +12.5%，点击率预估环节的时延约 10 毫秒。

## 统计类的交叉特征

美团的 [MTGR](../../cards/mtgr.md) 在小规模的版本上去掉了用户与候选之间的人工交叉特征，例如用户对这个商家的历史点击率。

| 指标 | 保留 | 去掉 |
|---|---|---|
| 点击率 AUC | 0.7631 | 0.7495 |
| 转化 GAUC | 0.6603 | 0.6514 |

论文说这个下降幅度抵消了大模型相对原有模型的全部收益。这是外卖推荐的数据，不是广告。

统计特征与行为序列的关系见[统计特征与行为序列的替代关系](./stats-vs-sequence.md)。

## 记忆模块

MemoNet 用一个哈希的码本专门存储交叉特征的表示，不需要显式构造笛卡尔积。公开数据集上比 DNN 高 0.6 到 1.1 个百分点。在一个社交信息流上线上 14 天，CTR +9.73%，时延增加 10%。线上只对 96 个特征域里的 4 个做了记忆。

选哪几个特征做记忆是关键。全部特征两两组合的开销无法承受。

## Wide 侧

LinkedIn 的广告点击率模型有一个只输入广告 ID、广告主 ID 等稀疏特征的线性塔，每小时增量训练一次。博客说线上显著提升，没有给数字。

线性塔更新快，能记住最近的具体 ID 的表现。这是它在深度模型之外仍然有用的原因。<Badge type="warning" text="判断" />

## 实践上怎么用

资料明确支持的：统计类和组合类的特征不要轻易删除，换主干结构时尤其如此。

下面是我的推断。<Badge type="warning" text="判断" />

- 转化场景里，“用户与物品”“用户与商家”的历史转化率是最值得保留的交叉。它直接携带了目标的历史信息。
- 想加新的记忆式交叉时，先挑少数几对最相关的特征，不要全量组合。
- 记忆式交叉的参数主要在稀疏的表里，要配合准入和淘汰，见 [Embedding 表的准入与淘汰](./admission-eviction.md)。

## 存疑

- CAN 的数字是用网页摘要工具读的，没有逐格复核。论文里关于参数量节省的两处说法不一致。
- MTGR 的消融只在小规模版本上做过。

## 参考

- [CAN: Feature Co-Action for Click-Through Rate Prediction][can]，阿里，WSDM 2022
- [MTGR][mtgr]，美团，arXiv 2025
- [MemoNet][memonet]，CIKM 2023
- LinkedIn Engineering，[Challenges and practical lessons from building a deep-learning-based ads CTR prediction model][linkedin]，2022 年

[can]: https://arxiv.org/abs/2011.05625
[mtgr]: https://arxiv.org/abs/2505.18654
[memonet]: https://arxiv.org/abs/2211.01334
[linkedin]: https://www.linkedin.com/blog/engineering/machine-learning/challenges-and-practical-lessons-from-building-a-deep-learning-b
