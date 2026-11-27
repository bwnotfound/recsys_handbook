---
title: MaskNet
card: true
kind: model
group: 特征交叉
org: 微博
year: 2021
venue: DLP-KDD 2021
paper: https://arxiv.org/abs/2102.07619
summary: 由样本自身的 Embedding 生成逐元素的 mask，乘到 Embedding 和隐层上，把乘法引入前馈网络。
aliases: [MaskNet]
prev: [wide-deep]
---

# MaskNet

MaskNet 是微博在 2021 年 2 月公开的 CTR 排序结构。它用当前样本的 Embedding 通过两层全连接生成一个 mask，再与 Embedding 或隐层逐元素相乘，让前馈层从纯加性变成加性与乘性的混合。基本单元叫 MaskBlock，论文给出串行和并行两种堆叠方式。原论文只有公开数据集上的离线结果，没有线上实验。

## 要解决的问题

FNN、[DeepFM](./wide-deep.md)、xDeepFM 都用 MLP 隐式建模高阶交叉。论文引用了两项工作：Beutel 等提出的 latent cross 指出加性的前馈网络学不好特征交叉；Rendle 等（2020）发现用 MLP 学一个点积需要很大的容量和很多数据。论文据此提出的问题是，能不能在 DNN 排序模型里引入乘法运算。

## 结构

![串行 MaskNet 与并行 MaskNet](./images/masknet/figure3.png)
*图：串行与并行两种 MaskNet，每个 MaskBlock 含 LN-EMB、instance-guided mask、隐层和 LN-HID。来源：MaskNet 论文。*

**Instance-guided mask。** 输入始终是当前样本的 Embedding 层 $\mathbf{V}_{emb}$（$f$ 个 field，每个 $k$ 维）。两层全连接，第一层较宽，叫聚合层，第二层叫投影层，大小与被乘的向量一致：

$$
\mathbf{V}_{mask}=\mathbf{W}_{d2}\,\mathrm{ReLU}(\mathbf{W}_{d1}\mathbf{V}_{emb}+\boldsymbol\beta_{d1})+\boldsymbol\beta_{d2},\qquad \mathbf{V}_{masked}=\mathbf{V}_{mask}\odot\mathbf{V}
$$

| 符号 | 含义 |
|---|---|
| $\mathbf{V}_{emb}$ | 样本的 Embedding 拼接向量，长度 $f\times k$ |
| $\mathbf{W}_{d1},\mathbf{W}_{d2}$ | 聚合层、投影层的权重，每个 mask 各有一组 |
| $\mathbf{V}$ | 被乘的对象，$\mathbf{V}_{emb}$ 或上一个 MaskBlock 的输出 |
| $r$ | 聚合层与投影层的神经元数之比，即 reduction ratio |

mask 没有 sigmoid，值可以大于 1，论文称它是按位的注意力或门控，值大的元素被增强，值小的被压制。

**MaskBlock。** 由 LayerNorm、mask 和一个前馈隐层组成，有两种。作用在 Embedding 上的：$\mathrm{ReLU}(\mathrm{LN}(\mathbf{W}(\mathbf{V}_{mask}\odot\mathrm{LN\_EMB}(\mathbf{V}_{emb}))))$，其中 LN_EMB 对每个特征的 Embedding 分别做 LayerNorm。作用在上一块输出上的：$\mathrm{ReLU}(\mathrm{LN}(\mathbf{W}(\mathbf{V}_{mask}\odot\mathbf{V}^p_{output})))$。后一种里 mask 的输入依然是 $\mathbf{V}_{emb}$，不是上一块的输出。MLP 里的 LayerNorm 放在非线性之前，论文说放在之后一直更差。

**两种堆叠。** SerMaskNet 第一块作用在 Embedding 上，之后每块作用在上一块的输出上，最后一块接预测层。ParaMaskNet 并联多个作用在 Embedding 上的 MaskBlock，输出拼接后再过几层前馈，论文类比 [MMoE](./mmoe.md) 的多个专家。预测层是线性加 sigmoid，损失为 log loss 加参数正则。

::: details 深入：mask 学到了什么
论文在 Criteo 上随机取 10 万个样本，统计训练后 SerMaskNet 各块 mask 的取值。分布近似正态，超过一半的值接近 0，只有少数较大，说明大部分信号被压低。再取两个样本对比，mask 关注的 Embedding 位置不同，说明 mask 确实随样本变化。reduction ratio 从 1 取到 5，AUC 几乎不变，所以聚合层可以做得很小以省算力。
:::

## 公开的数字

- **数据。** Criteo（4500 万样本）、Avazu（4043 万）、Malware（892 万），随机按 8:1:1 划分。
- **配置。** Embedding 10 维，3 个 MaskBlock，DNN 为 3 层各 400 个神经元，reduction ratio 2，Adam，batch 1024，学习率 0.0001。
- **离线。** AUC，Criteo / Malware / Avazu：[FM](./fm.md) 0.7895 / 0.7166 / 0.7785，xDeepFM 0.8064 / 0.7310 / 0.7841，SerMaskNet 0.8119 / 0.7413 / 0.7877，ParaMaskNet 0.8124 / 0.7410 / 0.7872。文中写的“相对 xDeepFM 提升 1.27%–4.46%”是 RelaImp，即扣掉 0.5 后的相对值，不是 AUC 的差。Criteo 上的消融：去掉 mask，AUC 降到 0.8090（串行）和 0.8093（并行）；去掉 LayerNorm 降到 0.8106 和 0.8103；去掉前馈层，串行降到 0.8085，并行基本不变（0.8122），论文解释并行结构上方还有多层前馈。串行超过 5 块后效果下降，并行随块数缓慢上升，但更耗时。
- **线上。** 论文只有离线结果。
- **部署证据。** 来自其他公司：Twitter 开源的 heavy ranker 说明里写明用了并行的 MaskNet，文档注明与线上模型可能有差异。Pinterest 广告转化模型的第二层是 MLP 加 MaskNet，CPA 下降 2.15%。见 [2.3 节](../ranking/feature-interaction.md)。

## 局限与后续

论文没有单独讨论局限。实验全是公开的广告 CTR 数据，没有序列特征、多任务和线上实验，各模型 AUC 之间只差千分之几。Pinterest 在后来的 ML-DCN 论文里说，单纯加大 [DCN-V2](./dcn-v2.md) 和 MaskNet，离线收益迅速递减。中等规模业务选 DCN-V2 还是 MaskNet 没有公开的对照，可参考 [2.3 节](../ranking/feature-interaction.md)。
