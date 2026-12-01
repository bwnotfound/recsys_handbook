---
title: 线上线下一致性与特征穿越
module: 数据与训练 · 一致性
verified: '2026-11'
milestones:
  - year: 2016
    name: 特征时间旅行
    org: Netflix
    venue: 技术博客
    link: https://netflixtechblog.com/distributed-time-travel-for-feature-generation-389cccdd3907
    summary: 线上打分时把当时的原始数据保存下来，离线用同一套代码回溯计算特征。
    adoption: mainstream
    key: true
  - year: 2017
    name: Michelangelo
    org: Uber
    venue: 技术博客
    link: https://www.uber.com/blog/michelangelo-machine-learning-platform/
    summary: 特征变换用同一套表达式，训练和预测时执行的是同一段定义。
    adoption: mainstream
  - year: 2019
    name: 数据校验
    org: Google
    venue: MLSys 2019
    link: https://proceedings.mlsys.org/paper_files/paper/2019/hash/928f1160e52192e3e0017fb63ab65391-Abstract.html
    summary: 把线上采样的特征与训练数据逐个比对，给出了不一致的分类和两个有数字的案例。
    adoption: mainstream
    key: true
  - year: 2022
    name: 版本指针
    org: Snap
    venue: 技术博客
    link: https://eng.snap.com/speed-up-feature-engineering
    summary: 线上取特征时记下当时已入库的最新时间桶，离线重算时不超过这个时间点。
    adoption: deployed
  - year: 2026
    name: CADET
    org: LinkedIn
    venue: AdKDD 2026
    link: https://arxiv.org/abs/2602.11410
    summary: 线上拿不到同一会话里刚发生的行为，训练时把这些行为屏蔽掉，保持与线上一致。
    adoption: deployed
  - year: 2026
    name: 版本化的延迟还原
    org: Meta
    venue: arXiv
    link: https://arxiv.org/abs/2604.24806
    summary: 长序列无法整条保存，改为只保存易变的近期部分和版本信息，训练时按版本还原。
    adoption: deployed
    key: true
  - year: 2026
    name: USDB
    org: 字节
    venue: arXiv
    link: https://arxiv.org/abs/2611.02618
    summary: 同类做法。论文量化了有无版本控制时还原结果与线上的一致程度。
    adoption: deployed
---

# 线上线下一致性与特征穿越

::: tip 本章要点
- 模型在训练时和线上服务时看到的特征不一致，是“离线有提升、线上没有”最常见的工程原因。不一致有几种来源：两套计算代码、时间上的错位和穿越、特征缺失、训练数据由旧模型选出。
- 保证一致有两条路线。把线上打分时用到的特征保存下来，或者离线重算并持续与线上核对。前者一致但贵，后者灵活但容易出错。
- 序列加长以后，整条保存的成本太高。2026 年 Meta 和字节都改为只保存一部分、其余按版本还原。
:::

## 不一致从哪里来

Google 的[数据校验论文][tfdv]把问题分成三类。

**特征不一致。** 同一个特征在训练和服务时的取值不同。论文说最常见的原因是两处用了不同的代码路径。时间穿越也属于这一类：生成训练数据时去查一个会变化的数据源，例如点击计数，查到的值包含了样本发生之后的点击。

**分布不一致。** 训练数据的整体分布与线上请求不同。

**打分与展示的不一致。** 模型给很多候选打了分，只有一部分被展示并产生标签。训练数据来自旧模型选出来的那部分。这一点在 [2.12 节](../ranking/playbook.md)讨论过。

这三类之外，还有一种容易漏掉的情况：数据的定义改了，模型没有跟着改。特征的分桶边界、词表或哈希方式调整以后，同一个原始值对应到另一个 Embedding，相当于换了一个特征。标签的口径调整以后（归因窗变长、完单是否扣除取消），标签的整体水平会变，依赖它的模型要重训或者重新校准。日志里记录的预估值要与实际用于排序的值是同一个，中间如果经过校准或截断，两个值都要记。<Badge type="warning" text="判断" />

还有一种情况与穿越无关：训练和线上读的不是同一份数据。Meta 2026 年记录过一个例子，训练读的是日志里打分时刻的物品特征，线上读的是另一张有几小时延迟的表，两边的指标相差 5% 到 12%，见 [3.1 节](./data-overview.md)。

## 时间线

<Timeline />

## 两条路线

| 路线 | 做法 | 优点 | 代价 |
|---|---|---|---|
| 保存线上的特征 | 打分时把特征值或原始数据写进日志，训练直接使用 | 与线上完全一致 | 存储量大；新特征要先上线、积累日志才能训练 |
| 离线重算 | 用历史数据按样本的时间点重新计算特征 | 新特征可以马上回溯出历史数据，试验快 | 容易错位和穿越，需要持续核对 |

Netflix 的[做法][netflix]属于前者。它早期每天轮询一次各个数据服务，发现这样得到的数据与线上打分时不一定相同，后来改为打分时主动保存当时的数据。代价是数据管线的压力很大。

Uber 的 [Michelangelo][uber] 从另一个方向减少不一致：训练和预测使用同一套特征变换的表达式。

离线重算的路线需要解决“按时间点取值”的问题。Snap 的[办法][snap]是线上取特征时顺带记下当时已经入库的最新时间桶，离线重算时不超过这个时间点。Airbnb 开源的 Chronon 用一份声明式的定义同时生成离线回溯和线上服务两套计算，并提供核对的工具。

一个新特征怎样用这两条路线拿到历史样本，以及 Snap 的版本指针为什么是必需的，见 [3.2 节](./feature-production.md)。

## 公开的案例

这个主题公开的量化结果很少，下面几条是能找到的最清楚的。

| 来源 | 问题 | 影响 |
|---|---|---|
| Google Play | 一批特征在线上日志里一直缺失，在训练数据里一直存在 | 修复后首页的应用安装率提升 2% |
| Google 某视频推荐团队 | 后端修改了数据格式，一些特征被悄悄丢弃 | 数据校验报警后两天定位，以往类似问题要几个月 |
| LinkedIn 广告 | 同一会话里刚发生的行为，线上因为延迟看不到，训练时却能看到 | 训练时屏蔽这些行为。不屏蔽的话离线 AUC 虚高 0.31% |
| 字节 | 序列特征按版本还原 | 有版本控制时与线上的匹配率是 97% 到 100%，没有时只有 16% 到 25% |

LinkedIn 的例子说明了一种容易忽略的穿越。线上的行为从发生到可以被模型读到有延迟，训练时如果把样本时刻之前的所有行为都放进序列，就用到了线上其实拿不到的信息。[CADET][cadet] 的做法是规定一个最小的可见延迟，训练时屏蔽比它更近的行为。

## 怎样发现

**逐个特征核对。** 线上采样一部分请求，记录特征值。离线用同样的键和时间点重新计算，逐个比较。Chronon 的[文档][chronon]给出了具体的指标：不匹配、缺失、多余的比例，数值特征的相对误差，序列特征的编辑距离。

**比较同一条样本的预估值。** Google 的《机器学习规则》里有一条：同一条样本，在训练流程里算出的预估值和线上的预估值应当完全相同，不同的话多半是工程上的错误。

**比较不同时间的效果。** 同一份规则建议比较模型在训练集、留出集、第二天的数据和线上的表现。第二天的数据与线上差距大，说明有对时间敏感的特征。

**监控预估值的均值。** 预估的均值与实际标签的均值长期偏离，是出问题的信号。

::: details 延伸：位置特征的处理
位置是一类特殊的特征。训练时知道物品展示在第几位，线上打分时还不知道。

Airbnb 的论文记录了他们的做法：线上把位置特征置为 0。直接这样做会让模型过度依赖位置，离线指标下降约 1.3%，他们在训练时以 0.15 的概率随机丢弃位置特征来缓解。LinkedIn 把位置特征从主网络移到一个浅层的旁路里，CADET 则只用位置来决定损失怎么算，不把它作为输入。位置偏差的更多内容见 [5.3 节](../evaluation/bias.md)。
:::

::: details 延伸：两个从业者文章里的例子
下面两个例子来自个人文章，不是公司的官方资料，但很典型。

- 特征每天更新一次，更新本身要花时间。线上在第 T 天实际用的是第 T−2 天的特征，离线拼样本时却用了第 T−1 天的。
- 离线统计“最近 7 天的点击率”时，窗口把样本当天也算了进去。
:::

## 长序列带来的新问题

把线上的特征整条保存下来，对几万条的行为序列来说太贵了。2026 年有两篇论文处理这个问题，思路相同。

Meta 的[论文][vlm]把用户的行为历史分成两部分。近期的部分变化快，推理时随样本一起保存。更早的部分不再变化，只在样本里记录起止时间和版本信息，训练时再去取。写入带宽下降 46%。代价是训练时多了查找的开销，数据加载的时间增加约 10%。

字节的 [USDB][usdb] 是同类做法。它给出了一个关键的数字：不做版本控制时，离线还原出来的序列与线上实际用的只有 16% 到 25% 一致。

## 与精排的关系

一致性问题直接表现为离线指标的虚高。精排上线新特征之前，至少要做一次线上线下的核对。<Badge type="warning" text="判断" />

序列特征要明确截止的时间点，并考虑线上的可见延迟。

精排模型本身也在制造不一致：它选出了哪些物品被展示，决定了下一轮的训练数据。

## 对以完单为目标的物品 Feed 的参考

转化标签到得晚，保存下来的特征要等很久才能与标签拼接成样本，存储的压力更大。

物品在 Feed 里的位置同样是训练时有、线上打分时没有的特征。可以参考上面的几种处理方式。

统计类特征里的转化计数尤其容易穿越。完单的时间晚于下单，回溯计算“截至样本时刻的完单数”时，要用完单实际发生的时间来截断，而不是订单创建的时间。<Badge type="warning" text="判断" />

## 小结

| 来源 | 例子 | 对策 |
|---|---|---|
| 两套计算代码 | 离线和线上的截断长度不同 | 共用一份定义，或保存线上的特征 |
| 时间穿越 | 统计窗口包含了样本之后的数据 | 按样本时间点取值，考虑可见延迟 |
| 特征缺失或格式变化 | 上游改了格式，特征被丢弃 | 数据校验，线上线下逐特征核对 |
| 样本由旧模型选出 | 新模型在旧流量上评估 | 见 [2.12 节](../ranking/playbook.md)和 [5.3 节](../evaluation/bias.md) |

**自测**

1. 保存线上特征和离线重算两条路线各有什么代价？
2. LinkedIn 的例子里，为什么“样本时刻之前的行为”也可能造成穿越？
3. 长序列为什么不能整条保存，Meta 的做法是什么？

::: details 参考答案
1. 保存线上特征存储量大，新特征要先上线积累日志。离线重算灵活，但容易错位和穿越，需要持续与线上核对。
2. 线上的行为从发生到能被模型读到有延迟。刚发生的行为线上看不到，训练时如果放进序列，就用了线上拿不到的信息。
3. 存储和写入的开销太大。Meta 只保存近期易变的部分和版本信息，更早的部分训练时按版本还原。
:::

## 参考

论文：

- [Data Validation for Machine Learning][tfdv]，Google，MLSys 2019
- [CADET][cadet]，LinkedIn，AdKDD 2026
- [Versioned Late Materialization for Ultra-Long Sequence Training in Recommendation Systems at Scale][vlm]，Meta，arXiv 2026
- [USDB][usdb]，字节，arXiv 2026

文章：

- Netflix Tech Blog，[Distributed Time Travel for Feature Generation][netflix]，2016 年。
- Uber Engineering，[Meet Michelangelo][uber]，2017 年。
- Google，[Rules of Machine Learning][rules]。其中关于训练与服务偏差的几条规则是这个主题被引用最多的资料。
- Chronon，[线上线下一致性文档][chronon]。核对的流程和指标定义写得最具体。
- Snap Engineering，[Speed Up Feature Engineering][snap]，2022 年。

[tfdv]: https://proceedings.mlsys.org/paper_files/paper/2019/hash/928f1160e52192e3e0017fb63ab65391-Abstract.html
[cadet]: https://arxiv.org/abs/2602.11410
[vlm]: https://arxiv.org/abs/2604.24806
[usdb]: https://arxiv.org/abs/2611.02618
[netflix]: https://netflixtechblog.com/distributed-time-travel-for-feature-generation-389cccdd3907
[uber]: https://www.uber.com/blog/michelangelo-machine-learning-platform/
[rules]: https://developers.google.com/machine-learning/guides/rules-of-ml
[chronon]: https://chronon.ai/test_deploy_serve/Online_Offline_Consistency.html
[snap]: https://eng.snap.com/speed-up-feature-engineering
