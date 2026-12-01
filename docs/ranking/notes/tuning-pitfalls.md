---
title: 调参与比较中的陷阱
module: 精排 · 实践
note: true
verified: '2026-11'
---

# 调参与比较中的陷阱

本文是 [2.13 精排迭代方法论与常见的坑](../playbook.md) 的延伸专题。

## 要回答的问题

比较两个模型或两组超参数时，哪些因素会让结论不可靠。离线指标的波动有多大。同样的数据训练两次，结果为什么不一样。

公开基准上调参与结构的影响对比，见[显式交叉结构比调好的 MLP 强多少](./explicit-vs-mlp.md)。

## 调参预算不对等

新方法调了几十上百次，基线只用默认配置。这是论文里“新方法更好”最常见的来源。

- Google 的 Rendle 等人重新调了矩阵分解，在一个公开数据集上超过了多篇论文提出的新方法。
- 同一位作者的另一篇论文发现，调好的点积好于用 MLP 学习的相似度函数。
- 2019 年的一篇论文尝试复现多篇顶会的神经网络推荐方法，多数复现不出来，能复现的也大多不如调好的简单基线。
- 公开基准研究里，一个模型沿用原论文的超参数时 AUC 是 75.55，重新调参以后是 79.65。

这些都是学术界公开数据集上的研究，但问题在工业里同样存在：新结构往往由提出它的人精心调过，线上的基线可能很久没有重调。

## 噪声有多大

判断一个差距是否有意义，先要知道指标自己的波动范围。

| 来源 | 判断显著的门槛 | 怎样得到 |
|---|---|---|
| Google 广告 | 0.1% | |
| Google 的调参研究 | 0.1% | 8 个随机种子的波动 |
| Meta Predictable Scaling | 重复训练基线的指标标准差 | |
| 公开基准研究 | 0.001 AUC | 没有报告种子的方差 |

Google 和 Meta 的做法相同：把同一个配置重复训练几次，用结果的波动作为噪声的下限。小于这个下限的差距不作为结论。

## 同样的数据，两次训练结果不同

Google 广告的论文报告了一个不常被讨论的现象：用同样的数据、同样的配置训练两个模型，它们对同一条样本的预估值，相对差异可以达到 20%。

两个模型的整体指标几乎相同，差别在单条样本上。原因包括随机初始化、分布式训练里样本到达的顺序、ReLU 一类不光滑的激活函数。

这对线上有实际影响。模型重训一次，哪些物品被展示就会变，后续的训练数据也跟着变。

论文试过的办法：

| 办法 | 相对预估差异 |
|---|---|
| 不处理 | 17% 到 20% |
| 固定初始化、加正则、加 dropout | 无效，或者损失效果 |
| 3 个模型集成 | 12% |
| 集成加上让成员彼此不同的蒸馏 | 10% |
| 换成光滑的激活函数（SmeLU） | 单个模型低于 10%，效果还提升 0.1% |

## 短实验的结论不能外推

Google 的调参手册提醒，短训练里找到的好配置不保证在长训练下仍然好。推荐模型上对应的问题是：用几天数据选出的配置，在几十天的数据上可能不是最好的。

Meta 的 Predictable Scaling 给了一个具体的失败例子：只缩小 Embedding 做代理实验时，各配置的排名与全量训练的排名几乎无关。见[自动调参与结构搜索](./auto-tuning.md)。

## 实践上怎么用

资料明确支持的：比较时两边的调参预算要对等；先测噪声的下限。

下面是我的推断。<Badge type="warning" text="判断" />

- 每隔一段时间重调一次线上基线的超参数。数据分布和特征一直在变，几年前的配置很可能已经不是最好的。
- 评估一个新结构之前，把基线按同样的次数调一遍。
- 用三到五个随机种子重复训练当前的基线，记下离线指标的标准差。以后所有的离线结论都与它比较。数据量中等时，这个波动通常比大数据量时更大。
- 关心模型重训前后预估值的一致性时，可以监控同一批样本上两个版本预估值的相对差异。

## 存疑

- 公开基准研究认为 0.001 AUC 对工业有意义，但没有报告随机种子的方差，这个门槛缺少依据。
- 预估差异 20% 这个数字来自 Google 的广告模型，其他规模的模型上是多少没有公开数据。

## 参考

- [On the Difficulty of Evaluating Baselines: A Study on Recommender Systems][rendle1]，Google，arXiv 2019
- [Neural Collaborative Filtering vs. Matrix Factorization Revisited][rendle2]，Google，RecSys 2020
- [Are We Really Making Much Progress?][dacrema]，RecSys 2019
- [Open Benchmarking for Click-Through Rate Prediction][bars]，华为，CIKM 2021
- [On the Factory Floor][factory]，Google，arXiv 2022
- [Anti-Distillation: Improving reproducibility of deep networks][antidistill]，Google，arXiv 2020
- [Real World Large Scale Recommendation Systems Reproducibility and Smooth Activations][smelu]，Google，arXiv 2022
- [Efficient Hyperparameter Search for Non-Stationary Model Training][google-hpo]，Google，arXiv 2025
- [Predictable Scaling][ps]，Meta，arXiv 2026

[rendle1]: https://arxiv.org/abs/1905.01395
[rendle2]: https://arxiv.org/abs/2005.09683
[dacrema]: https://arxiv.org/abs/1907.06902
[bars]: https://arxiv.org/abs/2009.05794
[factory]: https://arxiv.org/abs/2209.05310
[antidistill]: https://arxiv.org/abs/2010.09923
[smelu]: https://arxiv.org/abs/2202.06499
[google-hpo]: https://arxiv.org/abs/2512.01258
[ps]: https://arxiv.org/abs/2610.23453
