---
title: 每个特征独立的参数值多少
module: 精排 · 特征交叉
note: true
verified: '2026-11'
---

# 每个特征独立的参数值多少

本文是 [2.3 特征交叉](../feature-interaction.md) 的延伸专题。

## 要回答的问题

交叉层演变成 token 化的主干以后，一个反复出现的设计是让不同的特征（token）使用各自的参数。这个设计的收益有多大，代价是什么。

[RankMixer](../../cards/rankmixer.md) 一系的完整消融见 [RankMixer 一系主干的结构细节与消融](./token-mixing-details.md)，这里只汇总“参数是否共享”这一个问题。

## 为什么不共享

语言模型里所有 token 共享同一套参数，因为每个位置上出现的都是词。推荐模型的每个 token 是不同的特征组：用户画像、物品属性、统计值、序列的汇总。它们的含义和数值分布都不同。

## 公开的消融

| 来源 | 对比 | 结果 |
|---|---|---|
| Google Hiformer | 所有特征共享注意力的参数，3 层 | AUC 0.7838 |
| | 每个特征独立的参数，2 层 | AUC 0.7856 |
| 字节 RankMixer（1 亿参数） | 每个 token 独立的前馈网络改为共享 | AUC −0.31% |
| 字节 TokenMixer-Large（40 亿参数） | 同上 | AUC −0.21% |
| 字节 [OneTrans](../../cards/onetrans.md) | 非序列 token 的参数改为共享 | 用户级 AUC −0.29%，参数从 9100 万降到 2400 万 |

四处的结果一致：独立参数值 0.2 到 0.3 个百分点。 <Badge type="info" text="仅离线" />

Hiformer 的对比很直接。独立参数的 2 层模型好于共享参数的 3 层模型。论文还试了给共享参数的模型加位置编码，让它能区分不同的特征，没有帮助（0.7833）。

## 代价

- 参数量随 token 数线性增长。
- 计算量不变。每个 token 仍然只过一次前馈网络，只是用的权重不同。
- 实现上需要专门的算子才能高效，见 [MFU：定义、公开数字与提高的办法](./mfu.md)。

参数多了而计算量不变，是这个设计划算的原因。

## token 怎么分

RankMixer 的论文解释了为什么不是一个特征一个 token。特征有几百个，一个特征一个 token 时，每个 token 分到的参数和计算太少。全部特征合成一个 token 又退化成普通的 DNN，强势的特征会压制其他特征。论文的做法是按语义把特征分组，再切成 16 或 32 个 token，分了多少组没有交代。

RankMixer 和 MixFormer 公开的 token 数是 16 或 32。这个范围只对字节这一系成立，[Wukong](../../cards/wukong.md)、MTGR 的用户画像部分是一个特征一个 token，数量是几百个。各家切 token 的做法对照见 [2.12 节](../scaling.md)。

## 归一化也要分开

美团 [MTGR](../../cards/mtgr.md) 对不同语义的 token 分别做归一化。去掉以后点击率 AUC 下降 0.0025。论文说这个幅度相当于把模型从小规模升到中等规模的收益。

## 实践上怎么用

下面是我的推断。<Badge type="warning" text="判断" />

- 把主干换成 token 化的结构时，前馈网络按 token 独立是一个成本低、证据一致的选择。
- token 数从 16 开始试。
- 归一化层同样按 token 或按特征组分开。

## 存疑

- RankMixer 的消融没有说明数据规模和场景。
- Pinterest 的论文说 RankMixer 在他们的特征上没有增益，收益依赖特征和数据量。

## 参考

- [Hiformer][hiformer]，Google，arXiv 2023
- [RankMixer][rankmixer]，字节，CIKM 2025
- [TokenMixer-Large][tml]，字节，arXiv 2026
- [OneTrans][onetrans]，字节，arXiv 2025
- [MTGR][mtgr]，美团，arXiv 2025

[hiformer]: https://arxiv.org/abs/2311.05884
[rankmixer]: https://arxiv.org/abs/2507.15551
[tml]: https://arxiv.org/abs/2602.06563
[onetrans]: https://arxiv.org/abs/2510.26104
[mtgr]: https://arxiv.org/abs/2505.18654
