---
title: MTGR
card: true
kind: model
group: 主干与规模
org: 美团
year: 2025
venue: CIKM 2025
venueUnverified: true
paper: https://arxiv.org/abs/2505.18654
summary: 以 HSTU 为主干，保留 DLRM 的全部特征（含交叉特征），按用户聚合候选，在美团外卖精排上规模化。
aliases: [MTGR]
prev: [hstu]
---

# MTGR

MTGR（Meituan Generative Recommendation）是美团在 2025 年 5 月公开的精排框架，发表于 CIKM 2025，已在美团外卖推荐全量。它采用 [HSTU](./hstu.md) 的编码器，但保留传统 DLRM 的全部输入特征，包括手工构造的用户与候选之间的交叉特征，并把同一用户的多个候选聚合成一个样本，使训练和推理成本不再随候选数线性增长。它是 HSTU 一类生成式主干在转化场景的代表。

## 要解决的问题

DLRM 逐个用户与物品对建模，输入有大量手工特征。放大它有两个缺点：行为序列增长后只能检索或用低复杂度模块，学不满；放大交叉模块的成本随候选数线性增长。

生成式推荐把行为按 token 组织，做 next-token 预测，可扩展性好，但需要去掉候选与用户之间的交叉特征。原文："We found that excluding cross features severely damages the model's performance, and this degeneration cannot be compensated by scaling up at all."

## 结构

**样本改组。** 一条样本包含用户画像 $\mathbf U$、历史序列 $\vec{\mathbf S}$、近实时序列 $\vec{\mathbf R}$（最近数小时到一天的交互）和 $K$ 个候选。交叉特征 $\mathbf C_i$ 并入候选特征 $\mathbf I_i$：

$$
\mathbb D=[\mathbf U,\vec{\mathbf S},\vec{\mathbf R},[\mathbf C,\mathbf I]_1,\dots,[\mathbf C,\mathbf I]_K]
$$

训练时在一个时间窗内按用户聚合，推理时按请求聚合。所有内容变成 token：$\mathbf U$ 的每个标量特征一个，序列里每个物品一个，每个候选一个，维度统一为 $d_{model}$。候选 token 的输出经一个 MLP 得到各任务 logit，损失为判别式损失，论文没有给出公式。任务是点击率和点击后转化率（CTCVR）。

**编码器。** HSTU 风格的仅编码器堆叠，每层先做分组归一化，再投影出 $K,Q,V,U$，用 SiLU 注意力并除以总 token 数：

$$
\tilde{\mathbf V}=\frac{\mathrm{silu}(\mathbf K^\top\mathbf Q)}{N_U+N_S+N_R+N_I}\,\mathbf M\,\mathbf V,\qquad \mathbf X\leftarrow\mathrm{MLP}\big(\mathrm{GroupLN}(\tilde{\mathbf V}\odot\mathbf U)\big)+\mathbf X
$$

| 符号 | 含义 |
|---|---|
| $\mathbf M$ | 自定义的动态掩码 |
| $\mathbf U$ | 门控投影，与注意力输出逐元素相乘 |
| $N_U,N_S,N_R,N_I$ | 四类 token 的个数 |

::: details 深入：动态掩码
HSTU 用因果掩码，在 MTGR 里没有明显提升，而且近实时序列的时间可能与样本聚合窗口重叠，因果掩码会泄露信息，例如晚上的交互被聚合进下午候选的样本。规则有三条：静态序列（$\mathbf U$、$\vec{\mathbf S}$，来自聚合窗口之前）对所有 token 可见；近实时序列遵守因果，只对在它之后出现的 token 可见，包括发生更晚的候选；候选 token 只对自己可见。候选互不可见，所以一次前向可以给同一请求的全部候选打分。小规模版本上去掉这套掩码、换成普通的因果掩码，点击率 AUC 从 0.7631 降到 0.7620，GAUC 从 0.6826 降到 0.6810。线上一次请求的候选是同一时刻的，这套掩码只在训练时起作用。各家的摆法对照见[候选的摆放、掩码与样本的组织](../ranking/notes/candidate-layout.md)。
:::

::: details 深入：Group LayerNorm
把同一语义域的 token（如 $\mathbf U$）分为一组，分组做归一化，使不同域的 token 在注意力前分布接近，对齐各域的语义空间。小模型去掉它，CTR GAUC 从 .6826 降到 .6809，CTCVR GAUC 从 .6603 降到 .6585。论文称这个幅度与从 small 升到 medium 相当。
:::

::: details 深入：训练系统
训练框架基于 TorchRec 改造，吞吐比 TorchRec 高 1.6 到 2.4 倍，在 100 多张 GPU 上扩展性良好。要点：动态哈希表（键与值存储解耦，扩容只复制键）以支持流式新增 ID；Embedding 查找在通信前后都做 ID 去重；动态 batch size 按序列长度调每卡的 batch，并按 batch 大小加权梯度，来平衡长尾序列的负载；copy、dispatch、compute 三条流水线，以及 bf16 与专用注意力 kernel。
:::

## 公开的数字

- **数据。** 美团外卖。离线 10 天：训练集 2.1 亿用户、237.4 亿曝光、1.8 亿购买；线上模型用 6 个月以上数据训练。
- **配置。** small 为 3 层、$d_{model}=512$、2 头，5.47 GFLOPs；medium 为 5 层、768、3 头，18.59；large 为 15 层、768、3 头，55.76。对照 UserTower-SIM 是 0.86。序列长度论文没有给出。
- **离线。** CTR AUC / GAUC 与 CTCVR GAUC：最强 DLRM（UserTower-SIM）.7593 / .6792、.6550；MTGR-small .7631 / .6826、.6603；MTGR-large .7661 / .6865、.6646。去掉交叉特征后（small）CTR AUC 从 .7631 降到 .7495，CTCVR GAUC 从 .6603 降到 .6514，论文称这抹掉了 large 相对 DLRM 的增益。
- **线上。** 2% 流量，对照是持续学习了两年的线上 DLRM（UserTower-SIM）。MTGR-large 的 PV_CTR +1.90%，UV_CTCVR +1.02%；medium 为 +2.29%、+0.62%。引言写的转化量 +1.22%、CTR +1.31% 与表中数字不一致，论文没有解释，引用以表为准。
- **成本。** large 单样本前向 FLOPs 是 DLRM 的 65 倍（摘要写成 6565 倍，正文是 65 倍），训练成本持平，推理成本降低 12%。

## 局限与后续

作者的下一步是多场景，目标是建立推荐基础模型。线上 DLRM 训练了两年，MTGR 只用 6 个月数据，作者认为这对 MTGR 不利。它的消融说明了去掉交叉特征的代价，见[精排模型的 Scaling](../ranking/scaling.md)。同一请求的候选共享计算的做法见[用户侧计算复用与 KV cache](./user-side-reuse.md)。
