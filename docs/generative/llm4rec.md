---
title: LLM 与推荐的结合
module: 生成式 · LLM
verified: '2026-11'
milestones:
  - year: 2023
    name: KAR
    org: 华为
    venue: arXiv
    link: https://arxiv.org/abs/2306.10933
    summary: 用 LLM 离线生成关于用户偏好和物品的知识，编码成向量后作为精排的特征。
    adoption: deployed
    key: true
  - year: 2024
    name: NoteLLM
    org: 小红书
    venue: WWW 2024
    link: https://arxiv.org/abs/2403.01744
    summary: 用 LLM 把一篇笔记压缩成一个向量，用于物品到物品的召回。
    adoption: deployed
  - year: 2024
    name: LEARN
    org: 快手
    venue: AAAI 2025
    link: https://arxiv.org/abs/2405.03988
    summary: 冻结的 LLM 作为物品编码器，输出经适配后进入广告精排。收益集中在冷启动和长尾物品。
    adoption: deployed
    key: true
  - year: 2024
    name: LLM 标注加蒸馏
    org: Pinterest
    venue: CIKM 2024 研讨会
    link: https://arxiv.org/abs/2410.17152
    summary: LLM 只在离线给样本打相关性标签，线上运行的是用这些标签训练出来的小模型。
    adoption: deployed
  - year: 2026
    name: LLaTTE
    org: Meta
    venue: arXiv
    link: https://arxiv.org/abs/2601.20083
    summary: LLM 生成的内容向量作为语义特征进入序列模型，论文称它是模型加大后仍有收益的前提。
    adoption: deployed
  - year: 2026
    name: Taiji
    org: 快手
    venue: arXiv
    link: https://arxiv.org/abs/2606.03866
    summary: LLM 近线地阅读用户画像和行为，写出对用户的理解，再转成特征进入广告精排。
    adoption: deployed
    key: true
  - year: 2026
    name: GenRec
    org: Netflix
    venue: arXiv
    link: https://arxiv.org/abs/2608.10257
    summary: 让 LLM 直接给全部候选打分。公开了完整的线上实验，收益非常小。
    adoption: emerging
  - year: 2026
    name: 对话式推荐
    org: Spotify
    venue: 官方博客
    link: https://research.atspotify.com/2026/9/bootstrapping-conversational-recommendation-agents-at-spotify-synthetic-data-generation-and-self-improvement-loops
    summary: 多轮对话加工具调用的推荐助手，是对话式推荐里少数有线上数据的案例。
    adoption: deployed
---

# LLM 与推荐的结合

::: tip 本章要点
- 这个方向学术论文极多，工业落地有限。有线上数字的工作几乎都把 LLM 放在离线或近线运行，线上的精排只是多读一个特征。成本决定了用法。
- 最成熟的用法是让 LLM 生成物品或用户的表示，作为精排的特征。收益集中在冷启动和长尾上。
- 让 LLM 直接做排序的公开线上结果很少，已知的收益非常小。
:::

## 按运行的位置分类

LLM 推理一次要几百毫秒到几秒，精排的时延预算只有几十毫秒。各种用法的差别首先在于 LLM 在什么时候运行。

| 运行位置 | 做法 | 代表 | 线上的额外开销 |
|---|---|---|---|
| 离线批量 | 为每个物品生成向量、标签或知识，预先存好 | [KAR](../cards/kar.md)、[NoteLLM](../cards/notellm.md)、[LEARN](../cards/learn.md) | 一次特征读取 |
| 离线批量 | 给样本打标签，训练小模型 | Pinterest | 无 |
| 近线 | 用户有新行为后，异步更新对用户的理解 | Taiji、[LLaTTE](../cards/llatte.md) 的上游模型 | 一次特征读取 |
| 在线 | LLM 直接给候选打分，或与用户对话 | GenRec、Spotify | LLM 的完整推理 |

## 时间线

<Timeline />

## 各种用法

### 离线生成表示和知识

华为的 [KAR][kar] 让 LLM 离线回答两类问题：这个用户可能喜欢什么，这个物品有哪些相关的事实。回答的文本编码成向量，降到几十维存起来（论文举例 32 维，音乐场景线上用的是 64 维），线上作为精排的特征。论文对比了直接调用 LLM 的时延，是 4 到 6 秒，预存之后线上推理在 100 毫秒以内。

快手的 [LEARN][learn] 用冻结的 LLM 作为物品编码器，再通过一个双塔结构把输出对齐到协同信号上，用于广告精排。论文按物品的冷热给出了分组的结果：冷启动物品的收入提升 8.77%，长尾物品 4.63%，其余物品只有 0.35%。

小红书的 [NoteLLM][notellm] 用于召回，让 LLM 把笔记压缩成一个向量。

这类用法有一个共同的要求：LLM 的向量要经过适配才能用。LLM 学到的是文本上的相似，推荐需要的是行为上的相似，两者不一致。[2.2 节](../ranking/features-embedding.md)提到的“直接用内容向量替换物品 ID 效果更差”是同一个原因。

### 离线标注

Pinterest 的[做法][pinterest]是让 LLM 给搜索结果打相关性标签，标签量是人工标注的一百倍以上，再用这些标签训练线上运行的小模型。LLM 完全不出现在线上链路里。

### 近线的用户理解

2026 年快手广告的两项工作把 LLM 用在了用户侧。[Taiji][taiji] 让 LLM 阅读用户的画像和行为，写出对用户的理解，文本再编码并量化成稀疏特征，存进特征库供精排读取。广告主价值指标提升 2.83%，长尾用户上提升 5.32%。

Meta 的 [LLaTTE][llatte] 把 LLM 生成的内容向量作为序列模型的语义特征，见 [2.12 节](../ranking/scaling.md)。

### LLM 直接排序

Netflix 的 [GenRec][genrec] 是公开资料里最完整的一次尝试。用户的历史写成文本，LLM 一次前向给全部候选打分。10% 流量、4 周的实验里，核心指标相对提升 0.006%。为了控制成本，他们把输入从约 5000 个 token 压到约 1700 个。

学术界更早的工作，如 P5 和 TALLRec，探索了用语言模型统一各种推荐任务，没有工业部署的证据。

### 生成之前先推理

2025 年起有工作让生成式推荐模型在给出结果之前先写出一段推理。快手的 [OneRec-Think][think] 把推理放在离线：推理的路径和结果的前两个 token 由完整的模型事先生成并缓存，线上只解码最后一个 token。1.29% 流量、一周的实验里停留时长 +0.159%，对照组论文只说是线上的模型。阿里的 [REG4Rec][reg4rec] 在一个广告平台上报告广告收入 +5.60%，实验只有 5 天，对照组基于 SASRec。这个方向公开的线上证据目前只有这两条。

### 对话式推荐

Spotify 的[对话式推荐助手][spotify]有两周、约 1500 万用户的线上数据，额外收听提升 14%。它的局限是对话超过四轮以后效果下降，成本没有披露。

::: details 延伸：两个不那么乐观的结果
LLM 直接做排序的线上收益目前非常小。Netflix 的 0.006% 是能找到的最完整的数字，论文称它在统计上显著，但只说这种做法适合批量计算的场景。

冷启动也不总是有收益。沃尔玛的一篇论文让 LLM 离线为冷启动的广告生成点击率模型的权重，30 天的线上实验里，它的效果是成熟模型的 92%，差异在统计上不显著。每条广告的生成要 48 到 103 秒。
:::

## 与精排的关系

LLM 给精排提供三样东西：物品或用户的向量，由文本转成的稀疏特征，以及训练和评估用的标签。

对精排来说，线上的代价通常只是多读一个特征。真正的成本在离线和近线的算力上，以及特征的新鲜度。新的用户和物品在 LLM 处理完之前只能用默认值。

## 对以完单为目标的物品 Feed 的参考

公开证据里有线上数字的，不少来自广告精排，快手的三项工作都是。收益集中在冷启动物品和长尾用户上，对成熟的物品和活跃用户帮助很小。这个规律与是不是广告无关。

这些工作报告的都是收入类指标。以完单这类深层转化为目标的公开结果，我没有找到。

如果物品更替快、新物品多，LLM 生成的内容表示是值得考虑的方向。投入之前可以先看自己的流量里新物品的占比，它大致决定了收益的上限。<Badge type="warning" text="判断" />

## 小结

| 用法 | 成熟度 | 收益在哪里 |
|---|---|---|
| 离线生成表示和知识 | 多家有线上部署 | 冷启动和长尾 |
| 离线标注加蒸馏 | 有线上部署 | 标签的规模和质量 |
| 近线的用户理解 | 2026 年开始有广告场景的部署 | 长尾用户 |
| 直接排序 | 有完整的线上实验，收益很小 | 尚不明确 |
| 对话式推荐 | 个别产品上线 | 新的交互形态 |

**自测**

1. 为什么有线上数字的工作几乎都不在线上运行 LLM？
2. LLM 的向量为什么不能直接用于精排？
3. LEARN 的分组结果说明了什么？

::: details 参考答案
1. LLM 推理一次要几百毫秒到几秒，远超精排的时延预算。离线或近线生成、线上读取特征，是成本上可行的做法。
2. LLM 学到的是文本上的相似，推荐需要的是行为上的相似。要经过适配，对齐到协同信号上。
3. 收益集中在冷启动和长尾物品上，对已有充足行为数据的物品帮助很小。
:::

## 参考

论文：

- [KAR][kar]：Towards Open-World Recommendation with Knowledge Augmentation from Large Language Models，华为，arXiv 2023
- [NoteLLM][notellm]，小红书，WWW 2024
- [LEARN][learn]，快手，AAAI 2025
- [REG4Rec][reg4rec]，阿里，arXiv 2025
- [OneRec-Think][think]，快手，arXiv 2025
- [Improving Pinterest Search Relevance Using Large Language Models][pinterest]，CIKM 2024 研讨会
- [LLaTTE][llatte]，Meta，arXiv 2026
- [Taiji][taiji]，快手，arXiv 2026
- [GenRec][genrec]，Netflix，arXiv 2026

文章：

- Eugene Yan，[Improving Recommendation Systems & Search in the Age of LLMs][yan]，2025 年。按用法整理了工业案例，并标明哪些只有离线结果。
- Spotify Research，[对话式推荐助手][spotify]，2026 年。

[kar]: https://arxiv.org/abs/2306.10933
[notellm]: https://arxiv.org/abs/2403.01744
[learn]: https://arxiv.org/abs/2405.03988
[pinterest]: https://arxiv.org/abs/2410.17152
[llatte]: https://arxiv.org/abs/2601.20083
[taiji]: https://arxiv.org/abs/2606.03866
[genrec]: https://arxiv.org/abs/2608.10257
[yan]: https://eugeneyan.com/writing/recsys-llm
[spotify]: https://research.atspotify.com/2026/9/bootstrapping-conversational-recommendation-agents-at-spotify-synthetic-data-generation-and-self-improvement-loops
[reg4rec]: https://arxiv.org/abs/2508.15308
[think]: https://arxiv.org/abs/2510.11639
