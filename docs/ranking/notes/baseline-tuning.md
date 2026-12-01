---
title: 精排基线怎样调
module: 精排 · 实践
note: true
verified: '2026-11'
---

# 精排基线怎样调

本文是 [2.13 精排迭代方法论与常见的坑](../playbook.md) 的延伸专题。

## 要回答的问题

精排模型的超参数里哪些最敏感。稀疏参数和稠密参数的优化器、学习率怎么配。batch 加大以后怎么调。训练几轮。持续训练的模型换超参时要注意什么。

## 稀疏参数和稠密参数分开配

Embedding 表的每一行只在对应的 ID 出现时更新，稠密网络每一步都更新。两者的更新频率差几个数量级，用同一套优化器设置很难都合适。分开配置是工业界的常态。

| 来源 | 稀疏参数 | 稠密参数 |
|---|---|---|
| Google [Wide&Deep](../../cards/wide-deep.md) | 线性部分用 [FTRL](../../cards/ftrl.md) 加 L1 | AdaGrad |
| Google 搜索广告 | AdaGrad | AdaGrad |
| Pinterest 转化模型 | Adam，学习率是稠密部分的 50 倍 | Adam，学习率 0.00015 |

Google 搜索广告的论文解释了为什么用 AdaGrad。模型是在线单遍训练的，没有“总步数”这个概念，余弦、指数这类按步数设计的学习率衰减用不上。AdaGrad 累加梯度的平方，学习率自动衰减，效果好于这些固定的衰减方案。前提是调好累加器的初始值。

Pinterest 的结果最具体。把 Embedding 表的学习率设为其余部分的 50 倍，训练一万步后的损失更低，累计 AUC 提升 0.10%，已上线。他们还按 ID 出现的频率调整每一行的学习率，按频率的对数缩放比线性缩放好 0.13%。

## 哪些超参数敏感

公开基准研究的结论是正则的权重和 dropout 影响大。它的经验设置：学习率从 0.001 起，验证指标不再改善时降到十分之一；batch 从一万起，更大的 batch 更快，效果也更好。

Google 的《深度学习调参手册》按试验次数给了 Adam 的调参顺序。<Badge type="tip" text="共识" />

- 不到 10 次试验：只调学习率。
- 10 到 25 次：加上 $\beta_1$。
- 25 次以上：再加上 $\epsilon$。

手册还提醒两点：batch 变了，大部分超参数要重调；短训练里找到的好配置，不保证在长训练下仍然好。

## 加大 batch

batch 加大可以缩短训练时间。图像和语言模型里有成熟的规则，例如学习率随 batch 线性放大。这些规则在点击率模型上不成立。

CowClip 的论文分析了原因：ID 的出现频率极不均匀。batch 加大以后，高频 ID 在一个 batch 里出现很多次，低频 ID 仍然只出现一次，两者的梯度被放大的程度不同。它的做法是：

- Embedding 的学习率不随 batch 放大。
- 稠密部分的学习率按 batch 倍数的平方根放大。
- L2 正则的系数按 batch 的倍数放大。
- 对每个 ID 的梯度单独裁剪，阈值与它在这个 batch 里出现的次数成正比。

在 Criteo 上，batch 从 1000 加到 12.8 万，AUC 从 80.86 变为 80.90，训练时间从 768 分钟缩短到 9 分钟。<Badge type="info" text="仅离线" />

Meta 的一篇论文把 batch 从 6.4 万加到 25.6 万，说调好优化器和超参数以后效果持平，没有给出调整的规则。

## 训练几轮

推荐模型通常只训练一轮。训练到第二轮的开头，测试指标会突然下降，这被称为“一轮过拟合”。

阿里的论文系统地研究了这个现象。<Badge type="info" text="仅离线" />

- 逻辑回归没有这个现象，Embedding 加 MLP 的模型有。
- 改 Embedding 维度、层数、激活函数、batch、权重衰减、dropout，都压不住。
- Adam 和 RMSprop 比 SGD 更容易出现。
- 把学习率降到极小可以压住，但效果变差。
- 去掉稀疏的 ID 特征可以消除，但效果更差。

结论是最好的结果仍然来自只训练一轮。作者的解释是第二轮开头 MLP 迅速拟合了已经见过的样本。

想训练多轮要专门处理。快手的 MEDA 在每一轮开始时重置 Embedding 层，MLP 继续训练。线上 9 天，收入提升 4.6%，达到同样效果所需的训练数据从约一个月减少到约两周。

Pinterest 用 110 天的数据训练两轮，在两轮的交界处损失上升 0.13%。按频率调整学习率可以缓解一部分。

## 持续训练的模型

每天增量训练的模型，换超参数时是接着旧模型训练，还是从头训练，公开资料很少。我没有找到专门研究这个问题的工作。能找到的是增量训练本身的两条经验。

- **LinkedIn**：只做增量训练明显变差，一个场景的 AUC 下降 4.4%。需要周期性地用较长的数据窗口从头训练。他们的经验值是 15 次增量配一次从头训练。
- **Taboola**：教师模型每天用最近 14 天的数据从头训练，学生模型每 4 小时在新样本上增量更新。只做增量，千次展示收入下降 0.3%；增量加上向教师蒸馏，提升 0.61%。

Google 的论文从另一个角度提醒：接着旧模型训练，可能把新模型固定在旧模型的解附近。

学习率与数据新鲜度的关系、优化器的状态要不要保留，推荐模型上没有可核实的公开结论。

## 实践上怎么用

资料明确支持的：稀疏和稠密参数分开配置；默认只训练一轮；batch 变了要重调。

下面是我的推断，针对数据量中等的业务。<Badge type="warning" text="判断" />

- 调基线时先单独扫 Embedding 学习率相对稠密部分的倍数。这是公开资料里收益最明确的一个旋钮。
- 接下来是正则和 dropout，再是 batch。
- 数据量不够时不要靠多训练几轮来补。要训练多轮，先解决 Embedding 的过拟合。
- 比较两组超参数时，两边都从头训练，用同样的数据窗口。接着旧模型训练的那一组带着旧配置的痕迹。

## 存疑

- Google 搜索广告的论文没有给出学习率、batch 的具体数值。
- Google 2013 年广告点击预估论文里按坐标设学习率的数字，我没能读到原文。
- Pinterest 的线上结果只写了已上线，没有给线上指标的数值。

## 参考

- [Wide & Deep Learning for Recommender Systems][wd]，Google，2016
- [On the Factory Floor][factory]，Google，arXiv 2022
- [The Evolution of Embedding Table Optimization and Multi-Epoch Training in Pinterest Ads Conversion][pinterest]，arXiv 2025
- [Open Benchmarking for Click-Through Rate Prediction][bars]，华为，CIKM 2021
- [CowClip][cowclip]，字节，AAAI 2023
- [Software-Hardware Co-design for Fast and Scalable Training of Deep Learning Recommendation Models][meta-zion]，Meta，arXiv 2021
- [Towards Understanding the Overfitting Phenomenon of Deep Click-Through Rate Prediction Models][one-epoch]，阿里，CIKM 2022
- [Multi-Epoch Learning for Deep Click-Through Rate Prediction Models][meda]，快手，arXiv 2023
- [Incremental Learning for Personalized Recommender Systems][linkedin]，LinkedIn，arXiv 2021
- [An Incremental Learning framework for Large-scale CTR Prediction][taboola]，Taboola，RecSys 2022
- Google，[Deep Learning Tuning Playbook][playbook]，2023 年

[wd]: https://arxiv.org/abs/1606.07792
[factory]: https://arxiv.org/abs/2209.05310
[pinterest]: https://arxiv.org/abs/2505.05605
[bars]: https://arxiv.org/abs/2009.05794
[cowclip]: https://arxiv.org/abs/2204.06240
[meta-zion]: https://arxiv.org/abs/2104.05158
[one-epoch]: https://arxiv.org/abs/2209.06053
[meda]: https://arxiv.org/abs/2305.19531
[linkedin]: https://arxiv.org/abs/2108.13299
[taboola]: https://arxiv.org/abs/2209.00458
[playbook]: https://github.com/google-research/tuning_playbook
