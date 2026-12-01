---
title: 数据全景：从日志到模型输入
module: 数据与训练 · 全景
depth: broad
verified: '2026-12'
milestones:
  - year: 2012
    name: Twitter 的统一日志
    org: Twitter
    venue: VLDB 2012
    link: https://arxiv.org/abs/1208.4171
    summary: 把各个应用格式不一的日志统一成一种客户端事件，带用户、会话和时间，事件按层级命名。
    adoption: mainstream
  - year: 2013
    name: Photon
    org: Google
    venue: SIGMOD 2013
    link: https://research.google.com/pubs/archive/41318.pdf
    summary: 流式地把点击日志与查询日志拼接起来，处理迟到、乱序和重复。
    adoption: mainstream
    key: true
  - year: 2020
    name: 近重复图片的归并
    org: Pinterest
    venue: WWW 2020
    link: https://arxiv.org/abs/2209.08433
    summary: 把内容相同的图片归并成一个实体，80 亿张图里约 64% 属于某个近重复的簇。
    adoption: deployed
  - year: 2022
    name: 训练数据的存储与读取
    org: Meta
    venue: ISCA 2022
    link: https://arxiv.org/abs/2108.09373
    summary: 描述了从线上日志到训练的整条数据链路，指出存储和预处理的耗电可以超过 GPU 训练本身。
    adoption: mainstream
    key: true
  - year: 2023
    name: 端上的实时信号
    org: 一家外卖平台
    venue: arXiv
    link: https://arxiv.org/abs/2308.03855
    summary: 在手机端用刚发生的点击和停留对候选重新排序，云端把预估的点击率和转化率随候选一起下发。
    adoption: deployed
  - year: 2025
    name: 请求级的样本
    org: Meta
    venue: arXiv
    link: https://arxiv.org/abs/2508.05640
    summary: 日志的粒度从一次曝光一条改成一次请求一条，用户侧的特征只存一份。
    adoption: deployed
    key: true
---

# 数据全景：从日志到模型输入

::: tip 本章要点
- 一条数据从产生到被模型用掉，经过五个环节：源头、实体与键、加工、交付、使用。精排工程师日常遇到的数据问题，大多可以归到其中一个环节。
- 有五个问题贯穿所有环节：时间、缺失、版本、成本、质量。每个环节都要回答一遍。
- 源头不只有埋点日志。价格、库存、营业状态来自业务系统，天气、节假日来自外部，它们更新的方式和出错的方式都与行为日志不同。
:::

这一章是第三部分的地图。后面几章各讲其中一块，这里先把整体的样子和几个共用的概念讲清楚。

## 一次请求留下什么

用户打开页面，系统返回一屏物品，用户看了几个、点了一个、下了单。这个过程在三个地方留下数据。

| 产生的地方 | 留下的数据 | 内容 |
|---|---|---|
| 服务端 | 请求日志 | 谁、什么时候、在哪个页面、带着什么上下文 |
| 服务端 | 下发日志 | 返回了哪些候选，各自的预估分，用的是哪个版本的模型 |
| 服务端 | 特征快照 | 打分那一刻模型实际用到的特征值 |
| 客户端 | 曝光日志 | 哪些物品真的出现在屏幕上 |
| 客户端 | 行为日志 | 点击、停留、滑动、收藏 |
| 业务系统 | 订单与履约记录 | 下单、支付、完成、取消 |

这些数据靠标识串起来。公开的系统几乎都给每次请求一个唯一的标识，客户端上报曝光和行为时带上它。Facebook 的样本拼接、字节的 [Monolith](../cards/monolith.md) 都按请求标识配对，见 [3.4 节](./samples.md)。

```mermaid
flowchart LR
  REQ["请求"] --> SVC["打分服务"]
  SVC --> L1["下发日志<br/>特征快照"]
  SVC --> APP["客户端"]
  APP --> L2["曝光与行为日志"]
  APP --> BIZ["业务系统<br/>订单、履约"]
  L1 --> JOIN["按请求标识拼接"]
  L2 --> JOIN
  BIZ --> JOIN
  JOIN --> SAMPLE["训练样本"]
  L2 --> FEAT["特征加工"]
  BIZ --> FEAT
  FEAT --> STORE["特征存储"]
  STORE --> SVC
```

图里有一个环：行为日志加工成特征，特征供下一次打分使用，打分的结果又决定了下一批日志。数据问题难查，一部分原因就在这个环上。

## 五个环节

| 环节 | 要回答的问题 | 在哪里讲 |
|---|---|---|
| 源头 | 记下了什么，怎样记的 | 本章 |
| 实体与键 | 数据挂在谁身上，粒度多细 | 本章 |
| 加工 | 日志怎样变成特征和标签 | [3.2](./feature-production.md)、[3.3](./feature-processing.md)、[3.4](./samples.md) |
| 交付 | 存在哪里，怎样到达训练和打分 | [3.2](./feature-production.md)、[4.2](../systems/training-infra.md) |
| 使用 | 样本怎样组织，用多少数据，多久更新一次 | [3.4](./samples.md)、[3.5](./online-learning.md) |

## 五个贯穿的问题

| 问题 | 含义 | 典型的出错方式 | 在哪里讲 |
|---|---|---|---|
| 时间 | 每个值是什么时刻的，线上当时看得到吗 | 特征穿越 | [3.6](./consistency.md) |
| 缺失 | 没有值与值是 0 的区别 | 默认值被当成真实值 | [3.3](./feature-processing.md)、[3.7](./data-quality.md) |
| 版本 | 定义、词表、上游模型变了以后怎么办 | 上游向量换版本，下游效果下降 | [3.3](./feature-processing.md)、[模型产出的特征与版本](./notes/upstream-features.md) |
| 成本 | 存、取、算各花多少 | 特征只增不减 | [3.2](./feature-production.md)、[3.3](./feature-processing.md) |
| 质量 | 怎样知道数据是对的 | 上游悄悄改了格式 | [3.7](./data-quality.md) |

这五个问题不属于某一个环节。例如“版本”：特征的定义有版本，分桶边界和词表有版本，上游模型产出的向量有版本，语义 ID 的码本也有版本。每一处都要回答换了版本以后怎么办。

## 源头

### 三类来源

| 来源 | 例子 | 怎样更新 | 常见的问题 |
|---|---|---|---|
| 行为日志 | 曝光、点击、停留 | 客户端上报，持续产生 | 迟到、丢失、重复 |
| 业务数据 | 价格、库存、营业状态、订单 | 业务系统里随时被修改 | 只有当前值，没有历史值 |
| 外部数据 | 天气、节假日 | 定期同步 | 覆盖不全，口径变化 |

业务数据容易被忽略。它不是日志，业务库里通常只保存当前的状态。一个物品上周的价格是多少，如果当时没有记下来，事后查不到。离线回溯特征时用了现在的价格，就是一种穿越。<Badge type="warning" text="判断" />

### 日志的质量

**迟到和乱序是常态。** Google 的 [Photon][photon] 是流式拼接两条日志的系统，用于广告计费。论文说点击相对于查询可以迟到任意长的时间，查询日志有时反而比点击日志到得晚。它的要求是 99.9999% 的事件在几秒内拼上，全部事件在几小时内拼上。线上 90% 的事件在 7 秒内完成，拼接以后的丢失率低于 0.0001%。为了去重，系统要记住见过的事件标识，这份记录只保留若干天，迟到超过这个期限的事件直接丢弃。

这是计费系统的标准，推荐的日志通常做不到这么严。客户端的日志一般先缓存在本地，网络合适时再上传，所以有延迟，应用被关掉时还会丢。<Badge type="tip" text="共识" /> 客户端日志的丢失率和重复率，我没有找到哪家公司公开过实测的数字。

**清洗规则。** 公开的规则很少，阿里的 [EGES][eges] 论文里有一组：停留不到 1 秒的点击当作误点删掉；三个月内购买超过 1000 件或点击超过 3500 次的用户当作异常过滤。过滤前后模型效果差多少，没有公开的工业数字。

**训练和服务读的可能不是同一条管道。** Meta 2026 年的一篇[论文][memlayer]记录了 Instagram Reels 粗排阶段的一个问题：训练读的是日志流里打分那一刻的物品特征，线上服务读的是另一张回填有几小时延迟的表。两边的数据源不同，训练时的归一化熵与线上的相差 5% 到 12%。这不是穿越，离线的每个值都是对的，只是线上用的不是这一份。

### 三种时间

一条数据有三个时间，经常被混用。

| 时间 | 含义 |
|---|---|
| 事件时间 | 事情实际发生的时刻 |
| 到达时间 | 日志到达服务端的时刻 |
| 可见时间 | 数据加工完成、线上可以读到的时刻 |

例如用户在 10:00:00 点击了一个物品。日志在 10:00:40 到达服务端，10:02:00 进入特征存储。10:01:00 用户又发起一次请求，线上打分时还读不到这次点击。离线回溯特征时如果按事件时间取“请求时刻之前的所有行为”，就把这次点击算了进去。训练看到了线上看不到的东西。

[3.6 节](./consistency.md)里的穿越，多数是这三个时间没有分清造成的。客户端的时钟可能不准，事件时间通常要用服务端的接收时间来校正。<Badge type="tip" text="共识" />

## 实体与键

特征和统计都挂在某个实体上：用户、物品、商家、类目。实体怎样标识、粒度多细，决定了数据是集中还是分散。

**同一个东西有多个标识，行为就被拆散了。** DoorDash 的[论文][doordash]描述了这种情况：同一件商品在不同商家那里各有一个 ID，每个 ID 下的行为数据都很少。他们用内容向量给商品生成分层的语义 ID，把语义 ID 的前缀当作聚合统计的键，相当于把同类商品的行为合在一起算。21 天的线上实验里，商品栏的平均加购率提升 5.5%。这次实验同时上线了其他特征，提升不能全部归到这一项。

Pinterest 做的是图片的归并。他们在 80 多亿张图里检测近似重复，得到约 9 亿个簇，约 64% 的图属于某个簇。把同一个簇当作一个实体以后，首页和搜索去重的互动指标分别提升 7% 和 11%。

**标识的含义会变。** EGES 的论文提到，淘宝的卖家会持续修改商品的信息，同一个 ID 可能变成一件完全不同的商品。论文的处理是把这类 ID 剔除。

**用户的身份不总是可得。** 未登录的用户和第一次来的用户没有可用的历史。Airbnb 2026 年的一篇[论文][airbnb-prox]用地理位置代替个人标识：按 IP 对应的位置，把大约 1000 个邻近的用户归成一组，用这一组的聚合行为作特征。营销落地页上首次预订的用户提升 2.0%。论文也提到这个键不稳定，约 15% 的 IP 在不同的日期对应到不同的位置。

多人共用一个账号的问题，我没有找到带线上数字的工业资料。

**地点和时段也是实体。** 本地生活的业务里，地理块、商圈、餐段起着和类目一样的作用，统计特征同样挂在它们上面，见 [7.2 节](../scenarios/local-services.md)。

实体之间通常有层级：物品属于商家，商家属于品类。细粒度的数据稀疏时，可以退到上一层去取统计，见[统计特征的口径](./notes/stat-features.md)。

## 日志的粒度

样本可以一次曝光记一条，也可以一次请求记一条。前者是传统的做法，每条样本带着一份完整的用户特征。

Meta 的[论文][roo]统计，一次请求通常产生 4 到 7 条曝光样本，用户特征在每一条里重复存一遍。他们把日志改成一次请求一条：用户侧的特征存一份，候选的特征存成一个数组。三个产品上，同样的存储能放下的样本量分别多了 43%、150%、100%。召回模型的训练吞吐最高提升到原来的 6.7 倍。

数据在训练成本里的占比比想象的大。Meta 的另一篇[论文][dsi]说，训练数据的存储和预处理消耗的电力可以超过 GPU 训练本身。

粒度的选择还影响模型怎样训练。按请求或按用户组织样本以后，一条样本里有多个候选，谁能看见谁要专门设计，见[候选的摆放、掩码与样本的组织](../ranking/notes/candidate-layout.md)。

::: details 延伸：端上的数据
有一类信号只有客户端拿得到：滑动的速度，物品在屏幕上停留了多久，当前的网络状况。把它们传回服务端再用，延迟是几十秒到几分钟。在手机上直接用，延迟是毫秒级。

一家外卖平台的[论文][mobile]描述了首页的做法。云端打完分以后，把每个候选的预估点击率和转化率随候选一起下发。手机上的小模型结合刚发生的点击序列、停留时长、曝光位置重新排序。端上的计算记录再回传给服务端，用来训练。五天的线上实验里，订单量提升 0.61%，净成交额提升 0.26%。

这样做以后日志要多记一类东西：端上模型打的分和它的版本。用户最终看到的顺序由端上决定，服务端的下发日志已经不能代表实际的展示。短视频里的同类做法见 [7.5 节](../scenarios/video.md)。
:::

## 时间线

<Timeline />

## 与精排的关系

精排模型的输入和标签全部来自这条链路。模型结构相同的两个团队，效果的差距常常来自数据：曝光记得准不准，特征是不是请求时刻的值，同一个物品的行为有没有被拆散。

精排工程师不一定负责这条链路上的每个环节，但需要知道自己用的每一份数据是哪个环节产出的、多久更新一次、出了问题找谁。Google 的《[机器学习规则][rules]》第 11 条的要求是每一列特征都要有负责人和文档。

## 对以完单为目标的物品 Feed 的参考

::: tip 说明
这一节是根据公开资料做的推断，不了解你们的数据链路。
:::

订单和履约记录来自业务系统，与埋点日志是两条链路，要靠订单号和请求标识关联起来。关联不上的订单会变成缺失的正样本。这个关联率值得作为一项固定的监控。<Badge type="warning" text="判断" />

价格、是否可售、预计的时长这类会变的属性，要在请求时刻记下取值。只从业务库里查当前值，离线回溯出来的特征是错的。<Badge type="warning" text="判断" />

物品的粒度影响统计特征的稀疏程度。同一件商品在不同的商家或城市是不是同一个 ID，决定了完单这种稀疏的行为是集中在少数 ID 上还是分散在很多 ID 上。分散时可以在更粗的粒度上另算一份统计。<Badge type="warning" text="判断" />

## 尚未解决的问题

日志质量对模型效果的影响几乎没有公开的量化。丢失率、重复率、作弊流量过滤前后的对比，都找不到工业数字。

用户身份的打通（登录前后、多个设备、多人共用）公开资料很少。

## 小结

| 环节或问题 | 要点 | 公开的依据 |
|---|---|---|
| 源头 | 行为日志、业务数据、外部数据三类 | Photon 对迟到和重复的处理 |
| 时间 | 事件时间、到达时间、可见时间要分清 | [3.6 节](./consistency.md)的穿越案例 |
| 实体 | 粒度决定数据集中还是分散 | DoorDash、Pinterest 的归并 |
| 日志的粒度 | 一次请求一条比一次曝光一条省存储和计算 | Meta：一次请求 4 到 7 条曝光 |
| 两条管道 | 训练和服务读的数据源要是同一份 | Meta：归一化熵相差 5% 到 12% |

**自测**

1. 一条点击数据的事件时间、到达时间、可见时间各指什么？离线回溯特征时用错了会怎样？
2. 业务数据（价格、库存）与行为日志相比，用作特征时多了什么风险？
3. 同一件商品在不同商家下有不同的 ID，对统计特征有什么影响？

::: details 参考答案
1. 事件时间是点击实际发生的时刻，到达时间是日志到达服务端的时刻，可见时间是数据加工完、线上可以读到的时刻。离线回溯时按事件时间取数，会把线上当时还读不到的行为算进去，训练看到了线上看不到的信息。
2. 业务库通常只保存当前的状态。请求时刻没有把取值记下来的话，事后查到的是现在的值，用它回溯历史样本就是穿越。
3. 行为被拆散到多个 ID 上，每个 ID 下的数据都很少，统计出来的比率不可靠。可以在更粗的粒度上（同类商品、语义 ID 的前缀）另算一份。
:::

## 参考

论文：

- [The Unified Logging Infrastructure for Data Analytics at Twitter][twitter-log]，VLDB 2012
- [Photon][photon]：Fault-tolerant and Scalable Joining of Continuous Data Streams，Google，SIGMOD 2013
- [EGES][eges]：Billion-scale Commodity Embedding for E-commerce Recommendation in Alibaba，KDD 2018
- [Evolution of a Web-Scale Near Duplicate Image Detection System][pinterest-dup]，Pinterest，WWW 2020
- [Understanding Data Storage and Ingestion for Large-Scale Deep Recommendation Model Training][dsi]，Meta，ISCA 2022
- [Mobile Supply][mobile]：The Last Piece of Jigsaw of Recommender System，arXiv 2023
- [Request-Only Optimization for Recommendation Systems][roo]，Meta，arXiv 2025
- [One Hierarchy, Two Systems][doordash]：Semantic Product IDs for Discovery-Surface Ranking and Search-Page Query Reformulation，DoorDash，arXiv 2026
- [Proximity Features][airbnb-prox]：Privacy-Compliant Cold-Start Personalization at Airbnb，KDD 2026 研讨会
- [Memory Layer][memlayer]：Train the In-Model Cache for Recommendation Models，Meta，arXiv 2026

文章：

- Google，[Rules of Machine Learning][rules]。第 11 条讲特征的负责人和文档，第 29 条讲保存线上打分时用到的特征。

[twitter-log]: https://arxiv.org/abs/1208.4171
[photon]: https://research.google.com/pubs/archive/41318.pdf
[eges]: https://arxiv.org/abs/1803.02349
[pinterest-dup]: https://arxiv.org/abs/2209.08433
[dsi]: https://arxiv.org/abs/2108.09373
[mobile]: https://arxiv.org/abs/2308.03855
[roo]: https://arxiv.org/abs/2508.05640
[doordash]: https://arxiv.org/abs/2608.20640
[airbnb-prox]: https://arxiv.org/abs/2607.12246
[memlayer]: https://arxiv.org/abs/2607.25110
[rules]: https://developers.google.com/machine-learning/guides/rules-of-ml
