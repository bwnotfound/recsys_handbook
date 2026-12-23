---
title: 广告
module: 场景 · 广告
verified: '2026-11'
milestones:
  - year: 2014
    name: 预算平滑
    org: LinkedIn
    venue: KDD 2014
    link: http://www0.cs.ucl.ac.uk/staff/w.zhang/rtb-papers/linkedin-pacing.pdf
    summary: 让每个广告计划的预算在一天里平滑地花完，避免早早耗尽。之后各家的预算控制都从这个问题出发。
    adoption: mainstream
    key: true
  - year: 2015
    name: Smart Pacing
    org: Yahoo
    venue: KDD 2015
    link: https://arxiv.org/abs/1506.05851
    summary: 用线上和离线数据学习控制策略，在平滑消耗预算的同时兼顾投放效果。
    adoption: mainstream
  - year: 2017
    name: oCPC
    org: 阿里
    venue: KDD 2017
    link: https://arxiv.org/abs/1703.02091
    summary: 广告主按点击出价，平台按预估转化率在出价上下一定范围内逐次调价，替广告主优化转化。
    adoption: mainstream
    key: true
  - year: 2022
    name: 聚合标签下的转化预估
    org: Twitter
    venue: arXiv
    link: https://arxiv.org/abs/2201.12666
    summary: 隐私限制下转化只以延迟的聚合形式回传。给没有个体标签的样本打软标签再训练。只有离线结果。
    adoption: emerging
    key: true
  - year: 2023
    name: 广告负载的离线策略学习
    org: ShareChat
    venue: WSDM 2024
    link: https://arxiv.org/abs/2309.11518
    summary: 把每次请求放几条广告建成上下文赌博机，用随机流量的日志离线评估策略。线上满意度和广告收入同时提升。
    adoption: deployed
  - year: 2025
    name: Meta Lattice
    org: Meta
    venue: KDD 2026
    link: https://arxiv.org/abs/2512.09200
    summary: 把分散在各版位、各目标上的模型合并成少数几个，配合跨域共享和蒸馏。收入类指标 +10%，容量节省 20%。
    adoption: deployed
    key: true
  - year: 2026
    name: RLBP
    org: Pinterest
    venue: arXiv
    link: https://arxiv.org/abs/2610.33248
    summary: PID 控制器继续负责高频的出价调整，强化学习每天为每个广告计划选一组 PID 参数。
    adoption: deployed
---

# 广告

::: tip 本章要点
- 广告的排序分是预期收入：出价乘以预估的点击率和转化率，再加上对用户体验的考虑。预估值直接换算成钱，所以校准是硬要求。
- 预估模型之外还有一个控制回路，负责预算的消耗节奏和自动出价。线上的转化成本由模型、出价、预算和拍卖共同决定。
- 转化发生在平台以外，要靠广告主回传，还受隐私政策限制。供给方是广告主，新广告有一段效果不稳定的学习期。
- 这一章只写广告比内容推荐多出来的环节。拍卖、计费和出价的基本知识放在两篇延伸专题里。
:::

## 场景的特点

信息流广告的样式与自然内容接近，带有“广告”标记。背后有三方：用户、广告主和平台。广告主设定预算、定向人群和出价，平台决定每次请求展示哪一条。

| 方面 | 广告的情况 | 带来的问题 |
|---|---|---|
| 目标 | 平台收入，同时顾及用户体验和广告主的成本 | 排序分里有出价；预估值的数值要准 |
| 反馈 | 点击多而快；转化稀疏、延迟、发生在平台外 | 依赖回传和归因；隐私限制下部分标签缺失 |
| 供给 | 广告主的计划和素材，每天大量新增，预算花完就下线 | 冷启动；候选集在一天里不断变化 |
| 约束 | 预算、目标成本、广告负载、频次、审核 | 需要预估模型以外的控制手段 |
| 链路 | 多出定向过滤、出价、预算控制、拍卖计费、与自然内容混排 | 线上效果不由精排单独决定 |

规模上，Meta 的[博客][andromeda]提到召回要从千万级的广告里选出几千条。

## 时间线

<Timeline />

## 排序分

按转化出价的广告，排序分的常见写法如下。

$$
\text{eCPM}=1000\times b\times \hat p_{\text{ctr}}\times \hat p_{\text{cvr}}
$$

| 符号 | 含义 |
|---|---|
| $b$ | 广告主为一次转化出的价，或设定的目标成本 |
| $\hat p_{\text{ctr}}$ | 预估的点击率 |
| $\hat p_{\text{cvr}}$ | 预估的点击后转化率 |
| 1000 | 把一次展示的预期收入换算成千次展示 |

例如广告主为一次转化出价 50 元，预估点击率 2%，预估转化率 5%。一次展示的预期收入是 50 × 0.02 × 0.05 = 0.05 元，eCPM 是 50 元。

各平台还会加上广告质量或用户体验的项，具体形式和权重没有公开。上面的式子是投放教程里的通用写法，我没有找到哪一家平台的官方文档给出完全相同的公式。

广告主按转化出价，平台通常在点击或曝光上扣费，中间要做一次折算：每次点击的出价是 $b\times\hat p_{\text{cvr}}$，上面的例子里是 2.5 元。出价不等于扣费。实际扣多少由拍卖规则决定，按次高价扣费时通常低于出价，见[拍卖与计费的最小必要知识](./notes/auction-basics.md)。

预估的偏差通过出价传到成本。如果转化率被高估了 20%，预估成 6%，出价变成 3 元。在按出价扣费、赢到的流量不变的简化情形下，真实的转化率仍是 5%，广告主为每个转化付出 60 元，比目标高 20%。实际情况要看出价变高以后多赢了哪些流量：成本可能不变，也可能涨得比 20% 多。广告对校准的要求由此而来，见 [2.11 节](../ranking/calibration.md)。[校准误差的业务后果](../ranking/notes/calibration-business.md)里有一个按次高价扣费的例子。

公开资料里最早的版本是淘宝 2017 年的 [oCPC][ocpc]。广告主仍然按点击出价 $b$。平台比较这次流量的预估转化率与该广告的平均转化率：高于平均时出价可以上调，最多到 $b(1+r)$；低于平均时可以下调，最低到 $b(1-r)$。在这个范围内，平台再按兼顾成交额的指标确定最终的出价，排序仍然按出价乘以点击率。线上实验用 30% 的流量，$r$ 取 0.4，对照组不做出价优化：千次展示收入 +6.6%，广告主的投入产出比 +2.1%，点击率 −1.3%。之后各家把优化的目标推到更深的转化上，统称 oCPX。

## 预算与出价

每个广告计划有日预算。平台要让预算按计划的节奏花完，通常跟随一天里流量的分布，同时让转化成本接近广告主的目标。这件事由一个独立于预估模型的控制回路来做，通常叫预算控制（pacing）和自动出价。

LinkedIn 2014 年和 Yahoo 2015 年的两篇论文是预算平滑的早期工作，我只读到了它们的摘要。把它做成反馈控制的早期公开工作是 2016 年的一篇[论文][fbctrl]：每隔一小段时间比较实际的指标与目标，用 PID 控制器调整出价。摘要说它已经部署在一个商业竞价平台上。控制器调的是一个出价系数，出价等于预估的价值乘以这个系数。这个形式的来历见[自动出价的最小必要知识](./notes/bidding-basics.md)。

近两年公开的工作有两个方向。一个方向是改进控制器。

- Snap 2025 年的[论文][snap]针对小预算的计划，设计了带滞回的分桶控制加比例反馈。真实拍卖环境的实验里，消耗偏差降低 13%，出价系数的波动降低 54%。
- Pinterest 2026 年的 [RLBP][rlbp] 保留 PID 做高频的出价调整，用强化学习每天为每个计划选一组 PID 参数。摘要说线上的单次点击成本显著下降，收入没有下降，全量以后两个月与保留的对照组相比成本持续更低。摘要没有给出具体数字。
另一个方向是用学出来的策略代替控制器。

- 阿里的 [DiffBid][diffbid] 用条件扩散模型生成整段投放的轨迹，再反推每一步的出价。线上成交额 +2.81%，投入产出比 +3.36%。
- [AIGB-Pearl][aigb] 在它的基础上加了一个轨迹评估器，让生成模型朝评估分数高的方向改进。淘宝线上 19 天的实验里，成交额相对 DiffBid +3.00%。
- 快手的 [OneBid][onebid] 用一个模型覆盖多种转化目标的出价，摘要说已经全量部署。

对做预估模型的人，这一层的含义是：转化成本这类线上指标同时受模型、出价、预算和拍卖影响，离线指标变好不一定能传到线上。2026 年的一篇理论[论文][mono]给了形式化的说明。它把“模型变好”定义为把用户分得更细并且每一组都校准，结论是只有在按出价扣费、广告主设目标成本、没有预算约束的条件下，这样的改进才保证平台收入不下降。按次高价扣费或者有预算约束时，都能构造出收入下降的例子。论文只有理论分析，没有线上实验。

::: info 说明
Pinterest 有一篇工程博客讲过这样的案例：粗排的转化模型离线指标明显变好，线上的转化成本没有改善，查出的主要原因是线上缺少训练时用到的几个重要特征。这篇博客我没能打开，内容来自转述。特征不一致的排查见 [3.6 节](../data-training/consistency.md)。
:::

## 转化在平台以外

点击发生在平台内。转化（下载、下单、留下联系方式）发生在广告主那边，要靠广告主回传，再归因到某一次点击上。延迟从几小时到几十天，处理办法见 [2.9 节](../ranking/delayed-feedback.md)和[观察窗与归因窗](../ranking/notes/conversion-windows.md)。

隐私政策让一部分转化标签拿不到。2021 年的 iOS 14.5 开始要求应用得到用户授权才能使用设备标识。Apple 提供的替代方案 SKAdNetwork 只回传聚合以后的结果，有延迟，人数不够多时不带转化信息。2022 年发布的 4.0 版把转化值分成细、粗两种粒度，按人群规模决定回传哪一种。回传从一次增加到三次，只有第一次可以带细粒度的值。具体的人数门槛 Apple 没有公布。

Twitter 2022 年的[论文][privacy]讨论了这种条件下怎样训练转化模型。做法是先在有个体标签的样本上训练一个简单模型，用它给没有个体标签的样本打软标签，再训练转化模型。离线实验里，这种做法保留了全量标签时约 95% 的预测能力，不做处理的基线不到 50%。<Badge type="info" text="仅离线" />

## 新广告与学习期

新的广告计划没有历史数据，预估不准，成本容易偏离目标。平台普遍设有学习期，这段时间里系统还在探索，效果和成本都不稳定。据投放教程的说法，国内有的平台对学习期内超出目标的成本做赔付，这相当于平台承担了一部分探索成本。学习期的一般说明见 [5.5 节](../evaluation/explore-coldstart.md)。各平台退出学习期的条件和赔付的规则，我只看到转述，也常有变动，这里不列数字。

模型一侧的做法是给新广告一个可用的初始表示。2019 年的 [Meta-Embedding][metaemb] 用广告的属性生成新 ID 的初始 Embedding，是常用的基线。小红书 2026 年的 IDProxy 用多模态大模型为新内容生成代理向量，同时用在内容推荐和展示广告上，见 [5.5 节](../evaluation/explore-coldstart.md)。

广告冷启动的评价口径与内容不同。它看的是一个新计划要花多少钱、多少时间，成本才能稳定下来。<Badge type="warning" text="判断" />

## 广告负载

每屏、每次会话放几条广告，是平台收入与用户体验之间最直接的调节手段。它通常在混排层决定，做法见 [1.3 节](../pipeline/re-ranking.md)。

ShareChat 的[论文][adload]把“这一次请求放几条广告”建成上下文赌博机。先用一部分随机流量收集日志，再用[逆倾向加权](../cards/importance-weighting.md)和双重稳健估计在离线评估不同的策略。线上实验覆盖 8000 多万用户，用户满意度和广告收入同时显著提升。摘要没有给出具体数字。

广告负载的影响要看长期。Pandora 的一项[实验][pandora]把将近 3500 万听众随机分到九个广告量不同的组，保持了 21 个月。得到的长期敏感度是一个月实验估计值的三倍。Google 2015 年在搜索广告上的研究结论相近，见 [5.2 节](../evaluation/ab-testing.md)。短期实验会低估多放广告的代价。

同一个用户反复看到同一条广告的次数也要限制，这叫频次控制。我没有找到带线上数字的工业论文。

## 版位多、目标多、模型多

一个广告平台有很多版位，每个版位上又有点击、各类转化等多个目标，容易形成几百个各自维护的模型。Meta 近两年公开的几项工作都在处理这个问题。

- [Lattice][lattice] 把“版位加目标”的组合分组，合并成数量少得多的模型，配合跨域的知识共享和蒸馏。摘要给出的结果是收入类指标 +10%，转化率 +6%，容量节省 20%。摘要没有说明对照组和各项指标的口径。
- GEM 是一个中心的大模型，向几百个垂直模型传递表示，见[蒸馏与异步上游模型的细节](../ranking/notes/distill-upstream.md)和 [2.13 节](../ranking/scaling.md)。
- Adaptive Ranking Model 让同一次请求的用户侧计算只做一次，并按请求把流量分到复杂度不同的模型上，见 [4.1 节](../systems/architecture.md)。

腾讯的对应工作是 [LFM4Ads](../cards/lfm4ads.md)。多场景建模的一般方法见 [2.10 节](../ranking/multi-scenario.md)。生成式的广告推荐见 [GR4AD](../cards/gr4ad.md) 和 [GPR](../cards/gpr.md) 两张卡片。

## 与精排的关系

广告的精排与内容推荐用的是同一类模型，差别在对输出的要求。内容推荐主要要求排序准，广告还要求数值准。校准层和延迟反馈的修正在广告里发展得最完整，本书 [2.9 节](../ranking/delayed-feedback.md)和 [2.11 节](../ranking/calibration.md)引用的工作大部分来自广告。

精排的输出要经过出价、预算控制和拍卖才变成最终的展示。评估一个模型改动时，这几层都可能放大或抵消它的效果。

## 对以完单为目标的物品 Feed 的参考

出价、预算控制、拍卖、频次这几块在物品推荐里没有对应的环节，除非有商家预算或补贴预算要分配。

可以借用的有三点。<Badge type="warning" text="判断" />

- **线上指标不只由模型决定。** 物品推荐没有出价，但可能有供给调控、补贴策略这类环节，它们同样会放大或抵消模型的改动。离线变好而线上不动时，先查特征是否一致，再查这些环节。
- **标签缺失时的补法。** 状态没有回传的订单，可以参考软标签的思路。
- **同一请求内共享用户侧的计算。** 见[用户侧计算复用](../cards/user-side-reuse.md)。

校准和延迟反馈已经在 [7.1 节](./conversion-feed.md)里按物品推荐的情况整理过。

## 小结

| 环节 | 内容推荐 | 广告 |
|---|---|---|
| 排序分 | 多个互动预估值的融合 | 出价乘以预估值，再加体验项 |
| 对预估值的要求 | 排序准 | 排序准，数值也准 |
| 模型之外的控制 | 融合权重、多样性规则 | 预算控制、自动出价、拍卖 |
| 标签 | 在平台内产生 | 转化在平台外，受隐私限制 |
| 冷启动 | 给新内容探索流量 | 学习期，有的平台承担一部分成本 |
| 在页面里的位置 | 页面的主体 | 插在自然内容之间，受负载限制 |

**自测**

1. 转化率被高估 20% 时，按转化出价的广告主实际成本会怎样变化？
2. 离线指标变好、线上转化成本没有改善，除了模型本身，还应该查哪些环节？
3. 为什么评估广告负载需要长期实验？

::: details 参考答案
1. 折算到每次点击的出价等于目标成本乘以预估转化率，高估 20% 出价就高 20%。按出价扣费、赢到的流量不变时，每个转化的成本比目标高 20%。按次高价扣费时要看多赢了哪些流量，成本可能不变，也可能涨得更多。
2. 线上与训练时的特征是否一致；出价和预算控制的回路是否抵消了模型的变化；拍卖和计费的影响。
3. 用户对广告变多的反应是逐渐显现的。Pandora 的实验里，21 个月测得的敏感度是一个月实验估计值的三倍，短期实验会低估代价。
:::

## 参考

论文：

- [Budget Pacing for Targeted Online Advertisements at LinkedIn][li-pacing]，LinkedIn，KDD 2014
- [Smart Pacing for Effective Online Ad Campaign Optimization][smart]，Yahoo，KDD 2015
- [Feedback Control of Real-Time Display Advertising][fbctrl]，WSDM 2016
- [Optimized Cost per Click in Taobao Display Advertising][ocpc]，阿里，KDD 2017
- [Warm Up Cold-start Advertisements][metaemb]，中科院计算所等，SIGIR 2019
- [Challenges and Approaches to Privacy Preserving Post-click Conversion Prediction][privacy]，Twitter，arXiv 2022
- [Ad-load Balancing via Off-policy Learning in a Content Marketplace][adload]，ShareChat，WSDM 2024
- [AIGB: Generative Auto-bidding via Conditional Diffusion Modeling][diffbid]，阿里，KDD 2024
- [Measuring Consumer Sensitivity to Audio Advertising][pandora]，Pandora，arXiv 2024
- [Feedback Control for Small Budget Pacing][snap]，Snap，arXiv 2025
- [AIGB-Pearl][aigb]，阿里妈妈，arXiv 2025
- [Meta Lattice][lattice]，Meta，KDD 2026
- [Model Monotonicity in Autobidding Auctions][mono]，ICML 2026
- [OneBid][onebid]，快手，arXiv 2026
- [RLBP][rlbp]，Pinterest，arXiv 2026

文章：

- Engineering at Meta，[Meta Andromeda][andromeda]，2024 年。广告召回的规模和索引结构。
- Apple，[What's new with SKAdNetwork][skan]，WWDC 2022。人群规模分档和粗细两种转化值讲得很清楚。
- Luke look 广告算法，[智能出价 06：预估误差怎样传到成本][luke06]，2026 年。出价、扣费和成本三者的区别讲得清楚。

[li-pacing]: http://www0.cs.ucl.ac.uk/staff/w.zhang/rtb-papers/linkedin-pacing.pdf
[smart]: https://arxiv.org/abs/1506.05851
[ocpc]: https://arxiv.org/abs/1703.02091
[metaemb]: https://arxiv.org/abs/1904.11547
[privacy]: https://arxiv.org/abs/2201.12666
[adload]: https://arxiv.org/abs/2309.11518
[pandora]: https://arxiv.org/abs/2412.05516
[snap]: https://arxiv.org/abs/2509.25429
[aigb]: https://arxiv.org/abs/2509.15927
[lattice]: https://arxiv.org/abs/2512.09200
[rlbp]: https://arxiv.org/abs/2610.33248
[andromeda]: https://engineering.fb.com/2024/12/02/production-engineering/meta-andromeda-advantage-automation-next-gen-personalized-ads-retrieval-engine/
[skan]: https://developer.apple.com/videos/play/wwdc2022/10038/
[fbctrl]: https://arxiv.org/abs/1603.01055
[diffbid]: https://arxiv.org/abs/2405.16141
[mono]: https://arxiv.org/abs/2605.31036
[onebid]: https://arxiv.org/abs/2609.21550
[luke06]: https://mp.weixin.qq.com/s/97JsJ1yfMpvlzLHLeolx3w
