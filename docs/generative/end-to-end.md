---
title: 端到端生成式推荐
module: 生成式 · 端到端
verified: '2026-11'
milestones:
  - year: 2023
    name: TIGER
    org: Google
    venue: NeurIPS 2023
    link: https://arxiv.org/abs/2305.05065
    summary: 用生成语义 ID 的方式做召回。只有公开数据上的结果。
    key: true
  - year: 2025
    name: OneRec
    org: 快手
    venue: arXiv
    link: https://arxiv.org/abs/2506.13695
    summary: 一个生成模型替代召回、粗排、精排，承接快手约四分之一的请求。公开证据最充分的端到端系统。
    adoption: deployed
    key: true
  - year: 2025
    name: OneRec-V2
    org: 快手
    venue: arXiv
    link: https://arxiv.org/abs/2508.20900
    summary: 改成只有解码器的结构，总计算量下降 94%，并用真实的用户反馈做强化学习。
    adoption: deployed
  - year: 2025
    name: OneSearch
    org: 快手
    venue: arXiv
    link: https://arxiv.org/abs/2509.03236
    summary: 电商搜索上的同类系统，生成之后再用奖励模型重排。
    adoption: deployed
  - year: 2025
    name: GPR
    org: 腾讯
    venue: arXiv
    link: https://arxiv.org/abs/2511.10138
    summary: 微信视频号广告，一个模型替代召回到精排，下游仍保留拍卖。
    adoption: deployed
    key: true
  - year: 2026
    name: GR4AD
    org: 快手
    venue: arXiv
    link: https://arxiv.org/abs/2602.22732
    summary: 快手广告的生成式推荐，把预期收入作为 token 和奖励，披露了较完整的成本数字。
    adoption: deployed
  - year: 2026
    name: UniVA
    org: 腾讯
    venue: arXiv
    link: https://arxiv.org/abs/2605.05803
    summary: 把出价离散化后放进语义 ID 的最后一位，让生成过程直接考虑出价。
    adoption: emerging
  - year: 2026
    name: Snap 的渐进替换
    org: Snap
    venue: arXiv
    link: https://arxiv.org/abs/2609.36688
    summary: 自述直接替换级联的线上结果为负，改为先作为一路召回再逐步扩大。
    adoption: emerging
    key: true
---

# 端到端生成式推荐

::: tip 本章要点
- 端到端生成式推荐指用一个生成模型直接产出推荐结果，替代原来的多级链路。它要解决的是级联结构里各级目标不一致、算力分散的问题。
- 公开的系统里，真正替代了整条链路并且全量的很少，多数只替换了召回或精排。快手的 [OneRec](../cards/onerec.md) 是证据最充分的一个，它承接了约四分之一的请求。
- 生成模型学到的是“用户接下来可能与什么互动”，这不等于业务想要的结果。各家都要另外加奖励模型或强化学习来对齐业务目标，OneRec 的线上收益主要来自这一步。
:::

## 为什么想替代级联

级联结构有两个固有的问题，[导读](../intro/landscape.md)里提过。各级分别训练，目标不一致，上游筛掉的可能正是下游想要的。计算分散在多个小模型里，每个都受时延限制，硬件的算力用不满。

生成式的思路是用一个足够大的模型，根据用户的历史直接生成要推荐的物品，中间不再分级。

## 时间线

<Timeline />

## 演进过程

### 单个环节的生成（2023）

Google 的 [TIGER](../cards/tiger.md) 把召回改写成生成问题：给定用户历史行为的语义 ID 序列，生成下一个物品的语义 ID。它只替换召回这一个环节，也只在公开数据集上验证过。 <Badge type="info" text="仅离线" />语义 ID 的构造见[上一章](./semantic-id.md)。

### 整条链路（2025）

快手的 [OneRec][onerec] 用一个模型替代了召回、粗排和精排。技术报告称它承接了快手 25% 的请求，在本地生活场景是全部请求。运营成本是原有链路的 10.6%。

报告里有一组对比很能说明问题。只用生成模型的版本，App 使用时长只提升 0.01% 和 0.06%。让模型生成多个候选、再用一个奖励模型挑选最好的，提升才达到 0.54% 和 1.24%。线上收益主要来自奖励模型的选择。

[OneRec-V2][onerec2] 处理成本。原来的结构里，对用户历史的编码占了 97.66% 的计算量。改成只有解码器的结构以后，总计算量下降 94%。单次推理 36 毫秒。

[OneSearch](../cards/onesearch.md) 是电商搜索上的同类系统，在详情页搜索全量，其他入口部分上线。

### 广告（2025–2026）

广告比内容推荐多一个约束：排序要考虑出价，结果要进入拍卖和计费。

腾讯的 [GPR](../cards/gpr.md) 在微信视频号广告全量，用一个模型替代召回到精排，GMV 提升 2.11%。快手的 [GR4AD](../cards/gr4ad.md) 把预期收入作为一种 token，也作为强化学习的奖励，收入提升约 4.3%。腾讯的 [UniVA][univa] 把出价离散化后放进语义 ID 的最后一位。

这几项工作都没有替代拍卖。生成模型产出候选，出价、预算控制和计费仍由原有机制处理。<Badge type="warning" text="判断" />

### 折中路线（2026）

并非所有尝试都成功。Snap 的[技术报告][snap]写到，直接用生成模型替换级联，线上结果是负的。报告给了三个原因：成熟的级联里积累了大量细致的优化；生成式召回的排序能力达不到精排的水平；物品更替很快，冻结的生成模型几天之内效果就明显下降。

Snap 改为渐进的做法：先把生成模型作为多路召回里的一路，再替换较弱的召回来源，最后才考虑跳过前面的排序环节。Pinterest 的同类工作也说明它没有替换精排。

## 替换的范围

把公开的系统按替换范围排列，可以看清现状。

| 系统 | 替换了什么 | 范围 |
|---|---|---|
| 快手 OneRec | 召回、粗排、精排 | 约 25% 的请求，本地生活场景全部 |
| 快手 OneSearch | 搜索的整条链路 | 详情页搜索全量，其他入口两成到五成 |
| 腾讯 GPR | 召回到精排，保留拍卖 | 视频号广告全量 |
| 快手 GR4AD | 原有的向量召回，并生成列表 | 论文未给流量占比 |
| Yandex Music | 十五个以上的召回来源和两级排序 | 两组各 8% 用户的实验，未验证全量 |
| Snap、Pinterest | 一路召回，或共享主干 | 不替换精排 |

## 怎样对齐业务目标

生成模型的训练目标是预测用户接下来会与什么互动。业务关心的是时长、成交、收入、多样性，以及各种约束。两者之间的差距靠两种办法弥补。

**奖励模型。** 生成多个候选，用另一个模型给它们打分并挑选。这个奖励模型通常就是原来的精排模型或者由它演变而来。

**强化学习。** 把奖励模型的打分或者真实的用户反馈作为奖励，继续训练生成模型。

这里有一个结构性的限制。奖励模型来自旧的链路，生成模型的上限受它约束。快手的 OneSearch 论文自己指出了这一点。OneRec 的报告还提到轻微的奖励作弊现象，并说目前的奖励设计还很初步。

::: details 延伸：几个不常被提到的数字
- OneRec 做强化学习以后，模型生成的编号里合法的比例一度降到一半以下，需要加额外的约束。
- OneRec-V2 的一组实验里，关闭缓存的那一组，冷启动视频的播放量下降 44.7%。作者把它归为内容生态的问题，没有给出对策。
- OneSearch 只用生成模型的版本，订单量是下降的（−0.69%），加上奖励模型重排后才转正。
- 快手广告的 GR4AD 披露了成本：时延在 100 毫秒以内，单张推理卡每秒处理 500 次以上请求，27.8% 的请求直接命中缓存。
- 快手 2025 年 8 月的投资者活动上说 OneRec 覆盖约 25% 的流量，预计提高到 50% 到 60%。之后的进展我没有找到可以核实的资料。
:::

## 与精排的关系

在已经上线的系统里，精排模型并没有消失，它变成了奖励模型。生成模型负责提出候选，精排的打分决定选哪个。精排在校准和偏差上的问题会被带进生成模型。

对仍然使用级联的业务，精排继续是主体。生成式方法目前更现实的用法是增加一路召回。<Badge type="warning" text="判断" />

## 对以完单为目标的物品 Feed 的参考

已经部署并报告了数字的系统都来自流量很大的平台，内容推荐和广告都有。中小规模的点位没有公开的参照。

转化目标在这些系统里通过奖励来体现。GPR 把转化、点击、曝光设为不同层级的价值，GR4AD 按转化的深度给样本加权。这两个例子来自广告，做法可以借用到以完单为目标的推荐上。<Badge type="warning" text="判断" />

端到端的模型可能挤压新物品的曝光，见 [5.5 节](../evaluation/explore-coldstart.md)里 OneRec-V2 的例子。

## 小结

| 问题 | 现状 |
|---|---|
| 是否有替代整条链路并全量的系统 | 有，但很少。快手的 OneRec 是主要例子 |
| 线上收益来自哪里 | 很大一部分来自奖励模型的选择和强化学习 |
| 成本 | 靠结构改造、动态调整生成宽度、缓存来控制 |
| 广告 | 替代召回到精排，拍卖保留 |
| 失败的情况 | 直接替换成熟的级联，线上可能为负 |

**自测**

1. OneRec 的线上收益主要来自哪一步？
2. Snap 认为直接替换级联为什么会失败？
3. 广告场景的生成式推荐与拍卖是什么关系？

::: details 参考答案
1. 来自用奖励模型在多个生成结果里选择最好的。只用生成模型的版本使用时长几乎没有提升。
2. 成熟的级联有大量细致的优化；生成式召回的排序能力不如精排；物品更替快，冻结的生成模型几天内效果下降。
3. 生成模型替代的是召回到精排，产出的候选仍然进入原有的拍卖和计费。
:::

## 参考

论文：

- [TIGER][tiger]：Recommender Systems with Generative Retrieval，NeurIPS 2023
- [OneRec Technical Report][onerec]，快手，arXiv 2025
- [OneRec-V2 Technical Report][onerec2]，快手，arXiv 2025
- [OneSearch][onesearch]，快手，arXiv 2025
- [GPR][gpr]，腾讯，arXiv 2025
- [GR4AD][gr4ad]，快手，arXiv 2026
- [UniVA][univa]，腾讯，arXiv 2026
- [Gryphon-v2][gryphon]，Yandex，arXiv 2026
- [Snap 的生成式推荐技术报告][snap]，arXiv 2026

文章：

- Liangchao Wu，[Generative Recommendation: What It Actually Replaces, and What It Doesn't][wulc]，2026 年。对生成式推荐实际替换范围的冷静评价。文中说搜索和广告基本没有部署，这一点已被后来的工作改变。

[tiger]: https://arxiv.org/abs/2305.05065
[onerec]: https://arxiv.org/abs/2506.13695
[onerec2]: https://arxiv.org/abs/2508.20900
[onesearch]: https://arxiv.org/abs/2509.03236
[gpr]: https://arxiv.org/abs/2511.10138
[gr4ad]: https://arxiv.org/abs/2602.22732
[univa]: https://arxiv.org/abs/2605.05803
[gryphon]: https://arxiv.org/abs/2608.06213
[snap]: https://arxiv.org/abs/2609.36688
[wulc]: https://wulc.me/en/GenerativeRecommendation/
