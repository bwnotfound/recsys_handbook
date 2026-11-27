---
title: NoteLLM
card: true
kind: model
group: LLM 与推荐
org: 小红书
year: 2024
venue: WWW 2024 Companion
paper: https://arxiv.org/abs/2403.01744
summary: 用 LLM 把笔记压成一个特殊 token 的隐状态作 embedding，对比学习做 I2I 召回，同时学习生成话题标签和类目。
aliases: [NoteLLM]
prev: []
---

# NoteLLM

NoteLLM 由小红书和中科大在 2024 年 3 月提出，发表在 WWW 2024 的 Companion 会议论文集。它用 LLaMA 2 为笔记生成 embedding，用于 item-to-item（I2I）召回：给定一篇笔记，从百万级笔记池里找相关笔记。做法是让模型把笔记压缩成一个特殊 token，取该位置的隐状态作 embedding，用共现笔记对做对比学习，同时让同一个模型生成话题标签和类目，以此改善 embedding。

## 要解决的问题

线上做法是把整篇笔记输入 SentenceBERT 一类的 BERT 模型，按 embedding 相似度召回。话题标签和类目被当成内容的一部分，没有被单独利用，但它们正是笔记核心概念的浓缩。作者的观察是生成标签或类目与生成 embedding 相似，都是把笔记的关键信息压缩成少量内容，所以学会前者有可能提升后者。另一方面，已有的 LLM 方案多把 LLM 当作纯 embedding 编码器，丢掉了生成能力。

## 结构

![NoteLLM 框架：压缩提示、共现笔记对、GCL 与 CSFT](./images/notellm/framework.png)
*图：统一的 Note Compression Prompt 同时服务 I2I 召回与话题、类目生成，损失为 GCL 与 CSFT 之和。来源：NoteLLM 论文。*

**压缩提示。** 一个统一的提示：`[BOS] 指令 笔记内容 The compression word is: "[EMB]". 输出引导 输出 [EOS]`。指令要求把笔记压缩成一个词用于推荐，并生成类目或话题。类目任务的输入包含标题、话题和正文，输出类目。话题任务的输入只有标题和正文，输出从原话题里随机抽取的 $j$ 个，因为用户标注的数量不固定。笔记 embedding 取 `[EMB]` 前一个 token 的最后隐状态，经一个线性层映射到 128 维。取前一个 token 是因为自回归模型的隐状态只看得到左侧。

**相关笔记对。** 用一周行为日志，用户看过笔记 A 后点击笔记 B 记一次共现，每个用户的贡献按其点击笔记数加权：

$$
s_{A\to B}=\sum_{i=1}^{U}\frac{1}{N_i}
$$

其中 $N_i$ 是第 $i$ 个用户点击的笔记数，用来压低乱点的活跃用户。分数高于 30 或低于 0.01 的视为离群过滤掉，每篇笔记取分数最高的 10 篇作相关笔记。

**GCL（Generative-Contrastive Learning）。** 一个 batch 有 $B$ 对相关笔记共 $2B$ 篇，批内其余笔记作负例：

$$
L_{cl}=-\frac1{2B}\sum_{i=1}^{2B}\log\frac{e^{\,\mathrm{sim}(\boldsymbol n_i,\boldsymbol n_i^+)\,e^{\tau}}}{\sum_{j\ne i}e^{\,\mathrm{sim}(\boldsymbol n_i,\boldsymbol n_j)\,e^{\tau}}}
$$

| 符号 | 含义 |
|---|---|
| $\boldsymbol n_i,\boldsymbol n_i^+$ | 笔记及其相关笔记的 embedding |
| $\mathrm{sim}$ | 余弦相似度 |
| $\tau$ | 可学习温度，初值 3 |

**CSFT（Collaborative Supervised Fine-Tuning）。** 提示的输出段做普通的下一 token 交叉熵 $L_{gen}$。每个 batch 里 40% 的笔记做话题生成，其余做类目生成。总损失 $L=(L_{cl}+\alpha L_{gen})/(1+\alpha)$，$\alpha=0.01$。

::: details 深入：话题与类目任务的配比
话题生成是自由文本，类目生成是在封闭集合里的严格匹配，两者有跷跷板效应。只做类目（比例 0%）时类目准确率 80.64%，但话题几乎生成不出来；只做话题时类目基本全错。配比 40% 时 I2I 召回的平均 Recall 最高（94.66%），向两端偏离都会下降。这说明任务多样性对 CSFT 有帮助。另外 $\alpha$ 从 0 略增能提升召回，继续增大召回反而下降，生成质量则持续提升。
:::

::: details 深入：为什么用“压缩 token”而不是池化
RepLLaMA 等方法在序列末尾加特殊词来取向量，不带任何提示。NoteLLM 用提示让模型把整篇笔记“压缩成一个词”，再取该词位置的隐状态。生成标签和生成 embedding 用的是同一个提示里的同一份上下文。<Badge type="warning" text="判断" />论文的对照中，PromptEOL+CSE（带提示）与 RepLLaMA（无提示）微调后效果相当，说明提示在零样本时有帮助，微调后作用变小。
:::

## 公开的数字

- **数据。** 训练集 458,221 篇笔记、312,564 对，来自一周的产品数据；测试池 257,937 篇，取自随后一个月，不含训练笔记，共 27,999 对；类目 500 多个。
- **配置。** 基座 LLaMA 2 7B，embedding 128 维，8 张 A100 80GB，每个 batch 128 篇笔记（64 对）。标题截断到 20 个 token，正文截断到 80 个。
- **离线。** 取每对的第一篇作目标、第二篇作真值，在测试池里排序，看 Recall@100、1k、10k、100k 的平均。线上 SentenceBERT（110M）R@100 为 70.72%，平均 88.63%；PromptEOL+CSE 为 83.28%、94.43%；RepLLaMA 为 83.63%、94.49%；NoteLLM 为 84.02%、94.66%。与同样用 LLM 的方案差距只有零点几个点，与线上 BERT 方案的差距是主要的。按曝光分组，低曝光笔记 R@100 从 75.00% 升到 87.85%，高曝光笔记从 59.03% 升到 73.46%。作者把各方法在高曝光笔记上更弱归因于流行度偏置。去掉 CSFT 后 R@100 降到 83.28%，且完全失去生成能力。<Badge type="info" text="仅离线" />
- **线上。** 为期一周的 I2I 召回 A/B，对照是线上的 SentenceBERT：点击率 +16.20%，评论数 +1.10%，周均发布者数 +0.41%，新笔记单日评论数 +3.58%。论文说已在小红书的 I2I 笔记推荐上线。
- **成本。** 论文没有给出推理时延、索引构建方式和成本。

## 局限与后续

作者承认生成的标签仍有幻觉。这一方案只解决 I2I 召回，不涉及用户个性化。同样把 LLM 用在离线表示上的方案有 [KAR](./kar.md)，它离线生成文本知识并压成特征给精排；[LEARN](./learn.md) 则把 LLM 的物品表示接到下游推荐模型，并解决表示与推荐目标不一致的问题。LLM 接入推荐的几种路径见[LLM 与推荐一章](../generative/llm4rec.md)。
