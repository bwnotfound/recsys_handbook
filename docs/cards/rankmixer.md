---
title: RankMixer 与 TokenMixer-Large
card: true
kind: model
group: 主干与规模
org: 字节
year: 2025
venue: CIKM 2025
venueUnverified: true
paper: https://arxiv.org/abs/2507.15551
summary: 把特征切成 token，用无参数的混合交换信息，每个 token 用独立的前馈网络，让精排主干的参数放大而时延不变。
aliases: [RankMixer, TokenMixer-Large]
prev: [wukong]
---

# RankMixer 与 TokenMixer-Large

RankMixer 是字节在 2025 年 7 月公开的精排主干，在抖音信息流和广告全量上线。它把特征按语义分组、切成 token，token 之间用不含参数的混合交换信息，每个 token 再过自己专属的前馈网络。TokenMixer-Large 是同一团队在 2026 年 2 月的升级版，主要改了残差、归一化和稀疏 MoE，把规模推到数十亿参数，论文见 arXiv 2602.06563。

## 要解决的问题

原文认为早期放大 DLRM 只是加宽或堆叠交叉层，收益有限，有时为负；[Wukong](./wukong.md)、DHEN 改进了结构，但工业排序要满足严格的时延和极高的 QPS。CPU 时代设计的交叉模块多数算子受访存限制，在 GPU 上 MFU 往往只有个位数百分比，计算量大致正比于参数量，放大的投入产出比低。所以结构要与硬件对齐，并利用推荐数据里异构的特征空间。

## 结构

### RankMixer

**切 token。** 特征按语义分簇，簇内 Embedding 拼成 $e_{input}$，再等宽切成 $T$ 段，各经线性映射到维度 $D$：

$$
\mathbf x_i=\mathrm{Proj}\big(e_{input}[d(i-1):d\,i]\big),\quad i=1,\dots,T
$$

一个特征一个 token 会让每个 token 分到的参数太碎，只用一个 token 又退化成普通 DNN。

**每层两步，各带残差和 LayerNorm：**

$$
\mathbf S=\mathrm{LN}(\mathrm{TokenMixing}(\mathbf X)+\mathbf X),\qquad \mathbf X'=\mathrm{LN}(\mathrm{PFFN}(\mathbf S)+\mathbf S)
$$

多头 Token Mixing 把每个 token 等分成 $H$ 份，新的第 $h$ 个 token 由所有旧 token 的第 $h$ 份拼成，只是重排，没有参数，取 $H=T$。逐 token FFN（PFFN）为 $\mathbf v_t=\mathbf W_2^t\,\mathrm{GELU}(\mathbf W_1^t\mathbf s_t)$，每个 token 一套权重，$\mathbf W_1^t\in\mathbb R^{D\times kD}$。最后对 $\mathbf X_L$ 做均值池化，接各任务头。论文没有给出放大比 $k$ 与损失。

| 符号 | 含义 |
|---|---|
| $T,D$ | token 数和 token 维度 |
| $H$ | 混合时的分头数 |
| $k$ | PFFN 隐层放大比 |

不用自注意力，论文的理由是推荐里各特征空间异构，用户侧与物品侧的 ID 空间可达上亿，在两个异构空间之间算内积很难，且更耗算力与显存。

### TokenMixer-Large

作者列出 RankMixer 的五个问题：混合后 token 与原 token 语义错位，残差不对齐；保留了 LHUC、DCNv2 等碎片算子，拉低 MFU；通常只有 2 层，加深后训练困难；MoE 是稠密训练、稀疏推理，训练成本不降；规模只到约 10 亿。

对应的改动：先混合、再还原（Mixing & Reverting），每块输出与输入形状一致，残差对齐；SwiGLU 取代 GELU，仍每 token 一套；RMSNorm，文字说用 Pre-Norm；每隔两三层加跨层残差，并用低层输出的 logits 构造辅助损失；加一个全局 token；删掉 DCN 等碎片算子；MoE 改为训练和推理都稀疏。

::: details 深入：Sparse-Pertoken MoE
把每个 token 的 SwiGLU 拆成 $E$ 个子专家，Top-$k$ 路由，被选门值 softmax 后和为 1。每个 token 的专家不共享，相当于给标准 MoE 一个路由先验，论文称同参数下比标准稀疏 MoE 高 0.10% AUC。三个零成本技巧：逐 token 的共享专家；门值乘常数 $\alpha$（稀疏比 1:2 取 2，1:4 取 4），因为 softmax 使和为 1，会让专家梯度不足；$W_{down}$ 用 0.01 倍的标准差初始化，使 $F(x)+x$ 初期接近恒等。
:::

::: details 深入：RankMixer 的稀疏 MoE
RankMixer 用 ReLU 门加自适应 $\ell_1$ 惩罚代替 Top-$k$：$G_{i,j}=\mathrm{ReLU}(h(\mathbf s_i))$，$\mathcal L=\mathcal L_{task}+\lambda\sum_{i,j}G_{i,j}$，高信息 token 自动激活更多专家。再用两个路由器做稠密训练、稀疏推理，惩罚只加在推理路由器上，避免专家训练不足。激活比降到 1/8 时几乎不掉 AUC，推理吞吐 +50%。
:::

::: details 深入：Mixing & Reverting 与残差对齐
RankMixer 的混合改变了 token 的排列，残差两端不是同一语义。TokenMixer-Large 先混合，经 SwiGLU 后再反向重排还原成 $T\times D$，再做第二个 SwiGLU 并与原输入相加。表 3 比较块间有残差、原 token 语义能传到输出、残差前后语义对齐三个性质，全部满足的版本比 RankMixer 高 0.10 个点 AUC。
:::

## 公开的数字

- **配置。** RankMixer 的 100M 档是 $D=768$、$T=16$、$L=2$，1B 档是 $D=1536$、$T=32$、$L=2$。论文称沿深度、宽度、token 数放大效果几乎相同，质量主要随总参数。TokenMixer-Large 的层数、token 数论文没有给出，离线放大到 15B（广告）、7B（电商）、4B（直播），线上 7B、4B、2B。
- **离线。** RankMixer 完播 AUC 相对 8.7M 的 MLP 基线：MLP 加大到 1 亿 +0.15%，Wukong（1.22 亿）+0.29%，RankMixer-100M +0.64%，RankMixer-1B +0.95%。消融（100M）：去混合 −0.50%，PFFN 改共享 −0.31%，去残差 −0.07%，去 LN −0.05%；自注意力 −0.03%，FLOPs +71.8%。TokenMixer-Large 在电商 CTCVR 上 4B +1.14%，7B +1.20%，4B 的 S-P MoE 激活一半参数仍是 +1.14%。4B 消融：去混合还原 −0.27%，去残差 −0.15%，PFFN 换共享 SwiGLU −0.21%。DCN 的增益在 150M、500M、700M 分别是 +0.09%、+0.04%、+0.00%。
- **线上。** RankMixer 对照原 1600 万参数基线：抖音完播 +1.9874%，时长 +1.0836%，活跃天 +0.2908%；广告 AUC +0.73%，ADVV +3.90%。TokenMixer-Large 对照各场景的 RankMixer（广告 1B、电商 150M、直播 500M）：广告 ADSS +2.0%，电商订单 +1.66%、GMV +2.98%，直播支付 +1.4%。TokenMixer-Large 论文的信息流表与 RankMixer 论文的表数字完全相同，应是复述。
- **成本。** RankMixer 参数 15.8M 到 1.1B（70 倍），FLOPs 107G 到 2106G，每参数 FLOPs 6.8 到 1.9，MFU 4.47% 到 44.57%，延迟 14.5ms 到 14.3ms。TokenMixer-Large 的广告主干 MFU 最高 60%，推理 FP8 加速 1.7 倍，4 路 Token Parallel 吞吐 +29.2%，叠加通信重叠 +96.6%。详见 [MFU](../ranking/notes/mfu.md)。

## 局限与后续

TokenMixer-Large 称大模型需要更长的训练数据：500M 到 2B 参数需 60 天样本，小模型约 14 天。腾讯的 RankUp 用有效秩诊断这类结构。[OneTrans](./onetrans.md) 把序列和特征交叉合进同一个 Transformer。各部件的贡献与后续改动见 [RankMixer 一系主干的结构细节与消融](../ranking/notes/token-mixing-details.md)，参数是否共享见[每个特征独立的参数值多少](../ranking/notes/per-token-params.md)。
