---
title: SequenceO1
card: true
kind: model
group: 行为序列
org: 字节
year: 2026
venue: RecSys 2026
paper: https://arxiv.org/abs/2609.08443
summary: 用与目标无关的 Sketch Attention 把十万条历史压成固定大小的草图并缓存，端到端地服务抖音精排。
aliases: [SequenceO1]
prev: [stca, twin]
---

# SequenceO1

SequenceO1 是字节抖音团队在 2026 年 9 月公开的超长序列精排方案，论文标题为 End-to-End Ultra-Long (100K) Sequence Modeling in Recommendation with Low-Rank Caching，发表在 RecSys 2026 工业赛道。它把最长十万条的历史用 Sketch Attention 压成固定大小的草图，草图只依赖用户、可以缓存，再用 [STCA](./stca.md) 在草图和最近一万条上做目标条件的推理。它取代了线上基线里的 [TWIN V2](./twin.md) 模块，已在抖音全量。名字指缓存命中的路径：对原始序列长度是 $O(1)$。

## 要解决的问题

抖音用户一年的消费可累积约 $10^5$ 条交互。到这个长度，问题不只是单层注意力的计算量，样本里的序列特征会撑大存储，搬运加重主机与设备、分布式之间的通信，训练和服务都要重复处理。

已有的路线各有不足。TWIN V2 先离线聚类、再在线检索，压缩与检索同最终排序目标分开。外推（[HSTU](./hstu.md) 的随机长度，STCA 的短训长推）的倍数与训练长度绑定，约为 4 到 5 倍，到十万条仍要很长的训练窗口。STCA 的服务成本随原始长度线性增长，目标条件的交叉注意力又依赖查询，跨候选几乎没有可复用的计算。[LLaTTE](./llatte.md) 等异步上游路线则有表示瓶颈和新鲜度约束。

## 结构

历史 $X\in\mathbb R^{n\times d}$（$n$ 最多 100K），近期后缀取最近 $L_r=10$K 条，草图长度 $k$ 约 512–1024。数据流分三段。

**Sketch Attention。** 学习 $k$ 个全局共享的原型 $P^{(0)}$，计算原型与历史 token 的亲和度，并在原型维上做 softmax，然后聚合：

$$
S=\frac{(P^{(0)}W_Q)(XW_K)^\top}{\sqrt d},\quad A=\mathrm{softmax}_{\text{proto}}(S),\quad \tilde X=AX
$$

| 符号 | 含义 |
|---|---|
| $P^{(0)}$ | $k$ 个可学习原型，$k\times d$ |
| $S$ | 原型与历史 token 的亲和度，$k\times n$ |
| $A$ | 每个 token 在 $k$ 个原型上的分配权重，每列和为 1 |
| $\tilde X$ | 草图，$k\times d$，与目标无关 |

再做 $N_{sa}=2$ 步细化：以上一步的草图作查询重算 $A$，加残差与 LayerNorm，再过 SwiGLU FFN。物品与动作类型的嵌入先用 SwiGLU 融合。

**两个时间尺度。** 最近一万条直接用 STCA：$\mathbf z_r=\mathrm{STCA}_{10k}(\mathbf x_t,X_r)$。草图经宽度适配器 $W_A$ 映射到 STCA 的宽度，再做 $\mathbf z_u=\mathrm{STCA}_{sketch}(\hat{\mathbf x}_t,\tilde XW_A)$，成本与原始长度无关。**融合。** 两个表示交给下游排序主干，论文部署的是 MixFormer，并声明不依赖特定主干。损失沿用多目标监督。

::: details 深入：为什么在原型维做 softmax
普通注意力在 token 维归一化，每个查询挑选少数 token。SA 让每个 token 的权重在 $k$ 个原型上和为 1，整条历史都被分配出去，摘要不会因提前选择而偏向某个目标。这等价于沿长度维的一个数据相关的低秩投影，$A$ 由输入动态生成，不绑定最大长度。同样 1K×128 的预算下，SA 比 TWIN V2 式聚类（+0.30%）、位置分桶（+0.72%）、Lightning-Attention 压缩（+0.83%）都好，达到 +1.07%。
:::

::: details 深入：缓存、MRLB 与 Pipeline Lift
草图只依赖用户，可以缓存，请求特有的近期后缀和候选特征不缓存。缓存键是用户 ID、模型版本、历史时间戳和草图配置，带 TTL 与容量淘汰。训练里 3 小时 TTL，命中率约 0.5；服务里 1 小时 TTL，命中率约 0.6。MRLB 把同一用户短时间内的多个请求合并，草图只算一次，近期分支用请求感知的掩码防止泄漏。Pipeline Lift 把草图计算提到召回等上游阶段，未命中时与召回并行。
:::

::: details 深入：FlashSA
朴素实现要存 $k\times n$ 的亲和度和分配矩阵。FlashSA 分块计算亲和度，沿原型维流式累计 softmax 的最大值与 log-sum-exp，直接聚合出草图，不把整个 $k\times n$ 写入显存，并减少变长批下的 kernel 启动。
:::

## 公开的数字

- **数据。** 抖音离线与线上，样本量论文没有给出。
- **配置。** $k=1$K，$N_{sa}=2$，SA 宽度 128；STCA 16 头，头维 64，宽度 1024。
- **离线。** 轻量设置下，完播 AUC 相对 STCA(512)：SA +1.07%，直接放大 STCA 到十万条（平均 85K）+1.29%，SA 保留其 83%。完整生产设置相对 STCA 10K 加 TWIN V2：完播 AUC +0.29%、UAUC +0.40%，不喜欢 AUC +1.29%。
- **线上。** 抖音与抖音极速版各一个月，对照是 STCA 10K 加 TWIN V2 的线上基线。抖音全体：完播 +2.3256%，时长 +1.4999%，评论 +3.5910%，不喜欢 −6.9829%。极速版完播 +3.4872%，评论 +8.6132%。
- **成本。** 十万条序列分支的 FLOPs 比直接 STCA 便宜：训练 49.9 倍，推理 63.9 倍，这是在命中率 0.5 和 0.6 的运行点下算出的。延迟和 QPS 论文没有给出。

## 局限与后续

草图只保留了直接放大 STCA 增益的 83%，命中率决定收益，未命中要补算。作者的下一步是分层或多分辨率草图、按用户自适应容量，并称可扩展到百万级，这只是展望。上游异步路线与它的对比见[精排模型的 Scaling](../ranking/scaling.md)，缓存的一般做法见[用户侧计算复用与 KV cache](./user-side-reuse.md)。
