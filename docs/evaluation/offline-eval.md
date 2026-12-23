---
title: 离线评估与线上线下不一致
module: 评估 · 离线评估
verified: '2026-11'
milestones:
  - year: 2010
    name: 回放评估
    org: Yahoo
    venue: WSDM 2011
    link: https://arxiv.org/abs/1003.5956
    summary: 在随机推荐产生的日志上，只保留新策略的选择与日志一致的记录，用来估计新策略的效果。
    adoption: mainstream
    key: true
  - year: 2017
    name: 封面图个性化的离线评估
    org: Netflix
    venue: 技术博客
    link: https://netflixtechblog.com/artwork-personalization-c589f074ad76
    summary: 留一小部分流量做随机探索并记录概率，用这些数据做回放评估，再进入线上实验。
    adoption: deployed
  - year: 2018
    name: 离线 A/B 测试
    org: Criteo
    venue: WSDM 2018
    link: https://arxiv.org/abs/1801.07030
    summary: 用 39 次线上实验检验反事实估计的准确性。修正后的估计与线上结果只有中等程度的相关。
    adoption: deployed
    key: true
  - year: 2019
    name: 150 个成功的机器学习模型
    org: Booking.com
    venue: KDD 2019
    link: https://doi.org/10.1145/3292500.3330744
    summary: 总结了大量经过线上实验的模型，指出离线表现的提升不一定带来业务价值。
    adoption: mainstream
  - year: 2020
    name: Airbnb 搜索排序的经验
    org: Airbnb
    venue: arXiv
    link: https://arxiv.org/abs/2002.05515
    summary: 记录了离线指标持平而线上订单下降的例子，原因是离线只重排了日志里已有的结果。
    adoption: deployed
  - year: 2025
    name: 交错实验与在线反事实评估
    org: Airbnb
    venue: KDD 2025
    link: https://arxiv.org/abs/2508.00751
    summary: 在离线评估和 A/B 实验之间加了一层，比 A/B 快几十倍，与 A/B 的方向一致率约八成。
    adoption: deployed
    key: true
  - year: 2026
    name: Predictable Scaling
    org: Meta
    venue: arXiv
    link: https://arxiv.org/abs/2610.23453
    summary: 用缩小规模的实验预测全量训练的离线指标，节省大部分试验的算力。
    adoption: emerging
---

# 离线评估与线上线下不一致

::: tip 本章要点
- 离线指标回答的是模型有没有把数据学好，回答不了业务指标会不会涨。它可以用来淘汰明显不行的方案，不能用来证明一个方案有效。
- 公开资料里没有稳定的“离线涨多少对应线上涨多少”的换算关系。少数量化过的研究显示，离线估计与线上结果只有中等程度的相关。
- 在离线评估和 A/B 实验之间，有回放评估、交错实验这些中间手段。它们比 A/B 快，可信度介于两者之间。
:::

## 评估手段的阶梯

| 手段 | 成本 | 缺什么信息 |
|---|---|---|
| 离线指标（AUC 等） | 最低 | 评估数据是旧模型选出来的；看不到下游环节的影响 |
| 反事实评估、回放 | 低 | 需要带随机性的日志；方差大 |
| 交错实验、在线反事实评估 | 中 | 只适合排序的比较；衡量不了长期效果 |
| A/B 实验 | 高 | 周期长，流量有限 |

指标的定义见 [2.1 节](../ranking/basics.md)。“离线涨了线上没涨”的常见工程原因见 [2.14 节](../ranking/playbook.md)。这一章讲评估方法本身。

## 时间线

<Timeline />

## 离线指标与线上结果的关系

公开的量化证据很少，下面是能找到的全部。

| 来源 | 发现 |
|---|---|
| Criteo，39 次线上实验 | 常用的截断逆倾向估计与线上结果的相关系数是 −0.15，漏报率 0.64。论文改进后的估计相关系数 0.49，漏报率 0.16 |
| Airbnb，2020 | 离线排序指标相差 0.7% 的两个模型，线上订单就有显著差异。另一次实验离线指标持平，线上订单下降 0.67% |
| Airbnb，2025 | 交错实验与 A/B 的方向一致率 82%，相关系数 0.6 |
| Meta，2026 | 34 次模型迭代，离线指标平均改善 0.66%，线上累计提升 0.36% |

Criteo 的[论文][criteo]最有说服力，因为它拿 39 次真实的线上实验做对照。作者写到，他们通常关心的是 1% 左右的提升，而估计方法的偏差和方差使它很难分辨这个量级的差别。

Airbnb 2020 年的[论文][airbnb20]解释了一种不一致的来源。离线评估只是把日志里已有的结果重新排序，看不到新模型从全部候选里会选出什么。

各家用离线指标作为进入线上实验的门槛。Pinterest 的广告转化模型以离线 AUC 累计提升 0.10% 为门槛。这些门槛是各自业务上的经验值，不能互相套用。

::: details 延伸：一篇常被误读的论文
Booking.com 的[论文][booking]常被概括成“离线指标与业务指标不相关”。按我能核实到的内容，论文的说法是离线表现只是一种健康检查，离线表现的提升不保证业务价值的提升，并给了四类原因：模型带来的价值已经饱和，能被影响的用户群体已经饱和，对代理指标优化过度，以及预测过于准确反而让用户不适。

我没有读到论文全文，不确定它是否给出了相关系数，所以这里不写“实测不相关”。
:::

## 反事实评估

反事实评估要回答：如果当时用的是新模型，结果会怎样。

**回放。** Yahoo 的[论文][yahoo]提出的办法是拿一部分流量做完全随机的推荐，得到无偏的日志。评估新策略时，只保留新策略的选择与日志恰好一致的记录。它的问题是数据利用率低，候选越多，能匹配上的记录越少。

**[逆倾向加权](../cards/importance-weighting.md)。** 日志不是完全随机的，但记录了每个物品被展示的概率，就可以用概率的倒数加权来纠正偏差。它的问题是方差大，概率很小的记录权重会非常大，实际使用时都要截断。

Netflix 在封面图个性化上用了这套做法：留一小部分流量走随机探索，在服务时准确记录展示的概率，用逆倾向加权作为主要的离线指标。

随机流量有成本，用户看到的是随机的结果。这个成本有多大，我没有找到公开的数字。

## 中间层

Airbnb 2025 年的[论文][airbnb25]在离线和 A/B 之间加了两种手段。

**交错实验。** 把两个模型的排序结果交叉合并成一个列表展示给同一个用户，看用户更多地选择了哪个模型的结果。它比 A/B 快约 50 倍。Airbnb 已经在一百多次实验里使用。

**在线反事实评估。** 线上同时运行新旧两个模型，只展示旧模型的结果，但记录新模型会给出什么，再结合用户的实际行为来估计。与 A/B 的相关系数是 0.65。

这篇论文针对的是转化目标，对转化稀疏、实验周期长的业务有直接的参考价值。

## 2026 年的方向

Meta 的 [Predictable Scaling][ps] 用缩小规模的实验预测全量训练的离线指标，节省 79% 到 88% 的算力。它预测的是离线指标，论文把扩展到线上指标列为以后的工作。

还有一些工作尝试用 LLM 模拟用户，在仿真环境里预先评估。这类方法的可信度目前依赖单一平台的数据，作者自己也列出了对提示词敏感等局限。

## 与精排的关系

离线指标是精排迭代的准入门槛，线上的日志又是由当前的精排模型产生的。评估数据的偏差来自被评估的对象本身。

精排的预估分在下游被拍卖、预算、出价等环节使用，这些环节的影响离线看不到。Pinterest 的论文说，离线 AUC 与线上效果不一定对应，因为它与一个有很多可调参数的广告投放系统耦合在一起。

## 对以完单为目标的物品 Feed 的参考

Airbnb 的两篇论文与这个场景最接近：目标是订单，转化稀疏，实验周期长。它记录的“离线持平、线上订单下降”和后来加的交错实验，都可以直接参考。

转化稀疏，各种反事实估计方法的方差更大。Criteo 的研究来自样本量大得多的广告业务，结论仍然不乐观。

线上实验要同时看点击、下单、完单和取消。离线指标通常只对应其中一个。<Badge type="warning" text="判断" />

延迟的转化标签会让离线评估集不完整。评估集要么等标签成熟，要么用与训练时相同的方法修正，见 [2.9 节](../ranking/delayed-feedback.md)。

## 小结

| 问题 | 结论 |
|---|---|
| 离线指标能做什么 | 淘汰明显不行的方案 |
| 离线与线上的换算 | 没有公开的稳定关系，各家用经验门槛 |
| 反事实评估准不准 | 修正后与线上中等相关，难以分辨 1% 量级的差别 |
| 更快的线上手段 | 交错实验，与 A/B 方向一致率约八成 |

**自测**

1. 离线评估只重排日志里已有的结果，会漏掉什么？
2. 逆倾向加权的主要问题是什么？
3. 交错实验比 A/B 快在哪里，局限是什么？

::: details 参考答案
1. 看不到新模型从全部候选里会选出哪些原来没有展示过的物品。
2. 方差大。展示概率很小的记录权重非常大，必须截断，截断又带来偏差。
3. 同一个用户同时看到两个模型的结果，直接比较，需要的流量少得多。它只适合比较排序，衡量不了长期效果。
:::

## 参考

论文：

- [Unbiased Offline Evaluation of Contextual-bandit-based News Article Recommendation Algorithms][yahoo]，Yahoo，WSDM 2011
- [Offline A/B testing for Recommender Systems][criteo]，Criteo，WSDM 2018
- [150 Successful Machine Learning Models: 6 Lessons Learned at Booking.com][booking]，KDD 2019
- [Improving Deep Learning for Airbnb Search][airbnb20]，arXiv 2020
- [Harnessing the Power of Interleaving and Counterfactual Evaluation for Airbnb Search Ranking][airbnb25]，KDD 2025
- [Predictable Scaling][ps]，Meta，arXiv 2026

文章：

- Netflix Tech Blog，[Artwork Personalization at Netflix][netflix]，2017 年。

[yahoo]: https://arxiv.org/abs/1003.5956
[criteo]: https://arxiv.org/abs/1801.07030
[booking]: https://doi.org/10.1145/3292500.3330744
[airbnb20]: https://arxiv.org/abs/2002.05515
[airbnb25]: https://arxiv.org/abs/2508.00751
[ps]: https://arxiv.org/abs/2610.23453
[netflix]: https://netflixtechblog.com/artwork-personalization-c589f074ad76
