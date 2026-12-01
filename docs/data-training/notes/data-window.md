---
title: 训练数据用多久
module: 数据与训练 · 训练范式
note: true
verified: '2026-12'
---

# 训练数据用多久

本文是 [3.5 从批式到流式](../online-learning.md) 的延伸专题。

## 要回答的问题

训练一个精排模型用多长时间的数据。历史加长的收益到哪里为止。旧的数据要不要留，留多少。

## 公开的取值

| 来源 | 窗口 |
|---|---|
| Meta 广告的基线模型 | 点击模型 30 天，转化模型 40 天 |
| YouTube Music 首页 | 最近 4 周，持续训练 |
| 外卖平台 Wolt | 最近 30 天，其中前 28 天训练 |
| 抖音广告的转化率模型（[LONGER](../../cards/longer.md) 的实验） | 130 天，52 亿条样本 |
| Airbnb 的 JourneyFormer | 一年的预订序列 |

多数落在一到几个月。转化类的任务用得更长。

## 历史加长的收益在哪里饱和

直接回答这个问题的公开数字，我只找到 Meta 广告 2026 年的 [Memento][memento]。论文把“保留最近 N 天”这种直接加长窗口的办法作为基线，它的收益在点击模型上到约 70 天饱和，在转化模型上到约 180 天饱和。

饱和不代表更早的数据没有信息。Memento 换了一种用法：把用户更早的历史当作一个可以检索的库，每次请求从里面取出与当前候选相关的部分。这样用满 365 天以上的历史，离线的归一化熵比直接加长窗口再好 0.25% 到 0.30%，线上点击率提升 1%，转化率提升 1.2%。

两个任务的饱和点不同，转化模型的是点击模型的两倍多。转化稀疏，同样的时间里积累的正样本少，需要更长的历史。<Badge type="warning" text="判断" />

## 数据不必全留

Google 搜索广告的[工程经验论文][factory]走的是另一个方向。论文说更大的数据集回报递减，往回追溯得越久，数据与将来要预测的问题越不相关，所以不值得把数据全部留下。他们用两种采样合起来（平衡正负样本，按损失大小采样），把每个时间段的数据减到原来的四分之一以下，精度没有明显损失，训练成本下降 75%。

这个模型的训练方式是按时间顺序把样本过一遍，总量在一千亿条以上。

## 数据量与效果的曲线要看清口径

Meta 2022 年的一篇[论文][ardalani]常被引用来说明“数据越多越好”。它的曲线是把数据集随机抽成不同大小的子集得到的，不是把时间窗口拉长。随机多抽一倍的样本，和把窗口往前多延伸一个月，是两件事，前者不涉及数据变旧的问题。这条曲线不能用来回答窗口该取多长。

## 给近期的样本加权

窗口定下来以后，一个常见的想法是让越近的样本权重越大。YouTube Music 的线上实验里这样做没有显著的效果，见 [3.7 节](../data-quality.md)。

## 线上跑了很久的模型为什么难替换

从业者把这个现象叫“老汤”：一个新模型离线结构更好，上线以后却打不过已经跑了很久的旧模型。<Badge type="danger" text="经验" /> 常说的原因有两个。

- 积累。旧模型靠流式训练吃了很长时间的数据，新模型只回溯了一两个月，ID 的 Embedding 没有学到位。
- 数据是旧模型选出来的。训练样本和评估样本都来自旧模型的排序结果，新模型在这份数据上天然吃亏。

通行的对策是热启动：新模型继承旧模型的参数，至少继承稀疏的 Embedding。它只能解决第一个原因。

一份实验记录给了量级。在一个训练窗口只有 8 天的点位上，从零训练的模型比热启动的低 0.040（曝光到转化的 AUC），热启动的模型与线上持平。只继承 Embedding、其余重新初始化，仍然低 0.010。<Badge type="danger" text="个案" />

公开资料里也有反对的意见。Google 搜索广告的那篇工程经验论文认为热启动不一定可取，它会把新模型锚定在一个可能不好的解附近。论文还提到，实验里看到的收益在模型重训并上线以后可能消失。

## 实践上怎么用

资料明确支持的：

- 直接加长窗口的收益会饱和，转化目标的饱和点比点击目标晚。
- 旧数据可以大幅采样而不明显损失精度。
- 用得上更长历史的办法是检索，不是把全部历史都喂进去。这与 [2.5 节](../../ranking/long-sequence.md)长序列的结论一致。

下面是我的推断。<Badge type="warning" text="判断" />

- 窗口长度当作超参来调，从一个月起步，按任务分别试。
- 以完单为目标的模型，窗口可以比点击模型长一倍以上，同时对较早的数据做负样本采样来控制成本。
- 模型加大以后需要的数据也更多。[2.12 节](../../ranking/scaling.md)提到过，字节的模型从 5 亿参数加到 20 亿，需要 60 天的样本才能收敛。

## 存疑

- Memento 的基线为什么取 30 天和 40 天，论文没有说明，只提到加长窗口受计算成本限制。
- 一个新模型要回放多少历史数据才能追上线上的模型，我没有找到公开的数字。实践里更常见的做法是继承而不是回放，见上文。

## 参考

- [Understanding Scaling Laws for Recommendation Models][ardalani]，Meta，arXiv 2022
- [On the Factory Floor][factory]：ML Engineering for Industrial-Scale Ads Recommendation Models，Google，RecSys 2022 研讨会
- [Memento][memento]：Personalized RAG-Style Long-Retention Data Scaling for Meta Ads Recommendation，arXiv 2026
- [Breaking the Loop][ytmusic]，YouTube Music，RecSys 2026
- [Balancing Trial and Reorder][wolt]，Wolt，arXiv 2026
- [JourneyFormer][journeyformer]，Airbnb，KDD 2026

[ardalani]: https://arxiv.org/abs/2208.08489
[factory]: https://arxiv.org/abs/2209.05310
[memento]: https://arxiv.org/abs/2605.24051
[ytmusic]: https://arxiv.org/abs/2607.23749
[wolt]: https://arxiv.org/abs/2609.16407
[journeyformer]: https://arxiv.org/abs/2606.19108
