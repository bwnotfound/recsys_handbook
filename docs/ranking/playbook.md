---
title: 精排迭代方法论与常见的坑
module: 精排 · 实践
depth: deep
verified: '2026-11'
---

# 精排迭代方法论与常见的坑

::: tip 本章要点
- 这一章把前面各章里公开资料提到的实践问题汇总到一起，按一次迭代的流程排列：离线评估、对比方式、上线成本、线上实验、上线之后。
- 最常见的问题是离线指标提升而线上没有收益。公开资料给出的原因集中在几类：评估样本与线上分布不一致、特征穿越、整体指标掩盖了分组差异、对比时没有控制变量。
- 本章的内容全部来自公开论文和文章，没有一线经验作依据。每一条都给了出处，适合当作检查清单，不适合当作结论。
:::

## 离线涨了，线上没涨

这是精排迭代里最常遇到的情况。公开资料里提到的原因有以下几类。

### 评估样本与线上分布不一致

模型在线上要给上游送来的全部候选打分，离线评估用的却是曝光过的样本，而曝光样本是旧模型选出来的。

Meta 的一篇[论文][ukdsl]测量过这个差距：同一个粗排阶段的模型，在曝光样本上的校准比是 1.01，在全部候选上是 1.27。LinkedIn 的[工程博客][linkedin]记录了另一个表现：他们第一版深度模型上线后预估值比旧模型高约 40%，用旧模型流量训练的校准器纠正不了。

负采样会加重这个问题。LinkedIn 的 [Feed 排序论文][feedsr]提到，负采样会抬高离线 AUC，并削弱离线与线上指标的一致性。

### 特征穿越

特征里混入了样本发生时刻之后的信息，离线效果虚高，线上拿不到这些信息。

容易出问题的位置有两处。一处是行为序列，离线拼接样本时序列没有截止在请求时刻之前。YouTube 的论文专门说明了只使用标签之前的行为。另一处是统计特征，回溯计算时窗口包含了未来的数据。

### 整体指标掩盖了分组差异

整体 AUC 或整体校准比没有问题，不代表各个分组都没有问题。

Meta 的 [MARCO](../cards/marco.md) 是校准方面的例子，整体校准接近完美，按点击类型分开后偏差很大。字节的 [RankMixer](../cards/rankmixer.md) 是收益分布方面的例子，低活跃用户的活跃天数提升 1.74%，高活跃用户只有 0.14%。

评估时至少按用户活跃度、场景或点位、新老物品分别看指标。<Badge type="warning" text="判断" />

### 离线指标本身与业务目标的关系弱

Pinterest 的[广告转化模型论文][dhen]直接写到，离线 AUC 的提升不一定对应线上收益。多目标融合的参数更是如此，它没有直接的离线指标，离线的估计只能用来缩小范围，见 [2.7 节](./fusion.md)。

### 先量出离线指标自己的波动

离线涨了多少才算涨，取决于指标本身的波动有多大。这个波动很少有人公开。

一份亿级样本的实验记录里，同一份配置只换随机种子，转化 AUC 的极差是 0.0004 到 0.0015，点击 AUC 的极差是 0.005 到 0.007。同一份数据重训两次，两个模型的点击预估之间的相关系数只有约 0.92。换一段训练和评估的日期，有的结论会翻转，例如加宽 Embedding 的收益从 +0.0054 变成 +0.0003。<Badge type="danger" text="个案" />

评估的分组也会改变结论。同一份记录里，把 7 天合并起来按用户算 GAUC，随时间变化的用户特征的收益被放大了约 4 倍；改成按用户加日期分组，或者按请求分组，才与线上的排序范围一致。短时间内的重复请求也会抬高全样本的 AUC。<Badge type="danger" text="个案" />

这些数值只属于那一个业务。可以借鉴的是做法：先用几个随机种子量出波动，准入的门槛定在波动之上，并且要求多天方向一致。见[一个完单类 Feed 的实践记录](../scenarios/notes/practice-notes.md)。

## 对比要控制变量

### 控制计算量

新结构往往同时增加了参数和计算量。不控制计算量，就分不清收益来自结构还是来自模型变大。

YouTube 的[多任务论文][youtube-mtl]做过这样的对比。把旧结构加大到与 [MMoE](../cards/mmoe.md) 相同的计算量，满意度指标也提升了 1.89%，MMoE 是 3.07%。Google 搜索广告的[论文][factory]则是按成本比较：低秩的 [DCN-V2](../cards/dcn-v2.md) 提升 0.18%，训练成本增加 3%；把 MLP 加宽一倍提升 0.13%，训练成本增加 36%。

### 基线要调好

DCN-V2 的作者在论文里承认，充分调优的 DNN 是很难超过的基线。Airbnb 的[经验总结][airbnb]里，最后上线的是两个隐层的 DNN 加十倍的数据，之前尝试的复杂结构没有成功。

::: info 延伸专题
优化器和学习率怎么配、batch 加大后怎么调、训练几轮，见[精排基线怎样调](./notes/baseline-tuning.md)。怎样降低搜参的成本、结构搜索有没有用，见[自动调参与结构搜索](./notes/auto-tuning.md)。噪声、调参预算和结果不可复现的问题，见[调参与比较中的陷阱](./notes/tuning-pitfalls.md)。
:::

### 别人的结果不一定能复现

VK 在 2026 年复现小红书的一个时长预估模型，发现在自己的数据上不如均方误差的基线。蚂蚁的 DCMT 论文里复现的 [ESCM²](../cards/escm2.md) 线上效果为负。不同业务的数据分布和基线水平不同，论文里的收益是一个参考，不是保证。

## 上线成本

离线有收益的结构，可能因为计算成本无法上线。从业者的公开文章里有 DCN-V2 因计算量翻倍而没有上线的记录。

几个公开的成本数字可以作为参照。

| 来源 | 改动 | 代价 |
|---|---|---|
| LinkedIn [LiRank](../cards/lirank.md) | 引入 Transformer 序列模块 | p90 时延增加 52%，最终把序列长度定在 50 |
| Pinterest [TransAct](../cards/transact.md) | 同类结构 | CPU 上 712 毫秒，GPU 上 8 毫秒 |
| 阿里 [DIEN](../cards/dien.md) | 用 GRU 处理 1000 条行为 | 500 QPS 下 200 毫秒 |
| Meta 梯度平衡方法 | 对共享参数做梯度平衡 | 训练吞吐下降七到八成 |

还有一点容易忽略。参数量、计算量与线上时延不总是同向变化。淘宝闪购的[实践文章][shangou]举过例子，一个计算量更小的方案上线后响应时间反而增加。结构改动要以线上实测为准。

## 线上实验

**转化目标的实验周期长。** 美团的 [AITM](../cards/aitm.md) 论文提到，他们的业务标签完整回收需要四周。归因窗越长，实验结论出得越晚，见 [2.9 节](./delayed-feedback.md)。

**新模型的校准器要用新模型自己的流量训练。** LinkedIn 的做法是逐步放量，只用新模型的流量拟合校准器。

**模型更新的频率要对齐。** 对照组每天更新、实验组几天没更新，比较的就不是模型本身。Facebook 2014 年的论文报告，从每周更新改成每天更新，损失类指标改善约 1%。Twitter 的论文说模型更新延迟五分钟就有明显损失。

**看分组的结果。** 理由同上一节。

## 训练中的几个细节

公开资料里提到的一些具体问题，遇到类似现象时可以对照。

- MMoE 的门控可能退化成只选一个专家。YouTube 在门控上加 10% 的 dropout 后解决。
- Transformer 结构的归一化位置有影响。LinkedIn 的论文说，不使用前置归一化时 AUC 直接掉到 0.5。
- 多场景合并训练时，有的批次里没有小场景的样本，小场景专属的参数没有梯度，却仍被权重衰减缩小。美团的做法是跳过这些参数的衰减。
- 对负样本降采样以后，预估值要用公式还原，见 [2.11 节](./calibration.md)。
- 序列模型需要频繁更新。Pinterest 的 TransAct 每周从头重训两次。

## 一次迭代的检查清单

把上面的内容整理成一份清单，按顺序过一遍。

1. **假设是否明确。** 这次改动预期改善哪个指标，在哪类用户或场景上改善。
2. **基线是否调好。** 现有模型的学习率、正则、特征是否已经充分调优。
3. **是否控制了计算量。** 对照组加大到相同的计算量后，差距还剩多少。
4. **是否排查了穿越。** 序列和统计特征的时间边界是否正确。
5. **离线指标是否分组看过。** 按活跃度、场景、新老物品拆开，收益集中在哪里。
6. **校准是否检查过。** 整体和分组的校准比，尤其是广告场景。
7. **上线成本是否实测过。** 线上的时延和吞吐，不只看参数量和计算量。
8. **实验设计是否公平。** 两组的更新频率、校准器的训练数据、实验时长是否足以覆盖转化的归因窗。
9. **结论是否分组核对过。** 线上收益集中在哪些用户和场景，与离线看到的是否一致。

## 小结

| 阶段 | 常见问题 | 对策 |
|---|---|---|
| 离线评估 | 评估样本与线上分布不一致、特征穿越 | 检查时间边界；分组看指标 |
| 对比 | 没有控制计算量，基线没调好 | 按相同计算量或相同成本比较 |
| 上线 | 计算成本超出预算 | 线上实测时延和吞吐 |
| 线上实验 | 周期不够、更新频率不对齐 | 覆盖归因窗；对齐两组的更新方式 |

**自测**

1. 为什么在曝光样本上评估会高估模型在线上的表现？
2. 比较两个结构时为什么要控制计算量？
3. 转化目标的线上实验比点击目标多出什么困难？

::: details 参考答案
1. 曝光样本是旧模型选出来的，新模型在线上要给全部候选打分，两者分布不同。Meta 测得同一模型在两者上的校准比分别是 1.01 和 1.27。
2. 新结构通常同时增加了计算量。把旧结构加大到相同的计算量也会有提升，不控制就无法区分收益的来源。
3. 转化有延迟，标签回收要等归因窗结束，实验周期更长。
:::

## 参考

论文：

- [Practical Lessons from Predicting Clicks on Ads at Facebook][fb]，ADKDD 2014
- [Deep Neural Networks for YouTube Recommendations][ytdnn]，RecSys 2016
- [Applying Deep Learning To Airbnb Search][airbnb]，arXiv 2018
- [Recommending What Video to Watch Next][youtube-mtl]，RecSys 2019
- [On the Factory Floor][factory]：ML Engineering for Industrial-Scale Ads Recommendation Models，Google，2022
- [UKDSL][ukdsl]，Meta，arXiv 2025
- [DHEN 在广告转化预估中的实践][dhen]，Pinterest，WWW 2025
- [RankMixer][rankmixer]，CIKM 2025
- [Feed SR][feedsr]：An Industrial-Scale Sequential Recommender for LinkedIn Feed Ranking，CIKM 2026
- [MARCO][marco]，Meta，arXiv 2026

文章：

- LinkedIn Engineering，[Challenges and practical lessons from building a deep-learning-based ads CTR prediction model][linkedin]，2022 年。
- 阿里技术，[淘宝闪购-爆品团精排 Scaling Up 迭代实践][shangou]，2026 年。

[fb]: https://dl.acm.org/doi/10.1145/2648584.2648589
[ytdnn]: https://research.google/pubs/deep-neural-networks-for-youtube-recommendations/
[airbnb]: https://arxiv.org/abs/1810.09591
[youtube-mtl]: https://dl.acm.org/doi/10.1145/3298689.3346997
[factory]: https://arxiv.org/abs/2209.05310
[ukdsl]: https://arxiv.org/abs/2502.06834
[dhen]: https://arxiv.org/abs/2504.08169
[rankmixer]: https://arxiv.org/abs/2507.15551
[feedsr]: https://arxiv.org/abs/2602.12354
[marco]: https://arxiv.org/abs/2608.10562
[linkedin]: https://www.linkedin.com/blog/engineering/machine-learning/challenges-and-practical-lessons-from-building-a-deep-learning-b
[shangou]: https://news.qq.com/rain/a/20260716A02VWW00
