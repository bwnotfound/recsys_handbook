---
title: AB 实验
module: 评估 · 线上实验
verified: '2026-11'
milestones:
  - year: 2010
    name: 分层重叠的实验框架
    org: Google
    venue: KDD 2010
    link: https://research.google/pubs/overlapping-experiment-infrastructure-more-better-faster-experimentation/
    summary: 把流量切成多个层，同一层内的实验互斥，不同层之间正交，一个用户可以同时处在多个实验里。
    adoption: mainstream
    key: true
  - year: 2013
    name: CUPED
    org: Microsoft
    venue: WSDM 2013
    link: https://exp-platform.com/cuped/
    summary: 用实验开始前的同一指标作协变量做回归调整，降低方差。
    adoption: mainstream
    key: true
  - year: 2015
    name: 长期效应的度量
    org: Google
    venue: KDD 2015
    link: https://research.google/pubs/focus-on-the-long-term-its-better-for-users-and-business/
    summary: 用长期保留的实验组和实验结束后的对比期，测量广告量变化对用户长期行为的影响。
    adoption: mainstream
    key: true
  - year: 2017
    name: 交错实验
    org: Netflix
    venue: 技术博客
    link: https://netflixtechblog.com/interleaving-in-online-experiments-at-netflix-a04ee392ec55
    summary: 把两个算法的结果混排给同一个用户，先用它快速筛选，再对胜出者做 A/B。
    adoption: mainstream
  - year: 2018
    name: 时间片轮转
    org: DoorDash
    venue: 技术博客
    link: https://doordash.engineering/2018/02/13/switchback-tests-and-randomized-experimentation-under-network-effects-at-doordash/
    summary: 按地区和时间窗随机，整个地区在一个时间窗内使用同一种策略，避免供需匹配带来的干扰。
    adoption: mainstream
  - year: 2020
    name: 预算拆分实验
    org: LinkedIn
    venue: arXiv
    link: https://arxiv.org/abs/2012.08724
    summary: 把每个广告计划的预算拆成两份，分别只服务实验组和对照组的用户，两组各自形成独立的市场。
    adoption: deployed
    key: true
  - year: 2021
    name: 代理指标
    org: LinkedIn
    venue: WSDM 2021
    link: https://arxiv.org/abs/2106.01421
    summary: 用早期信号预测滞后的指标，并把预测误差计入显著性检验。
    adoption: deployed
  - year: 2024
    name: 并行的预算拆分
    org: Meta
    venue: ICLR 2025
    link: https://arxiv.org/abs/2402.07322
    summary: 预算拆得太细会影响投放，改为把市场分成若干子市场，各自并行地做预算拆分实验。
    adoption: deployed
  - year: 2026
    name: 重尾指标的后分层
    org: ShareChat
    venue: SIGIR 2026
    link: https://arxiv.org/abs/2606.04110
    summary: 对变现类的重尾指标做后分层加 CUPED，同样的置信度下少用约 45% 的流量。
    adoption: deployed
---

# AB 实验

::: tip 本章要点
- 标准的 A/B 实验假设用户之间互不影响。广告有共享的预算，出行和外卖有共享的运力，这个假设不成立，按用户分流测出的效果会偏大。
- 实验方法的改进集中在四个问题上：流量不够用、指标方差大、短期结果不代表长期、实验组与对照组互相干扰。
- 每种办法都有代价。越接近全量上线的真实情况，实验越慢、越贵；越快、越灵敏的办法，偏差的风险越大。
:::

## 时间线

<Timeline />

## 流量不够用

多个团队同时做实验，流量很快就不够分。Google 2010 年的[论文][layers]给出了现在通用的做法：把流量切成多个层，每一层对应系统的一个环节或一类参数。同一层内的实验互斥，不同层之间独立分流。一个用户可以同时处在多个层的实验里。

## 方差大

转化、收入这类指标方差大，要很多流量才能测出小的差别。

[CUPED][cuped] 是最通用的办法。用户在实验前的行为和实验期间的行为相关，用实验前的同一指标作协变量，可以把这部分与实验无关的波动扣掉。论文摘要称在 Bing 上方差减少约一半。

::: details 延伸：CUPED 的公式
$$
\tilde{Y} = Y - \theta\,(X - \bar{X}), \qquad \theta = \frac{\mathrm{Cov}(X, Y)}{\mathrm{Var}(X)}
$$

$Y$ 是用户在实验期间的指标，$X$ 是同一用户在实验前的指标，$\bar{X}$ 是 $X$ 在全体用户上的均值。调整后的 $\tilde{Y}$ 均值不变，方差变为原来的 $1-\rho^2$ 倍，$\rho$ 是 $X$ 与 $Y$ 的相关系数。例如 $\rho = 0.7$ 时，方差变为原来的 0.51 倍，达到同样的置信度大约只需要原来一半的流量。

效果取决于 $\rho$。实验前后行为越稳定的指标，方差降得越多。新用户没有实验前的数据，用不上。
:::

后续的改进是换更好的协变量，例如用模型的预测值代替实验前的指标。ShareChat 2026 年的[论文][sharechat]针对变现类的重尾指标做后分层，再加 CUPED，摘要称同样的置信度下少用约 45% 的流量。

## 短期与长期不一致

Google 2015 年的[论文][longterm]研究广告量对用户的长期影响。多展示广告短期内收入上升，但用户会逐渐减少点击广告的意愿，这个变化要几个月才稳定下来。论文的做法是保留长期的实验组，实验结束后再加一段两组设置相同的对比期，测量用户行为的变化。论文称据此把移动端搜索的广告量减少了约一半。

长期实验的成本很高。之后的工作转向用短期指标预测长期指标。LinkedIn 的[论文][surrogate]强调预测误差必须计入检验，否则误报率会升高。Wayfair 的[文章][wayfair]给了一个例子：他们要估计 60 天的效果，实验第 14 天的预测值已经接近 60 天的真实结果，而第 14 天直接观测到的提升还不到真实结果的一半。

## 干扰

实验组的策略会影响对照组，测出的差别就不是全量上线后的真实效果。

**广告的预算。** 实验组的模型更好，会更快地花掉广告主的预算，对照组能花的预算就变少。两组的差别被放大。LinkedIn 的[预算拆分][budget]把每个广告计划的预算拆成两份，分别只服务实验组和对照组的用户。论文称不处理干扰通常会把效果高估一到两倍。他们的[博客][budget-blog]给的对比是，同样的改动，传统 A/B 与预算拆分测出的效果相差 30% 到 70%，预算拆分的结果都更小。

预算拆分的容量有限，一次只能做少数几个实验。Meta 的[做法][meta]是把市场分成几个互相影响较小的子市场，各自并行地做预算拆分。论文用 99 组实验做对照，并行设计与标准预算拆分的结论方向一致率是 75%，仍有残余的干扰。

**双边市场的供需。** 出行、外卖的派单和定价实验里，实验组用户占用了运力，对照组的体验随之变化。通用的做法是[时间片轮转][switchback]：按地区和时间窗随机，一个地区在一个时间窗里全部使用同一种策略。它的问题是样本单元少，功效低。

::: details 延伸：时间片轮转不适合广告
LinkedIn 的论文比较过几种设计在广告市场上的功效。在预算拆分能达到 80% 功效的效果量下，按广告计划分流的功效是 5% 到 12%，时间片轮转只有约 5%。广告的预算按天控制，前一个时间片的消耗会影响后面的时间片。
:::

| 随机化单位 | 适用的情况 | 代价 |
|---|---|---|
| 用户 | 用户之间互不影响 | 有共享预算或运力时结果偏大 |
| 预算 | 广告 | 同时能做的实验少，预算要能拆分 |
| 地区和时间片 | 派单、定价 | 样本单元少，测不到学习效应 |
| 同一用户内混排 | 排序算法的对比 | 只能测相对偏好 |

## 加快实验

**交错实验。** 把两个算法的排序结果混排给同一个用户，看用户更多地选了谁的结果。Netflix 的[博客][netflix]称它需要的用户数比 A/B 少两个数量级，他们用它做第一轮筛选。Airbnb 的结果见 [5.1 节](./offline-eval.md)。交错实验只比较排序的相对好坏。我没有找到它在广告排序上部署的公开资料。

**代理指标与早期预测。** 见上一节。2026 年 DoorDash 作者的一篇[论文][ers]用历史上做过的长期实验来校准这种预测。

## 与精排的关系

精排的改动最后都由线上实验裁决。实验的灵敏度和周期决定了迭代的速度。

精排改变预估值的分布，会改变预算的消耗节奏。广告场景下精排实验的干扰主要发生在预算和出价的环节。

转化类指标有成熟期。实验读数的时间要与转化的延迟分布相配，见 [2.9 节](../ranking/delayed-feedback.md)。

## 对以完单为目标的物品 Feed 的参考

物品 Feed 没有广告预算，但可能有同类的干扰。物品有库存、名额或运力的限制时，实验组多带来的订单会占用对照组可用的供给，两组的差别被放大。供给紧张的时段和品类要单独看。<Badge type="warning" text="判断" />

完单比下单更晚。实验周期至少要覆盖完单延迟的主要部分，或者用早期指标预测并事先用历史实验回测。

完单金额这类指标是重尾的，少数大额订单会主导结果。方差缩减的收益会比较明显。

## 小结

| 问题 | 办法 | 代价 |
|---|---|---|
| 流量不够 | 分层重叠 | 同层的实验仍然互斥 |
| 方差大 | CUPED、后分层 | 依赖实验前数据的质量 |
| 长期效应 | 长期实验组；代理指标 | 周期长；代理指标可能失效 |
| 预算干扰 | 预算拆分 | 容量小 |
| 供需干扰 | 时间片轮转 | 功效低 |
| 周期长 | 交错实验、早期预测 | 只测相对偏好；预测有误差 |

**自测**

1. 广告场景下按用户分流为什么会高估效果？
2. CUPED 降低方差的幅度取决于什么？
3. 时间片轮转解决什么问题，为什么不适合广告？

::: details 参考答案
1. 实验组和对照组共享广告主的预算。实验组的模型更好，花掉的预算更多，对照组能花的就少了，两组的差别被放大。
2. 取决于实验前的指标与实验期间指标的相关系数，方差变为原来的 $1-\rho^2$ 倍。
3. 解决供需匹配场景里实验组占用运力影响对照组的问题。广告预算按天控制，时间片之间互相影响，LinkedIn 测得它在广告市场上的功效只有约 5%。
:::

## 参考

论文：

- [Overlapping Experiment Infrastructure: More, Better, Faster Experimentation][layers]，Google，KDD 2010
- [Improving the Sensitivity of Online Controlled Experiments by Utilizing Pre-Experiment Data][cuped]，Microsoft，WSDM 2013
- [Focus on the Long-Term: It's Better for Users and Business][longterm]，Google，KDD 2015
- [Design and Analysis of Switchback Experiments][switchback-paper]，arXiv 2020
- [Trustworthy Online Marketplace Experimentation with Budget-split Design][budget]，LinkedIn，arXiv 2020
- [Online Experimentation with Surrogate Metrics: Guidelines and a Case Study][surrogate]，LinkedIn，WSDM 2021
- [Interference Among First-Price Pacing Equilibria: A Bias and Variance Analysis][meta]，Meta，ICLR 2025
- [Variance Reduction for Heavy-Tailed Monetization Metrics in Ranking Experiments via Post-Stratification][sharechat]，ShareChat，SIGIR 2026
- [Many Hands Make Light Work: Long-Term Effect Inference for the Experiment Reservoir][ers]，arXiv 2026

文章与书：

- Kohavi、Tang、Xu，《Trustworthy Online Controlled Experiments》，2020 年。这个主题公认的教科书，指标设计、样本比例检查、新奇效应都有专门的章节。
- LinkedIn Engineering，[Budget-split testing][budget-blog]，2021 年。预算干扰最直接的量化。
- Google，[Experiment design and modeling for long-term studies in ads][google-blog]，2015 年。长期实验的设计，作者自己写了局限。
- Wayfair，[Speeding up A/B tests with delayed reward forecasting][wayfair]。
- Netflix Tech Blog，[Innovating Faster on Personalization Algorithms at Netflix Using Interleaving][netflix]，2017 年。
- DoorDash Engineering，[Switchback Tests and Randomized Experimentation Under Network Effects][switchback]，2018 年。

::: info 说明
Netflix 和 DoorDash 的博客我没能直接打开，相关内容来自转述。引用其中的数字前请读原文。
:::

[layers]: https://research.google/pubs/overlapping-experiment-infrastructure-more-better-faster-experimentation/
[cuped]: https://exp-platform.com/cuped/
[longterm]: https://research.google/pubs/focus-on-the-long-term-its-better-for-users-and-business/
[switchback-paper]: https://arxiv.org/abs/2009.00148
[budget]: https://arxiv.org/abs/2012.08724
[surrogate]: https://arxiv.org/abs/2106.01421
[meta]: https://arxiv.org/abs/2402.07322
[sharechat]: https://arxiv.org/abs/2606.04110
[ers]: https://arxiv.org/abs/2610.36352
[budget-blog]: https://www.linkedin.com/blog/engineering/infrastructure/budget-split-testing
[google-blog]: https://www.unofficialgoogledatascience.com/2015/10/experiment-design-and-modeling-for-long.html
[wayfair]: https://www.aboutwayfair.com/careers/tech-blog/speeding-up-a-b-tests-with-delayed-reward-forecasting
[netflix]: https://netflixtechblog.com/interleaving-in-online-experiments-at-netflix-a04ee392ec55
[switchback]: https://doordash.engineering/2018/02/13/switchback-tests-and-randomized-experimentation-under-network-effects-at-doordash/
