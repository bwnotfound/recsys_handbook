---
title: Kunlun
card: true
kind: model
group: 主干与规模
org: Meta
year: 2026
venue: arXiv
paper: https://arxiv.org/abs/2602.10016
summary: 在 InterFormer 的序列与非序列双向交互上做模型与效率协同设计，把 MFU 从 17% 提到 37%。
aliases: [Kunlun]
prev: [wukong]
---

# Kunlun

Kunlun 是 Meta 在 2026 年 2 月公开的广告排序主干，已部署在 Meta Ads 的主要模型里。它在 Meta 自己的 InterFormer 框架上改造，同一层里同时处理用户行为序列和非序列特征，让两者双向交换信息。论文把规模效率低归因于模块的 MFU 太低和算力分配不当，所有改动都围绕这两点，在 B200 上把 MFU 从 17% 提到 37%。全局交互部分用多个 [Wukong](./wukong.md) 专家，章节见[精排模型的 scaling](../ranking/scaling.md)。

## 要解决的问题

线上模型不能只用序列，用户画像、广告元数据和上下文特征出于业务需求和基础设施依赖必须保留，所以需要同时建模两类特征的结构。作者发现这类模型的规模效率低，原因有两个。其一，模块的 MFU 只有 3% 到 15%，LLM 为 40% 到 60%，异构特征使嵌入维度小、张量形状不规则、运算受显存带宽限制。其二，把所有部分等比放大收益递减，不同层和不同事件类型适合不同的计算方式。

对比的基线是 Wukong（只做非序列特征的交叉）和 InterFormer（交织序列与非序列）。论文没有与 [HSTU](./hstu.md) 比较，理由是 HSTU 面向序列为主、请求级的场景，而这里是曝光级、有数百到上千个非序列特征。

## 结构

模型堆叠 $L$ 层，每层有两个块。Kunlun Transformer 块做序列建模，含一个个性化前馈网络（PFFN）和多头自注意力。Kunlun Interaction 块做双向交换：权重生成模块用非序列特征产生 PFFN 的权重，HSP 把序列压成少量 token，全局交互模块让序列摘要与非序列特征、非序列特征之间互相交互。

![Kunlun 的整体架构](./images/kunlun/kunlun_arch10.png)
*图：每层由 Transformer 块与 Interaction 块组成，左侧是 GDPA，右侧是多专家 Wukong。来源：Kunlun 论文。*

输入端，稠密特征拼接后投影成 $d$ 维，稀疏特征查嵌入，合成非序列表示；多条事件序列沿嵌入维拼接，再经 MLP 融合成 $T\times d$。位置编码用 ROTE，对相邻事件时间间隔取对数 $\tau_t=\log(1+\Delta t/\tau_{scale})$，与位置一起写进旋转嵌入。最终的非序列表示接任务头。

全局交互把非序列摘要与序列摘要拼接后切给 $M$ 个 Wukong 专家并行处理。每个 Wukong 模块含点积交互和深层交互网络。论文用 NE 对算力对数的斜率定义规模效率：

$$
\mathrm{NE}(C)=\mathrm{NE}_0-\eta\log(C/C_0),\qquad \text{规模效率}=\eta/\eta_{baseline}
$$

| 符号 | 含义 |
|---|---|
| $C$ | 总算力（FLOPs） |
| $\eta$ | NE 随对数算力下降的斜率 |
| $\eta_{baseline}$ | 历史基线系统的斜率，对应 1 倍效率 |

::: details 深入：GDPA，把 PFFN 改写成注意力
原 PFFN 是 $f(X_{sum})S$：两层 MLP $f$ 由汇总后的非序列特征生成权重，作用在序列嵌入 $S$ 上。它是小矩阵、形状不规则的连续两次矩阵乘，难融合，MFU 低。GDPA 把序列当 query，两层 MLP 的两个权重当 key 和 value，写成 $\mathrm{Act}_h(QK^\top/\tau)V$，$\tau$ 取序列最大长度。这样可以做成 FlashAttention 式的分块融合 kernel，并加残差使 PFFN 能多层堆叠。去掉 GDPA，MFU 从 37.0% 降到 34.0%，QPS −8%，NE 变差 0.04%。
:::

::: details 深入：HSP 与 SumKronLinear
把长序列压成少量 token，原做法 PMA 用随机初始化的可学习 query 做注意力池化。HSP 先用共享的可学习种子（数量多于输出 token）对序列做注意力，得到 $S$ 个种子向量，再用 SumKronLinear 压成 $T$ 个 token：$Y=\sum_{i=1}^{k}Z_i^\top XW_i$，$Z_i\in\mathbb{R}^{S\times T}$，$W_i\in\mathbb{R}^{D\times D}$。参数从 $O(SDTD)$ 降到 $O(k(ST+D^2))$，论文给的例子（S=256、T=32、D=384、k=8）约少 14 倍。换回 PMA，MFU 降到 30.21%，QPS +8.8%，NE 变差 0.08%。
:::

::: details 深入：CompSkip 与事件级个性化
CompSkip 隔层交替：偶数层跳过自注意力、重算 HSP 摘要，奇数层跳过 HSP（沿用上层摘要）和 PFFN、计算自注意力。FLOPs 约减少 43.1%，QPS +35%，NE 不变。事件级个性化给每类事件单独配置维度、头数、摘要 token 数、层数和滑窗大小，高价值事件（如购买）配得更大。论文的例子：点击序列 256 维、8 头、32 token、3 层、窗口 100，曝光序列 128 维、4 头、16 token、2 层、窗口 50。
:::

## 公开的数字

- **数据。** Meta Ads 内部数据，700 亿样本以上，数百到上千个非序列特征，10 个以上序列特征，单遍训练。
- **配置。** 单样本前向 6、60、180 GFLOPs 三档，完整模型 154.9 GFLOPs。PyTorch 加 Triton kernel，对比用 B200。
- **离线。** 相对 Wukong 的 NE 增益，三档分别是 Kunlun 0.31%、0.66%、0.79%，InterFormer 0.31%、0.36%、0.50%。各档的 NE 绝对值不可比。Kunlun 的规模效率约为 InterFormer 的 2 倍。
- **消融。** 去掉滑窗 QPS −31.1%、FLOPs +29.5%；去掉 CompSkip QPS −35%、FLOPs +43.1%；去掉专家并行 QPS −4%。各项对 MFU 的影响不可相加。
- **线上。** 论文称部署后核心指标（topline）提升 1.2%，没有给对照组、流量和指标定义。
- **成本。** MFU 为 37.0%（B200，单卡测量，不含系统开销）。论文没有给线上推理时延与 GPU 数量。

## 局限与后续

论文没有写局限。结果全部来自 Meta 内部数据与硬件，没有公开数据集复现。摘要中 MFU 的 17% 对应哪个版本，正文没有说明；旧模型“3% 到 15%”也没有测量条件，详见[MFU：定义、公开数字与提高的办法](../ranking/notes/mfu.md)。同在 Meta 的 [LLaTTE](./llatte.md) 用异步上游模型加线上轻量序列模块，走的是另一条路线。

各家规模曲线的对照见[各家的 scaling 曲线对照](../ranking/notes/scaling-curves.md)。
