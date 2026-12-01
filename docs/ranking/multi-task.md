---
title: 多任务建模
module: 精排 · 多任务
depth: deep
verified: '2026-11'
milestones:
  - year: 2018
    name: MMoE
    org: Google
    venue: KDD 2018
    link: https://dl.acm.org/doi/10.1145/3219819.3220007
    summary: 多个专家网络，每个任务用自己的门控给专家加权。
    adoption: mainstream
    key: true
  - year: 2019
    name: YouTube 多任务排序
    org: Google
    venue: RecSys 2019
    link: https://dl.acm.org/doi/10.1145/3298689.3346997
    summary: MMoE 用于 YouTube 精排，另加一个浅塔处理位置偏差。多个预估分用加权连乘融合。
    adoption: mainstream
  - year: 2020
    name: PLE
    org: 腾讯
    venue: RecSys 2020
    link: https://dl.acm.org/doi/10.1145/3383313.3412236
    summary: 把共享专家和任务专属专家明确分开，逐层提取。提出“跷跷板现象”这个说法。
    adoption: mainstream
    key: true
  - year: 2023
    name: STEM
    org: 腾讯
    venue: AAAI 2024
    link: https://arxiv.org/abs/2308.13537
    summary: 除共享 Embedding 外，再给任务配专属的 Embedding。腾讯广告的转化率模型使用了这个思路。
    adoption: deployed
    key: true
  - year: 2024
    name: HoME
    org: 快手
    venue: KDD 2025
    venueUnverified: true
    link: https://arxiv.org/abs/2408.05430
    summary: 处理 MMoE 在任务很多时出现的专家失衡问题。快手主场景上线。
    adoption: deployed
  - year: 2026
    name: OneRank
    org: Shopee
    venue: KDD 2026
    link: https://arxiv.org/abs/2606.16838
    summary: 多任务结构移进 Transformer 主干，每个任务对应一个 token，逐层更新。
    adoption: emerging
---

# 多任务建模

::: tip 本章要点
- 这一章讲一个模型同时预估多个目标时参数怎样共享、训练时怎样平衡。多个预估值怎样合成最终的排序分，见[下一章](./fusion.md)。
- 参数共享让样本少的任务借用样本多的任务的数据，也可能让任务互相拖累。各代结构的差别在于从哪一层开始把任务分开，这个分开的位置逐渐下移，从任务塔到专家层，再到 Embedding。
- 训练时给各任务的损失加权或调整梯度的方法很多，工业上公开的结果偏负面，固定权重仍是稳妥的起点。
:::

## 两个问题

精排通常要预估多个目标。内容推荐里有点击、时长、点赞、关注，广告里有点击和若干种转化。为每个目标单独训练一个模型成本高，样本少的目标也学不好，所以一般用一个模型同时输出多个预估值。这带来第一个问题：模型的哪些部分各任务共用，哪些部分各任务独有。

线上最终只需要一个排序分。多个预估值要按某种方式合并，这是第二个问题，通常称为多目标融合。

## 时间线

<Timeline />

## 参数共享的演进

下图是参数共享这条线上各种做法之间的演进关系。箭头上写的是后一种做法针对的问题。

```mermaid
flowchart TD
  SB["Shared-Bottom<br/>底层全部共享"] -->|"任务相关性低时互相拖累"| MM["MMoE<br/>多个专家，每个任务一个门控"]
  MM -->|"仍有任务此涨彼跌"| PLE["PLE<br/>共享专家与任务专属专家分开"]
  PLE -->|"Embedding 仍是<br/>所有任务共用"| STEM["STEM<br/>任务专属的 Embedding"]
  PLE -->|"任务到二十多个时<br/>专家失效"| HOME["HoME<br/>归一化、任务分组、额外的门控"]
  HOME -->|"主干换成统一的 Transformer"| OR["OneRank<br/>任务作为 token 并入主干"]
```

![三代多任务结构的参数共享方式](./images/multi-task/sharing.svg)
*图 1：三代结构里共享部分和任务专属部分的划分。任务分开的位置逐渐下移。自绘。*

### Shared-Bottom

最早的做法是底层全部共享，每个任务只有自己的输出塔。任务之间相关性低的时候，共享的底层要同时满足相互冲突的要求，效果会变差，这称为负迁移。

负迁移是否出现取决于场景。Google 的实验里，Shared-Bottom 比单任务模型在满意度指标上高 19.72%。腾讯的实验里，同样的硬共享结构比单任务模型低 1.65%。

### MMoE 与 PLE（2018–2020）

Google 的 [MMoE](../cards/mmoe.md) 把共享的底层换成多个专家网络，每个任务有一个门控，决定自己怎样组合这些专家。

$$
y_k=h_k\Big(\sum_{i=1}^{n} g_{k,i}(\mathbf{x})\,f_i(\mathbf{x})\Big)
$$

| 符号 | 含义 |
|---|---|
| $\mathbf{x}$ | 输入，即特征 Embedding 拼接后的向量 |
| $f_i$ | 第 $i$ 个专家网络，共 $n$ 个 |
| $g_{k,i}(\mathbf{x})$ | 任务 $k$ 给第 $i$ 个专家的权重，由门控网络根据输入算出，各专家的权重之和为 1 |
| $h_k$ | 任务 $k$ 的输出塔 |
| $y_k$ | 任务 $k$ 的预估值 |

不同的任务可以侧重不同的专家，相关的任务共用专家，不相关的任务各用各的。

YouTube 在 2019 年的[论文][youtube]里报告了 MMoE 用于精排的结果，并做了一个按相同计算量的对比。把 Shared-Bottom 加大到与 MMoE 相同的计算量，满意度指标也能提升 1.89%，MMoE 是 3.07%。这说明 MMoE 的收益有一部分来自模型变大，另一部分才来自结构。

腾讯的 [PLE](../cards/ple.md) 发现 MMoE 仍有任务此涨彼跌的情况，论文称之为跷跷板现象。PLE 把专家分成各任务共享的和某个任务专属的两类，并叠加多层。在腾讯新闻的视频推荐上，相对单任务模型，PLE 的播放量提升 4.17%，MMoE 是 1.94%。

::: info 延伸专题
负迁移用什么口径衡量、跷跷板在什么任务组合下出现，见[负迁移怎样诊断，何时拆模型](./notes/negative-transfer.md)。
:::

### 任务专属的 Embedding：STEM（2023）

MMoE 和 PLE 的 Embedding 仍然是所有任务共用的。腾讯的 [STEM](../cards/stem.md) 在共享 Embedding 之外，给任务加上专属的 Embedding。前向计算时每个任务可以看到所有的 Embedding，反向传播时只更新自己的那一份和共享的那一份。

腾讯广告实际使用的方案比每个任务一张表要节省。他们的转化率模型要预估一百多种转化类型，这些类型被分成大约三十个输出塔，共用三张维度分别为 16、32、64 的 Embedding 表。相对单张表的 PLE，三个场景的 GMV 提升 3.9% 到 7.1%。

### 任务很多时的问题：HoME（2024）

快手的精排有二十多个任务。[HoME](../cards/home.md) 的论文报告了 MMoE 在这种规模下的两个问题。一些专家的输出绝大部分是零，等于没有起作用。共享的专家可能被某一个任务独占。HoME 用归一化、任务分层和额外的门控来处理，从 2024 年 3 月起在快手上线。

::: info 延伸专题
专家坍缩、退化、欠拟合的现象和修复的消融，见[专家与门控的失效与修复](./notes/expert-gate-failures.md)。几十上百个任务怎样分组、新任务怎样接入，见[任务很多时的结构与新任务的接入](./notes/many-tasks.md)。
:::

### 并入主干（2026）

统一主干出现以后，多任务结构也在向主干里移动。Shopee 的 [OneRank][onerank] 让每个任务对应一个 token，在 Transformer 的每一层与特征 token 一起更新，并限制任务之间的梯度相互影响。这个方向还很新。

## 训练时怎样平衡各任务

各任务的损失加在一起训练时，需要给每个任务一个权重。学术界有很多自动调整权重或修改梯度的方法，如不确定性加权、GradNorm、PCGrad。它们在推荐场景缺少线上证据，公开的工业结果偏负面。

Google 的一篇[论文][xin]在机器翻译和图像任务上比较了几种梯度类方法，结论是它们的结果都落在固定权重通过调参能达到的范围之内。这篇论文没有测推荐任务。Meta 在自己的模型上测试了多种方法。广告模型上平均效果为负，不确定性加权是 −0.081%，PCGrad 是 −0.159%；信息流模型上这两种方法是正的。 <Badge type="info" text="仅离线" />Meta 的这篇[论文][multibalance]还提到，对共享参数做梯度平衡的方法会让训练吞吐下降七到八成。

比较稳妥的起点是固定权重加网格搜索。<Badge type="warning" text="判断" />

::: info 延伸专题
各种方法在 Meta、华为的模型上的具体数字和训练成本，见[损失加权与梯度类方法在工业里的价值](./notes/loss-weighting.md)。
:::

## 预估之后：多目标融合

模型输出多个预估值以后，还要把它们合成一个排序分。公式的形式、参数怎样搜、不能降的指标怎样处理，内容较多，单独放在 [2.7 节](./fusion.md)。

## 实践评价

::: warning 说明
表中“落地情况”取自论文和官方资料。“主要问题”是我根据公开资料的归纳。
:::

| 做法 | 落地情况 | 主要问题 |
|---|---|---|
| MMoE | Google、YouTube，各家的常用基线 | 任务多时专家失衡；部分收益来自容量 |
| PLE | 腾讯新闻视频推荐 | Embedding 仍然共享 |
| 任务专属 Embedding（STEM） | 腾讯广告的转化率模型 | 表的数量增加，需要分组控制成本 |
| 梯度平衡类方法 | 缺少线上证据 | 公开的工业结果偏负面，训练变慢 |

另外有几点经验。

比较结构时要控制计算量。YouTube 的对比说明，不控制计算量会高估新结构的收益。

MMoE 的门控可能退化成只选一个专家。YouTube 的论文说这种情况在分布式训练里有两成的概率出现，在门控上加 10% 的 dropout 后消失。

各任务的样本范围不同时要做遮罩。例如转化任务只在点击样本上有标签，计算它的损失时要排除其他样本。PLE 的论文专门提到这一点。

## 对以完单为目标的物品 Feed 的参考

::: tip 说明
这一节是根据公开资料做的推断，不了解你们业务的目标构成。
:::

转化类型不止一种时，可以参考腾讯广告的做法，先把相近的转化类型分组，每组一个输出塔，再考虑是否增加 Embedding 表。论文提到样本少的转化类型从这种设计里获益最多。

转化链路有先后依赖时，例如下单之后才有完单，可以参考 [2.8 节](./conversion.md)里 [AITM](../cards/aitm.md) 的做法，在相邻任务之间传递信息并加单调约束。

训练时的任务权重建议从固定权重开始。梯度平衡类方法在 Meta 广告模型上的公开结果平均为负，常见的情况是转化率变好、点击率变差。<Badge type="warning" text="判断" />

## 尚未解决的问题

多任务结构并入统一主干以后怎样设计，2026 年才开始有论文，没有形成共识。

多个预估值怎样合成排序分的未解问题见 [2.7 节](./fusion.md)。

## 小结

| 问题 | 阶段 | 代表工作 | 做法 |
|---|---|---|---|
| 参数共享 | 2018 年以前 | Shared-Bottom | 底层全部共享，只有输出塔分开 |
| 参数共享 | 2018–2020 | MMoE、PLE | 专家层通过门控按任务组合 |
| 参数共享 | 2023–2024 | STEM、HoME | Embedding 也按任务分开；处理专家失衡 |

**自测**

1. MMoE 的门控起什么作用？
2. YouTube 按相同计算量的对比说明了什么？
3. 各任务的样本范围不同时，计算损失要注意什么？

::: details 参考答案
1. 每个任务用自己的门控给各个专家加权，相关的任务可以共用专家，不相关的任务各用各的。
2. 把 Shared-Bottom 加大到同样的计算量也有明显提升，MMoE 的收益有一部分来自模型变大。
3. 要做遮罩。例如转化任务只在点击样本上有标签，计算它的损失时要排除没有点击的样本。
:::

## 参考

论文：

- [MMoE][mmoe]：Modeling Task Relationships in Multi-task Learning with Multi-gate Mixture-of-Experts，KDD 2018
- [Recommending What Video to Watch Next: A Multitask Ranking System][youtube]，RecSys 2019
- [PLE][ple]：Progressive Layered Extraction，RecSys 2020
- [Do Current Multi-Task Optimization Methods in Deep Learning Even Help?][xin]，NeurIPS 2022
- [STEM][stem]：Unleashing the Power of Embeddings for Multi-task Recommendation，AAAI 2024
- [Ads Recommendation in a Collapsed and Entangled World][tencent-ads]，腾讯广告，KDD 2024
- [MultiBalance][multibalance]：Multi-Objective Gradient Balancing in Industrial-Scale Multi-Task Recommendation System，Meta，arXiv 2024
- [HoME][home]：Hierarchy of Multi-Gate Experts for Multi-Task Learning at Kuaishou，KDD 2025
- [OneRank][onerank]：Unified Transformer-Native Ranking Architecture for Multi-Task Recommendation，KDD 2026

文章：


[mmoe]: https://dl.acm.org/doi/10.1145/3219819.3220007
[youtube]: https://dl.acm.org/doi/10.1145/3298689.3346997
[ple]: https://dl.acm.org/doi/10.1145/3383313.3412236
[xin]: https://arxiv.org/abs/2209.11379
[stem]: https://arxiv.org/abs/2308.13537
[tencent-ads]: https://arxiv.org/abs/2403.00793
[multibalance]: https://arxiv.org/abs/2411.11871
[home]: https://arxiv.org/abs/2408.05430
[onerank]: https://arxiv.org/abs/2606.16838
