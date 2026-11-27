---
title: STEM
card: true
kind: model
group: 多任务
org: 腾讯
year: 2023
venue: AAAI 2024
paper: https://arxiv.org/abs/2308.13537
summary: 给每个任务单独配一张 embedding 表，再用只对自己任务回传梯度的门控整合所有专家，缓解多任务的负迁移。
aliases: [STEM]
prev: [ple]
---

# STEM

STEM（Shared and Task-specific EMbeddings）是清华与腾讯在 2023 年 8 月公开的多任务排序方法，发表于 AAAI 2024。[MMoE](./mmoe.md)、[PLE](./ple.md) 都让所有任务共用一份用户和物品的 embedding。STEM 在共享的 embedding 表之外，给每个任务再配一张专属的表，并设计了一种门控，让任务的塔能看到所有专家，但梯度只回传给共享部分和自己的部分。腾讯广告线上用的是它的变体 AME，另有一篇论文 arXiv 2403.00793 介绍了线上使用情况。

## 要解决的问题

多任务模型有时不如单任务模型，这叫负迁移。已有分析大多把一个任务的全部样本放在一起看。STEM 的论文先把 TikTok 数据的测试集拆开：按单任务模型预测的期望正反馈，把样本分成 Finish 占优、Like 占优和两者相当三个子集。在正例很少的 Like 任务上，MMoE 和 PLE 在前两个子集上都好于单任务模型，但在两者相当的子集上反而更差。论文的解释是，两个任务信号都充足时，用户对同一个物品的偏好可能矛盾，而共享 embedding 只能表达一种偏好。

## 结构

![STEM-Net 的整体结构](./images/stem/overview.png)
*图：STEM-Net，每个任务有专属 embedding 和专家，门控对其他任务的专家做 stop-gradient。来源：STEM 论文。*

STEM 范式含一张共享表 $E^S$ 和每个任务一张专属表 $E^1,\dots,E^T$。每个特征分别查出共享向量和各任务的向量，拼成 $\mathbf{h}_0^S$ 与 $\mathbf{h}_0^t$。专家沿用 PLE 的分法：共享专家只读 $\mathbf{h}_0^S$，任务 $t$ 的专属专家只读 $\mathbf{h}_0^t$，都是 MLP。每组专家有自己独立的表，彼此不干扰。任务 $t$ 的门控输出为

$$
\mathbf{o}^t=\sum_{i}g^{t\to t}_i\mathbf{h}^t_i+\sum_{i}g^{S\to t}_i\mathbf{h}^S_i+\sum_{t'\neq t}\sum_i g^{t'\to t}_i\,\mathrm{SG}(\mathbf{h}^{t'}_i),\qquad \mathbf{g}=\mathrm{Softmax}\big(\mathbf{W}_g^t(\mathbf{h}_0^t+\mathbf{h}_0^S)\big)
$$

| 符号 | 含义 |
|---|---|
| $\mathbf{h}^t_i$、$\mathbf{h}^S_i$ | 任务 $t$ 的第 $i$ 个专属专家、共享专家的输出 |
| $g^{a\to t}_i$ | 任务 $t$ 的塔分给第 $a$ 组第 $i$ 个专家的权重 |
| $\mathrm{SG}(\cdot)$ | stop-gradient，只前向，不回传梯度 |
| $\mathbf{h}_0^t$、$\mathbf{h}_0^S$ | 任务专属、共享 embedding 的拼接 |

之后每个任务一个 MLP 塔加 sigmoid，损失是各任务二元交叉熵之和，论文没有给任务权重。

::: details 深入：All Forward Task-specific Backward
论文把三种门控放在一起比较。MMoE 是全部前向、全部反向，所有任务的梯度都能更新所有专家，因此即使每个专家有独立的 embedding，embedding 也仍被各任务混合更新。PLE 是任务专属前向、任务专属反向，任务的塔看不到别的任务的专家，只能通过共享专家间接迁移。STEM 让每个塔看到全部专家，保证知识直接迁移，同时对其他任务的专家做 stop-gradient，保证任务自己的 embedding 只被自己的梯度更新。消融里去掉 stop-gradient，TikTok 上 Like 任务的 AUC 下降约 0.005 到 0.008，平均 AUC 从 0.8304 降到 0.8259，效果退到与 ME-MMoE 接近。
:::

::: details 深入：哪些特征需要任务专属
论文还试了只对部分 field 配专属表。完全不配时，效果和 MMoE、PLE 相当，说明收益来自专属 embedding 而不是专家结构。只对用户 ID 和物品 ID 配专属表，TikTok 上平均 AUC 是 0.8302，接近全部 field 专属的 0.8304，参数量从 2.85 倍降到 1.95 倍。只对用户侧 field 配专属表优于只对物品侧。
:::

## 公开的数字

- **数据。** TikTok（2 个任务，Finish 与 Like）、QK-Video（2 个任务）、KuaiRand1K（8 个任务），均为公开数据集。
- **配置。** Embedding 16 维，专家是 3 层各 512 的 MLP，塔和门控为 128、64，batch 4096，专家数在 1、2、4、8 里网格搜索。
- **离线。** 平均 AUC：TikTok 上 STEM-Net 0.8304，单任务 0.8281，MMoE 0.8265，PLE 0.8264；Like 任务 0.9095，对照单任务 0.9058，PLE 0.9016。KuaiRand1K 的 8 任务平均 AUC，STEM-Net 0.8480，单任务 0.8433，PLE 0.8435。论文称相对 PLE 提升约 0.004、0.002 和 0.004，并首次在 TikTok 与 QK-Video 的 Like 任务上做到相对单任务的正迁移。TikTok 上 Finish 任务的 AUC 几乎没有变化。<Badge type="info" text="仅离线" />
- **线上。** 腾讯展示广告多个场景，线上模型是以 NFwFM 为专家的 MMoE，STEM-Net 在其上加共享与专属 embedding。三个代表场景的平均 AUC 分别提升 0.32%、0.24%、0.48%，GMV 分别提升 4.2%、3.9%、7.1%。论文没有给流量比例和实验周期。
- **线上的变体。** 腾讯广告那篇论文介绍的 AME 面向上百种转化类型：把转化类型分成约 30 个塔，embedding 表数量与任务数脱钩，用 16、32、64 三种维度的表，用门控在表和塔之间路由，小任务多走小表。对照是 embedding 为 64 维的 PLE，数字与上面一致。Pay 等小任务的 AUC 提升更大，把 PLE 加到 128 维反而比 64 维差。
- **成本。** 全部 field 都任务专属时，参数量是不专属版本的 2.85 倍（TikTok）和 2.06 倍（KuaiRand）。论文没有给出推理时延。

## 局限与后续

任务数很多时，每个任务一张表不现实，这是 AME 要解决的问题。公开数据集的任务数不超过 8 个。腾讯广告那篇论文还说，在单任务的点击预测上用 AME 相对 [Multi-Embedding](./multi-embedding.md) 几乎没有额外收益，而把 Multi-Embedding 直接用到 MMoE 上，线上效果不如 STEM 和 AME，因为各表对称，仍可能纠缠。对负迁移的更多讨论见[负迁移怎样诊断，何时拆模型](../ranking/notes/negative-transfer.md)和 [2.6 节](../ranking/multi-task.md)。
