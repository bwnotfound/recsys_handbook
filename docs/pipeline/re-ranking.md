---
title: 重排与混排
module: 主链路 · 重排与混排
verified: '2026-11'
milestones:
  - year: 2017
    name: DPP 多样性
    org: Hulu
    venue: NeurIPS 2018
    link: https://arxiv.org/abs/1709.05135
    summary: 用行列式点过程选出既相关又互不相似的一组物品，并给出了可以在线上使用的快速算法。
    adoption: mainstream
  - year: 2019
    name: PRM
    org: 阿里
    venue: RecSys 2019
    link: https://arxiv.org/abs/1904.06813
    summary: 用 Transformer 让精排输出的列表里每个物品都看到其他物品，再重新打分。
    adoption: mainstream
    key: true
  - year: 2020
    name: LinkedIn 的广告分配
    org: LinkedIn
    venue: KDD 2020
    link: https://doi.org/10.1145/3394486.3403391
    summary: 在用户互动不低于某个阈值的约束下最大化广告收入，决定信息流里广告的位置。
    adoption: deployed
  - year: 2021
    name: PRS
    org: 阿里
    venue: arXiv
    link: https://arxiv.org/abs/2102.12057
    summary: 先生成若干候选列表，再用一个评估模型挑出最好的一个。
    adoption: deployed
    key: true
  - year: 2021
    name: Cross DQN
    org: 美团
    venue: WWW 2022
    link: https://arxiv.org/abs/2109.04353
    summary: 用强化学习决定每个位置放广告还是自然内容，取代固定的广告位。
    adoption: deployed
    key: true
  - year: 2023
    name: PIER
    org: 美团
    venue: arXiv
    link: https://arxiv.org/abs/2302.03487
    summary: 先用轻量的方法筛出少量候选列表，再交给评估模型，解决评估全部排列来不及的问题。
    adoption: deployed
  - year: 2024
    name: MIAA
    org: 美团
    venue: arXiv
    link: https://arxiv.org/abs/2401.01656
    summary: 把广告的拍卖和位置分配合在一起，评估整个列表的效果。
    adoption: deployed
  - year: 2025
    name: NLGR
    org: 美团
    venue: WWW 2025
    link: https://arxiv.org/abs/2502.06097
    summary: 评估模型只在训练时指导生成模型，线上只运行生成模型。
    adoption: deployed
    key: true
---

# 重排与混排

::: tip 本章要点
- 精排逐条打分，不考虑同一屏里其他物品的影响。重排从列表整体出发，决定最终展示哪些物品、按什么顺序。
- 重排的方法从“让每个物品看到其他物品后重新打分”，发展到“生成多个候选列表再评估”，近两年变成“训练时用评估模型指导、线上只运行生成模型”。
- 混排解决广告和自然内容怎样合成一个列表。难点是两类内容的分数不可比，需要一个统一的衡量标准。做法从固定广告位，发展到带约束的优化和用模型动态决定位置。
:::

## 重排

### 为什么需要重排

一个物品的点击率与它周围展示了什么有关。连续出现几个相似的物品，后面几个的点击率会下降。精排给每个物品单独打分，把分数最高的排在一起，未必得到最好的列表。

### 时间线

<Timeline />

### 重新打分：PRM

阿里的 [PRM](../cards/prm.md) 把精排输出的列表送入 Transformer，每个物品通过自注意力看到列表里的其他物品，再输出新的分数。相对不做重排，线上 CTR 提升 2.6%，GMV 提升 6.65%。它是工业界最常用的重排基线。

这类方法只是重新打分。它没有比较不同的排列，输入的顺序变了，结果也会变。

### 生成加评估：PRS 与 PIER

第二类方法把问题拆成两步。先生成若干个候选列表，再用评估模型给每个列表打分，选最好的。评估模型的输入是一个完整的列表，它可以准确地考虑物品之间的相互影响。

阿里的 [PRS](../cards/prs.md) 在淘宝上线，浏览量提升 11.0%，时延增加 7.3 毫秒。

困难在于候选列表的数量。几十个物品的排列数是天文数字，评估模型不可能全部算一遍。美团的 [PIER][pier] 报告，尝试评估全部排列时超时率达到 64%，无法上线。它的办法是先用轻量的方法筛出少量有希望的列表，线上 CTR 提升 5.46%。

### 只部署生成模型：NLGR

美团 2025 年的 [NLGR][nlgr] 改变了分工。评估模型只在训练时使用，给生成模型提供训练信号。线上只运行生成模型，时延只增加 1.6 毫秒，CTR 提升 3.25%。论文明确写了评估模型没有部署到线上。

### 多样性

多样性是重排的另一项任务。经典的方法是 [DPP](../cards/dpp.md)，它选出一组彼此不相似、各自又相关的物品。Hulu 的[论文][dpp]给出了能在线上使用的快速算法，观看量提升 1.33%。小红书的 [SSD][ssd] 是 DPP 的替代方案，时延和内存占用更低。

一屏里有体育、做饭和电影，连刷三屏却总是这三条，多样性指标未必能看出问题。跨屏的重复怎样量，见[用户疲劳与重复推荐](./notes/user-fatigue.md)。

::: details 延伸：近两年重排新工作的结果要谨慎看
几项 2025 到 2026 年的工作，细看之后证据没有标题那么强。

- 美团 2026 年的一项后续工作有两个版本。候选为 20 个的版本线上 GMV 提升 3.15%，候选为 8 个的版本 GMV 下降 1.02%。候选池的大小决定了重排有没有空间。
- Meta 的整页排序工作，线上指标只提升 0.1%。
- 一篇广告与内容联合生成的预印本，公开的表格里有未填的占位符，消融实验是空的。
- 美团一项把出价和计费做进生成模型的工作，论文说明只做了离线实验。 <Badge type="info" text="仅离线" />
:::

## 混排

### 问题

信息流里有自然内容，也有广告。两者由不同的系统打分，自然内容的分数是用户互动的预估，广告的分数是预期收入，不能直接比较。混排要决定广告放在哪些位置、放多少。广告数量对用户的长期影响见 [7.7 节](../scenarios/ads.md)。

### 演进

**固定位置。** 最简单的做法是规定广告出现在第几位。它不考虑当前用户和上下文，流量的价值没有充分利用。

**带约束的优化。** LinkedIn 的[论文][linkedin]把问题写成：在用户互动不低于某个阈值的前提下，最大化广告收入。求解的结果相当于给互动定一个价格，把它折算成收入，两类内容就可以比较了。

**用模型决定位置。** 美团的 [Cross DQN](../cards/cross-dqn.md) 用强化学习决定每个位置放广告还是自然内容，广告和自然内容各自的内部顺序不变。相对固定位置，广告收入提升 12.9%，已经全量。后续的 [MIAA][miaa] 把广告拍卖和位置分配合在一起做，相对 Cross DQN 的方案，收入与成交额的加权指标再提升 4.87%。淘宝的 [HCA2E][hca2e] 是另一种做法，用反馈控制维持广告占比的目标，六个场景相对固定位置收入提升 3.6% 到 11.6%。

**整页生成。** 2025 年以后出现了把广告和自然内容放在一起生成整个列表的工作，证据还比较薄，见上面的延伸内容。

### 位置与上下文的影响

广告的点击率与它的位置、周围的内容有关。公开资料里对此的量化很少。我只找到“点击率随位置快速下降”这类定性的说法，没有找到点击率随位置变化的具体曲线，也没有找到位置对转化率影响的数字。

模型上的处理方法见 [5.3 节](../evaluation/bias.md)的位置偏差部分。

## 从一列到一整页

同一行里的店铺左右滑动，行与行之间上下滚动。用户能看到第几家店，既取决于这家店在行内的名次，也取决于这一行摆在哪里。[DoorDash 的首页][more-ds]先为各栏找店、排店，再在同类栏目之间比较，最后把不同组的栏目混在一页里。行内已经排好，整行的特征才算得出来。

如果用各行的点击次数训练纵向排序，第一行尤其占便宜。可以把“是否滚到这一行”和“看到这一行后是否点了一家店”分开记录。前者受上面几行影响。第一行已经顺利满足需求，下面几行都没有曝光，给它们各记一个负样本会学错。<Badge type="warning" text="判断" />

[eBay][more-page]在商品详情页用两阶段循环神经网络逐个选模块，前面选过的模块影响后面的分数。只保留每一步最好的一个选择，可能错过搭配起来更好的两行。束搜索保留几种排法继续往下算。论文第 8 节还试过从第一格和较后的位置开始束搜索。延后启动的版本在线上反而更好。搜索得更充分只保证有机会找到模型偏爱的排列，评分不准时，用户未必更喜欢它。

[Netflix 的 GenPage][more-genpage]把行和内容的生成放进同一个序列。读这些工作时要看候选粒度。给定商品重排、给定模块重排、连模块里的内容一起选，能改动的范围各不相同。带数字的例子见[推荐点位全景](../scenarios/placements.md)。

## 与精排的关系

重排直接使用精排的输出。PRM 的输入是精排的特征加位置信息。评估模型本质上是一个考虑了上下文的预估模型，它会继承精排在校准和偏差上的问题。

混排要求精排的分数可以换算成统一的标准。广告的预估值如果不准，换算出来的价值就不准，位置的分配也会出错。<Badge type="warning" text="判断" />

## 对以完单为目标的物品 Feed 的参考

以转化为目标的重排，公开资料很少。能找到的工作基本都以点击为主，有的提到可以把评估目标换成成交额但没有做实验。以完单为目标的重排，我没有找到公开的证据。

物品 Feed 如果要与其他内容合成一个列表，物品出现在什么位置由混排环节决定。美团的 Cross DQN 和 MIAA 用“收入加成交额的加权和”作为混排的目标，这个形式可以参考。

## 小结

| 任务 | 做法 | 代表工作 |
|---|---|---|
| 重排 | 列表内相互可见后重新打分 | PRM |
| 重排 | 生成候选列表，再评估 | PRS、PIER |
| 重排 | 训练时评估，线上只生成 | NLGR |
| 多样性 | 选出互不相似的一组 | DPP、SSD |
| 混排 | 带约束的优化 | LinkedIn |
| 混排 | 模型决定每个位置的内容类型 | Cross DQN、MIAA |

**自测**

1. 生成加评估的方法为什么不能评估所有可能的列表？
2. NLGR 把评估模型放在了哪里，好处是什么？
3. 广告和自然内容的分数为什么不能直接比较，LinkedIn 的做法怎样解决？

::: details 参考答案
1. 排列的数量太大。PIER 报告评估全部排列时超时率达到 64%。
2. 只在训练时使用，给生成模型提供训练信号。线上只运行生成模型，时延增加很少。
3. 一个是用户互动的预估，一个是预期收入。LinkedIn 在互动不低于阈值的约束下最大化收入，求解的结果相当于给互动定了一个价格，把它折算成收入。
:::

## 参考

论文：

- [eBay，Page-level Optimization of e-Commerce Item Recommendations][more-page]
- [Fast Greedy MAP Inference for Determinantal Point Process to Improve Recommendation Diversity][dpp]，Hulu，NeurIPS 2018
- [PRM][prm]：Personalized Re-ranking for Recommendation，arXiv 2019
- [Ads Allocation in Feed via Constrained Optimization][linkedin]，LinkedIn，KDD 2020
- [PRS][prs]：Revisit Recommender System in the Permutation Prospective，阿里，arXiv 2021
- [SSD][ssd]：Sliding Spectrum Decomposition for Diversified Recommendation，小红书，KDD 2021
- [Cross DQN][crossdqn]，美团，WWW 2022
- [HCA2E][hca2e]，阿里，CIKM 2022
- [PIER][pier]：Permutation-Level Interest-Based End-to-End Re-ranking Framework in E-commerce，美团，arXiv 2023
- [MIAA][miaa]，美团，arXiv 2024
- [NLGR][nlgr]，美团，WWW 2025

文章：

- [DoorDash，Shipping a Production Transformer for Homepage Store Ranking][more-ds]
- [Netflix，GenPage][more-genpage]


[dpp]: https://arxiv.org/abs/1709.05135
[prm]: https://arxiv.org/abs/1904.06813
[linkedin]: https://doi.org/10.1145/3394486.3403391
[prs]: https://arxiv.org/abs/2102.12057
[ssd]: https://arxiv.org/abs/2107.05204
[crossdqn]: https://arxiv.org/abs/2109.04353
[hca2e]: https://arxiv.org/abs/2205.15759
[pier]: https://arxiv.org/abs/2302.03487
[miaa]: https://arxiv.org/abs/2401.01656
[nlgr]: https://arxiv.org/abs/2502.06097
[more-page]: https://arxiv.org/pdf/2108.05891
[more-ds]: https://careersatdoordash.com/blog/homepage-store-ranking-transformer/
[more-genpage]: https://netflixtechblog.com/genpage-towards-end-to-end-generative-homepage-construction-at-netflix-77146fba8a08
