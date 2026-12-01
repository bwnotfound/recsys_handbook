---
title: MFU：定义、公开数字与提高的办法
module: 精排 · Scaling
note: true
verified: '2026-11'
---

# MFU：定义、公开数字与提高的办法

本文是 [2.12 精排模型的 Scaling](../scaling.md) 的延伸专题。

## 要回答的问题

MFU 怎么算。各家公开的数字是多少。它与时延、成本是什么关系。靠哪些办法提高。

## 定义

Meta 的 [Kunlun](../../cards/kunlun.md) 论文给了公式。

$$
\mathrm{MFU} = \frac{\text{模型每个样本的 FLOPs} \times \text{每秒处理的样本数}}{\text{单卡的峰值算力} \times \text{卡数}}
$$

分子是模型实际完成的计算量，分母是硬件理论上能提供的计算量。

论文给了一条经验线：MFU 低于 20% 说明瓶颈在内存访问，高于 40% 说明瓶颈在计算。它提到旧的推荐模型只有 3% 到 15%，语言模型是 40% 到 60%。

推荐模型的 MFU 低，原因在结构。Embedding 查表之后是大量的小矩阵运算和不规则的形状变换，GPU 的时间花在搬数据上。

## 公开的数字

| 模型 | MFU | 说明 |
|---|---|---|
| [RankMixer](../../cards/rankmixer.md) | 4.47% → 44.57% | 换主干并改用半精度 |
| [OneTrans](../../cards/onetrans.md) | 30.8% | 对比的 [DCN-V2](../../cards/dcn-v2.md) 加 [DIN](../../cards/din.md) 基线是 13.4% |
| Kunlun | 17% → 37% | B200 显卡 |
| RankUp | 23% | |
| TokenMixer-Large | 最高 60% | 广告主干 |
| Meta GEM（训练） | 20% 到 25% | 博客称比之前翻了一倍 |

各家的口径不同：单卡还是端到端，什么精度，多大的 batch。这些数字不能直接互相比较。

## 与时延的关系

RankMixer 的论文把时延拆成几个因子。

$$
\text{时延} = \frac{\text{参数量} \times \text{每个参数对应的 FLOPs}}{\mathrm{MFU} \times \text{硬件峰值算力}}
$$

它的模型参数增加约 70 倍，时延从 14.5 毫秒变为 14.3 毫秒。按这个式子拆开：

- 每个参数对应的 FLOPs 从 6.8 降到 1.9，约为原来的 1/3.6。
- MFU 提高约 10 倍。
- 改用半精度，硬件的峰值算力约为原来的 2 倍。

三项相乘约为 72，正好抵消参数的增长。

## 提高的办法

**算子融合与结构调整。** Kunlun 逐项去掉自己的优化，报告了 MFU 的变化。完整模型是 37.0%。

| 去掉的优化 | MFU | 其他影响 |
|---|---|---|
| 把个性化前馈网络改写成注意力形式的单个算子 | 34.0% | 吞吐 −8% |
| 分层的序列压缩（换回普通的可学习查询池化） | 30.2% | 效果变差 0.08% |
| 压缩层里基于克罗内克积的线性变换 | 34.6% | 效果变差 0.03% |
| 滑动窗口注意力 | 32.9% | 吞吐 −31%，计算量 +30% |
| 隔层跳过部分模块 | 34.5% | 吞吐 −35%，计算量 +43% |
| 按行为类型分配不同的算力 | 35.7% | 吞吐 −13% |
| 层内多个专家并行 | 35.5% | 吞吐 −4% |

各项的影响不能直接相加。

**自定义算子与低精度。** TokenMixer-Large 为每个 token 独立的前馈网络写了专门的算子，把重排、分组计算、还原合并在一个 kernel 里。这个算子占训练时间的 89%、推理时间的 98%。推理用 FP8 量化，速度是原来的 1.7 倍。

**去掉填充。** Meta 的 GEM 训练博客提到，序列长度不一时，把所有序列补到同样长度会浪费约一半的计算。他们的注意力实现支持不等长的输入。

## 实践上怎么用

资料能直接支持的一点：MFU 提高以后，同样的时延和硬件可以运行更大的模型。这部分收益不增加成本。

下面是我的推断。<Badge type="warning" text="判断" /> 在决定加参数之前，先测一下现有模型在单卡上的 MFU。如果在 20% 以下，先找出瓶颈在内存访问的算子，通常是 Embedding 之后的小矩阵运算和形状变换。把主干换成规整的、以大矩阵乘法为主的结构，可能比直接加参数更划算。

## 存疑

- Kunlun 说的旧模型 3% 到 15% 没有给出测量条件。
- RankMixer 没有说明测 MFU 时的 batch 大小。
- GEM 博客没有谈成本。

## 参考

- [Kunlun][kunlun]，Meta，arXiv 2026
- [RankMixer][rankmixer]，字节，CIKM 2025
- [OneTrans][onetrans]，字节，arXiv 2025
- [TokenMixer-Large][tml]，字节，arXiv 2026
- [RankUp][rankup]，腾讯，arXiv 2026
- Engineering at Meta，[Training GEM at LLM scale][gem-train]，2026 年

[kunlun]: https://arxiv.org/abs/2602.10016
[rankmixer]: https://arxiv.org/abs/2507.15551
[onetrans]: https://arxiv.org/abs/2510.26104
[tml]: https://arxiv.org/abs/2602.06563
[rankup]: https://arxiv.org/abs/2604.17878
[gem-train]: https://engineering.fb.com/2026/08/03/ml-applications/training-gem-at-llm-scale-meta-ads-recommendation-foundation-model/
