---
title: JRC
card: true
kind: model
group: 校准与损失
org: 阿里
year: 2022
venue: KDD 2023
paper: https://arxiv.org/abs/2208.06164
summary: 模型输出点击与未点击两个 logit，概率取差值，排序项在同一上下文内对同标签的 logit 做 softmax。
aliases: [JRC]
prev: []
---

# JRC

JRC（Joint optimization of Ranking and Calibration）是阿里展示广告在 2022 年 8 月公开的损失设计。网络最后一层从一个 logit 改成两个，点击概率由两者之差经 Sigmoid 得到；在逐点交叉熵之外，加一个在同一上下文（context，如同一用户的一个会话）内对同标签 logit 做 softmax 的排序项。自 2022 年 5 月起用于阿里展示广告。

## 要解决的问题

逐点（pointwise）损失训练出的预测值可以当点击概率用，校准好，但不直接优化物品之间的区分能力，并且假设样本独立同分布，与用户一次看一个列表再决定点击的情形不符。成对或列表级的排序损失（RankNet、ListNet）能提升排序指标，但预测值“no longer correspond to click probability”。

常见的折中是把两种损失加权相加。论文认为这样同一个 logit 既要表示点击概率，又要表示排在最前的概率，含义不清楚。JRC 的做法是多给模型一个自由度。

## 结构

主干与普通点击率模型相同，论文在生产数据上用 [CAN](./can.md)，在 Avazu 上用 [DeepFM](./wide-deep.md)。输出层为两维：$f_\theta(\mathbf x)[0]$ 是未点击 logit，$f_\theta(\mathbf x)[1]$ 是点击 logit。

![三种损失的对比](./images/jrc/hybrid-loss.png)
*图：逐点、列表级与 JRC 三种做法的对比，右图为 JRC。来源：JRC 论文。*

预测与损失如下：

$$
\hat p(y{=}1|\mathbf x)=\sigma\big(f_\theta(\mathbf x)[1]-f_\theta(\mathbf x)[0]\big)
$$

$$
\ell_{calib}=-\sum\log\frac{e^{f_\theta(\mathbf x)[y]}}{e^{f_\theta(\mathbf x)[0]}+e^{f_\theta(\mathbf x)[1]}},\quad
\ell_{rank}=-\sum\log\frac{e^{f_\theta(\mathbf x)[y]}}{\sum_{\mathbf x_i\in X_z}e^{f_\theta(\mathbf x_i)[y]}},\quad
\ell=\alpha\,\ell_{calib}+(1-\alpha)\,\ell_{rank}
$$

| 符号 | 含义 |
|---|---|
| $f_\theta(\mathbf x)[y]$ | 样本 $\mathbf x$ 在标签 $y$ 对应位置的 logit，$y=1$ 为点击，$y=0$ 为未点击 |
| $X_z$ | 与 $\mathbf x$ 处于同一上下文 $z$ 的样本集合 |
| $\alpha$ | 两项损失的权重，实际调的是比值 $(1-\alpha)/\alpha$ |

对正样本，排序项把它的点击 logit 与同上下文所有样本的点击 logit 比，要求它最大；对负样本，用未点击 logit 做同样的比较。校准项就是差值 logit 上的普通交叉熵，线上用的概率也由它决定。线上推理的特征和 MLP 与逐点模型相同，没有额外计算。

::: details 深入：能量模型的解释
把 logit 看成能量，定义联合分布 $\hat p(\mathbf x,y,z)=\exp(f_\theta(\mathbf x)[y])/Z(\theta)$。论文证明 $\ell_{rank}\approx-\sum\log\hat p(\mathbf x|y,z)$，是一个生成式目标，所以 JRC 近似在优化判别加生成的混合目标 $-\sum\alpha\log\hat p(y|\mathbf x)+(1-\alpha)\log\hat p(\mathbf x|y,z)$。论文引用已有研究说明生成式目标有助于校准。这部分推导本卡没有逐行核对。
:::

::: details 深入：按上下文组织训练数据
排序项要求同一上下文的样本落在同一个 mini-batch。流式训练里同一上下文的样本可能被分到不同的 worker，所以论文重做了数据组织：设一个时间窗，同一用户、同一时间窗内的样本放进一个 mini-batch，线上取同一用户 10 分钟，生产集平均每个会话 6.8 个样本。窗口越长上下文越大，但数据延迟和缓存开销也越大。同一用户的特征只需存一份，训练数据因此还能压缩。
:::

## 公开的数字

- **数据。** Avazu（训练 2800 万）、Taobao（训练 70 万）和阿里生产集（2021 年 11 月 24 日全天曝光，18 亿训练样本，286 个特征，次日 3000 万样本测试）。公开集的上下文只能取同一 batch。
- **配置。** Adam，学习率 Avazu 0.001、Taobao 0.004；$(1-\alpha)/\alpha$ 在 Avazu 取 0.01，Taobao 取 1.0，扫描范围 $10^{-2}$ 到 $10^{4}$。每个模型训练一个 epoch。
- **离线。** 生产集上（GAUC/PCOC）：逐点 0.6642/1.1156；会话内 RankNet 0.6710/25.016；ListNet 0.6714/27.163；Combined-Pair 0.6673/1.1279；JRC 0.6705/1.0975。纯排序损失的 GAUC 略高于 JRC，但校准失效。上下文取 batch、性别、广告位、会话时，GAUC 分别为 0.6654、0.6651、0.6661、0.6705。
- **线上。** 阿里展示广告，对照组是线上的逐点模型，2022 年 5 月 21 日至 25 日共五天，CTR +4.4%，RPM +2.4%，LogLoss -0.27%。论文没有给出流量比例。
- **成本。** 线上服务不增加计算；训练端要按会话重组数据。

## 局限与后续

论文没有单列局限。排序项需要可用的上下文分组，Avazu 和 Taobao 没有用户信息，只能退化为 batch，增益也小。

后续工作沿着“排序项不破坏校准”继续：腾讯用 0.9 的逐点损失加 0.1 的 RankNet，Google 的 [RCR](./rcr.md) 在 YouTube 搜索里把列表项权重设为千分之一，快手的 SBCR 改为与线上落盘的分数比较，以避免整个列表进同一 batch。权重与分组的比较见[联合排序损失：权重、分组与校准的代价](../ranking/notes/ranking-loss-weights.md)，哪些训练做法会破坏校准见[哪些训练做法会破坏校准](../ranking/notes/calibration-breakers.md)，整体脉络见[损失函数与排序学习](../ranking/losses.md)。
