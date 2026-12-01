---
title: 特征的产出与取用
module: 数据与训练 · 特征
depth: deep
verified: '2026-12'
milestones:
  - year: 2010
    name: 搜索广告的点击反馈特征
    org: Yahoo
    venue: WSDM 2010
    link: https://www.wsdm-conference.org/2010/proceedings/docs/p351.pdf
    summary: 按展示位置修正的点击统计，在广告组、计划、账户几个层级上分别聚合，连同数据量一起输入模型。
    adoption: mainstream
  - year: 2017
    name: Michelangelo
    org: Uber
    venue: 官方博客
    link: https://www.uber.com/blog/michelangelo-machine-learning-platform/
    summary: 特征库同时供训练和线上使用。批处理的特征每天或每几小时更新，流式的特征近实时更新。
    adoption: mainstream
  - year: 2022
    name: RecD
    org: Meta
    venue: MLSys 2023
    link: https://arxiv.org/abs/2211.05239
    summary: 同一次会话的多条样本里八成的特征值是重复的。把它们聚在一起存储和训练。
    adoption: deployed
  - year: 2023
    name: TransAct
    org: Pinterest
    venue: KDD 2023
    link: https://arxiv.org/abs/2306.00248
    summary: 实时的行为序列与每天更新的用户向量配合使用，前者的贡献是后者的三倍多。
    adoption: deployed
    key: true
  - year: 2023
    name: SUM
    org: Meta
    venue: WWW 2024
    link: https://arxiv.org/abs/2311.09544
    summary: 少数几个上游模型产出用户向量，供几百个下游排序模型当作特征使用，并处理了向量换版本的问题。
    adoption: deployed
  - year: 2026
    name: 按请求分解的特征交叉
    org: Taboola
    venue: arXiv
    link: https://arxiv.org/abs/2605.27450
    summary: 只依赖上下文的计算从每个候选一次改为每个请求一次，结果与原模型完全相同。
    adoption: deployed
  - year: 2026
    name: ROCS
    org: Meta
    venue: arXiv
    link: https://arxiv.org/abs/2607.27744
    summary: 请求侧的计算在候选之间共享，尽量推迟请求与候选的交互。
    adoption: deployed
    key: true
---

# 特征的产出与取用

::: tip 本章要点
- 特征按来源分五类：属性、统计、行为序列、其他模型的输出、链路信息。按产出的时效分三档：离线批处理、近线流式、请求时现算。需要聚合的计算基本不在请求时做。
- 线上的成本结构决定了特征的代价：用户和上下文的特征一次请求取一遍，物品和交叉特征每个候选取一遍。2026 年几篇论文的线上数字说明，把只依赖请求的计算从“每个候选一次”改成“每个请求一次”，可以省下三到五成的时延或容量。
- 一个新特征要拿到历史样本有两条路：先上线落盘、等日志积累，或者离线回溯重算。前者与线上一致但要等几周，后者快，但必须保证每条样本只用到它那个时刻之前的数据。
:::

[2.2 节](../ranking/features-embedding.md)讲特征进了模型以后怎样表示。这一章讲之前的事：特征从哪里来，多久更新一次，线上怎样取，新特征怎样试。怎样处理和取舍在[下一章](./feature-processing.md)。

## 特征从哪里来

| 来源 | 例子 | 怎样产出 | 要注意的 |
|---|---|---|---|
| 属性 | 物品的类目和价格，用户所在的城市 | 从业务系统同步 | 价格、库存、营业状态会变，要用请求时刻的值 |
| 统计 | 物品近 7 天的点击率，用户对某个品类的转化率 | 把行为日志按实体和时间窗聚合 | 窗口、平滑、穿越 |
| 行为序列 | 用户最近点击的物品 | 把行为日志按用户归集 | 存储和传输的成本随长度增长 |
| 其他模型的输出 | 预训练的用户向量，内容向量，内容标签 | 上游模型离线或近线推理 | 上游换版本以后下游怎么办 |
| 链路信息 | 候选来自哪一路召回，展示在第几位 | 处理请求的过程中产生 | 必须在请求时写进日志；线上打分时拿不到的不能直接用 |

五类里数量最多的通常是统计特征。Snap 的[工程博客][snap]说，聚合类的特征有时占到模型信号的八成以上，一个典型的业务有上千个。它们怎样算才可靠，见[统计特征的口径](./notes/stat-features.md)。

其他模型的输出是一类特殊的特征，它带有版本。上游模型每次重训，向量空间都会变，见[模型产出的特征与版本](./notes/upstream-features.md)。

链路信息的公开证据最少。[YouTube 2016 年的论文][youtube]说，把召回阶段的信息作为特征传给排序很关键，例如候选来自哪个召回源、召回给了多少分。这句话被广泛引用，论文没有给消融，我也没有找到其他公司公开过这类特征的收益。<Badge type="warning" text="判断" /> 展示位置的用法见 [3.6 节](./consistency.md)。

各类业务常用哪些特征，见[各场景的特征](./notes/scenario-features.md)。

## 三档时效

| 档位 | 延迟 | 放什么 |
|---|---|---|
| 离线批处理 | 几小时到一天 | 长窗口的统计，画像，预训练的向量 |
| 近线流式 | 几秒到几分钟 | 短窗口的统计，最近的行为 |
| 请求时现算 | 当次请求 | 上下文，特征的变换和组合，用户与候选的匹配 |

Uber 的 [Michelangelo][uber] 是较早公开这种分层的平台。它举的例子是餐厅的备餐时长：近 7 天的平均值由批处理计算，每天或每几小时导入线上的存储；近 1 小时的平均值由流式任务从消息队列里聚合出来。两者都是模型的特征。

**聚合不在请求时做。** 请求时现算的是变换和组合，例如归一化、两个特征相除、用候选的类目去查用户的类目偏好表。“近 24 小时的点击数”这种聚合如果在请求时扫原始日志，时延承受不了。Snap 的做法是流式任务持续产出分钟级的小块，批处理产出小时级以上的大块，取值的时候把覆盖这个时间窗的块合并起来。Airbnb 开源的 Chronon 是同样的设计。

**长期和近期分开产出。** Pinterest 首页的[排序模型][transact]同时用两种用户信号：一个每天批量更新的用户向量，代表长期兴趣；用户最近 100 条行为组成的实时序列，由流式任务校验、去重后入库，请求时取出。离线消融里，去掉实时序列指标掉 8.59%，去掉批量的用户向量掉 2.46%。两者都保留。

## 时效值多少

同一个特征从天级改到小时级、分钟级各值多少，公开的分档实验几乎没有。能找到的是“有没有实时信号”的对比。

- Pinterest 上线实时序列模型以后，首页的收藏量提升 11.0%。论文还提到，模型不重训的话，这个收益在两周里逐渐衰减，所以他们每周重训两次。实时特征要与重训的频率配套。
- 长视频平台 Tubi 的用户特征每天更新一次。他们在推理时把用户当天的观看记录补进去，不重训模型，核心互动指标提升 0.47%（[论文][tubi]）。
- 上游模型产出的用户向量如果有延迟，下游会受影响。Meta 的测量是陈旧 1、6、24 小时，下游的归一化熵分别变差 0.10%、0.27%、0.55%，见 [2.11 节](../ranking/scaling.md)。

也有离线有收益、线上没有的例子。Airbnb 的 [JourneyFormer][journeyformer] 把序列的推理改成实时以后，离线指标提升 5% 以上，线上没有体现出来。

延迟造成损失的案例见[附录](../appendix/misc.md)里 DoorDash 和 Whatnot 的两条。

## 线上怎样取：按请求还是按候选

一次请求要给 $N$ 个候选打分。特征的成本分成两部分。

$$
\text{成本}\approx c_u+N\cdot(c_i+c_x)
$$

| 符号 | 含义 |
|---|---|
| $c_u$ | 用户和上下文特征的成本，一次请求一份 |
| $c_i$ | 一个候选的物品特征的成本 |
| $c_x$ | 用户与一个候选之间的交叉特征的成本 |
| $N$ | 候选数 |

例如 500 个候选。物品侧多加一个特征，线上要多取 500 个值。用户侧多加一个特征，只多取 1 个值。交叉特征每个候选都不同，既不能像物品特征那样预先算好存起来，也不能像用户特征那样只算一次，是三类里最贵的。

特征的数量可以很大。Twitter 2023 年开源的首页推荐[代码][twmixer]里，打分之前有一步专门取特征，说明里写的是大约 6000 个。

取特征和特征计算在一次打分的时延里占多少，我没有找到公开的数字。<Badge type="warning" text="判断" /> 美团外卖广告的[文章][meituan]只说特征量上来以后，读取和计算的耗时明显上升。

### 用户侧只算一次

模型的常见写法是先把用户特征复制 $N$ 份，与每个候选的特征拼在一起，再整批送进网络。这样只依赖用户和上下文的那部分计算被重复了 $N$ 次。2026 年有三篇论文处理这个问题，都有线上数字。

| 来源 | 做法 | 线上结果 |
|---|---|---|
| Taboola | 把特征交叉和第一层全连接里只涉及上下文的项拆出来，每个请求算一次。结果与原模型完全相同 | 时延的中位数和 99 分位下降 30% 和 33%，单实例的吞吐提高 87.5% |
| Meta 的 ROCS | 请求侧走一条单独的通路，候选侧读取它的结果，两者的交互尽量靠后 | 短视频排序主指标 +0.04%，容量省 32%；广告排序指标持平，容量省 38% |
| 字节的 MixFormer | 用户侧和物品侧的 token 分开，用掩码不让物品侧的信息流进用户侧 | 计算量减少约 36%，离线指标不变 |

Taboola 的论文写明了适用范围。候选侧的特征越多，能拆出来的比例越小，收益越低。用候选去查询行为序列的那类结构，历史的表示随候选而变，拆不了。

行为序列上的同类做法是缓存键值，见[用户侧计算复用与 KV cache](../cards/user-side-reuse.md)和 [4.3 节](../systems/inference.md)。把一次请求的多个候选放进同一条序列的摆法，见[候选的摆放、掩码与样本的组织](../ranking/notes/candidate-layout.md)。

这件事对特征设计的含义是：交叉特征最贵，但它也是丢掉以后损失最大的一类。美团的 [MTGR](../cards/mtgr.md) 去掉用户与候选的交叉统计，效果低于原有模型，见 [2.11 节](../ranking/scaling.md)。精排的特征预算应当优先留给它们。<Badge type="warning" text="判断" />

## 新特征怎样拿到历史样本

想到一个新特征，要先有带这个特征的历史样本才能训练和评估。有两条路。

| 做法 | 过程 | 优点 | 代价 |
|---|---|---|---|
| 先上线落盘 | 把特征的计算部署到线上，打分时把取值写进日志，等日志积累 | 训练用的值就是线上用的值 | 要等；没用的特征也占了线上资源 |
| 离线回溯 | 用历史数据，按每条样本的时刻重新算出这个特征 | 当天就能试 | 要保证只用到那个时刻之前的数据 |

Snap 的博客把两条路的差别说得很具体。先落盘的做法，工程师要等几周的日志才能训练第一个模型。他们后来改为离线回溯。

回溯的难点是按时间点取值。最直接的想法是把每个对象在每个时刻的特征值都存下来，Snap 算过这笔账：1 亿个对象、每分钟一个值、存 30 天，是 4.32 万亿条，不可行。他们的做法是线上取特征的时候顺带记下一个版本指针，表示当时已经入库的最新时间块是哪一个。离线回溯时，聚合到这个时间块为止。

需要记版本指针的原因是滑动窗口的特征会自己变。“近 24 小时的点击数”即使没有新的点击，随着时间推移，旧的点击滑出窗口，值也在变。离线重算时不知道线上当时算到了哪里，就对不上。

美团外卖广告的做法介于两者之间。原来的方案是对全部请求计算特征再与曝光拼接，样本要到第三天才就绪。改造以后，样本流里只保留上下文和实时特征，曝光之后再去补录离线特征。补录的请求量不到线上的 20%，消息队列的存储下降十倍以上。

不论走哪条路，上线以后都要核对离线算的值与线上实际用的值是否一致，方法见 [3.6 节](./consistency.md)。

## 存在哪里

这一节只讲存储的选择对算法意味着什么，系统的细节见 [4.2 节](../systems/training-infra.md)。

| 存什么 | 通常放在哪 | 对算法的含义 |
|---|---|---|
| 训练样本，离线特征 | 按列存储的数据表 | 一个训练任务只读一小部分列；加一个新特征不必重写整张表 |
| 线上的用户和物品特征 | 键值存储 | 一次读取是毫秒级；批量导入和实时更新并存 |
| 行为序列 | 专用的存储 | 长序列放不进普通键值存储的一条记录里，要按类目建索引或分冷热层 |
| 热门物品的特征 | 打分服务的本地内存 | 不占网络往返；更新要靠推送 |

几个量级。Meta 的一篇[论文][dsi]说，一个训练任务只读取表里 9% 到 11% 的特征，所以样本表按列存，每个特征单独成列。Uber 的博客说，模型用到线上存储里的特征时，打分的 95 分位时延在 10 毫秒以内，不用时在 5 毫秒以内。

样本怎样存也影响成本。同一次请求的几条样本带着同一份用户特征。Meta 的 [RecD][recd] 统计过：一次会话平均产生 16.5 条样本，其中 80% 的特征值与同一会话的其他样本完全相同。把同一会话的样本聚在一起存，压缩比最高提高到原来的 3.7 倍；训练时相同的值只处理一次，吞吐提高 1.25 到 2.5 倍。把样本按用户或请求聚合起来训练是同一个思路，它带来的泄漏问题见[候选的摆放、掩码与样本的组织](../ranking/notes/candidate-layout.md)。

## 时间线

<Timeline />

## 与精排的关系

精排是特征最多的环节。召回和粗排受时延限制，用不了多少交叉特征，逐候选的交叉统计主要在精排用。

精排工程师日常的很大一部分工作是特征迭代。美团的那篇文章提到，特征优化占了算法人员提升模型效果的工作时间的四成。知道一个特征属于哪一档时效、取一次的成本落在哪一项，可以在动手之前判断它值不值得做。

## 对以完单为目标的物品 Feed 的参考

::: tip 说明
这一节是根据公开资料做的推断，不了解你们的特征体系。
:::

会变的属性要用请求时刻的值。价格、是否可售、预计多久送到或到达，这些来自业务系统，不是埋点日志，更新的方式和出错的方式都和行为数据不同。离线回溯时用了当前的值而不是当时的值，是一种不容易发现的穿越。<Badge type="warning" text="判断" />

转化类的统计不必追求实时。完单本身有延迟，分钟级的完单统计里大部分完单还没有回流。点击、加购这类即时行为的短窗口统计更适合放在近线。<Badge type="warning" text="判断" />

候选少的点位，用户侧只算一次的收益有限，交叉特征的成本也相对可以承受。候选数在几十个以内时，特征预算可以更多地给交叉统计。<Badge type="warning" text="判断" />

新特征先离线回溯，确认有收益再上线落盘。回溯出来的样本只用于判断方向，正式训练的样本以落盘的为准。<Badge type="warning" text="判断" />

## 尚未解决的问题

特征时效的收益缺少分档的公开数据。哪类特征从天级做到分钟级是值得的，各家只能自己实验。

链路信息作为特征几乎没有公开的证据。

按时间点取值没有通用的做法。各家的方案都与自己的存储和计算框架绑定。

## 小结

| 问题 | 要点 | 公开的依据 |
|---|---|---|
| 特征从哪里来 | 属性、统计、序列、其他模型的输出、链路信息 | Snap：聚合特征有时占信号的八成以上 |
| 多久更新 | 离线、近线、请求时三档；聚合不在请求时做 | Uber、Snap、Pinterest 的分层 |
| 时效的价值 | 实时行为序列的收益明确；分档的数据很少 | Pinterest：去掉实时序列 −8.59%，去掉批量向量 −2.46% |
| 线上成本 | 用户侧一次，物品和交叉侧每个候选一次 | Taboola、ROCS：省三到五成的时延或容量 |
| 新特征的样本 | 先落盘，或离线回溯 | Snap：落盘要等几周；回溯靠版本指针 |
| 存储 | 离线按列存，线上键值存储 | Meta：一个任务只读约一成的特征 |

**自测**

1. 用户侧、物品侧、交叉侧各加一个特征，线上多出来的成本有什么不同？
2. “近 24 小时的点击数”为什么不在请求时现算？离线回溯这个特征时为什么需要知道线上当时算到了哪里？
3. 先上线落盘和离线回溯各自的代价是什么？

::: details 参考答案
1. 用户侧的特征一次请求取一个值。物品侧的特征每个候选取一个值，但可以预先算好。交叉特征每个候选都不同，既不能预先算好也不能只算一次，最贵。
2. 请求时扫原始日志做聚合，时延承受不了，所以由流式任务预先聚合成小块。滑动窗口的值会随时间自己变化，离线重算时如果不知道线上取值那一刻聚合到了哪个时间块，算出来的值就与线上不同。
3. 先落盘要等几周的日志才能训练，没用的特征也占了线上资源。离线回溯当天能试，但要保证每条样本只用到它那个时刻之前的数据，否则会穿越。
:::

## 参考

论文：

- [Personalized Click Prediction in Sponsored Search][cheng]，Yahoo，WSDM 2010
- [Deep Neural Networks for YouTube Recommendations][youtube]，Google，RecSys 2016
- [Understanding Data Storage and Ingestion for Large-Scale Deep Recommendation Model Training][dsi]，Meta，ISCA 2022
- [RecD][recd]：Deduplication for End-to-End Deep Learning Recommendation Model Training Infrastructure，Meta，MLSys 2023
- [TransAct][transact]：Transformer-based Realtime User Action Model for Recommendation at Pinterest，KDD 2023
- [SUM][sum]：Scaling User Modeling，Meta，WWW 2024
- [Inference Time Feature Injection][tubi]，Tubi，2025
- [MixFormer][mixformer]，字节，KDD 2026
- [Context Features Are Cheap][taboola]，Taboola，arXiv 2026
- [JourneyFormer][journeyformer]，Airbnb，KDD 2026
- [ROCS][rocs]：Request-Oriented Compute Sharing for Efficient Large-Scale Recommendation，Meta，arXiv 2026

文章：

- Uber Engineering，[Meet Michelangelo: Uber's Machine Learning Platform][uber]，2017 年。特征库的批处理和流式两条产出路径。
- Snap Engineering，[Speed Up Feature Engineering for Recommendation Systems][snap]，2022 年。聚合特征的产出、版本指针和回溯。
- 美团技术团队，[外卖广告大规模深度学习模型工程实践][meituan]，2022 年。样本构建和特征计算的改造。
- Twitter，[首页推荐服务的说明][twmixer]，2023 年开源。请求处理的各个步骤。

[cheng]: https://www.wsdm-conference.org/2010/proceedings/docs/p351.pdf
[youtube]: https://research.google.com/pubs/archive/45530.pdf
[dsi]: https://arxiv.org/abs/2108.09373
[recd]: https://arxiv.org/abs/2211.05239
[transact]: https://arxiv.org/abs/2306.00248
[sum]: https://arxiv.org/abs/2311.09544
[tubi]: https://arxiv.org/abs/2512.14734
[mixformer]: https://arxiv.org/abs/2602.14110
[taboola]: https://arxiv.org/abs/2605.27450
[journeyformer]: https://arxiv.org/abs/2606.19108
[rocs]: https://arxiv.org/abs/2607.27744
[uber]: https://www.uber.com/blog/michelangelo-machine-learning-platform/
[snap]: https://eng.snap.com/speed-up-feature-engineering
[meituan]: https://tech.meituan.com/2022/07/06/LargeScaleDeepLearningModel-EngineeringPractice-in-MTWaimaiad.html
[twmixer]: https://github.com/twitter/the-algorithm/blob/main/home-mixer/README.md
