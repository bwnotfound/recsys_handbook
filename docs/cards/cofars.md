---
title: CoFARS
card: true
kind: model
group: 本地生活
org: 美团
year: 2024
venue: WWW 2024
paper: https://arxiv.org/abs/2403.12566
summary: 按上下文而不是按候选商品从长序列里取子序列，用偏好原型找出与目标上下文相似的历史上下文，检索只做一次。
aliases: [CoFARS]
prev: [sim]
---

# CoFARS

CoFARS（Context-based Fast Recommendation Strategy）是美团外卖团队与北京邮电大学在 2024 年 3 月公开的长序列方法，发表于 WWW 2024 Industry Track。它沿用 [SIM](./sim.md) 的两阶段框架，只改第一阶段：不再为每个候选商品检索子序列，而是根据目标上下文（时段、位置、天气等）找出偏好相似的历史上下文，取这些上下文下的行为作为子序列。因为检索与候选无关，一次请求只需检索一次。

## 要解决的问题

美团外卖有 27% 的用户在上一年使用 App 超过 1000 次，序列很长。[SIM](./sim.md)、[ETA](./eta.md)、[TWIN](./twin.md) 这类两阶段方法有三个问题：筛选主要靠商品属性等静态特征，没有考虑位置、时间、天气这些影响偏好的上下文；每个候选商品都要遍历一遍序列，复杂度是候选数乘序列长度；依赖商品 Embedding 的语义相似度，受 Embedding 质量影响。

论文的观察是外卖偏好强烈依赖上下文：在公司更常点沙拉、米线，在家更常点烧烤、火锅；早餐是包子豆浆，午餐是快餐，晚餐是串烧。只保留与目标上下文完全相同的行为又会让子序列太短，所以要找“相似”的上下文。

## 结构

上下文是就餐时段、位置、天气、是否节假日等特征的组合，例如 ⟨早餐，办公室，晴⟩。用户的历史行为序列同时带着每次交互的上下文。

![CoFARS 整体结构](./images/cofars/model.png)
*图：CoFARS 的结构。左侧用 JS 散度的重参数化得到原型，右侧建含原型和上下文的时序图，再用目标上下文与短期偏好选原型，检索出子序列。来源：CoFARS 论文。*

**概率编码器。** 上下文下的偏好用商品属性（类目、价格、质量、送达时间，连续属性分桶）的分布表示，两个上下文的相似度用 JS 散度度量。但只取最相似的若干上下文，解决不了上下文冷启动，数量也不好定，所以引入偏好原型，即偏好表示空间里的质心，相似的上下文归到同一原型。原型没有显式分布，论文用 MLP 把表示映射成属性分布，再用 MSE 把表示间估计的 JS 散度对齐到由日志算出的真实值：

$$
\mathcal L_{MSE}=\frac1{|\mathcal C|^2}\sum_{i,j}\big(\mathrm{JS}(\mathcal C_i,\mathcal C_j)-\widetilde{\mathrm{JS}}(\mathbf c_i,\mathbf c_j)\big)^2,\quad sim(\mathbf c_i,\mathbf c_j)=1-\widetilde{\mathrm{JS}}
$$

| 符号 | 含义 |
|---|---|
| $\mathrm{JS}(\mathcal C_i,\mathcal C_j)$ | 由日志中属性分布算出的两个上下文的散度 |
| $\mathbf c_i=\mathbf u+\hat{\mathbf c}_i$ | 个性化上下文表示，$\hat{\mathbf c}_i$ 为所有用户共享 |
| $\widetilde{\mathrm{JS}}$ | 把 $\mathbf c_i$ 经 MLP 和 sigmoid 映射成分布后算的散度 |

为了不让原型聚在一起，再加独立性损失 $\mathcal L_{IND}$，把原型两两之间的 $\widetilde{\mathrm{JS}}$ 取负后最小化，也就是推开原型。论文式 2 把 JS 写成两个方向 KL 的平均，不是带混合分布的标准定义。

**图时序聚合器。** 概率编码器没有用到顺序信息。论文以上下文为节点，相邻上下文的共现为边建图；上下文种类有限而序列很长，重复多，适合图建模。原型节点也放入图中，只在相似度高的原型和上下文之间连双向边，筛选用 Gumbel Softmax 保持可微。再用 GAT 聚合若干层，得到带时序信息的原型和上下文表示。原型与上下文的相似度提前算好存储，线上不再算。

**选原型与检索。** 取最近 $r$ 次行为（$r\ll n$）过 GRU 得到短期偏好 $\mathbf l$。目标上下文 $\mathcal C_t$ 与第 $i$ 个原型的关系为 $z_i^t=\mathcal P\big(sim(\tilde{\mathbf o}_i,\tilde{\mathbf c}_t)(\tilde{\mathbf o}_i\cdot\mathbf l)\big)$，同样用 Gumbel 做硬选择。对被选中的原型，收集它包含的上下文，取用户在这些上下文下交互过的商品作为子序列，再用 [target attention](./target-attention.md) 建模，预测 CTR 和 CTCVR。推理时，见过的上下文用预算好的相似度；冷启动上下文用它的表示与原型直接算相似度。总损失为 $\mathcal L=\mathcal L_{REC}+\gamma\mathcal L_{MSE}+\lambda\mathcal L_{IND}$，$\mathcal L_{REC}$ 是交叉熵，$\gamma=0.05$，$\lambda=0.001$。

::: details 深入：复杂度为什么降下来
两阶段模型的检索对每个候选 PoI 做一次，复杂度为 $O(B\cdot n)$，$B$ 为候选数，$n$ 为序列长度。CoFARS 的检索与候选无关，离线算原型与上下文的相似度，复杂度为 $O(|\mathcal C|\cdot|\mathcal O|)$，其中上下文数 $|\mathcal C|$ 远小于 $n$，原型数 $|\mathcal O|$ 是常数；图聚合为 $O(n\cdot L)$。线上只需 $O(r+|\mathcal O|)$：编码短期行为并选出原型。论文只给了复杂度，没有给时延数字。
:::

::: details 深入：用分布对齐代替向量相似度
直接在无监督的隐表示上用余弦相似度找相似上下文，既不好解释，又依赖 Embedding 质量。CoFARS 先用日志统计出每个上下文下属性的真实分布，用 JS 散度度量偏好距离，再训练编码器让隐表示的散度逼近真实值。这样原型和冷启动上下文也能在同一个空间里计算相似度。消融中用内积代替 JS，CTR AUC 从 0.7188 降到 0.7146；去掉 $\mathcal L_{MSE}$ 降到 0.7128，是几个变体里最低的。
:::

## 公开的数字

- **数据。** 美团外卖日志，2023 年 4 月 1 日至 30 日训练，5 月 9 日验证；2.4 亿用户，437 万 PoI，360 亿条记录；训练集用户平均近期点击 150 条，过去三年历史平均 4423 条。
- **配置。** PyTorch，Adam，500 个 epoch，batch 128，Embedding 维度在 8、16、32 中调。原型数在 1 到 80 之间调，约 40 个最好；只取 1 个原型时（相当于只保留目标上下文下的行为）明显变差。
- **离线。** CTR AUC / CTCVR AUC：[DIN](./din.md) 0.7052 / 0.7263，[DIEN](./dien.md) 0.7069 / 0.7281，[MIMN](./mimn.md) 0.7083 / 0.7287，SIMhard 0.7097 / 0.7300，SIMsoft 0.7116 / 0.7321，[SDIM](./sdim.md) 0.7123 / 0.7325，TWIN 0.7133 / 0.7336，CoFARS 0.7188 / 0.7382。相对 TWIN，CTR AUC 高 0.77%，CTCVR AUC 高 0.63%，均为相对值。数据为内部日志。
- **线上。** 2023 年 5 月至 6 月约一个月的 A/B，对照组是线上上一版模型，CTR 提升 4.6%，GMV 提升 4.2%，之后承接主流量。论文没有说明对照模型是否含 TWIN，也没有给流量比例。
- **成本。** 论文只给了复杂度，没有给时延、QPS 和存储。

## 局限与后续

论文没有单独写局限。它把检索条件从候选商品换成上下文，因此子序列对所有候选相同，对候选相关的细粒度匹配要靠第二阶段的 target attention。<Badge type="warning" text="判断" /> 同样利用时空条件检索长序列的 [FIN](./fin.md) 用硬规则取地理、时段等子序列，CoFARS 则学习哪些上下文相似。
