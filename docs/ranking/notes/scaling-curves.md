---
title: 各家的 scaling 曲线对照
module: 精排 · Scaling
note: true
verified: '2026-11'
---

# 各家的 scaling 曲线对照

本文是 [2.12 精排模型的 Scaling](../scaling.md) 的延伸专题。

## 要回答的问题

各篇论文说的 scaling law，横轴是什么，范围多大，斜率多少，用了多少数据，线上收益多少。有哪些加大以后没有收益的记录。

## 对照表

| 工作 | 横轴与范围 | 离线的结果 | 数据量 | 线上 |
|---|---|---|---|---|
| [LLaTTE](../../cards/llatte.md)（Meta 广告） | 序列部分的计算量；深度 1 到 8 层，宽度 128 到 1024，长度 200 到 1600 | 归一化熵与计算量的对数成线性关系，斜率见下 | 上游模型训练 300 亿样本 | 转化 +4.3% |
| [OneTrans](../../cards/onetrans.md)（字节电商） | 训练计算量；3.3 亿参数的版本 | 对数线性，论文没有给斜率 | 291 亿次曝光 | 人均订单 +4.35% |
| [RankMixer](../../cards/rankmixer.md)（抖音） | 参数量 870 万到 11 亿 | 1 亿参数时 AUC +0.64%，11 亿时 +0.95%；MLP 直接加大到 1 亿只有 +0.15% | 约两周 | 活跃天数 +0.29% |
| TokenMixer-Large（字节） | 参数量 3000 万到 70 亿 | 23 亿参数的模型，用 60 天数据比 30 天高 0.70% | 小模型约 14 天收敛，5 亿到 20 亿参数需要 60 天 | 订单 +1.66% |
| [Kunlun](../../cards/kunlun.md)（Meta 广告） | 单样本 6、60、180 GFLOPs | 归一化熵改善 0.31%、0.66%、0.79%；旧结构是 0.31%、0.36%、0.50% | 700 亿样本以上 | 核心指标 +1.2% |
| RankUp（腾讯广告） | 参数量 1000 万到 1 亿 | 转化目标的 AUC +0.23 到 +0.41 个百分点 | 每天约 2000 万条 | GMV +2% 到 +5% |
| 淘宝闪购 | 参数量 8500 万到 2.43 亿 | 见[中等规模业务的实践记录](./mid-scale-practice.md) | 未公开 | 三期的大盘收益接近 0 |

## LLaTTE 的斜率

LLaTTE 是唯一给出拟合斜率的。

$$
\Delta \mathrm{NE} = -\alpha \cdot \log_{10} C + \beta
$$

$C$ 是计算量，$\alpha$ 是计算量每增加到 10 倍，归一化熵改善多少个百分点。

| | 加深 | 加宽 | 加长序列 |
|---|---|---|---|
| 下游精排模型，$C$ 取整个模型的计算量 | 0.200 | 0.133 | 0.265 |
| 下游精排模型，$C$ 只取序列部分 | 0.106 | 0.091 | 0.238 |
| 上游用户模型，$C$ 取整个模型的计算量 | 0.102 | 0.113 | 0.116 |

两点可以读出来。同样的计算量花在加长序列上，回报高于加深和加宽。上游模型的斜率约为下游的一半，论文说大模型放到上游以后，效率只保留约 50%。

这是对数关系：计算量乘以 10，指标改善零点一到零点二个百分点。

## 没有收益或变差的记录

| 来源 | 情况 |
|---|---|
| 阿里国际 GPSD | 从零训练时，大模型的 CTR AUC 从 0.6375 降到 0.6340，CVR AUC 从 0.7972 降到 0.7941 |
| LLaTTE | 只用 ID 特征时，从 1 层加到 4 层只改善约 0.07 个百分点。加入内容特征后改善约 0.12 个百分点 |
| MixFormer | 在 10 亿参数以上的基线上换统一主干，抖音活跃天数只提升 0.04% |
| 淘宝闪购三期 | 参数加到 2.43 亿，大盘回放的净收益为 −0.00% |
| Meta 2022 年的研究 | 在当时的结构下，只加参数很快饱和 |

## 怎样读这张表

- 各家的纵轴不同，有 AUC、用户级 AUC、归一化熵，只能比较曲线的形状，不能比较数值。
- 斜率的量级是计算量每乘以 10，指标改善 0.1 到 0.3 个百分点。
- 模型越大，需要的数据越多。TokenMixer-Large 的数据显示，参数从亿级加到十亿级，需要的训练天数从两周变成两个月。
- 这些曲线来自日样本量以亿计的业务。中小场景要先确认自己处在曲线的哪一段。<Badge type="warning" text="判断" />

## 存疑

- OneTrans 和 RankMixer 的曲线只有图，没有拟合的数值。
- LLaTTE 的内容特征对比只有 1 层和 4 层两个点。

## 参考

- [LLaTTE][llatte]，Meta，arXiv 2026
- [OneTrans][onetrans]，字节，arXiv 2025
- [RankMixer][rankmixer]，字节，CIKM 2025
- [TokenMixer-Large][tml]，字节，arXiv 2026
- [Kunlun][kunlun]，Meta，arXiv 2026
- [RankUp][rankup]，腾讯，arXiv 2026
- [GPSD][gpsd]，阿里国际，KDD 2025
- [MixFormer][mixformer]，字节，arXiv 2026
- [Understanding Scaling Laws for Recommendation Models][ardalani]，Meta，arXiv 2022

[llatte]: https://arxiv.org/abs/2601.20083
[onetrans]: https://arxiv.org/abs/2510.26104
[rankmixer]: https://arxiv.org/abs/2507.15551
[tml]: https://arxiv.org/abs/2602.06563
[kunlun]: https://arxiv.org/abs/2602.10016
[rankup]: https://arxiv.org/abs/2604.17878
[gpsd]: https://arxiv.org/abs/2506.03699
[mixformer]: https://arxiv.org/abs/2602.14110
[ardalani]: https://arxiv.org/abs/2208.08489
