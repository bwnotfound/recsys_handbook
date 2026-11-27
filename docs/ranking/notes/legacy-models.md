---
title: FM、Wide 侧、GBDT+LR 是否还在使用
module: 精排 · 特征交叉
note: true
verified: '2026-11'
---

# FM、Wide 侧、GBDT+LR 是否还在使用

本文是 [2.3 特征交叉](../feature-interaction.md) 的延伸专题。

## 要回答的问题

较早的交叉模型现在在工业里是否仍然在线上使用，原因是什么。只收有线上证据的。

## FM 类：仍在使用

腾讯广告 2024 年的论文写明，一种 [FFM](../../cards/fm.md) 的变体从 2018 年上线，至今仍在生产环境里。

FFM 给每个特征针对每个其他的域各学一套 Embedding，参数量很大。腾讯的变体把域分组：用户和上下文的域分成不到 50 组，每个特征只针对每个组学一套 Embedding，再给域与域的组合配权重。

朋友圈的点击率模型由三个部分组成：这个 FFM 变体、内积网络（IPNN）、普通的 DNN，各自使用独立的 Embedding 表。这同时是[多套 Embedding](../../cards/multi-embedding.md) 的做法，单套换成多套以后 GMV +3.9%。

FM 类模型在这里的角色是多个交叉模块中的一个，与 DNN 并存。

Yahoo 的 FwFM 是另一个变体，给每对域一个权重，用 FFM 4% 的参数达到相近的效果。它现在是否在线上，我没有核实到。

## Wide 侧：部分保留

LinkedIn 的广告点击率模型有三个塔，其中一个是线性的 Wide 塔，只输入广告 ID、广告主 ID 等稀疏特征，每小时增量训练。

近几年的新工作多数用多套 Embedding、交叉网络或者记忆模块代替 Wide 侧。我没有找到 2024 年以后专门对 Wide 侧做消融的线上实验。

## GBDT+LR：没有找到仍在使用的证据

Facebook 2014 年的论文报告，GBDT 加逻辑回归比单独使用任何一种都好 3% 以上。前 500 棵树贡献了大部分的提升。

我没有找到 2023 年以后仍把它作为主模型的可靠公开资料。它现在主要是历史背景。树模型本身仍有公开的使用。Walmart 2023 年的广告论文选择位置去偏的方法时，要求能兼容 GBDT 一类的模型，见 [5.3 节](../../evaluation/bias.md)。

## 小结

| 模型 | 现状 | 角色 |
|---|---|---|
| FM、FFM 的变体 | 腾讯广告在用 | 多个交叉模块之一 |
| Wide 侧 | LinkedIn 广告在用 | 快速更新的 ID 记忆 |
| [GBDT+LR](../../cards/gbdt-lr.md) | 没有找到主模型的证据 | 历史背景 |

## 实践上怎么用

下面是我的推断。<Badge type="warning" text="判断" /> 老模型留在线上的原因有共同点：它们提供的是显式的、便宜的记忆，并且更新快。域与域之间的权重、针对具体 ID 的线性项，参数少、容易解释。深度模型之外加一个这样的部分成本很低。

## 存疑

- FwFM 是否仍在线上。
- 腾讯的论文没有单独报告 FFM 变体的消融。

## 参考

- [Ads Recommendation in a Collapsed and Entangled World][tencent]，腾讯，KDD 2024
- [Field-weighted Factorization Machines for Click-Through Rate Prediction in Display Advertising][fwfm]，Yahoo，WWW 2018
- [Practical Lessons from Predicting Clicks on Ads at Facebook][fb]，ADKDD 2014
- LinkedIn Engineering，[Challenges and practical lessons from building a deep-learning-based ads CTR prediction model][linkedin]，2022 年

[tencent]: https://arxiv.org/abs/2403.00793
[fwfm]: https://arxiv.org/abs/1806.03514
[fb]: https://dl.acm.org/doi/10.1145/2648584.2648589
[linkedin]: https://www.linkedin.com/blog/engineering/machine-learning/challenges-and-practical-lessons-from-building-a-deep-learning-b
