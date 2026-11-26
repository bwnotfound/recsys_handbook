---
title: DCN-V2 的工程取值
module: 精排 · 特征交叉
note: true
verified: '2026-11'
---

# DCN-V2 的工程取值

本文是 [2.3 特征交叉](../feature-interaction.md) 的延伸专题。

## 要回答的问题

[DCN-V2](../../cards/dcn-v2.md) 一类的交叉层，层数、低秩的秩、专家数取多少，放在网络的什么位置，串联还是并联，线上成本多大。

## 各家公开的取值

| 来源 | 层数 | 秩 | 其他 | 成本与结果 |
|---|---|---|---|---|
| DCN-V2 论文 | 1 到 2 层后不再提升 | 取输入维度的 1/4 时与满秩持平 | 放在 Embedding 层和隐层之间 | 低秩版本比满秩省约 30% |
| Google 搜索广告 | | 带瓶颈的低秩 | 交叉层的输出乘一个系数，训练时从 0 逐渐升到 1 | 训练 +3%，推理 +1% |
| LinkedIn | 2 层 | 低秩 | 输入从 one-hot 换成 Embedding，维度减少约 30% | 可以在 CPU 上部署 |
| Pinterest 广告点击率 | 4 层 | 4096 | 加了按样本的掩码 | 线上 CTR +1.89%，成本持平 |
| Pinterest 广告转化率 | 2 层 | | 每层是两种交叉模块的组合 | 3 层没有实质差别而且更慢 |

## 几个参数的敏感性

**层数。** 1 到 2 层够用。DCN-V2 的论文和 Pinterest 的两篇都支持这一点。Pinterest 把层数从 2 加到 6，AUC 的增益只从 0.00065 变为 0.00099。

**秩。** DCN-V2 的论文在 Criteo 上把秩从 4 加到 64，对数损失近似线性下降，64 以后变慢。这个数据集有 39 个特征。论文的经验是阈值与特征的数量同一量级。

**专家数。** 低秩版本可以用多个专家。论文试了 1、4、8、16、32 个，对数损失在 0.4416 到 0.4422 之间，没有规律，几乎没有影响。

**串联还是并联。** 交叉层可以放在 MLP 之前（串联），也可以与 MLP 并排（并联）。论文的结论是取决于数据：Criteo 上串联好，MovieLens 上并联好。

## 交叉层与其他模块叠加的增量

LinkedIn 的论文报告了广告点击率模型上逐项叠加的 AUC 提升。

| 配置 | AUC 提升 |
|---|---|
| 加 ID Embedding | 1.27% |
| 再加 DCN-V2 | 1.45% |
| 换成低秩的版本 | 1.37% |

交叉层在 ID Embedding 之上的增量是 0.18 个百分点。低秩版本损失了其中不到一半，换来了可以在 CPU 上部署。

## 模型变大以后

字节 [TokenMixer-Large](../../cards/rankmixer.md) 的论文里，前置的 DCN 模块的增益随模型规模递减：1.5 亿参数时 0.09%，5 亿时 0.04%，7 亿时为 0。这里的 DCN 是对序列池化的结果做交叉，不能直接推广，但方向值得注意：主干足够大以后，单独的交叉层可能不再需要。

## 实践上怎么用

下面是我的推断。<Badge type="warning" text="判断" />

- 起步的配置：2 层，秩取输入维度的 1/4，紧接在 Embedding 拼接之后。
- 对照组用同样成本的加宽 MLP。
- 先测线上时延，再看 AUC。交叉层的输入维度大时，满秩的矩阵很贵，低秩是上线的前提。
- 专家数不用调。

## 存疑

- Pinterest 的论文没有给输入的维度，秩 4096 无法换算成比例。

## 参考

- [DCN V2: Improved Deep & Cross Network and Practical Lessons for Web-scale Learning to Rank Systems][dcnv2]，Google，WWW 2021
- [On the Factory Floor][factory]，Google，arXiv 2022
- [LiRank: Industrial Large Scale Ranking Models at LinkedIn][lirank]，KDD 2024
- [ML-DCN][mldcn]，Pinterest，arXiv 2026
- [DHEN 在广告转化预估中的实践][dhen]，Pinterest，WWW 2025
- [TokenMixer-Large][tml]，字节，arXiv 2026

[dcnv2]: https://arxiv.org/abs/2008.13535
[factory]: https://arxiv.org/abs/2209.05310
[lirank]: https://arxiv.org/abs/2402.06859
[mldcn]: https://arxiv.org/abs/2602.09194
[dhen]: https://arxiv.org/abs/2504.08169
[tml]: https://arxiv.org/abs/2602.06563
