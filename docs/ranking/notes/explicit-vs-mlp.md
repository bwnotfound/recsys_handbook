---
title: 显式交叉结构比调好的 MLP 强多少
module: 精排 · 特征交叉
note: true
verified: '2026-11'
---

# 显式交叉结构比调好的 MLP 强多少

本文是 [2.3 特征交叉](../feature-interaction.md) 的延伸专题。

## 要回答的问题

公开基准和工业论文里，显式的交叉结构相对充分调优的 MLP 有多大的提升。随机波动和调参各占多大。

## 公开基准上的差距

华为的开放基准研究用统一的数据划分重新调参、重新评测。

| 模型 | Criteo AUC（%） | Avazu AUC（%） |
|---|---|---|
| DNN | 81.40 | 79.28 |
| [Wide&Deep](../../cards/wide-deep.md) | 81.42 | |
| DeepFM | | 79.30 |
| DCN | | 79.31 |
| xDeepFM | | 79.33 |
| IPNN | 81.42 | 79.44 |
| [FFM](../../cards/fm.md) | 81.13 | |

各种深度模型之间只差万分之几到千分之二。后续的 BARS 报告，DCN 在单个数据集上跑了约 500 次实验，结果与 DeepFM 仍然分不开。

**调参的影响大于结构。** 同一个数据划分下，沿用原论文的超参数和重新调参，AUC 最多差千分之五。这比多数模型之间的差距大。

另一篇论文（FinalMLP）直接比较了单个 MLP 和单个交叉网络。

| 模型 | Criteo | Avazu |
|---|---|---|
| MLP | 81.37 | 76.30 |
| [DCN-V2](../../cards/dcn-v2.md) 的交叉网络 | 81.27 | 76.25 |
| FM | 80.22 | 76.13 |

Criteo 上调好的 MLP 排第一。

## 随机波动

DCN-V2 的论文报告了多次运行的标准差。

| 模型 | Criteo AUC | 标准差 |
|---|---|---|
| DNN | 0.8098 | 0.00006 |
| DeepFM、DCN、AutoInt+ | 0.8099 到 0.8101 | |
| DCN-V2 | 0.8115 | 0.00007 |

DCN-V2 比 DNN 高 0.0017，是标准差的 20 多倍。差距是真实的，但很小。论文说明它的 DNN 基线用了比文献里更宽的层，并且承认充分调优的 DNN 是很难超过的基线。

## 生产环境的对比

**Google 搜索广告，按成本比较。**

| 改动 | 效果 | 训练成本 |
|---|---|---|
| 加低秩的 DCN-V2 | +0.18% | +3% |
| MLP 加宽一倍 | +0.13% | +36% |

同样的提升，交叉层便宜一个量级。显式交叉在生产里的价值主要在这里：不是做到了 MLP 做不到的事，而是更省。

**Pinterest 广告，一个反例。** 2026 年的论文说，AutoInt、FinalMLP 在他们的生产特征上没有稳定的提升，[RankMixer](../../cards/rankmixer.md) 和 [Wukong](../../cards/wukong.md) 在他们的特征和训练设置下也没有可测的增益。别人的结构在自己的数据上不一定有效。

## 实践上怎么用

资料明确支持的：比较结构时，基线要充分调优。

下面是我的推断。<Badge type="warning" text="判断" />

- 判断一个交叉模块是否有效，至少要保证同样的数据划分、同量级的调参次数、多次重复取平均。
- 离线 AUC 的提升在万分位时，先怀疑是噪声。公开基准和 DCN-V2 的论文都把千分之一当作显著的差别。
- 比较时把成本算进去。同样的提升，加宽 MLP 也能得到，只是更贵。

## 存疑

- 基准表里部分数字带有标记，标记的含义我没有核实。
- 各篇论文的 Avazu 数字差别较大，是数据划分不同造成的，不能跨论文比较。

## 参考

- [Open Benchmarking for Click-Through Rate Prediction][open]，华为，CIKM 2021
- [BARS: Towards Open Benchmarking for Recommender Systems][bars]，SIGIR 2022
- [FinalMLP][finalmlp]，AAAI 2023
- [DCN V2][dcnv2]，Google，WWW 2021
- [On the Factory Floor][factory]，Google，arXiv 2022
- [ML-DCN][mldcn]，Pinterest，arXiv 2026

[open]: https://arxiv.org/abs/2009.05794
[bars]: https://arxiv.org/abs/2205.09626
[finalmlp]: https://arxiv.org/abs/2304.00902
[dcnv2]: https://arxiv.org/abs/2008.13535
[factory]: https://arxiv.org/abs/2209.05310
[mldcn]: https://arxiv.org/abs/2602.09194
