---
title: TIN
card: true
kind: model
group: 行为序列
org: 腾讯
year: 2023
venue: WWW 2024 Companion
paper: https://arxiv.org/abs/2308.08487
summary: 在目标注意力里加入相对目标的时间编码，并把注意力权重乘上行为与目标的逐元素积，显式学习语义与时间的联合相关。
aliases: [TIN]
prev: [din]
---

# TIN

TIN（Temporal Interest Network）由腾讯与上海交通大学在 2023 年提出，发表于 WWW 2024 的 Companion Proceedings。它在 [DIN](./din.md) 式目标注意力的基础上做了两处改动：给每个行为加上相对目标的时间编码，并让注意力权重去乘行为与目标的逐元素积。论文称这样能显式学到行为与目标之间的语义-时间联合相关。

## 要解决的问题

论文先测量了这种相关性。在 Amazon 数据上，用互信息度量“目标相对位置为 $p$、类别为 $c_i$ 的历史行为”与“目标类别为 $c_t$ 的点击标签”之间的相关（Amazon 只有正样本，负样本用随机物品替换目标得到）。结果有两点：与目标同类的行为相关性更高；这些同类行为的相关性随离目标变远而下降。

再看 DIN、SASRec、[BST](./bst.md) 学到的相关性。DIN 没有任何时间衰减；SASRec 和 BST 有轻微的衰减，但对许多非目标类别也学出高相关。三者与真值的 Pearson 系数在目标类 674 上分别是 0、0.8461、0.6245。论文的解释是，要学到这种相关，需要对（行为语义、目标语义、行为时间、目标时间）四元组做 4 阶交互。DIN 没有时间信息；SASRec 的位置编码与目标无关；BST 只有 3 阶显式交互。

## 结构

![TIN 的 Temporal Interest Module](./images/tin/TIN_module_2024.5.14.png)
*图：Temporal Interest Module。左侧是目标感知注意力，右侧是目标感知表示，底部是时间编码。来源：TIN 论文。*

整体仍是 Embedding 加 MLP。行为序列经过 Temporal Interest Module（TIM）得到一个定长的兴趣向量，与其他特征拼接后进入 MLP，sigmoid 输出，交叉熵训练。

$$
\mathbf{u}_{TIN}=\sum_{i\in\mathcal{H}}\alpha(\tilde{\mathbf{e}}_i,\tilde{\mathbf{v}}_t)\cdot(\tilde{\mathbf{e}}_i\odot\tilde{\mathbf{v}}_t)
$$

| 符号 | 含义 |
|---|---|
| $\tilde{\mathbf{e}}_i$ | 第 $i$ 个行为的表示，语义 Embedding $\mathbf{e}_i$ 与时间编码 $\mathbf{p}_{f(X_i)}$ 相加（图中为 Sum） |
| $\tilde{\mathbf{v}}_t$ | 目标的表示，同样由语义 Embedding 与目标的时间编码相加 |
| $\alpha(\cdot)$ | 缩放点积注意力，对该用户所有行为做 softmax：$\sigma(\langle\tilde{\mathbf{v}}_t,\tilde{\mathbf{e}}_i\rangle/\sqrt{d})$ |
| $\odot$ | 逐元素乘 |

三个组成部分：目标感知时间编码（TTE），目标感知注意力（TA），目标感知表示（TR）。TA 是行为与目标的点积，给出每个行为的权重；TR 是 $\tilde{\mathbf{e}}_i\odot\tilde{\mathbf{v}}_t$，是每个行为相对目标的二阶表示；两者相乘就是对四元组的显式 4 阶交互。常规做法是把注意力加权后的行为向量与目标拼接送入 MLP，论文引用的研究说明 MLP 难以学出点积，所以只有 3 阶。

::: details 深入：TTE-P、TTE-T 与 COE
TTE-P 把历史行为与目标按时间排成 $\{X_1,\dots,X_H,X_t\}$，第 $i$ 个行为的编码是 $H-i+1$，也就是离目标的相对位置，目标自己是 0。TTE-T 用时间间隔 $\tau_i=TS_t-TS_i$，等频分桶（论文取 10 桶），目标同样是原点。

常见的编码 COE（Chronological Order Encoding）是按从早到晚的顺序编号，与目标无关：长度 10 和 100 的序列，第一个行为的编码相同，离目标的距离却不同。Amazon 上按序列长度分段对比，TTE-P 的 GAUC 都高于 COE，序列越长差距越大：长度 [1,5) 为 0.8571 对 0.8564，[20,430] 为 0.8728 对 0.8675。时间戳编码的效果更差。
:::

::: details 深入：为什么 TA 与 TR 都要有
去掉 TA 后，TR 退化成把所有行为的语义与时间 Embedding 求和，每个行为与它的位置之间的对应关系丢失。去掉 TR 后只剩 TA，模型退回到 2 阶或 3 阶。附录还做了一个对比：在 DIN 里把 TA 与 TR 的 Embedding 空间拆开，TR 的维度从 256 降到 2，GAUC 从 0.854 掉到 0.808，而 TA 的维度降到 2 时保持在 0.853 左右。论文据此认为 TR 比 TA 的表达力强，因为对 TR 的向量求和可以还原出 TA。
:::

## 公开的数字

- **数据。** Amazon Electronics（19.2 万用户、6.3 万商品、168.9 万样本，留一法，行为 Embedding 为类目加商品 ID）和 Alibaba 的天池展示广告数据（114 万用户、8 天 2600 万条记录，行为 Embedding 为类目加品牌，多数序列补到 50）。
- **配置。** Embedding 64 维。MLP 两层：Amazon 80 和 40，Alibaba 200 和 80。Amazon 用 Adam（学习率 0.001），Alibaba 用 Adagrad（0.01）。每个实验重复 5 次。
- **离线。** GAUC（Amazon / Alibaba）：Avg Pooling 加 Concat 0.8445 / 0.6074，DIN（按开源代码）0.8590 / 0.6113，[DIEN](./dien.md) 0.8590 / 0.6108，DSIN 0.8592 / 0.6106，BST 0.8500 / 0.6096，TIN 0.8629 / 0.6144。相对最强基线，Amazon 上对 DSIN +0.43%，Alibaba 上对 DIN +0.51%。
- **消融。** 以表中 GAUC 为准，相对 TIN 的下降：去掉 TTE，Amazon 8.5e-3、Alibaba 0.9e-3；去掉 TA，6.3e-3、5.0e-3；去掉 TR，5.3e-3、1.7e-3。论文正文给的数字与表不一致。
- **编码方式。** 用 TTE-T 代替 TTE-P，Amazon 的 GAUC 多 0.0086，Alibaba 少 0.0005。论文的解释是 Amazon 评论横跨 1996 到 2014 年，Alibaba 数据只有 8 天。
- **线上。** 用于腾讯微信朋友圈广告，输入是用户 2 年的点击广告类目序列，同时用 TTE-P 与 TTE-T。骨干模型是多个特征交互专家（GwPFM、IPNN、[DCN V2](./dcn-v2.md)、FlatDNN）的组合，TIN 作为额外的一个专家，与 GwPFM、FlatDNN 共享 Embedding。2023 年 9 月到 10 月，20% 流量，两周，对照是原有基线：cost +1.65%，GMV +1.93%。
- **成本。** 论文没有给出时延、QPS 和存储数字。

## 局限与后续

- **公开数据上的验证有限。** 离线只在两个公开数据集上，序列最长 430 条（Amazon），Alibaba 为 50 条，没有验证到长序列。
- **线上基线的情况。** 论文说，线上基线已经用 GwPFM、IPNN 这类显式交互模型建模行为与目标，此前试过 DIN，没有超过基线。
- **论文与代码。** 论文区分了 DIN'（论文描述，只有注意力）与 DIN（开源代码，注意力加行为与目标的乘积），表里的 DIN 用的是后者。这与 [DIN](./din.md) 卡片里“论文与公开代码不同”的说明一致。
