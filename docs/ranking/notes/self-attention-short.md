---
title: 自注意力在短序列上有没有用
module: 精排 · 行为序列
note: true
verified: '2026-11'
---

# 自注意力在短序列上有没有用

本文是 [2.4 行为序列建模](../sequence-basics.md) 的延伸专题。

## 要回答的问题

在一百条以内的序列上，给行为之间加自注意力（Transformer）是否有收益。层数取多少，输出怎么取。

## 结论

有收益，前提是候选参与了计算。单独在行为之间做自注意力、最后简单汇总，不如 [DIN](../../cards/din.md)。

## 没有候选参与时不如 DIN

- 美团的实践文章记录了三个版本。第一版用 Transformer 处理序列以后求和，离线持平。第二版把候选放进序列，线上有波动。第三版在 Transformer 之后再加 DIN 式的读取，才稳定下来。
- [TIN](../../cards/tin.md) 论文的对比里，SASRec、BERT4Rec、[BST](../../cards/bst.md) 在 Alibaba 数据集上的用户级 AUC 是 0.6091 到 0.6096，低于 DIN 的 0.6113。

## 候选早期参与时有明确的收益

Pinterest 的 [TransAct](../../cards/transact.md) 把候选的向量拼到每条行为上，再进入编码器。论文比较了几种编码器，数字是相对不用序列的基线的变化。

| 编码器 | 保存（越高越好） | 隐藏（越低越好） |
|---|---|---|
| 平均池化 | +0.21% | −1.61% |
| CNN | +0.08% | −1.29% |
| RNN | −1.05% | −2.46% |
| LSTM | −0.75% | −2.98% |
| Transformer | +1.56% | −8.45% |

CNN、RNN、LSTM 都不比平均池化好，有的更差。只有 Transformer 明显更好。

字节的 ReST 在以转化为目标的数据上：DIN 提升 0.23%，自注意力结构提升 0.53%。两者的差距在 0.3% 的量级。

## 层数

| 来源 | 结果 |
|---|---|
| 淘宝 BST | 1 层 0.7894，2 层 0.7885，3 层 0.7823。1 层最好 |
| LinkedIn | 从 0 到 1 层增益最大，1 到 2 层较小，3 层以后没有增益。最终用 2 层 |
| Pinterest TransAct | 2 层，1 个头 |

一到两层就够。

## 输出怎么取

Transformer 的输出是与序列等长的一组向量。TransAct 比较了几种取法。

| 取法 | 保存 | 隐藏 |
|---|---|---|
| 只取第一列（最近的一条） | +7.82% | −11.28% |
| 取前 10 列 | +9.38% | −14.33% |
| 取全部列 | +8.86% | −15.70% |
| 只做最大池化 | +6.38% | −14.15% |
| 前 10 列加最大池化 | +9.41% | −14.86% |
| 全部列加最大池化 | +8.67% | −12.64% |

最好的是取最近的 10 列，再加一个对全部输出的最大池化。全部取出来反而不如只取最近的。

## 多样性的副作用

实时序列让推荐结果向最近的行为集中。TransAct 报告多样性下降 2% 到 3%。

论文的办法是训练时随机遮掉一段近期的行为。每次从 0 到 24 小时里均匀抽一个时间窗，把请求之前这个窗口内的行为遮掉。推理时不遮。多样性的下降缩小到约 1%，保存量不受影响。

论文也试了加大 dropout 和随机遮掉固定比例的行为。多样性回升了，互动指标却下降了。

## 实践上怎么用

资料明确支持的：一到两层；输出取最近的若干列加最大池化；候选要早期参与。

下面是我的推断。<Badge type="warning" text="判断" />

- 时延紧张时，优先保证候选与行为的交叉，自注意力放在其次。一层的版本就能拿到大部分收益。
- 以完单为目标的 Feed，如果观察到推荐结果集中在用户刚看过的几类物品上，可以试随机时间窗的遮盖。

## 存疑

- TransAct 论文里不同的表使用的基线口径不同，表与表之间不能比较。
- 美团的文章没有给出三个版本的具体数字。

## 参考

- [Behavior Sequence Transformer for E-commerce Recommendation in Alibaba][bst]，arXiv 2019
- [TransAct][transact]，Pinterest，KDD 2023
- [Temporal Interest Network for User Response Prediction][tin]，腾讯，WWW 2024
- [LiRank][lirank]，LinkedIn，KDD 2024
- [ReST][rest]，字节，arXiv 2026
- 美团技术团队，[Transformer 在美团搜索排序中的实践][meituan]

[bst]: https://arxiv.org/abs/1905.06874
[transact]: https://arxiv.org/abs/2306.00248
[tin]: https://arxiv.org/abs/2308.08487
[lirank]: https://arxiv.org/abs/2402.06859
[rest]: https://arxiv.org/abs/2609.01240
[meituan]: https://cloud.tencent.com/developer/news/614894
