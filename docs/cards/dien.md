---
title: DIEN
card: true
kind: model
group: 行为序列
org: 阿里
year: 2018
venue: AAAI 2019
paper: https://arxiv.org/abs/1809.03672
summary: 用 GRU 加辅助损失抽取兴趣序列，再用带注意力更新门的 GRU 追踪与候选相关的兴趣演化。
aliases: [DIEN]
prev: [din]
---

# DIEN

DIEN（Deep Interest Evolution Network）是阿里在 2018 年提出的点击率模型，用于淘宝展示广告。它在 [DIN](./din.md) 的基础上加入行为的先后顺序：先用 GRU 把行为序列变成兴趣状态序列，并用辅助损失监督每一个状态，再用一个把注意力放进更新门的 GRU（AUGRU）追踪与候选相关的兴趣如何演化，取最后的状态作为用户兴趣。

## 要解决的问题

论文认为已有模型有两个缺口。多数模型把行为的向量直接当作兴趣，没有专门建模行为背后的潜在兴趣。很少有模型考虑兴趣随时间变化的趋势。DIN 能按候选激活历史行为，但原文说它不擅长捕捉行为之间的依赖。

已有的 RNN 类方法也有问题。隐状态没有专门的兴趣监督，只有最后一步的点击标签。它们对相邻行为一视同仁地依次处理，而每种兴趣有自己的演化轨迹，对不同候选只得到一条固定轨迹，会被兴趣漂移（interest drifting）干扰。

## 结构

![DIEN 的整体结构，左侧是 AUGRU 和辅助损失的展开](./images/dien/dein.png)
*图：DIEN 的整体结构。底部是行为层，中间是兴趣抽取层，上部是兴趣演化层。来源：DIEN 论文。*

输入四类特征：用户画像、行为序列、广告（候选）、上下文。数据按下面的路径流动。

1. 行为层：按时间排序的行为 ID 经过 Embedding，得到 $\mathbf{e}_b[1..T]$。
2. 兴趣抽取层：对 $\mathbf{e}_b$ 做一层 GRU，每一步的隐状态 $\mathbf{h}_t$ 是用户在该步的兴趣状态。选 GRU 是因为它缓解梯度消失，且比 LSTM 快。
3. 辅助损失：用第 $t+1$ 个真实行为去监督 $\mathbf{h}_t$。
4. 兴趣演化层：第二个 GRU 以 $\mathbf{h}_t$ 为输入，更新门由候选与 $\mathbf{h}_t$ 的注意力分数调节，最后一步的状态 $\mathbf{h}'_T$ 是最终兴趣。
5. $\mathbf{h}'_T$ 与广告、用户画像、上下文的 Embedding 拼接，进入 MLP 输出点击率。

辅助损失和总损失是

$$
L_{aux}=-\frac1N\sum_{i=1}^{N}\sum_t\Big(\log\sigma(\mathbf{h}^i_t,\mathbf{e}^i_b[t+1])+\log\big(1-\sigma(\mathbf{h}^i_t,\hat{\mathbf{e}}^i_b[t+1])\big)\Big),\qquad L=L_{target}+\alpha L_{aux}
$$

| 符号 | 含义 |
|---|---|
| $\mathbf{h}_t$ | 兴趣抽取层第 $t$ 步的隐状态 |
| $\mathbf{e}_b[t+1]$ | 下一个真实行为的向量，作正样本 |
| $\hat{\mathbf{e}}_b[t+1]$ | 负样本行为的向量。公开数据里从物品集随机采样，工业数据里用曝光未点击的广告 |
| $L_{target}$ | 对目标点击标签的负对数似然 |
| $\alpha$ | 平衡两项的超参数，论文的学习曲线实验取 1 |

::: details 深入：AUGRU
候选与每一步兴趣状态的注意力为 $a_t=\mathrm{softmax}_t(\mathbf{h}_t W\mathbf{e}_a)$，其中 $\mathbf{e}_a$ 是广告各字段 Embedding 的拼接，$W$ 是可学习矩阵。论文比较了三种把 $a_t$ 放进 GRU 的方式。

- AIGRU：把输入乘以 $a_t$。输入为 0 也会改变隐状态，弱相关的兴趣仍有影响。
- AGRU：用 $a_t$ 直接替换更新门，$\mathbf{h}'_t=(1-a_t)\mathbf{h}'_{t-1}+a_t\tilde{\mathbf{h}}'_t$。标量取代了向量，丢掉了更新门各维的差异。
- AUGRU：用 $a_t$ 缩放原有的更新门，$\tilde{\mathbf{u}}'_t=a_t\cdot\mathbf{u}'_t$，$\mathbf{h}'_t=(1-\tilde{\mathbf{u}}'_t)\circ\mathbf{h}'_{t-1}+\tilde{\mathbf{u}}'_t\circ\tilde{\mathbf{h}}'_t$。各维的差异保留，注意力低的行为几乎不更新状态。

Amazon Electronics 上的 AUC：GRU 加 AIGRU 0.7606，加 AGRU 0.7628，加 AUGRU 0.7640。
:::

::: details 深入：辅助损失的作用
只用最后一步的点击标签，中间的隐状态 $\mathbf{h}_t$ 没有监督。辅助损失让每个状态都要能预测下一个真实行为、区分负样本，使它更像一个兴趣表示。论文列出三点好处：隐状态更能表示兴趣；缓解 GRU 在长序列上的反向传播难度；给 Embedding 层更多语义监督。

论文也说明，工业数据上这项的收益小于公开数据。样本多，Embedding 本来就学得好；工业数据里的行为来自全场景、全类目，而目标只是一个场景里的广告，监督信号与目标有些不一致。
:::

## 公开的数字

- **数据。** 公开数据用 Amazon 的 Books（60.4 万用户）和 Electronics（19.2 万用户）。工业数据来自淘宝展示广告：8 亿用户、8.2 亿商品、70 亿样本。训练取最近 49 天被点击的广告作目标，每个目标取该用户此前 14 天的行为，测试取随后一天。
- **配置。** 工业数据上 MLP 为 600、400、300、200、80、2，历史行为最长 50 条。
- **离线。** 工业数据 AUC：基础模型 0.6350，DIN 0.6428，两层 GRU 加注意力 0.6457，GRU 加 AUGRU 0.6493，DIEN 0.6541。公开数据上 DIEN 在 Electronics 与 Books 的 AUC 为 0.7792 与 0.8453，DIN 为 0.7603 与 0.7880。
- **线上。** 2018 年 6 月 7 日到 7 月 12 日，淘宝展示广告，对照是基础模型。DIEN 的 CTR +20.7%，eCPM +17.1%，PPC −3.0%。同一实验里 DIN 的 CTR +8.9%，eCPM +6.7%，PPC −2.0%。
- **成本。** 峰值每秒服务超过 100 万用户。论文用元素并行的 GRU 与 kernel 融合、请求合并、Rocket Launching 蒸馏（GRU 隐维从 108 压到 32），把服务时延从 38.2ms 降到 6.6ms，单 worker 的 QPS 能力达到 360。

## 局限与后续

- **序列只有 50 条。** GRU 要按步串行计算，线上难以放长。后来 [MIMN](./mimn.md) 的论文介绍，DIEN 在他们系统上长度 150 时时延与吞吐已到极限，长度 1000 时时延约 200ms，见 [2.5 节](../ranking/long-sequence.md)。
- **提升幅度与对照。** 公开数据上的提升远大于工业数据。线上的 +20.7% CTR 对照的是基础模型，不是 DIN。
- **后续。** 作者在结论里说，下一步做更个性化的兴趣模型。
