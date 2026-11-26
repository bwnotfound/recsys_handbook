---
title: 目标注意力的具体形式
module: 精排 · 行为序列
note: true
verified: '2026-11'
---

# 目标注意力的具体形式

本文是 [2.4 行为序列建模](../sequence-basics.md) 的延伸专题。

## 要回答的问题

[DIN](../../cards/din.md) 的注意力具体怎么算。要不要做 softmax 归一化。它相对平均池化的收益来自哪里。

## 论文与代码不一致

DIN 的论文说不对注意力权重做 softmax 归一化，理由是权重之和的大小本身有意义。论文的例子：一个用户的历史里 90% 是衣服、10% 是电子产品，面对一件 T 恤时，权重之和应当比面对一部手机时大。

作者公开的代码与此不同。代码里的打分是

$$
s_i = \frac{\mathrm{MLP}\big([\,q,\;k_i,\;q-k_i,\;q\odot k_i\,]\big)}{\sqrt{H}}, \qquad a = \mathrm{softmax}(s), \qquad v = \sum_i a_i\,k_i
$$

| 符号 | 含义 |
|---|---|
| $q$ | 候选物品的向量 |
| $k_i$ | 第 $i$ 条行为的向量 |
| $q-k_i$、$q\odot k_i$ | 两者的差和逐元素乘积 |
| MLP | 三层，隐层 80 和 40 |
| $H$ | 向量的维度 |
| $v$ | 输出的用户兴趣向量 |

代码里做了 softmax。引用“DIN 不做 softmax”时要说明这是论文的说法。

我没有找到直接比较“做与不做 softmax”“MLP 打分与点积打分”的工业消融。

## 收益来自哪里

腾讯 [TIN](../../cards/tin.md) 的论文把 DIN 拆开，逐步加上各个部分。

| 配置 | Amazon | Alibaba |
|---|---|---|
| 平均池化，与候选拼接 | 0.8445 | 0.6074 |
| 平均池化以后与候选逐元素相乘 | 0.8523 | 0.6106 |
| 只有注意力（论文里的 DIN） | 0.8536 | |
| 注意力，池化以后再与候选相乘（公开代码的 DIN） | 0.8590 | 0.6113 |

从第一行到第二行，没有用注意力，只是让候选与池化后的向量相乘，Amazon 上就提升了 0.0078。这超过了全部提升的一半。

论文的解释是：把两个向量拼接起来再过 MLP，很难学出乘法。候选与行为之间显式的乘积是主要的收益来源，注意力的加权是其次的。 <Badge type="info" text="仅离线" />

## 序列长度

短序列范围内的公开数字不多。

- Pinterest 的 [TransAct](../../cards/transact.md)：越长越好，增速越来越慢。数值只在图里。
- LinkedIn：25、50、100 三档，略有增益。因为时延选了 50。

## 顺序模型

DIN 的论文试过用 LSTM 按时间顺序处理行为，没有提升。作者的解释是用户的历史里同时有多个兴趣交织，行为之间并不是一条连贯的序列。

## 实践上怎么用

资料明确支持的：候选与行为之间要有显式的交叉项（乘积、差）。

下面是我的推断。<Badge type="warning" text="判断" />

- 检查自己的序列模块时，先确认候选与行为的乘积有没有显式地给到后面的网络。这一项比注意力的具体形式重要。
- 是否做 softmax 没有可靠的公开结论，需要自己实验。
- 序列长度先取 50 到 100，再按时延调整。

## 存疑

- 没有“MLP 打分对比点积打分”的直接工业消融。
- TransAct 的长度曲线只有图。

## 参考

- [Deep Interest Network for Click-Through Rate Prediction][din]，阿里，KDD 2018
- [DIN 的公开代码][din-code]
- [Temporal Interest Network for User Response Prediction][tin]，腾讯，WWW 2024
- [TransAct][transact]，Pinterest，KDD 2023
- [LiRank][lirank]，LinkedIn，KDD 2024

[din]: https://arxiv.org/abs/1706.06978
[din-code]: https://github.com/zhougr1993/DeepInterestNetwork/blob/master/din/model.py
[tin]: https://arxiv.org/abs/2308.08487
[transact]: https://arxiv.org/abs/2306.00248
[lirank]: https://arxiv.org/abs/2402.06859
