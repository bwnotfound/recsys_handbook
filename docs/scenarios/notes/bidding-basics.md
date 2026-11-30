---
title: 自动出价的最小必要知识
module: 场景 · 广告
note: true
verified: '2026-11'
---

# 自动出价的最小必要知识

本文是 [7.7 广告](../ads.md) 的延伸专题。出价不是本书的方向，这里只写三件事：带约束时出价为什么是“价值乘以一个系数”，这个系数有哪几种求法，生成式出价有哪些线上证据。物品推荐里也有带约束的分配，对应的例子在 [5.4 节](../../evaluation/causal-uplift.md)。

## 要回答的问题

广告主只给了预算和目标成本，没有给每次流量的出价。平台怎样替它出价？

## 出价是价值乘以一个系数

先看只有预算约束的情形。广告主想在预算 $B$ 以内拿到尽量多的价值。

$$
\max\ \sum_i v_i x_i \qquad \text{约束}\quad \sum_i c_i x_i \le B
$$

| 符号 | 含义 |
|---|---|
| $v_i$ | 第 $i$ 次流量的价值，例如预估的转化数或成交额 |
| $c_i$ | 赢得它要付的钱 |
| $x_i$ | 买还是不买 |

最优的做法是按 $v_i/c_i$ 从高到低买，直到预算用完。也就是存在一个门槛 $\lambda$，只买 $v_i/c_i\ge\lambda$ 的流量。按次高价扣费时，赢得一次流量要付多少由对手决定。出价 $b_i=v_i/\lambda$ 就恰好买到这些流量：要付的钱不超过出价时赢，否则输。

所以出价等于价值乘以一个系数 $1/\lambda$。预估模型给出 $v_i$。系数对所有流量相同，由预算的松紧决定：预算越紧，门槛越高，系数越小。

例如三批流量各 100 次，价值按转化数算。

| 流量 | 每次的转化率 | 每次要付的钱 | 每元买到的转化 |
|---|---|---|---|
| 甲 | 10% | 2 元 | 0.05 |
| 乙 | 4% | 1 元 | 0.04 |
| 丙 | 2% | 1 元 | 0.02 |

预算 300 元时买甲和乙，得到 14 个转化，门槛是 0.04，系数是 25 元。出价等于 25 元乘以转化率：甲 2.5 元，乙 1 元，丙 0.5 元，正好赢下甲和乙。预算只有 200 元时只买甲，门槛升到 0.05，系数降到 20 元。

再加一个成本上限（例如每个转化不超过目标成本），形式不变，出价仍然是价值乘以一个系数，系数由两个约束共同决定。阿里 2019 年的[论文][mvctrl]把“限定点击成本、最大化转化”写成线性规划，由对偶推出了这种形式。

## 系数怎样求

系数取决于全天的流量和对手的出价，事先不知道，只能边投边调。公开的做法有三类，各有前提。

| 做法 | 怎样做 | 前提 | 代表工作 |
|---|---|---|---|
| 反馈控制 | 隔一段时间比较实际的消耗、成本与目标，用 PID 调系数 | 误差信号要及时；增益过大会振荡 | 2016 年的[论文][fbctrl]，部署在一个商业竞价平台 |
| 强化学习 | 把调系数建成序列决策，从日志里学策略 | 约束要设计进奖励；日志要覆盖足够多的情形 | 阿里 2018 年的[论文][rlbid]，出价写成 $v/\lambda$，每 15 分钟调一次 $\lambda$ |
| 生成式 | 直接生成整段投放的轨迹，再反推每一步的出价 | 同上，还要有办法评估日志里没有的轨迹 | DiffBid、AIGB-Pearl、OneBid |

反馈控制用得最久。Google 2022 年的一篇[理论论文][dualpid]第一次给这类基于对偶的 PID 控制器证明了遗憾上界，论文说此前它们一直是凭经验使用的。

## 生成式出价的线上证据

- 阿里的 [DiffBid][diffbid]（KDD 2024）用条件扩散模型生成轨迹。线上成交额 +2.81%，投入产出比 +3.36%。
- [AIGB-Pearl][pearl] 在离线数据上训练一个轨迹评估器，让生成模型朝评估分数高的方向改进，同时限制它不能离日志数据太远。淘宝线上 19 天、约 6000 个广告主的实验里，成交额相对 DiffBid +3.00%。论文没有说是否全量。
- 快手的 [OneBid][onebid] 用一个模型覆盖多种转化目标的出价。摘要说已经全量部署，整体的广告主价值 +2.2%，其中 ROAS 类目标最高 +13.1%。

这些工作改变的是策略怎样表示、怎样从日志里学。出价的目标、扣费的规则、成本不达标时怎样处理都没有变。<Badge type="warning" text="判断" />

想看完整的脉络，可以读 Google 等机构的研究者 2024 年写的[综述][survey]。

## 参考

- [Feedback Control of Real-Time Display Advertising][fbctrl]，WSDM 2016
- [Budget Constrained Bidding by Model-free Reinforcement Learning in Display Advertising][rlbid]，阿里，CIKM 2018
- [Bid Optimization by Multivariable Control in Display Advertising][mvctrl]，阿里，arXiv 2019
- [Analysis of Dual-Based PID Controllers through Convolutional Mirror Descent][dualpid]，Google，arXiv 2022
- [AIGB: Generative Auto-bidding via Conditional Diffusion Modeling][diffbid]，阿里，KDD 2024
- [Auto-bidding and Auctions in Online Advertising: A Survey][survey]，arXiv 2024
- [AIGB-Pearl][pearl]，阿里，arXiv 2025
- [OneBid][onebid]，快手，arXiv 2026
- Luke look 广告算法，[智能出价 03：预算与 ROAS 约束下的出价][luke03]，2026 年。用几批流量手算最优分配、再倒推出价门槛的讲法来自这篇文章，本文的数字例子是重新构造的。

[fbctrl]: https://arxiv.org/abs/1603.01055
[rlbid]: https://arxiv.org/abs/1802.08365
[mvctrl]: https://arxiv.org/abs/1905.10928
[dualpid]: https://arxiv.org/abs/2202.06152
[diffbid]: https://arxiv.org/abs/2405.16141
[survey]: https://arxiv.org/abs/2408.07685
[pearl]: https://arxiv.org/abs/2509.15927
[onebid]: https://arxiv.org/abs/2609.21550
[luke03]: https://mp.weixin.qq.com/s/hQstfo7osq5V4rWDZHOzpA
