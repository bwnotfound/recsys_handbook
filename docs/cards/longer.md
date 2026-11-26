---
title: LONGER
card: true
kind: model
group: 行为序列
org: 字节
year: 2025
venue: RecSys 2025
paper: https://arxiv.org/abs/2505.04421
summary: 在 GPU 上端到端地用 Transformer 建模万级用户行为序列，用全局 token、Token Merge 和 KV cache 压低成本。
aliases: [LONGER]
prev: [twin]
---

# LONGER

LONGER（Long-sequence Optimized traNsformer for GPU-Efficient Recommenders）是字节在 2025 年 5 月公开的长序列精排模型，在抖音广告和抖音电商上线。它不先检索再建模，而是把长到一万条的历史直接交给一个 Transformer，再用 Token Merge 缩短序列，用混合注意力减少查询数，用 KV cache 摊薄候选数带来的重复计算。它是 [TWIN](./twin.md) 这类两阶段方法之后端到端路线的代表，后面的 [STCA](./stca.md) 和 [OneTrans](./onetrans.md) 都以它为对比或起点。

## 要解决的问题

论文把此前的长序列做法归为三类：两阶段检索（[SIM](./sim.md)、TWIN），用预训练的用户 Embedding，以及记忆网络（[MIMN](./mimn.md) 等）。它认为这三类都丢掉了原始全序列的信息，原因是上下游不一致，或者只能间接感知长序列，只能算是通向端到端建模的中间阶段。

端到端的障碍是成本。标准 Transformer 一层的计算量随序列长度平方增长，序列长到几千以后，训练和推理都放不进精排的预算。

## 结构

模型分三步：构造输入，压缩序列，堆叠注意力。

**输入。** 把 $m$ 个全局 token（候选物品、用户 ID、可学习的 CLS、压缩过的交叉特征）与 $L$ 个序列 token 拼成 $\mathbf R=[\mathbf G;\mathbf H]$。序列 token 带两种位置信息：行为与候选的时间差（拼接）和可学习的绝对位置 Embedding（相加）。全局 token 能看到整条序列，起锚点作用，论文用它缓解长序列注意力里的 attention sink。

**第一层是交叉注意力。** 查询由全局 token 和从序列里取出的 $k$ 个 token 组成，键和值是整条序列：

$$
\mathrm{Attn}=\mathrm{softmax}\!\Big(\tfrac{\mathbf Q\mathbf K^\top}{\sqrt d}+\mathbf M\Big)\mathbf V,\quad \mathbf Q=\mathbf O\mathbf W_Q,\ \mathbf K=\mathbf R\mathbf W_K,\ \mathbf V=\mathbf R\mathbf W_V
$$

| 符号 | 含义 |
|---|---|
| $\mathbf O$ | 查询矩阵，全局 token 拼上选出的 $k$ 个序列 token |
| $\mathbf R$ | 全部输入 token，$(m+L)\times d$ |
| $\mathbf M$ | 因果掩码，序列 token 看不到候选侧的全局 token |

**之后是 $N$ 层自注意力**，作用在压缩后的 $m+k$ 个 token 上，每层后接 FFN。最后的表示进入拼接层和高层 MLP 做预测。损失是二分类交叉熵。

![LONGER 的整体结构](./images/longer/longer-v5.png)
*图：LONGER 的整体结构，下方是全局 token 与分组合并的序列，上方是交叉因果注意力和自因果注意力。来源：LONGER 论文。*

::: details 深入：Token Merge 与 InnerTrans
相邻 $K$ 个行为合成一个 token，序列长度变为 $L/K$，维度变为 $Kd$。标准一层的计算量约为 $24Ld^2+4L^2d$，合并后相对原来的比值是

$$
\frac{6dK+L/K}{6d+L}
$$

论文取 $L=2048$、$d=32$、$K=4$，计算量从 587M 降到 336M，减少 42.8%。合并只靠拼接会丢组内细节，所以先在每组 $K$ 个行为上做一个小 Transformer（InnerTrans），再合并。参数量随之增长为 $12K^2d^2+13Kd$，即省了算力、多了参数。
:::

::: details 深入：混合注意力的查询选择
查询只取全局 token 加最近的 $k$ 个序列 token，键值仍是全序列。论文的依据是边际效应：只取 40% 的序列 token 就保留 95% 以上的提升。表 2 里，$k=100$ 的 AUC 为 0.85290，$k=250$ 为 0.85332，前者只用 54% 的 FLOPs。选择策略上，最近 100 条优于均匀采样的 100 条（0.85183），可学习的 100 个查询最差（0.84946）。
:::

::: details 深入：KV cache
第一层的掩码使序列看不到候选，序列每一层的键值对所有候选都一样，只算一次并缓存。每个候选只算自己的全局 token 对缓存的注意力。前提是候选信息不能进入序列表示，所以序列部分用不了与候选相关的特征。思路来自 [HSTU](./hstu.md) 的 M-FALCON。详见[用户侧计算复用与 KV cache](./user-side-reuse.md)。
:::

## 公开的数字

- **数据。** 抖音广告转化率任务，2024 年 10 月 16 日至 2025 年 2 月 23 日，130 天，52 亿样本，48 张 A100。
- **配置。** 基础序列长度 2000，合并后 250 个 token，$d=32$，默认查询数 100。层数、头数论文没有给出。
- **离线。** AUC 相对无序列的基线（0.83968）：[DIN](./din.md)（最近 50 条）+0.87%，DIN +1.21%，HSTU +1.22%，Transformer +1.36%，LONGER +1.57%（0.85290）。合并加 InnerTrans 的组合，AUC 提升 1.63%。参数和 FLOPs 随 AUC 呈幂律，没有饱和迹象。<Badge type="info" text="仅离线" />
- **线上。** 抖音广告的 ADSS：直播 +1.063%，短视频 +2.097%，商城 +1.816%。抖音电商的人均订单：直播 +7.9222%，短视频 +4.6125%。对照组、流量和时长论文没有给出。
- **成本。** KV cache 使吞吐下降从最高 40% 降到 6.8%。混合精度训练吞吐 +18%、训练时间 −16%、显存 −18%。训练框架是全同步的 GPU 训练，不用参数服务器，Embedding 按频率分放在显存、内存和 SSD。线上时延论文没有给出。

## 局限与后续

论文没有单列局限。已有的章节在[长序列](../ranking/long-sequence.md)里把它放在端到端路线上，工程手段见[端到端长序列的工程手段](../ranking/notes/long-seq-engineering.md)。[STCA](./stca.md) 去掉历史内部的自注意力，并指出存储和带宽先于算力成为瓶颈。

论文表 2 里 TokenMerge4 的 FLOPs（2.13）低于 TokenMerge8（3.03），与合并越多越省的预期相反，引用这一列之前需要谨慎。式中的因果掩码写法与文字描述的方向也不一致，应以文字为准。
