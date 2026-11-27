---
title: MTFM
card: true
kind: model
group: 多场景
org: 美团
year: 2026
venue: KDD 2026
venueUnverified: true
paper: https://arxiv.org/abs/2602.11235
summary: 把多场景数据切成异构 token 放进同一个 HSTU 主干，不做特征对齐，用混合目标注意力控制成本。
aliases: [MTFM]
prev: [mtgr]
---

# MTFM

MTFM（Meituan Foundation Model for Recommendation）是美团外卖团队 2026 年提出的多场景精排模型，在 [MTGR](./mtgr.md) 的基础上把多个业务场景放进同一个 Transformer 主干。它不要求各场景的特征预先对齐，而是把不同来源的特征分别变成 token，由注意力自己处理跨场景关系，并用“全注意力层加目标注意力层”的混合结构降低计算。美团另有一篇技术博客介绍落地实践。章节背景见 [多场景](../ranking/multi-scenario.md) 和[合并还是拆开](../ranking/notes/merge-or-split.md)。

## 要解决的问题

论文把已有的多场景做法概括为“先统一再拆分”：把多个场景的数据拼成固定模板，不一致的部分丢弃或补齐，再用 MoE 之类的结构把参数拆成场景共享和场景私有两部分，代表是 [STAR](./star.md) 和 [PEPNet](./pepnet.md)。作者认为这有三个问题。外卖里餐厅推荐和菜品推荐的特征体系本来就不同，强行对齐易错且丢信息。结构靠经验为固定的场景集合设计，难以吃到规模带来的收益。训练成本随数据量线性增长。

[ExFM](./exfm.md)、[LFM4Ads](./lfm4ads.md) 这类“基座加下游专家”的方案分两阶段，不是端到端，论文认为这可能限制上限。

## 结构

**数据排布。** 沿用 MTGR 的用户级聚合：训练时把一个时间窗内用户在所有场景的曝光聚成一条样本，推理时按请求聚合。历史序列 $H$ 和实时序列 $R$ 在所有场景共享，用户特征 $U^s$、交叉特征 $C^s$、物品特征 $I^s$ 属于各自场景。线上每个场景部署自己的子图，跳过其他场景的模块。

**异构 token。** 历史序列里每个行为是一个 H-token，由 $\mathbf h_{ij}=\mathrm{MLP}_i(\mathrm{Emb}(h_{ij}))$ 得到，不同序列用各自的 MLP 当 tokenizer，实时序列的 R-token 同理，所有序列按时间排序。每次曝光是一个 T-token：

$$
\mathbf t_i^s=\mathrm{MLP}_s\big(\mathrm{Emb}(U^s)\,\|\,\mathrm{Emb}(C_i^s)\,\|\,\mathrm{Emb}(I_i^s)\big)
$$

三类 token 按 $(H;R;T)$ 拼成输入，共 $N=L_H+L_R+L_T$ 个，每个用户的 $N$ 不同。

**混合目标注意力（HTA）。** 主干由 $B$ 个块组成，每块有 1 层全注意力和 $K$ 层目标注意力，每层的计算单元是 [HSTU](./hstu.md)，并使用分组查询注意力（GQA）。论文取 $B=4$，$K=3$，共 16 层。全注意力层更新所有 token；目标注意力层只更新 T-token，query 只来自 T-token，key 和 value 来自全部 token，其他 token 原样传到下一层。层归一化按 token 来源分组（不同历史序列、不同实时序列、不同场景的 T-token 各一组）。复杂度由 $O(N^2)$ 降到

$$
O\!\left(\frac{K\,N\,L_T+N^2}{K+1}\right),\quad L_T\ll N
$$

最后一层的 T-token 送入 [MMoE](./mmoe.md)，输出各场景各目标的预测。

::: details 深入：动态 mask
实时序列 $R$ 的时间可能晚于聚合窗口里某次曝光，直接参与注意力会泄漏未来信息。mask 按三条规则构造：H-token 对所有 token 可见；R-token 只对时间更晚的 token 可见；T-token 只对自己可见，同一请求里的候选互不可见。论文为此改了 FlashAttention-2 的 kernel，因为现成实现主要针对标准因果 mask，遇到动态 mask 访存不连续。
:::

::: details 深入：2:1 之外的比例
目标注意力和全注意力的比例用 $(K{:}1)\times B$ 表示。表中在同一份 7 天数据上比较：全注意力 $(0{:}16)$ 的 AUC/GAUC 为 0.7514/0.6818，吞吐 390 样本每秒，显存 66.97GB；$(3{:}1)\times4$ 为 0.7506/0.6821，吞吐 547，显存 34.08GB；$(5{:}1)\times3$ 的 GAUC 降到 0.6811；纯目标注意力 $(16{:}0)$ 降到 0.6806，作者称这就是 [OneRec-V2](./onerec.md) 的 lazy decoder 形式。再加 GQA 并把批大小翻倍，吞吐 780，约为全注意力的 2 倍。
:::

## 公开的数字

- **数据。** 美团外卖三个场景：首页餐厅推荐（HP，18.53B 曝光）、拼好饭菜品推荐（PHF，15.29B）、神抢手券包推荐（SQS，2.24B）。
- **配置。** Adam，学习率 $3\times10^{-4}$，$d_{model}=768$，$B=4$，$K=3$，query 头 3 个、KV 头 1 个。
- **离线。** 对照 DCNv2、MMoE、[RankMixer](./rankmixer.md)、[OneTrans](./onetrans.md)、MTGR、STAR、PEPNet。HP 的 CTR GAUC：MMoE 0.6857，MTGR 0.6951，MTFM 0.6954。PHF 的 CTR GAUC：MTGR 0.7398，MTFM 0.7474。论文摘要称 CTR 的 GAUC 平均提升 0.36pp，最大 0.76pp；CTCVR 平均 0.29pp，最大 0.53pp，对哪个基线算平均没有写明。论文还观察到多场景方法有跷跷板，PEPNet 在 HP、PHF 上超过 RankMixer，在 SQS 上反而更低。<Badge type="info" text="仅离线" />
- **Scaling。** 模型规模从 10 倍到 70 倍，CTCVR GAUC 随推理 GFLOPs 的变化在三个场景里斜率一致；同一规模的模型随训练 token 增多持续变好，大模型与小模型的差距随数据增加拉大。具体数值只在图里。
- **线上。** 两个场景，每天千万级曝光，对照是持续优化多年的当前线上模型。SQS：CTR +1.89%，UV_CTCVR +2.46%，订单 +2.98%，时延 −5ms。PHF：CTR +1.53%，UV_CTCVR +1.03%，订单 +1.45%，时延 −6ms。
- **成本。** 训练：消除 CPU-GPU 同步并合并显存拷贝，吞吐提升 20%；自定义的 FlashAttention-2 动态 mask kernel 与 Triton 融合的分组归一化，再提升 57%。推理：对 HSTU 的线性层做 2:4 结构化稀疏，吞吐约 +10%，时延约 −0.2ms；跳过 padding 和 user 到 target 的零权重注意力，约 +5%。论文没有给出总参数量。

## 局限与后续

论文没有专门的局限小节，线上只验证了两个场景。博客补充了小流量场景的做法：把损失改为按批内各业务请求量占比加权，对本批没有梯度的参数跳过权重衰减，使用梯度累积，并报告小流量业务离线提升 0.60–0.93pp，详见[小场景起步](../ranking/notes/small-scenario-startup.md)。本卡只依据论文，博客的数字未逐条核对。
