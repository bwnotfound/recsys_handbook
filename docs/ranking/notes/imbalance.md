---
title: 正负样本不平衡下的损失处理
module: 精排 · 损失函数
note: true
verified: '2026-11'
---

# 正负样本不平衡下的损失处理

本文是 [2.11 损失函数与学习目标](../losses.md) 的延伸专题。

## 要回答的问题

正样本只有百分之几甚至千分之几时，focal loss、正样本加权、负采样这些办法在工业精排里用不用，对校准有什么影响。

## focal loss

**没有找到 focal loss 在工业精排上单独带来线上收益的公开资料。**

2025 年底的一篇转化率预估综述做了离线的基准对比。

| | AUC | 对数损失 | 校准误差 |
|---|---|---|---|
| 逻辑回归，对数损失 | 0.8435 | 0.0760 | 0.0187 |
| 逻辑回归，focal loss | 0.8452 | 0.1499 | 0.0939 |

focal loss 让 AUC 略有提升，校准误差变成原来的 5 倍。 <Badge type="info" text="仅离线" />

原因在它的设计。focal loss 降低容易样本的权重，让模型把注意力放在难样本上。这改变了损失函数的最优解，输出不再是概率。预估值要当作概率使用时（相乘、融合、出价），这个代价不能接受。

腾讯的论文提到 focal loss 也能缓解负样本梯度太小的问题，没有给数字。

## 负采样

负采样是工业界的标准做法，采样之后预估值要还原。还原的公式见 [2.10 节](../calibration.md)。

**采样率取多少。** 公开的数字：

| 来源 | 结果 |
|---|---|
| 美团搜索广告 | 负样本保留 10%、30%、100% 三档，30% 的效果好于不采样。存储分别是 39、88、230 TB，训练时间 6、14、40 小时 |
| 淘宝闪购 | 保留 10% 时 AUC 明显下降，改为全量负样本加权后提升约 0.1% |
| 字节（学术合作） | 正负比约 1:80 的数据上，按预估值自适应采样在保留 1% 到 5% 时好于均匀采样 |

美团和淘宝闪购的结论相反。采样率的影响取决于数据，需要自己测。

**采样的副作用。** 腾讯的论文在公开数据集上模拟：采样越激进，即使做了校准，AUC 和对数损失也越差。还原公式只能修正预估值的尺度。

**非均匀采样。** 字节参与的那篇论文按模型的预估值决定保留概率，预估值高的负样本更可能保留。这类采样的还原要按每条样本自己的保留概率来做。

## 正样本加权

没有找到专门讨论正样本加权对校准影响的工业资料。从原理上，给正样本加 $w$ 倍的权重等价于把负样本按 $1/w$ 采样，还原的公式相同。<Badge type="tip" text="共识" />

## 一个相关的做法

Reddit 2026 年的一篇论文处理负采样与 [ESMM](../../cards/esmm.md) 的配合。未点击的样本只保留 5% 时，点击率网络看到的分布是采样后的。它把线上点击率模型的预估值按采样率映射以后，蒸馏给 ESMM 里的点击率网络。离线“点击且转化”的 AUC 从 0.6540 升到 0.6617。只有离线结果。 <Badge type="info" text="仅离线" />

## 实践上怎么用

资料明确支持的：采样之后必须还原；还原公式假设采样与特征无关，非均匀采样要另外处理。

下面是我的推断。<Badge type="warning" text="判断" />

- 转化率精排的默认做法是对数损失、负样本降采样、预估值还原。focal loss 不在已知的线上做法里。
- 负采样主要是为了省存储和训练时间。数据量不大时可以不采样。
- 正样本稀疏带来的训练问题，更有证据的办法是加少量排序损失，见[联合排序损失](./ranking-loss-weights.md)。

## 存疑

- 综述里 focal loss 那组数字用的数据集，我没有对照原文核实。
- 没有广告转化场景下 focal loss 的线上实验。

## 参考

- [Conversion rate prediction in online advertising: modeling techniques, performance evaluation and future directions][survey]，arXiv 2025
- [AT4CTR][at4ctr]，美团，arXiv 2023
- [Nonuniform Negative Sampling and Log Odds Correction with Rare Events Data][nonuniform]，NeurIPS 2021
- [Understanding the Ranking Loss for Recommendation with Sparse User Feedback][tencent]，腾讯，KDD 2024
- [Serving-Aligned Entire-Space Conversion Modeling via Click-Through Rate Knowledge Distillation][reddit]，Reddit，arXiv 2026
- 阿里技术，[淘宝闪购-爆品团精排 Scaling Up 迭代实践][shangou]，2026 年

[survey]: https://arxiv.org/abs/2512.01171
[at4ctr]: https://arxiv.org/abs/2312.06683
[nonuniform]: https://arxiv.org/abs/2110.13048
[tencent]: https://arxiv.org/abs/2403.14144
[reddit]: https://arxiv.org/abs/2611.15137
[shangou]: https://news.qq.com/rain/a/20260716A02VWW00
