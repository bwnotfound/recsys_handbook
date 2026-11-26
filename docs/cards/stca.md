---
title: STCA
card: true
kind: model
group: 行为序列
org: 字节
year: 2025
venue: WWW 2026
paper: https://arxiv.org/abs/2511.06077
summary: 用目标对历史的单查询堆叠交叉注意力替代历史自注意力，配合请求级批处理和短窗口训练，把抖音精排的序列做到一万条。
aliases: [STCA]
prev: [twin]
---

# STCA

STCA（Stacked Target-to-History Cross Attention）是字节抖音团队在 2025 年 11 月公开的长序列精排方案，论文标题为 Make It Long, Keep It Fast。它由三部分组成：只让目标去读历史的交叉注意力（STCA），把同一请求的样本合并的请求级批处理（RLB），以及训练用短序列、推理用一万条的外推训练。在抖音上，它去掉了 [TWIN](./twin.md) 的检索特征，取得了线上收益。后来的 [SequenceO1](./sequenceo1.md) 在它之上做到十万条。

## 要解决的问题

多数系统先检索出与目标相似的一小部分，再喂给精排，原文认为这样“breaks end-to-end optimization and discards valuable interactions”。

端到端建模还有系统问题。同一用户在一次请求里有多个候选，如果按（用户、候选、标签）逐条训练，同一段长历史会被反复序列化、从 CPU 传到 GPU、重新编码。序列变长以后，瓶颈先出现在存储和带宽上，算力在其后。

## 结构

任务是预测完播、跳过等行为。STCA 只负责序列这一路，产出一个用户 token，后面由 [RankMixer](./rankmixer.md) 接着做特征交叉。

每层先对历史做逐 token 的 SwiGLU FFN 加 LayerNorm，得到 $\tilde X^{(i)}$。查询只有目标一个，$h$ 个头的注意力为

$$
\alpha^{(i,j)}=\mathrm{softmax}\!\Big(\tfrac{\mathbf q^{(i)}W_Q^{(i,j)}(\tilde X^{(i)}W_K^{(i,j)})^\top}{\sqrt{d_h}}\Big),\quad \mathbf o^{(i,j)}=\alpha^{(i,j)}\tilde X^{(i)}W_V^{(i,j)}
$$

| 符号 | 含义 |
|---|---|
| $\mathbf q^{(i)}$ | 第 $i$ 层的查询，只有一个向量 |
| $\tilde X^{(i)}$ | 第 $i$ 层处理后的历史，$L\times d$ |
| $d_h$ | 每个头的维度，$d/h$ |
| $\mathbf o^{(i,j)}$ | 第 $j$ 个头的输出 |

各头拼接后乘 $W_O$ 得到 $\mathbf o^{(i)}$。每层成本是 $O(Ldh)$，对长度线性。下一层的查询融合此前所有层的摘要与目标嵌入：

$$
\mathbf q^{(i+1)}=\mathrm{LN}\big(\mathrm{SwiGLUFFN}([\mathbf o^{(1)}\Vert\cdots\Vert\mathbf o^{(i)}\Vert\mathbf x_t]W_C^{(i+1)})\big)
$$

$\mathbf x_t$ 是目标嵌入，$W_C$ 把拼接后的向量压回 $d$ 维。$M$ 层之后，把全部摘要与目标压成一个 token $\mathbf z$，与用户侧、候选侧 token 一起交给 RankMixer，输出用二分类交叉熵训练。

![STCA 方案总览](./images/stca/struct_intro_v1.png)
*图：STCA 方案总览，(A) 堆叠目标交叉注意力，(B) 请求级批处理，(C) 外推训练。来源：STCA 论文。*

::: details 深入：请求级批处理
同一用户的 $m$ 个样本合成一个微批，用户和历史路径只算一次、只传一次。每用户的损失取这 $m$ 个目标的平均，再对用户求平均。作者论证它是经验风险的无偏估计，只改变了计算布局。实验取 $m=8$。历史长度 512 时端到端带宽降 77%，2k 时降 84%；训练吞吐是原来的 2.2 倍，做完算子优化后是 5.1 倍；可训练的最大长度约为原来的 8 倍。
:::

::: details 深入：训练用短序列，推理用长序列
训练时把每条序列随机截短，只保留最近的一段，长度从 U 形 Beta 分布（$\alpha=0.02$）采样，两头多、中间少。序列稀疏度 $SS=\mathbb E[L_{train}]/L^{\max}_{train}$，默认训练均长约 2k、推理 10k，外推比 5，$SS$ 约 20%，[HSTU](./hstu.md) 的随机长度为 57.6%。取最近的一段提升 0.21%，随机抽取几乎没有提升。变长序列使各卡耗时不均，所以用批内负载均衡，并用按索引的目标注意力 kernel 避免 padding。
:::

::: details 深入：单查询的算子重排
只有一个查询时，可以改写成 $(\alpha X)W_V$，其中 $\alpha=\mathrm{softmax}(((qW_Q)W_K^\top)X^\top/\sqrt{d_h})$，不必物化长度 $L$ 的 $XW_K$ 和 $XW_V$，长度相关的 FLOPs 约降为原来的 $1/d_h$。代价是没有可以跨候选共享的逐层键值，所以不能像 [LONGER](./longer.md) 那样做 [KV cache](./user-side-reuse.md)。这一点出自 SequenceO1 的附录。
:::

## 公开的数字

- **数据。** 抖音离线集，目标为完播、跳过、进入作者主页。样本量论文没有给出。
- **配置。** 图 3 对照用 4 层、$d=256$、$h=8$、$r=4$。序列模块三档：6M、23M、133M 参数。
- **离线。** 相对基线（RankMixer、单层目标注意力、TWIN 10k）的完播 AUC：[DIN](./din.md) +0.19%，Transformer +0.25%，HSTU +0.31%，STCA 组合 +0.49%（该组合不使用 TWIN）。Transformer 与 HSTU 缩小了深度宽度以匹配算力。10k 推理的外推方案 +0.23%，约为全长 10k 训练收益（+0.30%）的 80%，训练算力约三分之一。
- **线上。** 抖音与抖音极速版各一个月，对照是带 TWIN 检索特征的线上基线。抖音全体：活跃天 +0.1161%，时长 +0.9266%，完播 +3.3454%，点赞 +1.8282%；极速版完播 +4.2275%。低、中活跃用户增益更大。
- **成本。** 去掉 TWIN 后 GPU 成本 +33%，CPU 成本 −16%，论文估计净增约 17%。服务时延论文没有给出。

## 局限与后续

作者主动放弃了历史内部的自注意力，理由是排序里目标与历史的交互是主要信号。外推倍数只有 4 到 5 倍，[SequenceO1](./sequenceo1.md) 指出到十万条仍需很长的训练窗口。短窗口训练等手段的比较见[端到端长序列的工程手段](../ranking/notes/long-seq-engineering.md)。
