---
title: RCR
card: true
kind: model
group: 校准与损失
org: Google
year: 2022
venue: CIKM 2023
paper: https://arxiv.org/abs/2211.01494
summary: 把 listwise 损失的 softmax 输入换成 sigmoid 概率，使排序项与点击率回归项同一最优点。
aliases: [RCR]
prev: []
---

# RCR

RCR（Regression Compatible Ranking）出自 Google 的 Bai 等人，论文 Regression Compatible Listwise Objectives for Calibrated Ranking with Binary Relevance，2022 年 11 月上 arXiv，发表于 CIKM 2023，已上线 YouTube 搜索的 pCTR 模型。它要解决的是怎样在不牺牲校准的前提下用 listwise 损失提升排序。做法是改造 listwise 项，使它与 SigmoidCE 的最优解一致。同组的前序工作是 Scale Calibration of Deep Ranking Models（KDD 2022），见下文。

## 要解决的问题

pairwise 和 listwise 损失只依赖分数差，对整体平移不变，学出的分数没有尺度。持续训练时均分还会漂向正负无穷。pCTR 要给下游拍卖和定价用，必须校准。已有做法是加权求和 SigmoidCE 与 SoftmaxCE（多目标）。论文指出两项的目标互相冲突：SigmoidCE 的最优点是 $s_i=\log P_i-\log(1-P_i)$，SoftmaxCE 的最优点是 $s_i=\log P_i-\log\sum_j P_j+c$，$c$ 是未知常数。两者梯度把分数推向不同位置，排序精度要拿来换校准。

## 结构

不改模型，只改损失。定义 ListCE：

$$
\mathrm{ListCE}(T)=-\frac{1}{C}\sum_{i=1}^{N}y_i\log\frac{T(s_i)}{\sum_{j=1}^{N}T(s_j)}
$$

| 符号 | 含义 |
|---|---|
| $N$ | 同一次请求（query）内的候选数 |
| $y_i$ | 第 $i$ 个候选的标签 |
| $C$ | $\sum_j y_j$，归一化项 |
| $T$ | 非负的非减变换，取 $\exp$ 时就是 SoftmaxCE |

RCR 损失取 $T=\sigma$（sigmoid）：

$$
\mathcal{L}=(1-\alpha)\sum_{i}\mathrm{SigmoidCE}(s_i,y_i)+\alpha\,\mathrm{ListCE}(\sigma)
$$

$\alpha$ 是排序项权重。SigmoidCE 的最优点是 $\sigma(s_i)\to P_i$，代入后自动满足 ListCE 的最优条件 $\sigma(s_i)/\sum_j\sigma(s_j)\to P_i/\sum_j P_j$，所以两项在同一点取最小值。心算：一次请求里有三个候选，真实点击率 0.1、0.2、0.3，理想的 listwise 目标分布是 1/6、1/3、1/2，而模型输出 $\sigma(s)$ 等于真实点击率时，归一化后正好是这个分布。实现上相当于把 softmax 的输入由 $s_i$ 换成 $\log\sigma(s_i)$。

### 前序：Scale Calibration of Deep Ranking Models

Le Yan 等人（Google，KDD 2022）先形式化了问题：分数尺度校准是指存在单调函数 $f$ 使 $f(s_i)=E[Y_i]$，平移不变的损失不可能校准，且持续训练中分数发散，L2 正则不能解决。论文提出三种不需要后处理的做法。多目标是加权求和排序损失与回归损失。多任务是共享底层后接两个头，校准头负责服务，排序头只在训练时提供梯度。参考式是在每个请求里加一个分数固定为 0、标签为 $y_0$ 的虚拟候选，校准后的 softmax 损失为 $-\sum_i y_i s_i+(y_0+\sum_i y_i)\ln(1+\sum_j e^{s_j})$，最优点满足 $y_0e^{s_i}=y_i$。RCR 针对的正是其中多目标做法的冲突。

::: details 深入：为什么 Platt 缩放解决不了漂移
Softmax-Platt 是在 softmax 训练完的模型上拟合一个 Platt 缩放。Scale Calibration 论文的结果是：它在公开集上校准尚可，但训练过程中的分数仍在漂移。Google 赞助搜索的 5 个月持续训练里，纯 softmax 的 pCTR 比基线低 99.6%，AUC 低 1.8%，加了 Platt 缩放（离线做）AUC 仍低 1.8%。持续训练的系统里也不容易加一个后处理步骤。
:::

## 公开的数字

- **数据。** 公开集 Web30K（31,531 个 query）、Yahoo（29,921）、Istella（33,018），分级标签二值化。线上是 YouTube 搜索的 pCTR 模型，用约 1 周数据持续训练。
- **配置。** 公开集用 TF-Ranking，三层 DNN 1024、512、256，dropout 0.5，批大小 128，Adam，$\alpha$ 在 0.001 到 0.999 之间网格搜索。YouTube 的 $\alpha=0.001$。
- **离线。** NDCG@10 与 LogLoss（Web30K）：SigmoidCE 0.4626、0.5996；多目标 0.4665、0.6239；RCR 0.4680、0.6031。Yahoo：SigmoidCE 0.6852、0.4296；多目标 0.7008、0.4626；RCR 0.7050、0.4187。Istella 上 RCR 的 NDCG@10 为 0.6900，LogLoss 0.0634，比 SigmoidCE 的 0.0612 略差。<Badge type="info" text="仅离线" /> YouTube 离线相对基线（SigmoidCE）：多目标 AUCPR −0.37%、NDCG@10 +0.15%；RCR AUCPR +0.22%、NDCG@10 +0.13%，LogLoss 略升 0.03%。
- **线上。** 对照组是生产模型，数百万用户的 A/B：SearchCTR +0.66%，搜索放弃率 −0.31%（均为相对值）。多目标版本因 AUCPR 和 LogLoss 变差，不可上线。论文没有给流量占比和时长。
- **成本。** 论文没有给出。

## 局限与后续

论文主要讨论二值标签，作者表示同样思路适用于分级标签，但未做实验。LogLoss 在 YouTube 上略有上升，作者归因于排序项分走了权重，回归项收敛更慢，可能需要更多训练步数。排序损失与校准的整体讨论见[校准与预估准度](../ranking/calibration.md)和[损失函数与排序学习](../ranking/losses.md)。
