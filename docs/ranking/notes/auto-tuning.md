---
title: 自动调参与结构搜索
module: 精排 · 实践
note: true
verified: '2026-11'
---

# 自动调参与结构搜索

本文是 [2.12 精排迭代方法论与常见的坑](../playbook.md) 的延伸专题。

## 要回答的问题

自动调参的方法在工业推荐模型上用得怎么样。推荐模型训练一次很贵，各家怎样降低搜索的成本。特征和结构的自动搜索有没有线上证据。

融合权重的搜参见[多目标融合：公式、搜参与离线评估](./fusion-details.md)，Embedding 维度的搜索见[高基数 ID 的 Embedding 维度怎么定](./embedding-dimension.md)。

## 搜索方法本身

| 方法 | 做法 | 工业推荐模型上的公开证据 |
|---|---|---|
| 随机搜索、准随机搜索 | 在搜索空间里均匀取点 | Google 的调参手册推荐在探索阶段使用 |
| 贝叶斯优化 | 用已有的试验结果拟合一个代理模型，决定下一个试验点 | Google 的 Vizier、Meta 的 Ax 是内部通用的服务 |
| 逐轮淘汰 | 所有配置先训练一小段，淘汰差的，剩下的继续 | Google 在广告系统上用过，见下 |
| Hyperband、ASHA、PBT | 逐轮淘汰的几种变体 | 没有找到 |

Google 的调参手册有两条经验。<Badge type="tip" text="共识" /> 并行的试验很多时，自适应的搜索算法很难赢过预算翻倍的准随机搜索。最好的点落在搜索空间的边界上，说明搜索空间设窄了。

## 怎样降低搜索的成本

推荐模型的主要问题不是选哪种搜索算法，而是每一次试验都很贵。公开的做法是让大部分试验便宜地结束。

**训练一小段就淘汰。** Google 2025 年的论文针对在线单遍训练的模型。每一轮淘汰掉一半的配置，在工业的广告系统上省约一半的算力，选出来的配置与完整搜索几乎没有差别。

论文还试了更激进的办法：用训练早期的指标曲线外推最终的指标。在 Criteo 的公开数据上，只用不到 16% 的数据就能选出接近最优的配置。这一步没有在工业系统上部署。<Badge type="info" text="仅离线" />

**用缩小的模型和数据预测全量的结果。** Meta 的 Predictable Scaling 用六种缩小的方式做代理实验：数据降采样、哈希表缩小、Embedding 变窄、特征裁剪、模型整体缩小、深度减小。再从代理实验的结果外推全量的指标。两个排序模型上，搜索的算力分别降低 88% 和 79%。

它也报告了失败的情况。只缩小 Embedding 时，代理实验里的排名与全量的排名几乎无关。多种缩小方式叠加会更差。论文没有说明这套方法是否已经上线。<Badge type="info" text="仅离线" />

**多个模型共用一套超参数。** Meta 的另一篇论文面向几百个模型的维护。它用贝叶斯优化为一批模型共同搜索一套超参数，做成模板，只有在各模型之间差别大的超参数才留给模型自己调。累计线上提升 1.52%，离线迭代的工作量减少 92%。约 4.4% 的模型在模板上不收敛，被排除在统计之外。

## 特征和结构的自动搜索

| 方法 | 目标 | 证据 |
|---|---|---|
| Google 广告的结构搜索 | 在成本约束下搜结构 | 线上，每步训练耗时降 16%，效果持平 |
| AutoFIS（华为） | 自动选择哪些特征交叉值得保留 | 线上 10 天，CTR +20.3%。同一篇论文里 A/A 的波动达到 8% |
| NASRec（Meta） | 搜索整体结构 | 仅离线，Criteo 上对数损失 0.4399 对 0.4413 |
| OptFS | 自动选择特征 | 仅离线，Criteo 上 AUC 提升 0.0004 到 0.0011，论文自己说不显著 |

有线上证据并且可信的，是以省成本为目标的搜索。以提升效果为目标的搜索，多数只有离线结果，增益在 0.001 AUC 的量级，与随机种子带来的波动相当。

AutoFIS 的线上数字很大，但同一实验里两组相同配置之间的波动就有 8%，这个数字不宜直接引用。

一篇综述也承认，基于强化学习的搜索样本效率低，难以接入大规模的系统。

## 实践上怎么用

资料明确支持的：先让试验便宜，再谈搜索算法；小规模实验只能信排名。

下面是我的推断，针对数据量中等的业务。<Badge type="warning" text="判断" />

- 搜超参数时用缩小的设置：负样本降采样到 10% 到 50%，数据窗口缩短。看的是各配置之间的排名，不看指标的绝对值。
- 缩小时不要只缩 Embedding。Meta 的结果显示这样做排名不可靠。
- 先用重复的随机种子测出指标的波动范围。两个配置的差距小于这个范围时，不据此淘汰。
- 超参数不多时，准随机搜索加逐轮淘汰就够了。
- 结构的自动搜索不值得投入。公开的收益来自省成本，中等规模的业务成本压力没有那么大。

## 存疑

- Google 的 Vizier 和 Meta 的 Ax 只有介绍性的资料，没有在推荐模型上省多少、好多少的数字。
- Meta 2026 年 11 月的一篇相关论文我只读到摘要。
- AutoCross 的线上数字没有核实。

## 参考

- [Efficient Hyperparameter Search for Non-Stationary Model Training][google-hpo]，Google，arXiv 2025
- [Predictable Scaling][ps]，Meta，arXiv 2026
- [Template-Driven Machine Learning Standardization for Large Model Fleets][template]，Meta，arXiv 2026
- [On the Factory Floor][factory]，Google，arXiv 2022
- [Open Source Vizier][vizier]，Google，arXiv 2022
- [Constrained Bayesian Optimization with Noisy Experiments][ax]，Meta，arXiv 2017
- [AutoFIS][autofis]，华为，KDD 2020
- [NASRec][nasrec]，Meta，arXiv 2022
- [Optimizing Feature Set for Click-Through Rate Prediction][optfs]，WWW 2023
- Google，[Deep Learning Tuning Playbook][playbook]，2023 年

[google-hpo]: https://arxiv.org/abs/2512.01258
[ps]: https://arxiv.org/abs/2610.23453
[template]: https://arxiv.org/abs/2603.24963
[factory]: https://arxiv.org/abs/2209.05310
[vizier]: https://arxiv.org/abs/2207.13676
[ax]: https://arxiv.org/abs/1706.07094
[autofis]: https://arxiv.org/abs/2003.11235
[nasrec]: https://arxiv.org/abs/2207.07187
[optfs]: https://arxiv.org/abs/2301.10909
[playbook]: https://github.com/google-research/tuning_playbook
