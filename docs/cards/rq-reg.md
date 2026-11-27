---
title: RQ-Reg
card: true
kind: model
group: 校准与损失
org: 快手
year: 2026
venue: arXiv
paper: https://arxiv.org/abs/2602.23012
summary: 用残差量化把连续目标拆成由粗到细的码序列，用 LSTM 逐级预测，再求和还原。
aliases: [RQ-Reg]
prev: [ziln]
---

# RQ-Reg

RQ-Reg 是快手团队在 2026 年提出的连续值预测框架，发表于 CIKM 2026。它用残差量化（residual quantization）把时长、GMV、LTV 这类连续目标分解成几级码，码值之和近似目标，再用 LSTM 自回归地从粗到细预测各级码。出发点是已有方法要么依赖分布假设，如 [ZILN](./ziln.md)，要么受分桶的取舍限制，如 [D2Q、TPM 与 CREAD](./watch-time.md) 这一类。

## 要解决的问题

连续目标的分布宽、偏斜、长尾，MSE 或 L1 在长尾样本上效果差。分类类方法把目标分桶后训练分类器，窄桶样本稀疏，宽桶还原误差大。生成类方法假设目标服从某个分布，再做极大似然：假设太简单会欠拟合，太复杂又难扩展。论文还对比了 GR（Ma 等 2024），它用启发式算法把时长分解成变长的码，用 Transformer 建模，复杂度随码长平方增长。

## 结构

### 残差量化

先在训练集标签上做逐级 K-means。第 1 级对标签聚成 $K$ 类，每个样本取最近的质心作为 $q_1$，残差 $r_1=y-q_1$。第 2 级对残差再聚类，依此类推，共 $L$ 级：

$$
y=\sum_{l=1}^{L}q_l+r_L
$$

各级共用一个码本，大小为 $L\times K$，码是标量。前几级给出粗略的量级，后面各级逐步修正。心算：$y=137$，第一级质心取 120，第二级对残差 17 取 15，第三级对残差 2 取 2，则三级之和正好是 137。

### 预测网络

![RQ-Reg 的结构：编码器初始化 LSTM，逐级预测码，回归器输出码值，误差回归器输出最后残差](./images/rq-reg/architecture.png)
*图：RQ-Reg 的结构。来源：RQ-Reg 论文。*

输入特征经 MLP 编码器得到 LSTM 的初始状态。第 1 步输入起始符 $\langle start\rangle$ 的嵌入，之后每步输入上一级码的嵌入。LSTM 的输出经预测器得到码词表上的 logits $z_l$，一方面取 softmax 得到码的分布，一方面经回归器 $f_{reg}$ 得到该级码的数值 $\hat y_l$。把词表嵌入按码分布加权求期望，得到 $\hat e_l$，作为下一步的输入。最后用误差回归器 $f_{err}$ 从 $\hat e_L$ 预测残差 $\hat r$。最终预测是：

$$
\hat y=\sum_{l=1}^{L}\hat y_l+\hat r
$$

损失由三项组成：

$$
\mathcal{L}=\mathcal{L}_{gen}+\alpha\,\mathcal{L}_{reg}+\beta\,\mathcal{L}_{rnc}
$$

| 符号 | 含义 |
|---|---|
| $\mathcal{L}_{gen}$ | 各级码的负对数似然 |
| $\mathcal{L}_{reg}$ | Huber 损失，对最终预测和每一级的前缀和 $\hat y_{(l)}$ 都监督 |
| $\mathcal{L}_{rnc}$ | Rank-N-Contrast 损失，使码序列嵌入之间的相似度顺序与标签差距的顺序一致 |

::: details 深入：调度采样
训练时下一步输入用真值码嵌入，推理时只能用自己的预测，两者不一致。论文按概率 $p(t)=\mathrm{sigmoid}(-k(t-t_0))$ 在两者之间切换，$p$ 是用真值的概率，随训练轮数下降，$k=0.1$，$t_0=10$。完全不用预测值（$p=1$）时 KuaiRec 的 MAE 为 3.240，完全用预测值（$p=0$）为 3.197，渐进切换为 3.189。
:::

::: details 深入：Rank-N-Contrast 对齐嵌入
码序列的嵌入如果只靠分类训练，相近的目标值不一定有相近的嵌入。RnC 对每个样本 $i$，要求与它标签距离更近的样本 $j$ 在嵌入空间里也更近，分母取标签距离不小于 $j$ 的那些样本。相似度为负的 L2 距离，温度 2.0。去掉它，KuaiRec 的 MAE 从 3.189 变为 3.195。
:::

## 公开的数字

- **数据。** 时长：KuaiRec（12.5M 曝光）与 CIKM16（310,302 个会话）。LTV：Criteo-SSC（15,995,633 个样本，正样本率 7.20%）与 Kaggle Acquire Valued Shoppers（805,753 个样本）。基线数字引自各自论文。
- **配置。** 单层 LSTM，隐层 512，$L=3$，$K=48$，AdamW，学习率 5e-4，最多 50 个 epoch，$\alpha=1.0$，$\beta=0.1$，三次运行取均值。线上用 $3\times32$ 的码本。
- **离线。** 时长（KuaiRec 的 MAE / XAUC）：TPM 4.741 / 0.599，CREAD 3.215 / 0.601，GR 3.196 / 0.614，RQ-Reg 3.189 / 0.616。相对 GR，XAUC 高 0.33% 和 0.58%（KuaiRec 和 CIKM16），MAE 低 0.22% 和 0.49%。LTV 的结果并非全面领先：Criteo-SSC 上 RQ-Reg 的 MAE 为 16.329，比 OptDist 的 15.784 差，总体 Gini 为 0.6141，低于 OptDist 的 0.6437；Kaggle 上 MAE 59.340，ZILN 为 72.528，Gini 0.7235，ZILN 为 0.6693。残差量化的重建误差（KuaiRec，MAE）为 $1.33\times10^{-3}$，GR 的动态分位数为 $3.28\times10^{-3}$。<Badge type="info" text="仅离线" />
- **线上。** 快手广告的 GMV 预测，位于排序阶段，对照生产基线 WLR，各 10% 流量，每组约 4000 万用户，7 天。总体 AUC +0.12%，广告主价值（ADVV）+4.19%；长尾价格的曝光上 AUC +0.23%，ADVV +4.76%。第 8 天把实验桶切回 WLR 做 A/A，ADVV 明显回落。
- **成本。** 推理复杂度随码长线性增长，论文没有给出时延数字。

## 局限与后续

LSTM 好于 Transformer（KuaiRec 的 MAE 3.189 对 3.204），作者归因于数据规模小、码的种类少。线上对照是 WLR，不是 D2Q 或 CREAD，所以线上提升与那几篇不可直接比较。作者提出的后续方向是更好的量化方法和更深入的理论分析。
