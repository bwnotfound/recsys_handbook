---
title: GPR
card: true
kind: model
group: 生成式推荐
org: 腾讯
year: 2025
venue: arXiv
paper: https://arxiv.org/abs/2511.10138
summary: 把广告推荐的召回到排序整体改成一个生成模型，输出语义 ID 路径和价值估计，并用仿真环境做强化学习。
aliases: [GPR]
prev: [onerec]
---

# GPR

GPR（Generative Pre-trained Recommender）是腾讯在 2025 年 11 月公开的广告生成式推荐框架，在微信视频号广告系统上线，对照组是成熟的多阶段级联。它把用户的广告与自然内容行为统一成四类 token，物品用语义 ID 表示，由双解码器生成下一个广告的语义码，同时输出价值估计，再用多阶段训练和强化学习对齐 eCPM。它沿着 [OneRec](./onerec.md) 的一模型替代级联的路线，针对广告场景增加了价值与定向约束。

## 要解决的问题

作者认为级联系统各阶段目标不一致，早期召回容量有限，会过早淘汰高质量候选。已有生成式模型在广告上有三个困难：广告与自然内容交织，数据高度异构；decoder-only（如 [HSTU](./hstu.md)）训练高效但解码不灵活，encoder-decoder（如 OneRec）解码灵活但 pointwise 训练成本高；只优化点击率或转化率，没有对齐用户、广告主、平台的综合价值。

## 结构

![GPR 总览：四类 token、HSD、PTD、HTE 与价值引导的 Trie 束搜索](./images/gpr/overview.png)
*图：(a) 总体结构，(b) HSD 层，(c) Refining 模块，(d) 价值引导的 Trie 束搜索。来源：GPR 论文。*

**输入。** 一条用户序列由四类 token 按时间拼接：U-Token（用户属性与偏好）、O-Token（自然内容，如短视频、文章）、E-Token（请求环境，如设备、广告位、隐私设置）、I-Token（用户交互过的广告）。O 与 I 转成语义 ID。量化用 RQ-Kmeans+：先用 RQ-Kmeans 得到码本作初始化，再用 RQ-VAE 的损失继续更新，编码器侧加残差连接。码本大小和层数论文没有给出。

**HHD（Heterogeneous Hierarchical Decoder）。** 由三部分组成。

- **HSD。** 堆叠 HSTU 块，把序列编码成意图向量。改动有三处：U、O、E 三类前缀 token 之间双向可见，其余仍是因果掩码；归一化层和前馈网络按 token 类型各一套；用 MoR（Mixture-of-Recursions）在不加参数的情况下加深，并把微调后的 LLM 对用户兴趣写出的文字“思考过程”编码后并入意图向量。
- **PTD。** 普通 Transformer 解码器，以意图向量作 cross-attention 的 K 和 V。先生成 $K$ 个 thinking token 提炼信息，再由扩散式的 refining 模块得到 refining token，最后逐层生成语义码。
- **HTE。** 对每一层语义码和最终广告输出价值估计，推理时用于剪枝和竞价，训练时在强化学习里作 critic。

**推理。** 价值引导的 Trie 束搜索：HTE 给出的价值越高，下一层的 beam 越宽；再用按用户画像（年龄、性别等定向条件）构造的 Trie 剪掉不存在、预算耗尽或定向不符的路径。

**训练分三段。** 第一段是多 token 预测（MTP）预训练，$N$ 个并行头（默认 4）各预测一条完整的 $L$ 层码路径：

$$
L_{\text{MTP}}=-\sum_{j=1}^{N}\sum_{t=1}^{T}\sum_{\ell=1}^{L}\omega_j^{H}\log P_j\big(I_{j,t,\ell}\mid S,C,I_{j,t,1:\ell-1}\big)
$$

| 符号 | 含义 |
|---|---|
| $j,t,\ell$ | 头、序列位置、码的层级 |
| $\omega_j^H$ | 头权重，和为 1，初值 $1/N$ |
| $S,C$ | 历史序列与上下文特征 |

第二段是价值感知微调（VAFT），在损失上再乘位置权重 $\omega^V_{j,t}$：曝光正比于 eCPM，点击正比于 eCPM/pCTR，转化正比于 eCPM/(pCTR×pCVR)。第三段是 HEPO 强化学习。

::: details 深入：HEPO 与仿真环境
仿真环境复制生产快照，pCTR、pCVR 排序模型直接取自线上，GPR 策略定期推入。每个请求用束搜索生成 $K$ 个候选（典型 40），奖励为 $R=\mathrm{eCPM}+\frac1N\sum_i\alpha_i\,\mathrm{target}_i$。只在末层给奖励会让上层码得不到信号，所以非末层加过程奖励：用户历史里该码的流行度减去合法候选的平均流行度，取正部分后乘小系数。末层的优势用同一请求内 $K$ 个候选的 z-score，上层用 GAE，损失是 PPO 式的裁剪目标，critic 作用在停止梯度的意图向量上。
:::

::: details 深入：ARR 与 Hybrid Attention
ARR（Anticipatory Request Rehearsal）为用户合成“即将到来的请求”：高活用户高峰期每 2 小时、非高峰每 4 小时造一条，O-Token 取最近浏览内容，U-Token 复用上一次，E-Token 实时查询，之后和真实样本一样进仿真环境。Hybrid Attention 的做法是，U、O、E 在语义上是预测广告的提示，不需要因果限制，所以它们之间双向可见，I-Token 部分保持因果。
:::

## 公开的数字

- **数据与配置。** 预训练语料为一年、数亿匿名用户的广告与自然内容行为。稠密参数六档，0.02B 到 2B，总参数以稀疏部分为主，约 80B。层数、维度、头数论文没有给出。
- **离线。** 下一个广告的 HitRate@100：HSTU 18.98%，OneRec 19.85%，GPR 完整版 27.32%，相对 HSTU +43.9%。单独加入某模块的增益：MTP +17.9%，Token-Aware FFN +15.8%，Thinking +14.6%，Hybrid Attention +8.3%，Refining +3.3%。价值对齐：MTP 基线 nDCG 0.3868，加 DPO 为 0.4383，加 HEPO 为 0.4413。论文提醒仿真里的 final_value 提升不等于线上收入。<Badge type="info" text="仅离线" />
- **线上。** 对照组是微信视频号上的成熟级联。v0.1（HSD+NTP+DPO）GMV +2.11%、Costs +3.29%；之后各版本相对前一版继续增加：HEPO +0.70%，MTP+Thinking +0.63%，PTD +0.71%，带 ARR 的 HEPO +0.58%。正文把 PTD 写成 +0.58%，与表中数字不一致。新广告（上线不超过 3 天）GMV +2.97%，老广告 +1.65%。
- **成本。** 论文没有给出时延、QPS 和训练成本，只说上线后延迟和稳定性约束不变。

## 局限与后续

论文的模块消融是在 HitRate 上单独加入各部分，线上只给出累加的版本序列，没有逐项去掉的线上对照。所有对照中没有同期的其他生成式方案的线上结果。后续可对照快手的 [GR4AD](./gr4ad.md)，它同样面向广告，在系统和强化学习上走了另一条路线。生成式与端到端路线的整体评价见[端到端生成式推荐](../generative/end-to-end.md)。
