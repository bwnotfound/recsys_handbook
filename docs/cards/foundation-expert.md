---
title: Foundation-Expert
card: true
kind: model
group: 主干与规模
org: Meta
year: 2025
venue: arXiv
paper: https://arxiv.org/abs/2508.02929
summary: 中心大模型为每个候选物品实时生成 target-aware 向量，作为输入特征交给各场景的轻量 expert 模型。
aliases: [Foundation-Expert]
prev: [exfm]
---

# Foundation-Expert

Foundation-Expert 是 Meta 在 2025 年 8 月公开的大模型部署范式，论文题目是 Realizing Scaling Laws in Recommender Systems。一个中心的基础模型（[FM](./fm.md)）用 [HSTU](./hstu.md) 处理跨场景的终身行为序列，为每个候选物品生成 target-aware embedding，再作为输入特征交给各个场景的轻量 expert 模型。论文称 2025 年起在 Meta 多个场景上线，每天处理数百亿次请求。它与 [ExFM](./exfm.md) 同样要让一个大模型服务多个场景，区别是 ExFM 传递的是预测值，这里传递的是向量。

## 要解决的问题

给每个场景各自放大一个大模型，训练成本和维护成本都承受不起。常规的迁移方式在流式推荐里各有问题。监督微调在一遍过的在线流式数据上会遗忘，也难以协调大模型与场景模型的更新。知识蒸馏用软标签，论文称知识转移率只有约 10% 到 25%。静态的用户或物品向量只是长期偏好的摘要，抓不住某个用户与某个候选之间细致的上下文关系，转移率约 25% 到 30%。

## 结构

![FM 与 expert 的结构](./images/foundation-expert/arch.png)
*图：左为用 HSTU 做 target-aware 注意力的 FM，右为多个 expert，各含轻量 HSTU、FM 融合模块和场景专属模块。来源：Foundation-Expert 论文。*

**FM 的输入。** 每个物品（历史或候选）由三组特征表示：物品 ID 向量 $\mathbf e_p$、上下文向量 $\mathbf e_c$（场景类型、时间戳、LLM 多模态表示等）、行为向量 $\mathbf e_a$。历史物品与候选物品拼成一条序列。与原版 HSTU 不同，物品和行为不再交错成两个 token，而是直接相加，序列长度减半，线性层的开销降 50%，注意力降 25%：

$$
\mathbf h_{x_i}=f(\mathbf e_{p,i},\mathbf e_{c,i})+\mathbf e_{a,i},\qquad \mathbf h_{y_j}=f(\mathbf e_{p,j},\mathbf e_{c,j})
$$

| 符号 | 含义 |
|---|---|
| $x_i$ | 第 $i$ 个历史物品 |
| $y_j$ | 一次请求里的第 $j$ 个候选，没有行为向量 |
| $f$ | 把物品与上下文向量投影到隐层维度 $d$ 的 MLP |

因为候选与整段历史在同一序列里做注意力，候选位置的输出就是 target-aware embedding，维度 1024。

**FM 的损失。** 多任务多标签：主损失来自跨场景通用的目标，如点赞、分享、视频看完，监督在 HSTU 输出之后的多任务模块上；辅助损失来自各场景的关键任务，向量经一个轻量 MLP 与非序列的辅助特征交互，用于对齐。某场景没有的任务，损失记为 0。

**Expert。** FM Embedding Module 对 FM 向量做正则、去噪，增强对分布漂移的鲁棒性。FM Fusion Module（实验中是 MLP）把它与 expert 自己的轻量 HSTU 输出的短期兴趣融合，再与场景专属模块的表示一起进入标准的多任务预测头。

::: details 深入：HyperCast，训练解耦与新鲜度
服务时，FM 对请求里的每个候选实时算向量，在同一个投递流程里交给 expert，端到端延迟相对一阶段基线 p50 +1.2%、p95 −1.6%、p99 −2.2%，CPU 基本不变。训练时，FM 推理产生的向量作为候选级特征被记录进日志，成为 expert 的训练数据，因此两边各自训练、互不依赖，也不会出现 expert 用到没见过样本的向量这种信息泄露。FM 在线流式训练，每几分钟更新，数据进训练器的平均延迟约 30 分钟。系统记录所有在用 FM 版本的向量，每个 expert 指定消费哪个版本。
:::

::: details 深入：迁移率 TR
为衡量大模型的提升有多少传到 expert，论文做了对照：两个结构相同的 expert，只是输入向量分别来自较弱的 FM1（0.5B）和较强的 FM2（1B），定义

$$
\mathrm{TR}=\frac{\mathrm{NE}(\text{Expert}_{FM_1})-\mathrm{NE}(\text{Expert}_{FM_2})}{\mathrm{NE}(\text{FM}_1)-\mathrm{NE}(\text{FM}_2)}
$$

NE 是 normalized entropy，与 logloss 成正比，越小越好。分子是 expert 的改善，分母是 FM 自己的改善。论文报告 TR 在 0.64 到 1.0 之间；超过 1 的解释是 FM 向量与 expert 的场景特征产生了协同。
:::

## 公开的数字

- **配置。** FM 为 HSTU-0.5B 和 HSTU-1B（稠密参数），加上稀疏 Embedding 表在万亿参数量级；分别用 160 和 512 张 H100 训练。Expert 的训练用不超过 HSTU-1B 的 12% 的加速卡。全部用 Meta 内部数据，没有公开数据集。层数、序列长度论文没有给出。
- **离线。** 对照是不含任何 FM 信息的基线，NE 相对变化：用户向量在 like、share、video complete 上分别是 −0.64%、−1.15%、−0.78%，用同一个 1B FM 做教师的蒸馏是 −0.51%、−0.40%、−0.48%，target-aware 向量是 −2.13%、−3.02%、−2.96%。FM 向量的更新频率放宽到 1、6、24 小时，video complete 的 NE 变差 0.10%、0.27%、0.55%。FM 没有训练过的 4 个任务上，expert 的 NE 相对生产模型降低 0.40% 到 0.60%。<Badge type="info" text="仅离线" />
- **线上。** 对照组是“一阶段基线”，即在单个场景直接服务 FM 的预测。论文表中的改善：consumption +1.079%，engagement +1.63%，freshness +2.749%，topline（日活、停留时长等）+0.050%。自 2025 年上线以来经多次迭代的累计值：consumption +6.512%，engagement +11.24%，freshness +12.65%，topline +0.359%。流量比例和实验周期论文没有给出。
- **成本。** 与各场景独立放大相比，论文称总训练 GPU 需求约降到三分之一。

## 局限与后续

论文把融合模块限定为简单的 MLP，称更强的融合留待后续；也把更丰富的融合结构、多模态 expert 和扩展到更多场景列为方向。FM 向量约 3 小时就发生明显漂移，expert 靠正则和去噪保持稳定，具体做法论文没有展开。线上数字没有给出对照组之外的实验细节。这一路线与异步上游模型、蒸馏的对比见[蒸馏与异步上游模型的细节](../ranking/notes/distill-upstream.md)；规模化的整体讨论见[精排的规模化](../ranking/scaling.md)。
