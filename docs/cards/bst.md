---
title: BST
card: true
kind: model
group: 行为序列
org: 阿里
year: 2019
venue: DLP-KDD 2019
paper: https://arxiv.org/abs/1905.06874
summary: 把候选物品放进行为序列，用一层 Transformer 建模行为之间的顺序关系，再接 MLP 预测点击率。
aliases: [BST]
prev: [din]
---

# BST

BST（Behavior Sequence Transformer）是阿里淘宝推荐团队在 2019 年 5 月公开的排序模型。它在原有的 Wide&Deep 排序模型上加了一层 Transformer，用多头自注意力处理用户的点击序列，候选物品作为序列的最后一个元素一起进入。论文只有 4 页，已在淘宝排序阶段上线，是行为序列里较早把 Transformer 用于精排的工作。

## 要解决的问题

淘宝当时的排序模型建在 [Wide&Deep](./wide-deep.md) 上，是 Embedding 加 MLP 的结构。Wide&Deep 把各特征拼接起来，没有利用点击的先后顺序。[DIN](./din.md) 用注意力计算候选与历史点击的相似度，论文认为它同样没有考虑行为序列的顺序性。论文的例子是买了 iPhone 之后会点手机壳，买了裤子之后会找鞋。

## 结构

![BST 的整体结构，右上角是 Transformer 层的展开](./images/bst/architecture.png)
*图：BST 整体结构。来源：BST 论文。*

输入分两部分。Other Features 包括用户画像、物品、上下文和交叉特征，论文说实际用的特征比表里列的多得多，并保留了一些手工交叉特征（如 age × item_id），它们各自做 Embedding 后拼接。行为序列里每个物品只用 item_id 和 category_id 两个特征，论文引用自家前作，认为这两个够用。候选物品按同样方式表示，放在序列末尾。

每个物品还拼上位置特征。位置不用正余弦编码，而是取推荐时刻减去该次点击的时刻，作为特征再投影成向量。论文说这样在自己的场景里效果更好，没有给出对比数字。

Transformer 层是标准的多头自注意力加前馈网络：

$$
\mathbf{S}'=\mathrm{LayerNorm}\big(\mathbf{S}+\mathrm{Dropout}(\mathrm{MH}(\mathbf{S}))\big),\quad
\mathbf{F}=\mathrm{LayerNorm}\big(\mathbf{S}'+\mathrm{Dropout}(\mathrm{LeakyReLU}(\mathbf{S}'\mathbf{W}^{(1)}+b^{(1)})\mathbf{W}^{(2)}+b^{(2)})\big)
$$

| 符号 | 含义 |
|---|---|
| $\mathbf{S}$ | 多头自注意力的输出，$\mathrm{MH}(\mathbf{E})=\mathrm{Concat}(head_1,\dots,head_h)\mathbf{W}^H$ |
| $\mathbf{E}$ | 序列中所有物品（含候选）的 Embedding 矩阵 |
| $head_i$ | $\mathrm{Attention}(\mathbf{E}\mathbf{W}^Q,\mathbf{E}\mathbf{W}^K,\mathbf{E}\mathbf{W}^V)$，缩放点积注意力 |
| $\mathbf{W}^{(1)},\mathbf{W}^{(2)}$ | 前馈网络的两层权重 |

Transformer 的输出与 Other Features 的 Embedding 拼接，过 1024、512、256 三层 LeakyReLU 的 MLP，最后用 sigmoid 输出点击概率，损失是二分类交叉熵。论文正文说拼接的是目标物品位置的输出，图 1 却画成序列里每个位置的输出都参与拼接，两处不一致，论文没有说明。

与 DIN 的区别在于 BST 没有“候选对每条行为打权重再求和”的步骤。候选只是序列里的一个 token，通过自注意力与其他行为交互，输出是各位置的表示，而不是一个加权汇总向量。

::: details 深入：用时间差代替位置编码
原版 Transformer 的位置编码表示第几个，BST 改成该次点击距离推荐时刻有多久：$pos(v_i)=t(v_t)-t(v_i)$，$t(v_t)$ 是推荐时刻，$t(v_i)$ 是点击时间。它和物品特征拼接后一起做 Embedding。这样位置既包含先后，也包含间隔的长短。后来的工作把时间信息的编码单独拿出来研究，见[序列的 token 里放什么，时间怎么编码](../ranking/notes/token-content-time.md)。
:::

## 公开的数字

- **数据。** 淘宝 App 8 天日志，前 7 天训练，最后 1 天测试。约 2.98 亿用户，1217 万物品，475.6 亿样本。
- **配置。** 序列长度 20，1 个 Transformer 块，8 个头，dropout 0.2，Embedding 维度 4 到 64，batch 256，学习率 0.01，Adagrad，只训练 1 个 epoch。
- **离线。** AUC：Wide&Deep 0.7734，加平均池化的历史点击（WDL+Seq）0.7846，DIN 0.7866，BST 一层 0.7894，两层 0.7885，三层 0.7823。堆叠更多块反而下降，作者推测行为序列里的依赖不如机器翻译里的句子复杂。
- **线上。** CTR 相对对照组的提升：WDL+Seq 为 3.03%，DIN 为 4.55%，BST 为 7.57%。论文没有写对照组的定义、流量比例和实验时长，表里 WDL 一行的线上列为空。
- **成本。** 平均响应时间：WDL 13ms，WDL+Seq 14ms，DIN 16ms，BST 20ms。论文没有给 QPS 和存储。

## 局限与后续

论文的序列只有 20 条，没有讨论长序列，也没有做位置编码、特征选择的消融。BST 的 AUC 提升只有 0.003 左右，后来的对比里它与 DIN 的差距并不稳定：在 [TIN](./tin.md) 论文的数据集上，BST 的用户级 AUC 低于 DIN，见[短序列上的自注意力](../ranking/notes/self-attention-short.md)。[TransAct](./transact.md) 把候选的向量拼到每个行为 token 上，让候选在进入 Transformer 之前就参与计算，并按行为类型区分 token。[DIEN](./dien.md) 用 GRU 处理同一个问题。
