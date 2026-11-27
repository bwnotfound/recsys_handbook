---
title: STAR
card: true
kind: model
group: 多场景
org: 阿里
year: 2021
venue: CIKM 2021
paper: https://arxiv.org/abs/2101.11427
summary: 一个模型服务多个业务域，每层权重由共享权重与域私有权重逐元素相乘得到。
aliases: [STAR]
prev: []
---

# STAR

STAR（Star Topology Adaptive Recommender）是阿里展示广告在 2021 年 1 月公开的多域点击率模型。一个模型同时服务多个业务域，每个域在共享的中心网络之外有一套私有参数，两者在每一层逐元素相乘，得到该域实际使用的权重。它自 2020 年起在阿里展示广告上线，服务 60 多个业务域，是后来多场景建模普遍拿来对比的基线。

## 要解决的问题

大平台上有多个业务域，域之间有重叠的用户和物品，但同一个用户在不同域的行为不同，各域的点击率分布也不同。论文列出了两种直接做法的毛病：每个域单独训练一个模型，每个模型的数据变少，也没有利用域间共性，线上维护的成本也高；把所有域的样本混在一起训练一个模型，又很难兼顾各个域的特点。

## 结构

所有域共享同一个 Embedding 层，理由是 Embedding 的参数量比全连接层大约一万倍，分域学习数据不够，共享也省显存。训练时每个 mini-batch 的样本取自同一个域。池化并拼接后的向量依次经过三个部件：分域归一化（PN）、星形全连接网络（Star FCN），以及并联的辅助网络。

![STAR 结构图，右侧为多域版本](./images/star/STAR.svg)
*图：STAR 的结构，右图为 PN、Star FCN 和域标识输入。来源：STAR 论文。*

Star FCN 里有一套共享网络和每个域一套的私有网络，共 $M+1$ 套。域 $p$ 在每一层实际使用的权重和偏置为：

$$
W^\star_p=W_p\otimes W,\qquad b^\star_p=b_p+b,\qquad out_p=\phi\big((W^\star_p)^\top in_p+b^\star_p\big)
$$

| 符号 | 含义 |
|---|---|
| $W,b$ | 共享网络的权重、偏置，所有样本的梯度都更新它 |
| $W_p,b_p$ | 域 $p$ 的私有权重、偏置，只被本域样本更新 |
| $\otimes$ | 逐元素乘 |
| $\phi$ | 该层的激活函数 |

每一层都这样组合。线上每个域的 $W^\star_p$ 提前算好，推理耗时与 Shared Bottom 相同。

辅助网络把域标识当作 ID 特征取 Embedding，和其他特征拼接后过一个两层全连接网络，输出一维 $s_a$，与 Star FCN 的输出 $s_m$ 相加：$\hat y=\mathrm{Sigmoid}(s_m+s_a)$。损失是所有域样本上的交叉熵，没有额外的域损失项。

::: details 深入：Partitioned Normalization（PN）
BN 假设所有样本同分布，不同域的均值方差不同，共享统计量会抹平域间差异。PN 训练时用当前 batch（单个域）的均值方差，缩放和偏置由全局与域私有两部分组成：

$$
z'=(\gamma\cdot\gamma_p)\frac{z-\mu}{\sqrt{\sigma^2+\epsilon}}+(\beta+\beta_p)
$$

$\gamma,\beta$ 为全局参数，$\gamma_p,\beta_p$ 为域 $p$ 的私有参数。推理时 $\mu,\sigma^2$ 换成该域的滑动均值 $E_p$ 和方差 $Var_p$，所以每个域要各存一份滑动统计。更多讨论见[分场景的归一化与校准](../ranking/notes/partitioned-norm.md)。
:::

::: details 深入：按域打乱的样本缓冲区
各域的流量占比随时间变化，有的域早高峰，有的晚高峰。按时间顺序在线更新，会让各域样本的占比不断波动，训练不稳。论文的做法是维护一个保存历史样本的滑动窗口缓冲区，先打乱，再从中取 mini-batch，取走的样本移出缓冲区，新样本补入。作者称这样比常规的在线更新稳定。
:::

## 公开的数字

- **数据。** 阿里展示广告 19 个业务域，一天训练、次日测试，训练样本数十亿。各域样本占比 0.46% 到 28.76%，各域平均点击率 1.27% 到 12.03%。
- **配置。** Base 是 [DIEN](./dien.md) 式的兴趣抽取加 BN 和 7 层全连接。Adam，学习率 0.001，batch 2000。指标是按用户加权的 AUC。
- **离线。** 19 域整体 AUC：Base 0.6364，Shared Bottom 0.6398，[MMoE](./mmoe.md) 0.6403，Cross-Stitch 0.6415，STAR 0.6506。占比 0.46% 的 #16 域，Base 0.6638，STAR 0.6901。消融：只把 Base 的 BN 换成 PN，整体 AUC 为 0.6485。
- **线上。** 对照组是当时线上的 Base 模型，整体 CTR +8.0%，RPM +6.0%。论文引言把两个数字写反了（6% CTR 和 8% RPM），以摘要和线上结果表为准。流量比例和实验时长论文没有给出。

## 局限与后续

PN 贡献了增益的大部分：Base 换成 PN 已接近 STAR 的全部提升。华为的独立复现里，PN 并不稳定优于 LN。

私有参数的数量随域数线性增长。域数到上千时，[AdaSparse](./adasparse.md) 等工作改成由场景信号生成参数。美团在广告与自然流量合并的实验里观察到 STAR 的负迁移，见[负迁移怎样诊断，何时拆模型](../ranking/notes/negative-transfer.md)。[PEPNet](./pepnet.md) 改用场景和用户信号对 Embedding 与隐层做门控。各种注入方式的对比见[场景信息注入在哪里最有效](../ranking/notes/scenario-injection.md)，整体脉络见[多场景与多域建模](../ranking/multi-scenario.md)。
