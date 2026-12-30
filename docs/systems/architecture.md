---
title: 在线架构与时延预算
module: 系统 · 在线架构
verified: '2026-11'
milestones:
  - year: 2020
    name: COLD
    org: 阿里
    venue: DLP-KDD 2020
    link: https://arxiv.org/abs/2007.16122
    summary: 把粗排模型的设计与算力成本放在一起优化，是算力约束决定模型形态的标准案例。
    adoption: deployed
    key: true
  - year: 2020
    name: DCAF
    org: 阿里
    venue: arXiv
    link: https://arxiv.org/abs/2006.09684
    summary: 按每次请求的价值分配算力，流量高峰时自动收缩，避免整体过载。
    adoption: deployed
  - year: 2023
    name: Twitter 开源推荐算法
    org: Twitter
    venue: GitHub
    link: https://github.com/twitter/the-algorithm
    summary: 公开了从候选来源到轻量排序、精排、过滤、混排的完整链路代码。
  - year: 2023
    name: Instagram Explore
    org: Meta
    venue: 工程博客
    link: https://engineering.fb.com/2023/08/09/ml-applications/scaling-instagram-explore-recommendations-system/
    summary: 四级链路，用向量缓存和低峰期预计算来为更重的模型腾出时延。
    adoption: deployed
  - year: 2023
    name: TransAct 的 GPU 推理
    org: Pinterest
    venue: KDD 2023
    link: https://arxiv.org/abs/2306.00248
    summary: 序列模型在 CPU 上的成本是原来的 32 倍，迁到 GPU 后时延和成本回到原来的水平。
    adoption: deployed
    key: true
  - year: 2024
    name: ERCache
    org: Meta
    venue: arXiv
    link: https://arxiv.org/abs/2410.06497
    summary: 缓存用户表示来节省算力，并在服务失败时用缓存兜底。
    adoption: deployed
  - year: 2025
    name: OneRec V2
    org: 快手
    venue: arXiv
    link: https://arxiv.org/abs/2508.20900
    summary: 用一个生成模型替代召回、粗排、精排三级，单次推理 36 毫秒。
    adoption: emerging
    key: true
  - year: 2026
    name: Adaptive Ranking
    org: Meta
    venue: 工程博客
    link: https://engineering.fb.com/2026/03/31/ml-applications/meta-adaptive-ranking-model-bending-the-inference-scaling-curve-to-serve-llm-scale-models-for-ads/
    summary: 广告排序的大模型上线方案，用户信号按请求计算一次，按请求的复杂程度分流。
    adoption: emerging
---

# 在线架构与时延预算

::: tip 本章要点
- 一次推荐请求要在固定的时延和机器成本内完成。每个环节能用的计算量大致等于时延预算除以候选数，这决定了各环节能用多复杂的模型。
- 时延并不主要花在模型计算上。公开资料多次提到，特征读取和环节之间的数据传输占了很大一部分。
- 2025 年以后预算变得可以调节。GPU、同一请求内共享计算、按请求分流这些手段，让更大的模型能放进原来的时延里。
:::

## 请求经过哪些环节

```mermaid
flowchart LR
  R["请求"] --> A["召回"]
  A --> F["过滤"]
  F --> P["粗排"]
  P --> K["精排"]
  K --> M["重排与混排"]
  M --> O["返回结果"]
  S["特征服务"] -.-> P
  S -.-> K
```

广告请求在精排之后还有竞价和预算控制的环节。Twitter 开源的[代码][twitter]是公开资料里唯一完整的链路实现，从候选来源、轻量排序、精排、过滤到混排都有。

## 公开的时延数字

各公司很少公开整条链路的时延预算。网上流传的“召回多少毫秒、精排多少毫秒”的表格大多出自二手文章，没有可靠出处。能够核实的数字如下。

| 来源 | 数字 | 说明 |
|---|---|---|
| 阿里 [COLD](../cards/cold.md) | 粗排 9.3 毫秒，每秒 6700 次请求 | 对照的双塔内积模型是 2 毫秒、每秒 6 万次以上 |
| 字节 [RankMixer](../cards/rankmixer.md) | 精排模型推理 14.5 毫秒 | 参数加到 11 亿后是 14.3 毫秒。这是模型推理的时延，不是整条链路 |
| 快手 OneRec V2 | 36 毫秒 | 一个模型替代三级链路 |
| 华为 RelayGR | 整条流水线 P99 不超过 135 毫秒 | 留给精排的只有几十毫秒 |
| Meta 广告 Adaptive Ranking | 百毫秒量级 | 博客的原话是有界的时延，没有给精确数字 |

COLD 论文里常被引用的“10 到 20 毫秒”，原文是说精排和粗排都有严格的时延限制，这个数字是举例。

## 时延花在哪里

模型计算、特征读取、网络传输各占多少，我没有找到公开的定量拆解。有三处定性的说法指向同一个结论：数据的读取和搬运往往比模型计算更贵。

- Meta 的广告召回[博客][andromeda]：环节之间的数据搬运，而不是计算，占了时延的很大一部分。把索引匹配、打分、取前若干名放到同一台机器以后，网络流量下降约一百倍。
- 快手 [OneRec](../cards/onerec.md)：线上服务超过一半的资源花在通信和存储上。
- Pinterest 广告：每次请求要处理一万到十万个候选，特征获取是最大的时延来源之一。这一条出自博客的转述，我没有读到原文。

这对模型设计的含义是，增加一个特征的代价不只是模型里多一个输入，还包括线上读取它的时间。<Badge type="warning" text="判断" />

## 时间线

<Timeline />

## 腾出时延的办法

### 缓存与预计算

Meta 的 [Instagram Explore][explore] 在流量低谷为一部分用户预先算好推荐结果。[ERCache][ercache] 缓存用户的表示，省下 42% 到 64% 的算力，代价是表示会过期。论文报告，缓存时间达到十分钟以上，效果开始下降。

阿里的一篇论文让用户侧的计算与召回并行进行，不占用排序阶段的时间。

### 迁到 GPU

Pinterest 的 [TransAct](../cards/transact.md) 论文给出了最完整的一组数字。同样的批大小下，原模型在 CPU 上 22 毫秒；加入序列模块后在 CPU 上要 712 毫秒，成本是原来的 32 倍；迁到 GPU 后是 8 毫秒，成本回到原来的水平。

### 同一请求内共享计算

传统模型的计算量随候选数线性增长。把与用户有关的计算和与候选有关的计算分开，用户侧只算一次，候选越多节省越多。美团的 [MTGR](../cards/mtgr.md)、LinkedIn 的 Feed 排序模型、Meta 的 [Adaptive Ranking][arm] 都采用了这个思路，细节见 [4.3 节](./inference.md)。

### 合并环节

快手的 [OneRec][onerec2] 用一个生成模型替代了召回、粗排、精排三个环节，省去了环节之间的数据传输，见第六部分。

## 过载与降级

线上系统在流量高峰或下游故障时需要降级。公开资料很少，有两份比较具体。

阿里的 [DCAF][dcaf] 按每次请求的价值分配算力，并根据失败率和响应时间实时调节总的算力上限。论文说它在双十一的流量高峰下保持了稳定，在收益相同的情况下节省两成算力。

Meta 的 ERCache 在模型服务失败时用缓存的用户表示兜底，而不是用默认值。降级率平均下降 79.6%，其中一个转化率模型的降级率从 6.5% 降到 0.1%。

模型需要能够在部分输入缺失或过期的情况下给出合理的结果。<Badge type="warning" text="判断" />

## 三十多个点位要维护多少套服务

[京东即时零售][more-jj]公开的改造有两个方向。原先本地业务和全国商品推荐耦合很深，改一次附近商品还要检查主站有没有变化。他们把两条链路拆开，又让本地业务里的门店、商品、门店下的商品列表共用一套模板。能否独立发布和能复用多少计算，是两件可以分开做的事。

[DoorDash][more-ab]把取候选、排序、补全展示信息等步骤抽成算子，用有向无环图描述依赖。比如两个栏目都要店铺信息，可以先把门店编号合并再批量查，返回时按各自的顺序还原。店名相同不代表配送承诺相同，缓存可送范围时还得区分地址和时间。

下表是一种简化设计。<Badge type="warning" text="判断" />

| 请求 | 可以共用 | 必须保留的差别 |
|---|---|---|
| 附近门店 | 地址校验、门店信息 | 候选主键是店，一家店占一行 |
| 附近商品 | 可履约门店、库存服务 | 同一商品在不同店的价格和库存 |
| 进店选品 | 商品特征、计价 | 只在指定门店里取货，缺货不能改推别家 |
| 首页混排 | 上述结果 | 固定入口、跨业务配额和最终位置 |

接入一个新点位时，可以把同一次请求复制给新旧流程，固定候选、模型和库存版本。先按门店或门店商品对比较各步的输入输出，再比较最终卡片。尤其要回放三种容易漏掉的请求。附近确实没有店，查门店超时，店铺有货但商品特征缺失。第一种可以展示空状态，第二种需要记录故障，第三种也许还能用店内销量排序。三种情况都返回空数组，监控就解释不了哪一步丢了供给。

## 与精排的关系

链路给精排划定了三个数：候选有多少条，每条能用多少时间，总共能用多少机器。

精排的结构选择会影响成本的增长方式。计算量随候选数线性增长的结构，和用户侧计算可以共享的结构，候选数增加时的成本差别很大。

## 对以完单为目标的物品 Feed 的参考

转化模型的序列长、标签延迟，推理成本更依赖缓存和请求内共享。Meta 的 Adaptive Ranking 在 Instagram 广告上线后，博客报告转化提升 3%。

精排的预估值如果还要被下游的融合公式或混排使用，下游需要的是数值准确的预估，不只是顺序。<Badge type="warning" text="判断" />

物品的可售、可达状态变化快时，这部分信息适合放在特征服务和候选过滤里实时处理，不适合依赖模型的更新。<Badge type="warning" text="判断" />

## 小结

| 手段 | 做法 | 代价 |
|---|---|---|
| 缓存与预计算 | 用户表示缓存，低峰期预算结果 | 结果会过期 |
| GPU 推理 | 重模型迁到 GPU | 需要配套的工程改造 |
| 请求内共享 | 用户侧只算一次 | 限制了用户与候选的交互方式 |
| 合并环节 | 一个模型替代多级 | 链路要整体重建 |
| 动态算力分配 | 按请求价值分配，过载时收缩 | 低价值请求的效果下降 |

**自测**

1. 为什么说增加一个特征的代价不只在模型里？
2. TransAct 的例子说明了 CPU 和 GPU 推理成本的什么差别？
3. 缓存用户表示有什么代价？

::: details 参考答案
1. 线上要读取这个特征，特征读取和数据传输在时延里占很大一部分。
2. 序列模型在 CPU 上的时延和成本增加了三十多倍，在 GPU 上可以回到原来的水平。
3. 表示会过期。ERCache 的结果是缓存十分钟以上效果开始下降。
:::

## 参考

论文：

- [COLD][cold]：Towards the Next Generation of Pre-Ranking System，DLP-KDD 2020
- [DCAF][dcaf]：A Dynamic Computation Allocation Framework for Online Serving System，阿里，arXiv 2020
- [TransAct][transact]，Pinterest，KDD 2023
- [ERCache][ercache]，Meta，arXiv 2024
- [OneRec-V2 Technical Report][onerec2]，快手，arXiv 2025
- [RelayGR][relaygr]，华为，arXiv 2026

文章：

- [京东，京东 LBS 推荐算法实践][more-jj]
- [DoorDash，Leveraging a Pipeline Design Pattern to Modularize Recommendations][more-ab]
- Twitter，[开源推荐算法代码][twitter]，2023 年。
- Meta Engineering，[Scaling the Instagram Explore recommendations system][explore]，2023 年。
- Meta Engineering，[Meta Adaptive Ranking Model][arm]，2026 年。
- Meta Engineering，[Meta Andromeda 二代][andromeda]，2026 年。广告召回的软硬件协同设计。

[cold]: https://arxiv.org/abs/2007.16122
[dcaf]: https://arxiv.org/abs/2006.09684
[transact]: https://arxiv.org/abs/2306.00248
[ercache]: https://arxiv.org/abs/2410.06497
[onerec2]: https://arxiv.org/abs/2508.20900
[relaygr]: https://arxiv.org/abs/2601.01712
[twitter]: https://github.com/twitter/the-algorithm
[explore]: https://engineering.fb.com/2023/08/09/ml-applications/scaling-instagram-explore-recommendations-system/
[arm]: https://engineering.fb.com/2026/03/31/ml-applications/meta-adaptive-ranking-model-bending-the-inference-scaling-curve-to-serve-llm-scale-models-for-ads/
[andromeda]: https://engineering.fb.com/2026/10/28/ml-applications/meta-andromeda-next-gen-ads-retrieval-gpu-co-design/
[more-jj]: https://segmentfault.com/a/1190000043632802
[more-ab]: https://careersatdoordash.com/blog/pipeline-design-pattern-recommendation/
