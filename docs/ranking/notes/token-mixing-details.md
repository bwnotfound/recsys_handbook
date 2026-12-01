---
title: RankMixer 一系主干的结构细节与消融
module: 精排 · Scaling
note: true
verified: '2026-11'
---

# RankMixer 一系主干的结构细节与消融

本文是 [2.12 精排模型的 Scaling](../scaling.md) 的延伸专题。

## 要回答的问题

[RankMixer](../../cards/rankmixer.md) 把特征切成 token、用无参数的混合交换信息、每个 token 用独立的前馈网络。这三件事各自贡献多少，具体怎么做。后续的 TokenMixer-Large 和 RankUp 改了哪些地方，为什么改。

## 结构

**切 token。** 特征先按语义分组，组内的 Embedding 拼接成一个长向量 $e_{\text{input}}$，再等宽切成 $T$ 段，每段经过一个线性投影得到一个 token。

$$
x_i = \mathrm{Proj}\big(e_{\text{input}}[\,d(i-1) : d\,i\,]\big), \qquad i = 1,\dots,T
$$

$d$ 是每段的宽度，$x_i$ 是第 $i$ 个 token，维度记作 $D$。

**混合。** 每个 token 再等分成 $H$ 份。新的第 $h$ 个 token 由所有旧 token 的第 $h$ 份拼接而成。这一步只是重新排列，没有参数。混合之后加残差和层归一化。

**每个 token 独立的前馈网络。** 第 $t$ 个 token 用自己的一套权重 $W_1^t$、$W_2^t$。

$$
v_t = W_2^t \cdot \mathrm{GELU}\big(W_1^t\, s_t\big)
$$

$s_t$ 是混合后的第 $t$ 个 token。

论文公开的两档配置：

| 规模 | token 维度 $D$ | token 数 $T$ | 层数 |
|---|---|---|---|
| 1 亿参数 | 768 | 16 | 2 |
| 10 亿参数 | 1536 | 32 | 2 |

两档都取 $H = T$。论文没有单独比较 16 个和 32 个 token，只说加深、加宽、加 token 数三个方向的效果接近。

## 各部件的贡献

RankMixer 论文在 1 亿参数的版本上做了消融，数字是 AUC 的变化。 <Badge type="info" text="仅离线" />

| 改动 | AUC 变化 |
|---|---|
| 去掉混合 | −0.50% |
| 前馈网络改为所有 token 共享 | −0.31% |
| 去掉残差 | −0.07% |
| 去掉层归一化 | −0.05% |

token 之间交换信息的方式也有对比。

| 方式 | AUC 变化 | 代价 |
|---|---|---|
| 无参数混合 | 基准 | |
| 全部拼接后过一个 MLP | −0.18% | |
| 所有 token 共享参数 | −0.25% | |
| Self-Attention | −0.03% | 参数 +16%，计算量 +71.8% |

Self-Attention 的效果与无参数混合几乎相同，计算量多出七成。这是 RankMixer 不用注意力的依据。

论文还在相近的参数规模上比较了其他主干，数字是相对 870 万参数的 MLP 基线的 AUC 提升。

| 模型 | 参数量 | 每个 batch 的计算量 | 完播 AUC 提升 |
|---|---|---|---|
| MLP 加大到 1 亿 | 9500 万 | 185 G | +0.15% |
| [DCN-V2](../../cards/dcn-v2.md) | 2200 万 | 170 G | +0.13% |
| DHEN | 2200 万 | 158 G | +0.18% |
| [Wukong](../../cards/wukong.md) | 1.22 亿 | 442 G | +0.29% |
| HiFormer | 1.16 亿 | 326 G | +0.48% |
| RankMixer | 1.07 亿 | 233 G | +0.64% |
| RankMixer | 11 亿 | 2.1 T | +0.95% |

MLP 直接加大到 1 亿参数只提升 0.15%，同样规模的 RankMixer 提升 0.64%。参数要放在合适的结构里才有用。

## TokenMixer-Large 改了什么

RankMixer 加深以后训练出现问题。TokenMixer-Large 的改动如下。

- **残差对齐。** 混合改变了 token 的排列，残差相加的两边语义对不上。新结构在混合和前馈网络之后把 token 切回原来的形状，再与输入相加。
- **归一化和激活函数。** 归一化换成 RMSNorm，前馈网络换成每个 token 各有一套参数的 SwiGLU。
- **删掉零碎的算子。** 原模型里保留的 DCN、LHUC 等模块被删除。论文给了依据：DCN 的增益在 1.5 亿参数时是 0.09%，5 亿时是 0.04%，7 亿时是 0。
- **MoE。** 从稠密训练、稀疏推理改为训练和推理都稀疏。

论文在 40 亿参数的模型上做了消融。

| 改动 | AUC 变化 |
|---|---|
| 去掉混合与还原 | −0.27% |
| 前馈网络改为所有 token 共享的 SwiGLU | −0.21% |
| 去掉残差 | −0.15% |
| 前馈网络改回 RankMixer 的形式 | −0.10% |
| 稀疏 MoE 不按 token 区分 | −0.10% |

## RankUp 的诊断

腾讯的 RankUp 用“有效秩”分析这类结构，也就是表示实际占用了多少个方向。论文的发现是有效秩在各层之间来回波动：混合让秩上升，但上升有上限；每个 token 独立的前馈网络让秩下降。按语义分组切 token 时，有的 token 有效秩不到 20。

它的改动和各自的离线收益。三列是论文里的三个转化目标，数字是 AUC 的提升，单位是 %。

| 改动 | Order | Book | Add Service |
|---|---|---|---|
| 特征随机排列后再切分 | +0.06 | +0.06 | +0.08 |
| 再加全局 token 和[多套 Embedding](../../cards/multi-embedding.md) | +0.21 | +0.18 | +0.13 |
| 全部改动 | +0.41 | +0.23 | +0.25 |

线上 20% 流量 14 天，视频号、公众号、朋友圈的 GMV 分别提升 3.41%、4.81%、2.12%。它的数据规模是每天约 2000 万条样本，主干只有 2 层。

## 实践上怎么用

- 切分方式的影响不大，各家的结论也不一致。RankUp 把特征随机排列后再切，三个任务的 AUC 提升 0.06 到 0.08 个百分点。淘宝闪购比较了三种切法：拼接后过网络再切的效果最差，补零后直接等分与按语义分组基本持平，差别在万分位。字节的 [OneTrans](../../cards/onetrans.md) 结论相反，拼接后过网络再切比人工分组好 0.1% 到 0.3%。几种做法的并排对照见 [2.12 节](../scaling.md)。
- token 的数量和宽度有影响。淘宝闪购的记录里，16 个 320 维的 token 比 32 个 160 维的 AUC 高 0.14%。
- 混合之后的残差要对齐。淘宝闪购的代码里曾经漏掉了混合之后的残差和归一化，补回去以后 AUC 反而下降 0.2%。文章的解释是混合重排了各个位置的内容，直接与原位置相加会稀释混合得到的信息。这与上面 TokenMixer-Large 先把 token 切回原来的形状再相加是同一个问题。
- 模型加大以后，原来有用的小模块可能不再有用，DCN 是一个例子。<Badge type="warning" text="判断" />

## 存疑

- TokenMixer-Large 的数字取自论文第一版的正文，没有对照第二版。
- RankMixer 没有公开前馈网络的放大倍数。
- 各篇论文的消融是在各自的数据和规模上做的，数字之间不能直接比较。

## 参考

- [RankMixer: Scaling Up Ranking Models in Industrial Recommenders][rankmixer]，字节，CIKM 2025
- [TokenMixer-Large][tml]，字节，arXiv 2026
- [RankUp][rankup]，腾讯，arXiv 2026
- 阿里技术，[淘宝闪购-爆品团精排 Scaling Up 迭代实践][shangou]，2026 年

[rankmixer]: https://arxiv.org/abs/2507.15551
[tml]: https://arxiv.org/abs/2602.06563
[rankup]: https://arxiv.org/abs/2604.17878
[shangou]: https://news.qq.com/rain/a/20260716A02VWW00
