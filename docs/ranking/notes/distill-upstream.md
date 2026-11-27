---
title: 蒸馏与异步上游模型的细节
module: 精排 · Scaling
note: true
verified: '2026-11'
---

# 蒸馏与异步上游模型的细节

本文是 [2.11 精排模型的 Scaling](../scaling.md) 的延伸专题。

## 要回答的问题

大模型不能直接放进请求链路时，有两种办法把它的收益传给线上的小模型：蒸馏，和把大模型的输出当作特征。各自传递什么信号，能传过去多少，表示陈旧以后损失多大，适合什么条件。

## 三种做法

| | [ExFM](../../cards/exfm.md) | [Foundation-Expert](../../cards/foundation-expert.md) | [LLaTTE](../../cards/llatte.md) |
|---|---|---|---|
| 机构 | Meta 广告 | Meta | Meta 广告 |
| 大模型与小模型的规模比 | 教师是学生的 15 到 600 倍 | 小模型用的显卡不到大模型的 12% | 上游的序列计算量是下游的 45 倍以上 |
| 传递的信号 | 教师的预估值，作为伪标签 | 大模型对每个候选输出的 1024 维向量 | 2048 维的用户向量 |
| 小模型怎样使用 | 单独的辅助头去拟合，不影响主输出头 | 作为输入特征 | 作为输入特征 |
| 效果 | 内部模型的归一化熵改善 0.11% 到 0.25% | 大模型的收益有 64% 到 100% 传到小模型 | 约 50% 传到下游 |
| 线上代价 | 无 | 大模型要在线为每个候选算向量，p50 时延 +1.2% | 多一次特征查询，p99 无可测变化 |

## ExFM：蒸馏

教师模型的预估值作为伪标签。学生模型里加一个辅助头专门拟合伪标签，主输出头仍然只拟合真实标签。这样教师的偏差不会直接进入线上的预估值。

论文在公开数据集上做了消融：

| 做法 | 相对提升 |
|---|---|
| 普通蒸馏 | +0.35% |
| 加辅助头 | +1.11% |
| 再加一个学生侧的适配层 | +1.35% |

论文还报告，越靠前的环节（召回、粗排）收益越大。教师停止更新的时间越长，收益越小，适配层补不回来。

## Foundation-Expert：把向量当特征

这篇论文认为蒸馏只能传递 10% 到 25% 的收益，静态的 Embedding 能传递 25% 到 30%。它的做法是让大模型针对每个“用户加候选”输出一个向量，记录进日志，小模型把它当作输入特征独立训练。每个小模型绑定一个大模型的版本。

传递的比例提高到 64% 到 100%。代价是大模型要在线运行。

它测了向量陈旧的影响：

| 陈旧时间 | 小模型的归一化熵变差 |
|---|---|
| 1 小时 | 0.10% |
| 6 小时 | 0.27% |
| 24 小时 | 0.55% |

## LLaTTE：异步的上游用户模型

上游模型只用用户侧的特征，不看候选，所以不需要每个请求都算。它由高价值的事件触发更新，主要是转化。输出的用户向量存起来，下游精排查表使用。

论文测得上游模型的 scaling 效率约为下游的一半。

## 适用的条件

资料里明确说的有两条。

- Google 2024 年的一篇论文建议教师的规模约为学生的两倍。
- Meta 的[博客][gem-scaling]说在广告请求里实时运行最大的模型“负担不起”。

下面是我的推断。<Badge type="warning" text="判断" />

- 候选数多、时延限制紧、流量大到足以摊薄离线算力的业务，适合走这两条路。
- 候选少并且 GPU 有余量时，让同一请求的候选共享用户侧计算更直接。美团的 [MTGR](../../cards/mtgr.md) 用这种办法把推理成本降了 12%。
- 公开的陈旧数据都是小时级的。转化标签延迟一天以上的业务，上游模型的更新周期怎样与标签周期配合，没有公开的数据。

## 存疑

- 这三篇都来自 Meta 的大流量场景，结论在小流量场景是否成立没有证据。
- Foundation-Expert 给的时延是相对值（p50 +1.2%、p99 −2.2%），没有给出绝对的时延和线上实验的流量比例。
- LLaTTE 没有公开上下游模型的参数量。

## 参考

- [External Large Foundation Model][exfm]，Meta，arXiv 2025
- [Realizing Scaling Laws in Recommender Systems: A Foundation-Expert Paradigm][fe]，Meta，arXiv 2025
- [LLaTTE][llatte]，Meta，arXiv 2026
- [Bridging the Gap: Unpacking the Hidden Challenges in Knowledge Distillation for Online Ranking Systems][google-kd]，Google，arXiv 2024
- [MTGR][mtgr]，美团，arXiv 2025
- Engineering at Meta，[Generative Ads Model (GEM): Scaling frontier ads AI][gem-scaling]，2026 年

[exfm]: https://arxiv.org/abs/2502.17494
[fe]: https://arxiv.org/abs/2508.02929
[llatte]: https://arxiv.org/abs/2601.20083
[google-kd]: https://arxiv.org/abs/2408.14678
[mtgr]: https://arxiv.org/abs/2505.18654
[gem-scaling]: https://engineering.fb.com/2026/10/13/ml-applications/generative-ads-model-gem-scaling-frontier-ads-ai/
