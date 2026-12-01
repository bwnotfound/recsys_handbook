---
title: 损失函数与排序学习
module: 精排 · 损失函数
depth: deep
verified: '2026-11'
milestones:
  - year: 2015
    name: Twitter 时间线广告
    org: Twitter
    venue: KDD 2015
    link: https://public.websites.umich.edu/~qmei/pub/kdd2015-click.pdf
    summary: 逐条损失加成对损失的组合，是最早公开线上数据的此类工作。
    adoption: deployed
    key: true
  - year: 2016
    name: 加权逻辑回归
    org: Google
    venue: RecSys 2016
    link: https://research.google.com/pubs/archive/45530.pdf
    summary: 正样本按观看时长加权，用分类模型预估时长。至今仍是时长和金额预估的常用基线。
    adoption: mainstream
    key: true
  - year: 2019
    name: ZILN
    org: Google
    venue: arXiv
    link: https://arxiv.org/abs/1912.07753
    summary: 把金额拆成是否为零和非零时的数值两部分，后者假设服从对数正态分布。
    adoption: mainstream
  - year: 2022
    name: D2Q
    org: 快手
    venue: KDD 2022
    link: https://arxiv.org/abs/2206.06003
    summary: 按视频时长分组，把观看时长换成组内的分位数再回归，消除视频时长带来的偏差。
    adoption: deployed
  - year: 2022
    name: JRC
    org: 阿里
    venue: KDD 2023
    link: https://arxiv.org/abs/2208.06164
    summary: 在保持校准的前提下引入列表级的排序损失。阿里展示广告上线。
    adoption: deployed
    key: true
  - year: 2022
    name: RCR
    org: Google
    venue: CIKM 2023
    link: https://arxiv.org/abs/2211.01494
    summary: 设计了一种与逐条损失最优解一致的列表损失。YouTube 搜索上线。
    adoption: deployed
  - year: 2023
    name: TPM
    org: 快手
    venue: KDD 2023
    link: https://arxiv.org/abs/2306.03392
    summary: 把时长的取值区间组织成一棵树，每个节点做一次二分类，逐级确定区间。
    adoption: deployed
  - year: 2024
    name: 稀疏正样本下的排序损失
    org: 腾讯
    venue: KDD 2024
    link: https://arxiv.org/abs/2403.14144
    summary: 解释了成对损失为什么有用：正样本稀疏时它补上了负样本上消失的梯度。
    adoption: deployed
    key: true
  - year: 2026
    name: RQ-Reg
    org: 快手
    venue: arXiv
    link: https://arxiv.org/abs/2602.23012
    summary: 把数值逐级量化后由粗到细地预测。用于广告成交额预估，是少见的金额类线上证据。
    adoption: emerging
---

# 损失函数与排序学习

::: tip 本章要点
- 精排的预估分有两种用途，一是排序，二是作为数值参与出价或多目标融合。逐条的交叉熵损失保证数值准确，所以是精排的默认选择。成对和列表损失只关心相对顺序，一般作为辅助项加入。
- 公开资料里，在交叉熵之外加排序损失并报告线上收益的只有少数几家，收益不大。腾讯的解释是正样本稀疏时它补上了负样本的梯度。
- 时长、金额这类连续目标通常改写成一组分类问题来学，预估时再还原成期望值。[加权逻辑回归](../cards/youtube-dnn.md)这个 2016 年的做法至今仍是常用基线。
:::

## 三类损失

按一次计算涉及的样本数，损失函数分三类。逐条损失每次只看一条样本，预估它的点击或转化概率。成对损失每次看一正一负两条样本，要求正样本的分数更高。列表损失每次看同一请求下的一组样本，优化整组的顺序。

精排默认使用逐条的交叉熵。

$$
\mathcal{L}_{\text{逐条}}=-\frac{1}{N}\sum_{i}\big[y_i\log\hat{p}_i+(1-y_i)\log(1-\hat{p}_i)\big]
$$

| 符号 | 含义 |
|---|---|
| $N$ | 样本数 |
| $y_i$ | 第 $i$ 条样本的标签，正样本为 1，负样本为 0 |
| $\hat{p}_i$ | 模型对第 $i$ 条样本的预估概率 |

它的最优解就是真实的概率，这是预估值可以直接参与出价的原因。快手的一篇论文说，逐条的交叉熵是大多数工业排序系统的线上基线。LinkedIn 在 2026 年发表的 Feed 排序模型也只用了它。

成对损失的形式如下。

$$
\mathcal{L}_{\text{成对}}=-\frac{1}{N_+N_-}\sum_{i\in\text{正}}\sum_{j\in\text{负}}\log\sigma(z_i-z_j)
$$

| 符号 | 含义 |
|---|---|
| $z_i$、$z_j$ | 正样本 $i$ 和负样本 $j$ 的 logit，即进入 sigmoid 之前的分数 |
| $\sigma$ | sigmoid 函数 |
| $N_+$、$N_-$ | 正样本数和负样本数 |

这个损失只与两个分数的差有关。所有分数同时加上一个常数，损失不变，所以单独用它训练出来的分数没有概率的含义。阿里 [JRC](../cards/jrc.md) 的论文在生产数据上测过，只用成对损失时，预估值之和与实际值之和的比达到 25，正常水平是 1.1 左右。

## 时间线

<Timeline />

下图是本章各种做法之间的演进关系，分类目标和连续目标各一条线。箭头上写的是后一种做法针对的问题。

```mermaid
flowchart TD
  CE["逐条的交叉熵<br/>保证数值准确"] -->|"正样本稀疏时<br/>负样本的梯度太小"| COMB["交叉熵加成对损失<br/>Twitter、腾讯"]
  COMB -->|"排序项会破坏校准"| CAL["与校准兼容的列表损失<br/>JRC、RCR"]
  MSE["均方误差回归<br/>时长、金额"] -->|"长尾分布，<br/>少数大值主导损失"| WLR["加权逻辑回归<br/>YouTube"]
  WLR -->|"放大视频时长带来的偏差"| BUCK["分桶与树<br/>D2Q、TPM、CREAD"]
  WLR -->|"金额大量为零"| AMT["ZILN、RQ-Reg"]
```

## 分类目标：交叉熵之外加什么

### 组合损失

实际使用的做法是把两者按权重相加。

$$
\mathcal{L}=\alpha\,\mathcal{L}_{\text{逐条}}+(1-\alpha)\,\mathcal{L}_{\text{成对}}
$$

$\alpha$ 是逐条损失的权重，一般取接近 1 的值，让排序项只起辅助作用。

Twitter 在 2015 年的[论文][twitter]里最早公开了这种做法的线上数据，相对只用逐条损失，CTR 提升 10.05%。论文同时指出一个实际限制。广告场景里大多数请求只展示不到一条广告，同一请求内能配成对的样本很少。

### 不破坏校准的排序损失

2022 年的两项工作重新设计了排序项，让它与校准不冲突。

阿里的 [JRC][jrc] 让模型为每条样本输出两个 logit，把同一用户十分钟内的样本看作一组，在组内做列表损失。预估概率由两个 logit 的差得到，尺度不受排序项影响。它在阿里展示广告上线，CTR 提升 4.4%。

Google 的 [RCR](../cards/rcr.md) 让列表损失作用在 sigmoid 之后的分数上，这样它与逐条损失的最优解一致。它在 YouTube 搜索上线。

这两项是精排里列表级损失规模化落地的仅有的公开案例。

### 为什么有用：腾讯的解释

腾讯广告的[论文][tencent]从梯度的角度做了解释。交叉熵对一条负样本的梯度大小等于它的预估值。点击率只有千分之几到百分之二的场景里，负样本的预估值都很小，梯度也就很小，模型从负样本里学不到多少东西。例如点击率 1% 的场景里，一条负样本的预估值在 0.01 上下，梯度的大小也就是 0.01；点击率 30% 的场景里是 0.3 左右，相差三十倍。成对损失的梯度不受这个限制，加进来以后负样本的梯度变大。

他们线上使用 0.9 倍的交叉熵加 0.1 倍的成对损失，成对的样本取自同一个训练批次。三个广告场景的 GMV 提升 0.55% 到 1.08%，CTR 的变化在 −0.04% 到 +0.91% 之间。

### 证据的范围

把这些结果放在一起看，有几点需要注意。<Badge type="warning" text="判断" />

有线上数据的部署只有 Twitter、阿里、Google、腾讯等少数几家。腾讯的论文说这种做法被广泛采用，引用的也只是这几家。

线上收益不大，多数在百分之一上下。

证据几乎都来自点击率模型。转化率模型上的公开结果只有华为的一篇[论文][kaml]，它的消融里加入排序项后交叉熵反而变差了。

::: info 延伸专题
各家排序损失的权重、分组方式和对校准的影响，见[联合排序损失：权重、分组与校准的代价](./notes/ranking-loss-weights.md)。focal loss 和负采样对校准的影响，见[正负样本不平衡下的损失处理](./notes/imbalance.md)。
:::

## 连续目标：时长与金额

观看时长、订单金额、用户价值是连续的数值。直接用均方误差回归效果往往不好，因为这类数值的分布长尾很重，少数大值主导了损失。工业界的做法是把回归改写成分类。

![把连续目标改写成分类问题的三种做法](./images/losses/continuous.svg)
*图 1：把连续目标改写成分类问题的三种做法。自绘。*

### 加权逻辑回归

YouTube 在 2016 年的[论文][youtube]里用了一个简单的办法。训练一个点击的分类模型，正样本的权重设为它的观看时长，负样本的权重为 1。这样训练出来的模型，预估的几率（概率除以一减概率）近似等于期望的观看时长，前提是正样本的比例很小。

这个办法不需要改动分类模型的训练流程，因此被广泛沿用。快手广告的成交额预估到 2026 年仍以它为线上基线。

它有两个限制。快手的 [D2Q](../cards/watch-time.md) 论文指出，全屏滑动的信息流里没有“未点击”的样本，这个办法用不上；长视频的权重天然更大，会放大视频时长带来的偏差。

### 分桶与树

快手在短视频时长预估上有一系列工作。

[D2Q][d2q] 先按视频自身的时长分组，把观看时长换成它在组内的分位数，再去回归。这样消除了长视频天然观看时间长带来的偏差。

[TPM][tpm] 把时长的取值范围切成有序的区间，组织成一棵二叉树。每个节点做一次二分类，判断数值落在左半边还是右半边，从根走到叶子就确定了区间。

[CREAD][cread] 设一组阈值，对每个阈值预估数值大于它的概率，再按区间宽度加权求和得到期望值。论文分析了分桶的两种误差。桶分得窄，每个分类问题好学，但还原成数值时误差大。桶分得宽则相反。

这一系列工作的线上收益每一步在 0.2% 到 0.7% 之间。

### 金额

订单金额和用户价值的分布有一个特点：大量样本是零。Google 的 [ZILN](../cards/ziln.md) 把它拆成两部分，一部分预估是否为零，另一部分在非零的条件下假设数值服从对数正态分布。原论文只用了公开数据，它的工业地位来自后续工作把它当作线上对照。 <Badge type="info" text="仅离线" />

快手的 [RQ-Reg](../cards/rq-reg.md) 用于广告成交额预估，把数值逐级量化后由粗到细地预测。相对加权逻辑回归，广告主价值指标提升 4.19%。这是公开资料里少见的金额类线上结果。

阿里妈妈的一篇[论文][reader]给出了一组关于金额延迟的数据。点击之后立即成交的金额只占七日成交额的 40%，一半以上的点击有复购。金额预估同样要处理延迟反馈。

::: info 延伸专题
分桶数、损失权重等参数的公开取值，ZILN 在线上对比中的表现，见[连续目标的建模方式：参数取值与线上证据](./notes/continuous-targets.md)。
:::

## 实践评价

::: warning 说明
表中“落地情况”取自论文。“主要问题”是我根据公开资料的归纳。
:::

| 做法 | 落地情况 | 主要问题 |
|---|---|---|
| 逐条交叉熵 | 各家的默认做法 | 正样本稀疏时负样本梯度小 |
| 交叉熵加成对损失 | Twitter、腾讯广告 | 同一请求内成对样本少；收益不大 |
| 校准兼容的列表损失（JRC、RCR） | 阿里展示广告、YouTube 搜索 | 样本要按用户或请求组织 |
| 加权逻辑回归 | YouTube；快手广告金额的基线 | 依赖正样本占比小；放大时长偏差 |
| 分桶或树状分类（CREAD、TPM） | 快手短视频时长 | 分桶粗细要权衡；每步收益小 |
| ZILN | 用户价值和金额的常用基线 | 结果对方差的估计敏感 |

另外有几点经验。

成对样本怎样组织是主要的工程问题。Twitter 线上只用同一请求内的样本配对。它离线试过在八小时窗口内跨请求配对，效果最好，但因为系统改动太大没有上线。腾讯在训练批次内配对，JRC 按同一用户十分钟内分组。

排序项只改变训练，不改变线上服务。腾讯报告训练速度基本不受影响。

连续目标换新方法之前先确认基线调好了。VK 在 2026 年复现小红书的一个时长分布模型，发现在自己的数据上还不如均方误差。时长类方法的线上收益本来就在千分之几的量级，复现的不确定性不小。

::: info 延伸专题
正文没有展开的两类损失：蒸馏，见[蒸馏类损失：特权特征与校准](./notes/distillation-losses.md)；辅助任务，见[辅助损失值不值得加](./notes/auxiliary-losses.md)。
:::

## 对以完单为目标的物品 Feed 的参考

::: tip 说明
这一节是根据公开资料做的推断，不了解你们的样本组织方式。
:::

完单比点击稀疏，腾讯关于梯度的论证按道理更适用。但线上证据都来自点击率模型，转化率上唯一的公开结果并不乐观。如果要尝试，上线前要同时看排序指标和分桶的校准比。<Badge type="warning" text="判断" />

一次请求展示的物品不多时，同一请求内配不出多少对样本，这与 Twitter 遇到的情况相同。可以在训练批次内配对，或者按同一用户一段时间内的样本配对。<Badge type="warning" text="判断" />

预估值如果要相乘或者与其他目标融合，排序项的权重要小，校准的监控要保留，见 [2.10 节](./calibration.md)。

如果需要预估订单金额，可以先用加权逻辑回归或 ZILN 建立基线。金额与里程、品类强相关时，可以借鉴 D2Q 的思路，按这些条件分组后学习组内的分位数。<Badge type="warning" text="判断" />

## 尚未解决的问题

排序损失在转化率模型上是否有效，缺少公开的线上证据。

连续目标的新方法复现不稳定，各家的结果难以相互印证。

金额预估的公开工作很少，延迟和复购怎样处理刚开始有论文讨论。

## 小结

| 目标类型 | 做法 | 代表工作 | 要点 |
|---|---|---|---|
| 分类 | 逐条交叉熵 | 各家默认 | 最优解是真实概率，数值可直接使用 |
| 分类 | 加成对损失 | Twitter、腾讯 | 权重小；补上负样本的梯度 |
| 分类 | 校准兼容的列表损失 | JRC、RCR | 排序项不改变预估值的尺度 |
| 连续 | 加权分类 | YouTube | 正样本按数值加权 |
| 连续 | 分桶或树状分类 | CREAD、TPM | 多个二分类，再还原成期望 |
| 连续 | 分布假设 | ZILN | 零与非零分开建模 |

**自测**

1. 为什么只用成对损失训练出来的分数不能直接当概率用？
2. 腾讯怎样解释成对损失在正样本稀疏时的作用？
3. 加权逻辑回归预估时长需要什么前提？

::: details 参考答案
1. 成对损失只与两个分数的差有关，所有分数同时加一个常数损失不变，分数的绝对大小没有约束。
2. 交叉熵对负样本的梯度等于它的预估值，正样本稀疏时预估值很小，梯度接近消失。成对损失的梯度不受此限制。
3. 正样本的比例很小。这时模型预估的几率近似等于期望时长。
:::

## 参考

论文：

- [Click-through Prediction for Advertising in Twitter Timeline][twitter]，KDD 2015
- [Deep Neural Networks for YouTube Recommendations][youtube]，RecSys 2016
- [ZILN][ziln]：A Deep Probabilistic Model for Customer Lifetime Value Prediction，Google，arXiv 2019
- [D2Q][d2q]：Deconfounding Duration Bias in Watch-time Prediction for Video Recommendation，KDD 2022
- [JRC][jrc]：Joint Optimization of Ranking and Calibration with Contextualized Hybrid Model，KDD 2023
- [RCR][rcr]：Regression Compatible Listwise Objectives for Calibrated Ranking with Binary Relevance，CIKM 2023
- [TPM][tpm]：Tree based Progressive Regression Model for Watch-Time Prediction in Short-video Recommendation，KDD 2023
- [CREAD][cread]：A Classification-Restoration Framework with Error Adaptive Discretization for Watch Time Prediction，AAAI 2024
- [Understanding the Ranking Loss for Recommendation with Sparse User Feedback][tencent]，腾讯，KDD 2024
- [KAML][kaml]：How to Exploit the Incomplete and Skewed Multi-Label Data for Conversion Rate Prediction，华为，arXiv 2025
- [READER][reader]：Delayed Feedback Modeling for Post-Click Gross Merchandise Volume Prediction，WWW 2026
- [RQ-Reg][rqreg]：A Residual-Quantization-Based Framework for Continuous Value Prediction in Recommender Systems，arXiv 2026

文章：

- Christopher Burges，[From RankNet to LambdaRank to LambdaMART: An Overview][burges]，2010 年。排序学习三种经典方法的完整说明。
- Google，[lifetime_value 代码库][ltv]。ZILN 的官方实现和示例。

[twitter]: https://public.websites.umich.edu/~qmei/pub/kdd2015-click.pdf
[youtube]: https://research.google.com/pubs/archive/45530.pdf
[ziln]: https://arxiv.org/abs/1912.07753
[d2q]: https://arxiv.org/abs/2206.06003
[jrc]: https://arxiv.org/abs/2208.06164
[rcr]: https://arxiv.org/abs/2211.01494
[tpm]: https://arxiv.org/abs/2306.03392
[cread]: https://arxiv.org/abs/2401.07521
[tencent]: https://arxiv.org/abs/2403.14144
[kaml]: https://arxiv.org/abs/2512.13300
[reader]: https://arxiv.org/abs/2601.20307
[rqreg]: https://arxiv.org/abs/2602.23012
[burges]: https://www.microsoft.com/en-us/research/publication/from-ranknet-to-lambdarank-to-lambdamart-an-overview/
[ltv]: https://github.com/google/lifetime_value
