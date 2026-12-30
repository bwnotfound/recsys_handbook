---
title: 多场景与多域建模
module: 精排 · 多场景
depth: deep
verified: '2026-11'
milestones:
  - year: 2021
    name: STAR
    org: 阿里
    venue: CIKM 2021
    link: https://arxiv.org/abs/2101.11427
    summary: 每层的权重由共享权重和场景私有权重相乘得到。服务阿里展示广告六十多个业务域。
    adoption: mainstream
    key: true
  - year: 2022
    name: AdaSparse
    org: 阿里
    venue: CIKM 2022
    link: https://arxiv.org/abs/2206.13108
    summary: 用场景特征生成神经元级别的权重，适用于场景数量上千的情况。
    adoption: deployed
  - year: 2022
    name: CTNet
    org: 阿里
    venue: WWW 2023
    link: https://arxiv.org/abs/2208.05728
    summary: 大场景的模型持续向小场景迁移，小场景的模型在此基础上继续训练。
    adoption: deployed
    key: true
  - year: 2023
    name: PEPNet
    org: 快手
    venue: KDD 2023
    link: https://arxiv.org/abs/2302.01115
    summary: 用场景特征生成门控，缩放 Embedding 和各个隐层。
    adoption: mainstream
    key: true
  - year: 2023
    name: HiNet
    org: 美团
    venue: ICDE 2023
    link: https://arxiv.org/abs/2303.06095
    summary: 下层处理场景差异，上层处理任务差异，分两层建模。
    adoption: deployed
  - year: 2025
    name: LFM4Ads
    org: 腾讯
    venue: CIKM 2026
    link: https://arxiv.org/abs/2508.14948
    summary: 上游的基座模型用全部场景的样本预训练，再把表示迁移给各场景自己的模型。
    adoption: deployed
    key: true
  - year: 2026
    name: MDL
    org: 字节
    venue: KDD 2026
    link: https://arxiv.org/abs/2602.07520
    summary: 场景和任务各自做成 token，在统一主干里与特征逐层交互。
    adoption: emerging
  - year: 2026
    name: MTFM
    org: 美团
    venue: KDD 2026
    venueUnverified: true
    link: https://arxiv.org/abs/2602.11235
    summary: 外卖多个业务的行为合成一条序列，共用一个主干，每个业务有自己的输出部分。
    adoption: emerging
  - year: 2026
    name: OneModel
    org: 小红书
    venue: arXiv
    link: https://arxiv.org/abs/2608.18606
    summary: 内容、广告、电商的行为合成一条序列，由同一个模型服务。
    adoption: emerging
---

# 多场景与多域建模

::: tip 本章要点
- 一个平台有很多场景，如不同的页面、点位、业务线。每个场景单独建模，数据被切碎，小场景学不好。全部合并，大场景主导训练，场景差异大时效果反而下降。
- 各代方法的差别在于怎样表达场景之间的差异。先是给每个场景一份私有参数，然后是用场景特征去调制共享的参数，近两年是把场景做成大模型主干里的一个输入，或者用一个上游的基座模型向各场景迁移。
- 公开的结果里，小场景从合并中获益较多，大场景持平。把自然流量的样本直接并入广告模型则有负面的例子。
:::

## 合并还是分开

场景之间有共性。用户的偏好、物品的特性在各个场景是相通的。场景之间也有差异。同一个用户在首页和在购后页的意图不同，点击率的整体水平也不同。

分开建模能照顾差异，代价是每个模型的训练数据变少，维护的模型数量变多。合并建模能利用共性，代价是数据量大的场景主导了训练。阿里的 [STAR](../cards/star.md) 论文对这两种做法各有一句评价：分开会让训练数据少得多，简单合并不能在所有场景上都表现好。

![表达场景差异的三种方式](./images/multi-scenario/three-ways.svg)
*图 1：表达场景差异的三种方式。自绘。*

## 时间线

<Timeline />

## 演进过程

下图是本章各种做法之间的演进关系。箭头上写的是后一种做法针对的问题。

```mermaid
flowchart TD
  A["每个场景一个模型<br/>或者所有场景混在一起"] -->|"小场景数据不够；<br/>混合后分布互相干扰"| STAR["STAR、HiNet<br/>共享参数加场景私有参数"]
  A -->|"联合训练可能<br/>伤害目标场景"| CT["CTNet<br/>大场景向小场景迁移"]
  STAR -->|"参数量随场景数线性增长"| PEP["AdaSparse、PEPNet<br/>用场景信号调制共享参数"]
  PEP -->|"模型做大以后"| FM["基座模型加各场景的下游模型<br/>LFM4Ads"]
  PEP -->|"主干换成统一的 Transformer"| TOK["场景作为 token 进入主干<br/>MDL、MTFM"]
```

### 场景私有参数：STAR 与 HiNet（2021–2023）

阿里展示广告的 [STAR][star] 给每个场景配一份私有的权重。

$$
W_s=W_{\text{共享}}\odot W_{s}^{\text{私有}}
$$

| 符号 | 含义 |
|---|---|
| $W_{\text{共享}}$ | 所有场景共用的权重，用全部样本训练 |
| $W_{s}^{\text{私有}}$ | 场景 $s$ 私有的权重，只用该场景的样本训练 |
| $\odot$ | 逐元素相乘 |
| $W_s$ | 场景 $s$ 实际使用的权重 |

STAR 另有两个设计。归一化层按场景分开统计，因为各场景的数据分布不同。场景 ID 通过一个很浅的辅助网络直接加到输出上，让它对预估值有直接的影响。它服务阿里展示广告的六十多个业务域，整体 CTR 提升 8.0%。

美团的 [HiNet](../cards/hinet.md) 处理场景和任务两个维度同时存在的情况。模型下层区分场景，上层区分任务。它在美团到店餐饮的两个场景上线，订单量分别提升 2.87% 和 1.75%。

这类方法的参数量随场景数线性增长。场景到上千个时不再可行，小场景的私有参数也训练不充分。

::: info 延伸专题
分场景归一化的公式和各场景基线的差别，见[分场景的归一化与校准](./notes/partitioned-norm.md)。场景与任务两个维度怎样组织，见[多场景与多任务同时存在时的结构](./notes/scenario-task-structure.md)。
:::

### 用场景信号调制共享参数：AdaSparse 与 PEPNet（2022–2023）

第二类方法不再给每个场景存一份参数。它用场景的特征作为输入，由一个小网络生成调制信号，作用在共享的参数上。

阿里的 [AdaSparse](../cards/adasparse.md) 生成神经元级别的权重，对不同的场景关掉不同的神经元。论文的离线实验把样本切成五千多个域，线上 CTR 提升 4.63%。

快手的 [PEPNet](../cards/pepnet.md) 是这类方法里用得最广的。它有两个部分，一部分用场景特征生成门控来缩放 Embedding，另一部分用用户和物品的特征生成门控来缩放每一个隐层。论文有一个经验性的结论：把场景特征只作为底层的一个普通输入，效果非常弱。

AdaSparse 的论文和美团的一篇实践文章都观察到，场景不是分得越细越好，分组数超过一定数量后效果下降。这两处都只有离线结果。 <Badge type="info" text="仅离线" />

::: info 延伸专题
归一化层、Embedding、隐层、输出层几个位置的消融对比，见[场景信息注入在哪里最有效](./notes/scenario-injection.md)。
:::

### 大场景向小场景迁移：CTNet（2022）

另一条思路不追求用一个模型服务所有场景，而是让小场景的模型从大场景的模型里获取知识。

淘宝的 [CTNet](../cards/ctnet.md) 用两个塔。源域塔定期用大场景最新的模型初始化并冻结，目标域塔持续用小场景的数据训练，两塔之间用适配层连接。在两个小场景上，CTR 分别提升 2.5% 和 12.3%，GMV 分别提升 7.7% 和 31.9%。

论文的两条经验对小场景很实用。联合训练可能对目标场景的优化有负面影响，所以选择迁移。微调时只迁移 Embedding 比迁移全部参数更好，目标场景已经训好的参数应当保留。

::: info 延伸专题
迁移哪些参数、只训练少量参数的做法、批次里没有小场景样本时的处理，见[小场景与新场景怎样起步](./notes/small-scenario-startup.md)。
:::

### 基座模型与统一主干（2025–2026）

模型做大以后出现了两种新做法。

第一种是上游基座加各场景的下游模型。腾讯广告的 [LFM4Ads](../cards/lfm4ads.md) 用全部场景的样本预训练一个基座模型，其中内容样本占八成、广告样本占两成，再把用户、物品和两者交叉的表示迁移给各场景自己的模型。上线以来全平台 GMV 提升 2.45%。Meta 的广告基础模型 GEM 也是这种结构。

第二种是场景进入统一主干。字节的 [MDL][mdl] 把场景和任务各自做成 token，在主干的每一层与特征 token 交互，用于抖音搜索的三个场景。美团的 [MTFM](../cards/mtfm.md) 把外卖多个业务的行为合成一条序列，共用一个主干，神抢手的订单量提升 2.98%。小红书的 [OneModel](../cards/onemodel.md) 更进一步，同一个模型同时服务内容推荐、广告和电商。

需要澄清一点。模型做大并不等于多场景问题被自动解决了。字节的 [TokenMixer-Large](../cards/rankmixer.md) 论文里，广告、电商、直播三个业务各有一个大模型，分别放大到不同的规模。目前的统一大多发生在一个业务内部。<Badge type="warning" text="判断" />

## 合并对谁有利

公开的几组数据方向一致：小场景受益，大场景持平。

| 来源 | 结果 |
|---|---|
| 美团 MTFM | 离线指标，小流量业务提升 0.60 到 0.93 个百分点，大流量业务持平 |
| 小红书 OneModel | 广告流量约为推荐的五分之一。统一训练后广告的点击 AUC 提升千分之三，推荐不变 |
| Netflix | 只做合并，线上效果不显著 |

线上的证据弱于离线。Netflix 的[论文][netflix]里，单独的合并在线上没有显著效果。OneModel 的线上对照是原来的系统，收益里混有结构升级的部分。

合并也有明确的反例。美团的 [E-CDCTR][ecdctr] 把自然流量的样本直接并入广告模型，广告的离线指标下降，用 STAR 也没有改善。腾讯的 LFM4Ads 里，内容和广告共用一个分支时指标下降，分成两个分支后才转正。

::: info 延伸专题
各篇论文分场景的具体数字、极小场景的反例、判断该不该合并的办法，见[合并还是拆开：分场景的数字](./notes/merge-or-split.md)。
:::

## 一个点位的正样本，能不能给另一个点位用

在首页看到牛奶又划走，随后搜“无乳糖牛奶”并下单。若两个点位共用一个用户和商品的日标签，这条首页曝光也会被记成正样本。预测“今天会不会买”可以这样定义，预测“从这张卡进店并购买”就错了。反过来，把没有进店的人记成店内商品的负样本，也会给店内排序引入一批根本没有机会选择的人。

[京东][more-jj]把主站行为和训练样本引进即时零售，同时保留配送费、距离等独有输入，联合训练后线上只用目标场景的塔打分。哪些信息值得借，可以分三次看。<Badge type="warning" text="判断" />

| 保持目标点位测试样本不变 | 新加的东西 | 如果变差，优先查什么 |
|---|---|---|
| 只用本场景训练，补主站历史 | 行为信息 | 时间有没有穿越，商品能否对齐 |
| 再加入主站训练任务 | 共享参数的梯度 | 主站样本多，更新是否几乎全由主站决定 |
| 比较独立塔和共享输出 | 决策边界 | 两处的正例定义和基础转化率是否一致 |

还要保留只在目标场景出现的人。只评同时用过两个频道的老用户，看不到新用户是否受益。按能否找到主站历史、供给重叠程度和地区分别报结果，常比只报合并后的 AUC 有用。线上拆塔后，拿同一批样本分别走完整图和裁剪图，核对目标塔的分数。共享层若还依赖另一个场景的实时输入，删掉它的输出头并不能省下这次取数。

搜索词能否给推荐复用，见[电商](../scenarios/ecommerce.md)里的七鲜案例。

## 实践评价

::: warning 说明
表中“落地情况”取自论文和官方资料。“主要问题”是我根据公开资料的归纳。
:::

| 做法 | 落地情况 | 主要问题 |
|---|---|---|
| 场景私有参数（STAR、HiNet） | 阿里展示广告、美团到店 | 参数随场景数增长；小场景的私有参数训练不足 |
| 条件调制（PEPNet、AdaSparse） | 快手、阿里广告 | 场景信号只作用在局部 |
| 大场景向小场景迁移（CTNet） | 淘宝多个小场景 | 每个小场景仍要维护自己的模型 |
| 基座加下游（LFM4Ads） | 腾讯广告、Meta 广告 | 需要建设上游模型和迁移链路 |
| 统一主干（MDL、MTFM） | 抖音搜索、美团外卖 | 样本、序列、服务链路都要重建 |

另外有几点经验。

样本权重需要专门处理。美团 MTFM 的[实践文章][mtfm-blog]提到，小业务在一个批次里的样本很少，梯度噪声大，他们改为按批次内各业务的流量占比加权。还有一个细节：有的批次里没有小业务的样本，小业务专属的参数没有梯度，却仍在被权重衰减持续缩小，需要跳过。

场景特征放在哪里，各家只在一点上一致，即只放在底层不够。STAR 让它通过浅层网络直达输出，PEPNet 和 MDL 是逐层注入。没有同等条件下的对比。<Badge type="warning" text="判断" />

合并之后要分场景检查校准。STAR 的论文用各场景的校准比来检查合并模型，因为广告的预估值要乘以出价。

## 对以完单为目标的物品 Feed 的参考

::: tip 说明
这一节是根据公开资料做的推断，不了解你们点位的流量规模和业务构成。
:::

完单样本稀疏，一个常见的做法是把全端的转化样本合进来训练，再在模型里区分场景。淘宝的 [HiRank][hirank] 明确写到，首页的转化率模型使用全平台有购买反馈的样本。<Badge type="warning" text="判断" />

流量不大的点位最可能从共享中获益，公开数据的方向是一致的。合并之后要按点位检查校准比。

把性质不同的流量并进来要谨慎。两个公开的例子都是把自然流量并入广告模型，直接混合伤害了广告的效果。物品 Feed 并入搜索或其他频道的样本时可能遇到同样的问题。比较稳妥的办法是先用大场景的数据预训练，再用本点位的样本微调，E-CDCTR 这样做以后线上 CTR 提升 2.9%；或者像 LFM4Ads 那样用两个分支。<Badge type="warning" text="判断" />

结构的选择可以看点位的数量。只有几个点位时，STAR 这类私有参数的结构够用。点位与其他维度组合到上千时，考虑条件调制。

## 尚未解决的问题

单场景的大模型与多场景的结构哪个更值得投入，还没有清楚的答案。美团 MTFM 的离线对比里，只用单场景数据训练的大模型超过了用多场景数据训练的 STAR 和 PEPNet。

跨业务的统一模型刚刚出现，例子很少。它需要统一样本格式、行为序列和服务链路，工程投入很大。

小场景获益的线上证据仍然不足，现有的数字多数是离线指标。

## 小结

| 阶段 | 时间 | 代表工作 | 场景差异的表达方式 |
|---|---|---|---|
| 私有参数 | 2021–2023 | STAR、HiNet | 每个场景一份私有权重 |
| 条件调制 | 2022–2023 | AdaSparse、PEPNet | 场景特征生成门控，作用在共享参数上 |
| 迁移 | 2022 | CTNet | 大场景的模型向小场景持续迁移 |
| 基座与统一主干 | 2025–2026 | LFM4Ads、MDL、MTFM | 上游基座迁移，或场景作为主干的 token |

**自测**

1. 场景私有参数的方法在什么情况下不再适用？
2. CTNet 为什么选择迁移而不是联合训练？
3. 把自然流量样本并入广告模型，公开的结果怎样，有什么替代做法？

::: details 参考答案
1. 场景数量上千时，参数量随场景数线性增长，小场景的私有参数也训练不充分。
2. 论文认为联合训练可能对目标场景的优化有负面影响。迁移时保留目标场景已经训好的参数。
3. 两个公开的例子里直接混合都使广告指标下降。替代做法是先预训练再微调，或者内容和广告用两个分支。
:::

## 参考

论文：

- [STAR][star]：One Model to Serve All: Star Topology Adaptive Recommender for Multi-Domain CTR Prediction，CIKM 2021
- [AdaSparse][adasparse]：Learning Adaptively Sparse Structures for Multi-Domain Click-Through Rate Prediction，CIKM 2022
- [CTNet][ctnet]：Continual Transfer Learning for Cross-Domain Click-Through Rate Prediction at Taobao，WWW 2023
- [PEPNet][pepnet]：Parameter and Embedding Personalized Network，KDD 2023
- [HiNet][hinet]：Novel Multi-Scenario & Multi-Task Learning with Hierarchical Information Extraction，ICDE 2023
- [E-CDCTR][ecdctr]：Efficient Transfer Learning Framework for Cross-Domain Click-Through Rate Prediction，美团，arXiv 2024
- [LFM4Ads][lfm4ads]：Large Foundation Model for Ads Recommendation，CIKM 2026
- [MDL][mdl]：A Unified Multi-Distribution Learner in Large-scale Industrial Recommendation through Tokenization，KDD 2026
- [MTFM][mtfm]：A Scalable and Alignment-free Foundation Model for Industrial Recommendation in Meituan，KDD 2026
- [OneModel][onemodel]：A Unified Foundation for Platform-Scale Multi-Scenario Ranking，arXiv 2026
- [Netflix 艺术图个性化][netflix]，arXiv 2026
- [HiRank][hirank]：Unified Heterogeneous Feature Interaction via Effective-Rank Scaling for Recommender Systems，淘宝，arXiv 2026

文章：

- [京东，京东 LBS 推荐算法实践][more-jj]
- 美团技术团队，[MTFM 落地实践][mtfm-blog]，2026 年 9 月。有单业务与多业务训练的对照，以及小业务训练不稳定的处理办法。
- 美团技术团队，[HiNet 实践][hinet-blog]，2023 年。HiNet 的中文解读和线上结果。
- Meta Engineering，[Meta's Generative Ads Model (GEM)][gem]，2025 年。跨产品的基座模型怎样迁移到各个下游模型。

[star]: https://arxiv.org/abs/2101.11427
[adasparse]: https://arxiv.org/abs/2206.13108
[ctnet]: https://arxiv.org/abs/2208.05728
[pepnet]: https://arxiv.org/abs/2302.01115
[hinet]: https://arxiv.org/abs/2303.06095
[ecdctr]: https://arxiv.org/abs/2408.16238
[lfm4ads]: https://arxiv.org/abs/2508.14948
[mdl]: https://arxiv.org/abs/2602.07520
[mtfm]: https://arxiv.org/abs/2602.11235
[onemodel]: https://arxiv.org/abs/2608.18606
[netflix]: https://arxiv.org/abs/2608.18322
[hirank]: https://arxiv.org/abs/2610.35318
[mtfm-blog]: https://tech.meituan.com/2026/09/22/Meituan-Foundation-Model-for-Recommendation.html
[hinet-blog]: https://tech.meituan.com/2023/03/23/recommendation-multi-scenario:task.html
[gem]: https://engineering.fb.com/2025/11/10/ml-applications/metas-generative-ads-model-gem-the-central-brain-accelerating-ads-recommendation-ai-innovation/
[more-jj]: https://segmentfault.com/a/1190000043632802
