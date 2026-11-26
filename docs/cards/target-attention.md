---
title: target attention
card: true
kind: block
group: 通用结构
summary: 用候选物品作查询，给用户的每条历史行为打权重，再加权汇总。
aliases: [target attention]
---

# target attention

target attention 是行为序列建模里最常用的结构：拿候选物品去“查询”用户的历史行为，与候选相关的行为得到大的权重，再按权重把行为向量加起来。它是 cross attention 的一个特例，查询的一方只有候选这一个元素。

## 计算

$$
\mathbf{v}_u(t)=\sum_{i=1}^{L} w_i(t)\,\mathbf{e}_i,\qquad w_i(t)=a(\mathbf{e}_i,\mathbf{e}_t)
$$

| 符号 | 含义 |
|---|---|
| $\mathbf{e}_i$ | 第 $i$ 条历史行为的向量 |
| $\mathbf{e}_t$ | 候选物品 $t$ 的向量 |
| $a(\cdot)$ | 打分函数 |
| $L$ | 序列长度 |

打分函数有两种常见的写法。[DIN](./din.md) 用一个小的前馈网络，输入是两个向量和它们的交互项。Transformer 一类的结构用缩放点积：两个向量各自经过线性投影，再做内积。

## 为什么有用

平均池化得到的用户向量与候选无关，同一个用户面对任何候选都是同一个向量。target attention 让用户向量随候选变化：面对一副泳镜，买过泳衣的那条行为权重大；面对一本书，读书相关的行为权重大。

## 代价

权重依赖候选，候选到请求时才确定，这一步无法提前算好。一次请求有 $B$ 个候选、序列长度 $L$，在线要算 $B \times L$ 次打分。序列从一百条加到一万条，开销增加一百倍。长序列的各种方案都在绕开这个开销，见 [2.5 节](../ranking/long-sequence.md)。

## 与 self-attention 的区别

self-attention 是序列内部每条行为与其他行为之间互相打权重，计算量是 $L^2$，结果与候选无关。target attention 只算候选对各条行为的权重，计算量是 $L$，结果依赖候选。两者常常叠在一起用：先用 self-attention 让行为之间交换信息，再用 target attention 按候选读出。短序列上 self-attention 是否有用，见[自注意力在短序列上有没有用](../ranking/notes/self-attention-short.md)。
