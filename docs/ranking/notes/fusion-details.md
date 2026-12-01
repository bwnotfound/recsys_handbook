---
title: 多目标融合：公式、搜参与离线评估
module: 精排 · 多任务
note: true
verified: '2026-11'
---

# 多目标融合：公式、搜参与离线评估

本文是 [2.7 多目标融合](../fusion.md) 的延伸专题。

## 要回答的问题

融合公式有哪些常见的形式。参数怎么搜。各种搜法的收益差多少。离线能不能评估融合参数。

## 公式的形式

| 形式 | 写法 | 使用的公司 |
|---|---|---|
| 加权和 | $\sum_k w_k\,p_k$ | Meta、Twitter |
| 加权乘积 | $\prod_k p_k^{\,w_k}$ | YouTube、腾讯 |
| 带偏移的乘积 | $\prod_k (1 + p_k)^{\,w_k}$ | 快手论文里的人工基线 |
| 对数和 | $\sum_k w_k \log(p_k + \beta_k)$ | 腾讯的强化学习融合 |

$p_k$ 是第 $k$ 个目标的预估值，$w_k$ 是权重，$\beta_k$ 是偏移量。对数和与加权乘积是等价的，取对数以后乘积变成求和。

广告的形式不同。Shopee 的 OneRank 论文给了一个例子：

$$
s = a\cdot p_{\text{ctr}}\cdot p_{\text{cvr}}\cdot \text{price} + b\cdot p_{\text{ctr}}\cdot \text{eCPM} + c\cdot \text{relevance}
$$

第一项是成交金额的期望，第二项是广告收入的期望，第三项是相关性。$a$、$b$、$c$ 在线上调，论文没有说怎么调。

广告的主项是预估值与价格的乘积，有明确的业务含义，预估值必须是校准过的概率。其余的项作为体验的补充。

## 参数怎么搜

| 办法 | 公开的做法 |
|---|---|
| 网格 | 每组参数做一次 A/B |
| 贝叶斯优化 | Meta 用 40 到 50 次线上观测调 10 到 20 个参数。问题写成最大化一个目标，同时满足几个约束，不把多个指标折算成一个数 |
| 交叉熵方法（CEM） | 快手，用 5% 的流量在线搜索 |
| 进化策略，按用户给权重 | 腾讯 |
| 强化学习，按用户给权重 | 腾讯 |

腾讯的论文在同一个业务上比较了几种办法，以贝叶斯优化为基准，线上一个月。

| 办法 | 使用时长 |
|---|---|
| 贝叶斯优化，全体用户一组权重 | 基准 |
| 进化策略，按用户给权重 | +0.376% |
| 强化学习，按用户给权重 | +2.216% |

进化策略同样是按用户给权重，只比全局权重多 0.4%。大部分收益来自强化学习优化的是长期回报，不是来自“个性化”本身。

## 用模型替代公式

快手的两篇论文用模型直接输出融合分。[Pantheon](../../cards/pantheon.md) 在四个场景的观看时长提升 0.26% 到 1.77%。EMER 在主场景的停留时长提升 1.39%。

## 离线评估

可靠的办法不多，有条件时可以用来缩小搜索的范围。Google 和 Pinterest 2025 年以后给出了离线估计与线上结果的相关系数，见 [2.7 节](../fusion.md)。下面是较早的几条。

- **Meta**：离线的模拟器有偏，要与线上的观测合并使用。
- **快手 Pantheon**：论文自己说明，离线搜到的参数只在单一指标上最优，不一定反映线上的表现，仍然要人工调整。
- **快手 EMER**：用融合分与各个目标预估值的排序一致程度作离线指标。
- **腾讯**：用一种保守的离线策略评估方法给不同的强化学习算法排序，排序与线上一致。这验证的是算法之间的比较，不是参数的选择。

## 实践上怎么用

资料明确支持的：有明确业务含义的主项用预估值相乘，体验类的项加在后面。广告的主项是出价乘以预估值，电商的主项是成交金额的期望。

下面是我的推断。<Badge type="warning" text="判断" />

- 融合参数不能用离线 AUC 选，要靠线上实验。
- 以完单为目标的物品 Feed，主项是点击率乘以转化率，是否再乘金额取决于业务看单量还是成交额。先固定主项，只调体验项的权重。可调的参数少，用网格或贝叶斯优化在小流量上搜就够了。
- 参数多到十个以上时再考虑自动搜索。

## 存疑

- Pantheon 自述的平均提升与表格里各项的均值不一致。
- OneRank 的三个系数怎么调，论文没有说明。

## 参考

- [Bayesian Optimization for Policy Search via Online-Offline Experimentation][bo]，Meta，JMLR 2019
- [Multi-Task Fusion via Reinforcement Learning for Long-Term User Satisfaction in Recommender Systems][batchrl]，腾讯，KDD 2022
- [Pantheon][pantheon]，快手，arXiv 2025
- [An End-to-End Multi-objective Ensemble Ranking Framework for Video Recommendation][emer]，快手，arXiv 2025
- [OneRank][onerank]，Shopee，arXiv 2026

[bo]: https://arxiv.org/abs/1904.01049
[batchrl]: https://arxiv.org/abs/2208.04560
[pantheon]: https://arxiv.org/abs/2505.13894
[emer]: https://arxiv.org/abs/2508.05093
[onerank]: https://arxiv.org/abs/2606.16838
