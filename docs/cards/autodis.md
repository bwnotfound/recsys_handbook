---
title: AutoDis
card: true
kind: model
group: 特征与训练
org: 华为
year: 2020
venue: KDD 2021
paper: https://arxiv.org/abs/2012.08986
summary: 给每个数值域配一组共享的 meta-embedding，用可微的软离散化得到归属各桶的概率，加权求和得到数值特征的向量。
aliases: [AutoDis]
prev: []
---

# AutoDis

AutoDis 由华为诺亚方舟实验室与上海交大在 2020 年 12 月提出，发表在 KDD 2021。它解决的是 CTR 模型里数值特征的 Embedding：每个数值域有一组共享的向量，数值经过一个小网络得到属于各个“桶”的概率，再按概率对这组向量加权求和。分桶边界不再由人工规则决定，而是和 CTR 模型一起端到端训练。

## 要解决的问题

数值特征的取值无穷多，不能像类别特征那样直接查表。论文把已有做法分成三类。

- **不用 Embedding。** 直接用原值或其变换。[YouTube DNN](./youtube-dnn.md) 用归一化值的平方、原值、平方根；DLRM 用一个 512-256-$d$ 的 MLP 处理全部数值特征。容量低。
- **Field Embedding。** 每个数值域一个向量，乘以特征值本身，如 [DeepFM](./wide-deep.md) 的做法。同一域内所有取值共用一个向量，只是线性缩放，容量低。
- **离散化后查表。** 等宽、等频、对数、树模型分桶。作者列出三个问题：分桶规则或另一个模型与 CTR 目标不是联合优化（Two-Phase Problem）；相近的值被分进相邻两个桶，向量差很大，例如年龄 40 与 41（SBD）；差别大的值落入同一个桶，向量相同，例如 18 岁与 40 岁（DBS）。

## 结构

![AutoDis 的结构：输入、自动离散化、meta-embedding 与聚合](./images/autodis/elfn_model.png)
*图：数值 $x_j$ 经自动离散化得到各桶的概率 $\hat{\mathbf x}_j$，再对 meta-embedding 聚合。来源：AutoDis 论文。*

对第 $j$ 个数值域，$\mathbf e_j=f(d^{Auto}_j(x_j),\mathbf{ME}_j)$，由三部分组成。

**Meta-Embeddings。** 每个域有 $H_j$ 个向量 $\mathbf{ME}_j\in\mathbb R^{H_j\times d}$，域内所有取值共享。参数量只由 $H_j$ 决定，比每个取值一个向量小得多，又比一个域一个向量的容量大。

**自动离散化。** 用一个带跳连的两层网络把标量投影成 $H_j$ 维，再做带温度的 softmax：

$$
\mathbf h_j=\mathrm{LeakyReLU}(\mathbf w_jx_j),\quad \tilde{\mathbf x}_j=\mathbf W_j\mathbf h_j+\alpha\mathbf h_j,\quad \hat x_j^h=\frac{e^{\tilde x_j^h/\tau}}{\sum_l e^{\tilde x_j^l/\tau}}
$$

| 符号 | 含义 |
|---|---|
| $x_j$ | 归一化到 $[0,1]$ 的数值 |
| $\mathbf w_j,\mathbf W_j$ | 可学习参数，形状 $1\times H_j$ 和 $H_j\times H_j$ |
| $\alpha$ | 跳连系数 |
| $\tau$ | 温度，越小越接近 one-hot |
| $\hat x_j^h$ | 数值归属第 $h$ 个桶的概率 |

**聚合。** 默认用加权平均 $\mathbf e_j=\sum_h\hat x_j^h\,\mathbf{ME}_j^h$。例如 $H_j=3$，某个数值的概率是 $(0.7,0.3,0)$，向量就是 $0.7\,\mathbf{ME}^1+0.3\,\mathbf{ME}^2$。数值相近时概率相近，向量也相近，同时每个取值的向量各不相同。论文把这个性质叫 Continuous-But-Different。

数值域的向量与类别域的向量拼接后送进任意 CTR 模型，损失是 LogLoss 加 $L_2$ 正则，整个网络端到端训练。

::: details 深入：温度自适应网络
温度 $\tau$ 决定软离散化有多“尖”。不同数值域的分布差别大，全局用一个 $\tau$ 不合适，所以 $\tau$ 由一个小网络按每个取值算出：$\tau_{x_j}=\mathrm{Sigmoid}(\mathbf W^2_j\,\mathrm{LeakyReLU}(\mathbf W^1_j[\bar{\mathbf n}_j\Vert x_j]))$，输入是该域的全局统计特征 $\bar{\mathbf n}_j$（采样的 CDF 和均值）与当前取值，输出从 $(0,1)$ 缩放到 $(\tau-\epsilon,\tau+\epsilon)$，$\tau$ 是全局超参。论文的实验里，自适应温度优于在 Criteo 和 AutoML 上各自搜到的最优全局温度。
:::

::: details 深入：三种聚合方式
Max-Pooling 取概率最大的那个向量，等于退回硬离散化，SBD 和 DBS 问题还在。Top-K-Sum 把概率最大的 $K$ 个向量相加，可能的向量数增加到 $C_{H_j}^{K}$，但不考虑概率大小，DBS 仍不能根本解决。加权平均用到全部向量和概率，论文的消融里效果最好。
:::

## 公开的数字

- **数据。** Criteo（13 个数值域，4580 万样本）、AutoML（NeurIPS 2018 挑战，23 个数值域，469 万样本）、一个广告平台的工业数据（41 个数值域，875 万样本）。
- **配置。** Embedding 维度 Criteo 80、AutoML 70；隐层 1024-512-256-128；每个数值域的 meta-embedding 数 Criteo 为 20、AutoML 为 40，取值在 10 到 100 之间搜索，过多会变差；温度网络隐层 64。
- **离线。** 在 DeepFM 上，Criteo 的 AUC：Field Embedding 0.8107，等宽离散化 0.8125，对数离散化 0.8138，树模型离散化 0.8130，AutoDis 0.8152，相对最好的基线 +0.17%。AutoML 上 0.7562，对比最好基线 0.7545，+0.23%。工业数据上 0.7281，对比最好基线 0.7265，+0.22%。换到 FNN、Wide&Deep、DCN、IPNN、xDeepFM 都有提升，Criteo 上 AUC 增加 0.0024 到 0.0045。工业数据集上各方法本来就很接近，提升在千分位。<Badge type="info" text="仅离线" />
- **线上。** 某主流广告平台，A/B 一周。对照组的数值特征用多种人工规则混合离散化（等宽、树模型等），实验组全部数值特征改用 AutoDis。离线 AUC +0.2%，线上 CTR +2.1%，eCPM +2.7%，论文称统计显著。论文说部署几乎不需要改线上服务，且不再需要手工分桶规则。
- **成本。** Criteo 上 DeepFM：等宽离散化约 2.009M 参数、批推理约 3.48ms，AutoDis 约 2.012M、3.63ms，参数增加 0.15%，推理时间增加 4.31%。

## 局限与后续

论文没有讨论局限。收益在公开数据集上是千分位的 AUC，线上的 2.1% 与 2.7% 是相对于人工规则的组合。数值分布在流式训练中会漂移，桶的含义随之变化，这一点论文没有涉及，相关讨论见[特征与 Embedding 一章](../ranking/features-embedding.md)。Embedding 层其他方向的方法见 [Multi-Embedding](./multi-embedding.md) 和 [Unified Embedding](./unified-embedding.md)。
