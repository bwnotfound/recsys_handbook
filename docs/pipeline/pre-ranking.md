---
title: 粗排与全链路一致性
module: 主链路 · 粗排
verified: '2026-11'
milestones:
  - year: 2020
    name: COLD
    org: 阿里
    venue: DLP-KDD 2020
    link: https://arxiv.org/abs/2007.16122
    summary: 粗排不再局限于双塔内积，在算力预算内使用带交叉特征的轻量网络。
    adoption: mainstream
    key: true
  - year: 2021
    name: FSCD
    org: 阿里
    venue: SIGIR 2021
    link: https://arxiv.org/abs/2105.07706
    summary: 按每个特征的计算成本自动筛选粗排使用的特征。
    adoption: deployed
  - year: 2022
    name: 美团搜索粗排
    org: 美团
    venue: 技术博客
    link: https://tech.meituan.com/2022/08/11/coarse-ranking-exploration-practice.html
    summary: 记录了粗排从人工加权到端到端网络的五代演进，以及蒸馏和结构搜索的实测效果。
    adoption: deployed
  - year: 2022
    name: ECM
    org: 京东
    venue: CIKM 2022
    link: https://arxiv.org/abs/2310.08039
    summary: 用从召回到曝光的全链路样本训练粗排，缓解只在曝光样本上训练带来的偏差。
    adoption: deployed
    key: true
  - year: 2023
    name: ASMOL
    org: 阿里
    venue: arXiv
    link: https://arxiv.org/abs/2305.13647
    summary: 提出粗排的任务是选出最好的候选集合，不是模仿精排的排序，并更换了评估指标。
    adoption: deployed
    key: true
  - year: 2023
    name: COPR
    org: 阿里
    venue: CIKM 2023
    link: https://arxiv.org/abs/2306.03516
    summary: 让粗排直接学习精排最终的排序结果，在广告场景里这个结果包含了出价。
    adoption: deployed
  - year: 2025
    name: LCRON
    org: 快手
    venue: ICML 2025
    link: https://arxiv.org/abs/2503.09492
    summary: 把召回和粗排当作一个整体联合训练，目标是好的物品能通过每一级。
    adoption: deployed
    key: true
  - year: 2026
    name: UniR²
    org: 快手
    venue: arXiv
    link: https://arxiv.org/abs/2607.24439
    summary: 用一个 Transformer 同时替代召回和粗排。
    adoption: emerging
---

# 粗排与全链路一致性

::: tip 本章要点
- 粗排要在十毫秒左右从上万条候选里选出几百条。能用什么模型由算力决定，它的形态经历了统计分、线性模型、双塔内积、带交叉特征的轻量网络几代。
- 粗排的目标有两种理解。一种是做精排的简化版，预估值与精排接近。另一种是为精排选出最好的候选集合。近几年的工作倾向后者，因为模仿精排的做法收益有限。
- 粗排只在曝光过的样本上训练，却要给上万条没曝光过的候选打分。用全链路的样本训练、把多级联合训练，是这个方向的主要进展。
:::

## 形态由算力决定

阿里的 [COLD](../cards/cold.md) 论文回顾了粗排的四代形态。

| 代 | 模型 | 特点 |
|---|---|---|
| 第一代 | 广告的历史点击率 | 不区分用户 |
| 第二代 | 逻辑回归 | 精排模型的简化版 |
| 第三代 | 双塔内积 | 用户和物品的向量提前算好，线上只做内积 |
| 第四代 | 带交叉特征的轻量网络 | 在算力预算内挑选特征和结构 |

粗排和精排的差别首先是一笔算力的账。假设两级各有十几毫秒，粗排要给一万个候选打分，精排只给五百个，精排在每个候选上能用的计算量就是粗排的二十倍。

双塔内积的问题是用户和物品之间没有交叉特征。COLD 允许任意的网络结构，靠筛选特征和工程优化把成本压进预算。代价很明显：每秒能处理的请求从 6 万以上降到 6700，时延从 2 毫秒升到 9.3 毫秒。收益是 CTR 提升 6.1%。

特征的筛选可以自动化。[FSCD](../cards/fscd.md) 给每个特征定义计算成本，在训练中学习保留哪些特征，成本高的特征更容易被去掉。

也可以保留双塔的线上成本，换一种方式补上交叉。

- 淘宝的 [TARQ][tarq] 让粗排近似 [target attention](../cards/target-attention.md)。训练时用完整的 target attention 作教师。物品事先用残差量化编成几个码字，码本一共 8 层，每层 16 个向量。线上每次请求用这 128 个码本向量对用户的行为序列做一次注意力，每个候选再按自己的码字取出结果、合并、与物品向量算相似度。注意力部分的计算量与候选数无关。对照组是线上的双塔，8 天的实验里点击率 +0.57%，转化率 +4.59%，成交额 +7.57%。论文没有给出时延，点击率和成交额的 p 值分别是 0.0498 和 0.0356，刚过显著的门槛。
- Pinterest 搜索的 [InteractRank][interactrank] 保留双塔，在内积之外加入按历史统计的查询与物品的互动特征。线上的互动指标比纯双塔高 3.7%。这是搜索场景，交叉特征来自查询词。

::: details 延伸：美团搜索粗排各项改动的实测效果
美团的[实践文章][meituan]是公开资料里记录最完整的。粗排的五代演进是：2016 年人工加权，2017 年逻辑回归，2018 年双塔，2019 年把双塔分数作为特征输入树模型，2020 年起用端到端的网络。文章提到，直接在粗排引入交叉特征满足不了时延要求。

各项改动的线上 CTR 提升都不大：补充未曝光的负样本 +0.1%，用精排分数蒸馏 +0.05%，对比蒸馏 +0.15%，自动搜索特征和结构 +0.12%。粗排的单项改进通常是这个量级。
:::

## 时间线

<Timeline />

## 粗排的目标是什么

### 模仿精排

最直接的想法是让粗排尽量接近精排，常用的手段是蒸馏，让粗排学习精排的预估分。

这样做的收益有限。阿里的 [COPR](../cards/copr.md) 论文在线上对比过：蒸馏只带来 CTR +2.2%、千次展示收入 +0.1%。COPR 换了一种做法，不学精排的预估分，而是学精排最终的排序结果。广告的最终排序由预估值和出价共同决定，COPR 让粗排直接对齐这个顺序，CTR 提升 12.3%，收入提升 5.6%。

### 选出最好的集合

阿里淘宝搜索的 [ASMOL][asmol] 提出了不同的看法。粗排的输出是一个集合，集合内部的顺序并不重要，重要的是好的物品有没有被选进来。

这个观点带来两个变化。评估指标不再用 AUC，论文说粗排的 AUC 与线上实验的结果不一致，改用一种衡量“最终成交的物品有多少在粗排输出集合里”的命中率指标。训练样本不再只用曝光样本，加入了粗排输出但未曝光的样本和粗排没有输出的样本。线上 GMV 提升 1.2%。

::: details 延伸：蒸馏为什么帮助有限
ASMOL 的论文给了一个解释。精排的预估值只在曝光样本上是可靠的，因为精排自己也只在曝光样本上训练过。把蒸馏扩展到未曝光的样本，精排给出的“标签”本身不准，论文的实验里这样做反而降低了效果。所以他们只在曝光样本上蒸馏。

COPR 还指出，在广告场景里直接对齐分数，误差会被出价放大。
:::

## 样本选择偏差与全链路样本

粗排的训练样本大多来自最终曝光的物品，这些物品已经通过了粗排和精排两道筛选。粗排在线上面对的却是召回送来的全部候选，其中绝大部分从未曝光。

京东的 [ECM][ecm] 用从召回到曝光各个环节的样本训练粗排，千次展示收入提升 5.6%。它的后续工作 [HCCP][hccp] 混合使用多个环节的负样本，京东首页的用户转化率提升 14.9%。

## 联合训练与合并

更进一步的做法是不再分别训练各级。快手的 [LCRON](../cards/lcron.md) 把召回和粗排作为一个整体，训练目标是真正好的物品在每一级都能被选中。线上收入提升 4.1%，转化提升 1.6%，2025 年初全量。

2026 年出现了把粗排合并掉的尝试。快手的 [UniR²][unir2] 用一个 Transformer 同时替代召回和粗排。目前这类工作只见于个别公司的个别场景，没有证据表明粗排作为一个独立环节正在消失。<Badge type="warning" text="判断" />

## 与精排的关系

粗排决定了精排的候选集合的质量上限，精排只能在粗排放行的范围内排序。

精排的变化需要粗排跟进。精排上线了新的目标，例如加入转化率或者调整了出价项，粗排如果不同步更新，两级的排序标准就不一致，精排想要的物品可能在粗排就被筛掉了。<Badge type="warning" text="判断" />

评估粗排要看集合指标，如召回率，不能只看 AUC。

## 对以完单为目标的物品 Feed 的参考

粗排应当对齐最终的排序分，不是对齐某一个预估值。COPR 在广告上的结果说明这样做有效得多。物品 Feed 的最终排序分如果是点击率与转化率的乘积，粗排学的也应当是乘积的顺序。<Badge type="warning" text="判断" />

样本偏差对转化类指标的影响可能更大。HCCP 报告的转化率提升远大于点击率提升，不过这是单篇论文的数字。

候选不多的点位可以不设粗排，由精排直接处理全部候选，这些问题也就不存在。<Badge type="warning" text="判断" />

延迟的完单标签怎样用于粗排，我没有找到公开的讨论。

## 小结

| 问题 | 做法 | 代表工作 |
|---|---|---|
| 算力有限 | 双塔内积，或筛选特征后的轻量网络 | COLD、FSCD |
| 与精排不一致 | 对齐最终排序结果，而不只是蒸馏分数 | COPR |
| 目标定义 | 选最好的集合，用集合指标评估 | ASMOL |
| 样本选择偏差 | 使用全链路各环节的样本 | ECM、HCCP |
| 各级分别训练 | 多级联合训练，或合并成一个模型 | LCRON、UniR² |

**自测**

1. COLD 相对双塔内积得到了什么，付出了什么？
2. ASMOL 为什么认为粗排不应该用 AUC 评估？
3. 蒸馏精排的分数为什么对粗排帮助有限？

::: details 参考答案
1. 可以使用交叉特征，CTR 提升 6.1%。代价是每秒能处理的请求数降到约九分之一，时延从 2 毫秒升到 9.3 毫秒。
2. 粗排的任务是选出一个集合，集合内部的顺序不重要。AUC 衡量的是排序，与线上实验的结果不一致。
3. 精排的预估值只在曝光样本上可靠，粗排要打分的大部分候选没有曝光过。在广告里直接对齐分数，误差还会被出价放大。
:::

## 参考

论文：

- [COLD][cold]：Towards the Next Generation of Pre-Ranking System，DLP-KDD 2020
- [FSCD][fscd]：Towards a Better Tradeoff between Effectiveness and Efficiency in Pre-Ranking，SIGIR 2021
- [ECM][ecm]，京东，CIKM 2022
- [ASMOL][asmol]：Rethinking the Role of Pre-ranking in Large-scale E-Commerce Searching System，arXiv 2023
- [COPR][copr]：Consistency-Oriented Pre-Ranking for Online Advertising，CIKM 2023
- [HCCP][hccp]，京东，WWW 2025
- [InteractRank][interactrank]，Pinterest，WWW 2025
- [LCRON][lcron]：Learning Cascade Ranking as One Network，ICML 2025
- [UniR²][unir2]，快手，arXiv 2026
- [TARQ][tarq]：Equip Pre-ranking with Target Attention by Residual Quantization，淘宝，SIGIR 2026

文章：

- 美团技术团队，[美团搜索粗排优化的探索与实践][meituan]，2022 年。

[cold]: https://arxiv.org/abs/2007.16122
[fscd]: https://arxiv.org/abs/2105.07706
[ecm]: https://arxiv.org/abs/2310.08039
[asmol]: https://arxiv.org/abs/2305.13647
[copr]: https://arxiv.org/abs/2306.03516
[hccp]: https://arxiv.org/abs/2502.10284
[lcron]: https://arxiv.org/abs/2503.09492
[unir2]: https://arxiv.org/abs/2607.24439
[meituan]: https://tech.meituan.com/2022/08/11/coarse-ranking-exploration-practice.html
[interactrank]: https://arxiv.org/abs/2504.06609
[tarq]: https://arxiv.org/abs/2509.16931
