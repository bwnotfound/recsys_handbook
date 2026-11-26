---
title: OneTrans
card: true
kind: model
group: 主干与规模
org: 字节
year: 2025
venue: WWW 2026
paper: https://arxiv.org/abs/2510.26104
summary: 用一个 Transformer 同时做行为序列建模和特征交叉，序列 token 共享参数，非序列 token 各有专属参数。
aliases: [OneTrans]
prev: [rankmixer, hstu]
---

# OneTrans

OneTrans 是字节在 2025 年 10 月公开的精排主干，论文被 WWW 2026 接收。它把用户的多条行为序列和用户、物品、上下文等非序列特征转成同一条 token 序列，交给一摞 Transformer 块处理，不再分成“先编码序列、再做特征交叉”两个模块。序列 token 共享一套参数，非序列 token 各用各的，这一点承接了 [RankMixer](./rankmixer.md) 的逐 token 参数。推理时沿用 [HSTU](./hstu.md)、[LONGER](./longer.md) 一路的 KV cache。

## 要解决的问题

主流做法是先把行为序列编码成压缩表示，再与非序列特征拼接，送入 [Wukong](./wukong.md)、RankMixer 之类的交叉模块。序列侧由 LONGER 等放大，交叉侧由 RankMixer 等放大，两条线各自 scale。

作者提出两点局限：先编码后交互限制了双向信息流，静态和上下文特征影响不了序列表示；模块分离使执行碎片化、增加时延，而单一的 Transformer 主干可以直接用 KV cache、FlashAttention 和混合精度。

## 结构

输入是非序列特征集 $\mathcal{NS}$ 和多条行为序列 $\mathcal S$，输出 CTR 与 CVR（点击后转化）。

**统一 tokenizer。** 非序列特征用 Auto-Split：全部拼接，过一个 MLP，再切成 $L_{NS}$ 个 token，比按语义分组少启动 kernel，效果也更好。每条行为序列的事件（物品 ID 拼类目、价格）各用一个共享 MLP 对齐到维度 $d$，然后合并：有时间戳时按时间交错并带序列类型标记，否则按行为意图排序（购买、加购、点击），中间插入可学习的 [SEP]。输入为 $\mathbf X^{(0)}=[\text{S-tokens};\text{NS-tokens}]$。

**OneTrans 块。** Pre-Norm 的因果 Transformer，用 RMSNorm：

$$
\mathbf Z=\mathrm{MixedMHA}(\mathrm{Norm}(\mathbf X))+\mathbf X,\qquad \mathbf X'=\mathrm{MixedFFN}(\mathrm{Norm}(\mathbf Z))+\mathbf Z
$$

Q/K/V 与 FFN 的权重按位置混合：序列 token（$i\le L_S$）共用 $\mathbf W_S$，非序列 token 各有 $\mathbf W_{NS,i}$。

| 符号 | 含义 |
|---|---|
| $L_S$ | 序列 token 数 |
| $L_{NS}$ | 非序列 token 数 |
| $\mathbf W_S$ | 所有序列 token 共享的权重 |
| $\mathbf W_{NS,i}$ | 第 $i$ 个非序列 token 的专属权重 |

非序列 token 排在序列之后。因果掩码下，序列 token 只看更早的序列，非序列 token 看全部序列和在它之前的非序列 token，相当于目标注意力。最后的 token 状态进入任务头。论文没有写出损失。

::: details 深入：金字塔堆叠
因果掩码使信息向靠后的位置集中，所以每层只让最近的一部分序列 token 发出查询，键值仍在全序列上算，查询数随深度线性缩小，取 32 的倍数，顶层等于非序列 token 数。注意力成本变为 $O(LL'd)$，$L'$ 是该层的查询数。OneTrans-S 的查询数从 1190 缩到 12，OneTrans-L 从 1500 缩到 16。去掉金字塔，TFLOPs 从 2.64 增到 8.08 而没有收益；同样算力下，金字塔支持约 1.75 倍长的序列。
:::

::: details 深入：跨请求 KV cache
同一请求的序列 token 对所有候选相同。第一阶段每个请求只算一次序列侧，缓存键值和注意力输出；第二阶段每个候选只算自己的非序列 token 对缓存的交叉注意力，再过逐 token FFN。候选专属的序列（如 [SIM](./sim.md)）先池化成非序列 token，因为用不了共享缓存。行为序列只追加，缓存还可以跨请求复用，只算新增行为，每请求的序列计算从 $O(L)$ 降到 $O(\Delta L)$。详见[用户侧计算复用与 KV cache](./user-side-reuse.md)。
:::

## 公开的数字

- **数据。** 291 亿条曝光，2790 万用户，1020 万物品，日均曝光 1.182 亿，按时间先评估后训练，16 张 H100。
- **配置。** OneTrans-S 6 层、$d=256$、4 头；OneTrans-L 8 层、$d=384$。序列长度与 token 数论文没有给出。
- **离线。** 相对 DCNv2 加 [DIN](./din.md) 基线（10M，0.06 TFLOPs），CTR AUC / UAUC：RankMixer 加 Transformer +0.57% / +0.90%，OneTrans-S（91M，2.64 T）+1.13% / +1.77%，OneTrans-L（330M，8.62 T）+1.53% / +2.79%。消融：非序列 token 改共享参数 −0.15% / −0.29%，参数从 91M 降到 24M；全注意力与因果几乎相同，但不能用 KV cache。
- **缩放。** 长度、深度、宽度三个轴，增加长度收益最大，深度好于宽度；ΔUAUC 对 log FLOPs 近似线性，斜率比放大 RankMixer 侧更陡，论文没有给出斜率数值。
- **线上。** 对照是 RankMixer 加 Transformer 的生产基线（约 1 亿参数，不用序列 KV cache）。信息流 click/u +7.737%，order/u +4.351%，gmv/u +5.685%，p99 时延 −3.91%；Mall 的 order/u +2.577%，时延 −3.26%。流量和时长论文没有给出。
- **成本。** 加上金字塔、KV cache、FlashAttention、混合精度与重算后，OneTrans-L 的推理 p99 为 13.2ms，对比 DCNv2 加 DIN 的 13.6ms；MFU 30.8% 对 13.4%。

## 局限与后续

作者承认再放大受线上效率限制。线上对照的 RankMixer 加 Transformer 约 1 亿参数，OneTrans-L 是 330M，对照并不等参数。其他统一主干的做法与分歧见[精排模型的 Scaling](../ranking/scaling.md)。
