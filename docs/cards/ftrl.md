---
title: FTRL
card: true
kind: model
group: 经典基线
org: Google
year: 2013
venue: KDD 2013
paper: https://research.google.com/pubs/archive/41159.pdf
summary: 谷歌搜索广告的在线逻辑回归，FTRL-Proximal 加按坐标学习率，兼得稀疏与精度，并配有省内存和校准的一整套做法。
aliases: [FTRL]
prev: []
---

# FTRL

FTRL 指 Google 的 McMahan 等人在 KDD 2013 发表的 Ad Click Prediction: a View from the Trenches。它描述了 Google 搜索广告点击率预估系统里的在线逻辑回归：用 FTRL-Proximal 算法训练，每个特征有各自的学习率，并配套了省内存、评估、校准等工程做法。这篇论文更像一份案例集，FTRL-Proximal 只是其中的核心算法。在线训练的背景见[在线学习](../data-training/online-learning.md)。

## 要解决的问题

特征空间有数十亿维，每个样本只有数百个非零值，每天要做数十亿次预测，模型还要随新的点击和未点击持续更新。模型会复制到多个数据中心做服务，所以关心的是服务时的稀疏程度，即非零系数的个数。

在线梯度下降（OGD）精度好，但给它加 L1 次梯度，系数几乎不会等于零。FOBOS 和截断梯度可以得到稀疏解，RDA 的稀疏与精度折中更好，但作者在自己的数据上看到梯度下降类方法的精度高于 RDA。FTRL-Proximal 想同时得到 RDA 的稀疏和 OGD 的精度。

## 结构

模型是逻辑回归：$p_t=\sigma(w_t\cdot x_t)$，损失为 LogLoss，梯度为 $g_t=(p_t-y_t)x_t$。FTRL-Proximal 的更新是

$$
w_{t+1}=\arg\min_w\Big(g_{1:t}\cdot w+\tfrac12\sum_{s=1}^{t}\sigma_s\|w-w_s\|_2^2+\lambda_1\|w\|_1\Big),\qquad \sigma_{1:t}=\tfrac1{\eta_t}
$$

$\lambda_1=0$ 时它与 OGD 产生完全相同的系数序列，$\lambda_1>0$ 时才产生稀疏。实现上不用保存历史系数，每个坐标只存累计量 $z_i=g_{1:t,i}-\sum_s\sigma_s w_{s,i}$，每步用闭式解还原系数：$|z_i|\le\lambda_1$ 时 $w_i=0$，否则 $w_i=-\eta_t(z_i-\mathrm{sgn}(z_i)\lambda_1)$。这就是“惰性表示”，L1 的截断落在 $z$ 上，所以能得到精确的零。

按坐标的学习率为

$$
\eta_{t,i}=\frac{\alpha}{\beta+\sqrt{\sum_{s\le t}g_{s,i}^2}}
$$

| 符号 | 含义 |
|---|---|
| $z_i$ | 第 $i$ 个特征的累计量，每坐标存储 |
| $n_i$ | 第 $i$ 个特征梯度平方和 $\sum g_i^2$，每坐标存储 |
| $\alpha,\beta$ | 学习率超参，$\beta=1$ 通常够用，$\alpha$ 随数据变化较大 |
| $\lambda_1,\lambda_2$ | L1、L2 正则强度 |

完整的算法每个样本只处理非零特征：先由 $z_i,n_i$ 算出 $w_i$，预测并得到 $g_i$，再令 $\sigma_i=(\sqrt{n_i+g_i^2}-\sqrt{n_i})/\alpha$，更新 $z_i\leftarrow z_i+g_i-\sigma_i w_i$、$n_i\leftarrow n_i+g_i^2$。论文用 10 枚硬币的例子说明全局 $1/\sqrt t$ 的缺点：没被抛到的硬币学习率也在下降，而出现次数少的特征应当保持较大的学习率。

::: details 深入：省内存的几种做法
概率特征纳入：许多模型里一半的特征在数十亿样本中只出现一次。新特征以概率 $p$ 加入模型（Poisson），或用滚动的计数 Bloom 过滤器记次数，超过 $n$ 次再加入。Bloom 过滤 $n=2$ 省 66% 内存、AucLoss 差 0.008%，比 Poisson $p=0.03$（省 60%、差 0.020%）更划算。

定点编码：系数几乎都在 $(-2,2)$，用 16 位的 q2.13 定点数（1 符号位、2 整数位、13 小数位）存储，写入时随机舍入使量化误差期望为零，与 64 位浮点相比无可测量的损失，系数存储省 75%。

计数代替梯度平方和：假设某特征的事件概率相同，$N$ 个负例、$P$ 个正例，则 $\sum g^2\approx PN/(N+P)$，只存 $N$ 和 $P$，效果与完整求和相同。此外还有同时训练多个相似模型时共享键和计数器、所有变体共享单个系数的 Single Value Structure（省一个数量级内存）。
:::

::: details 深入：校准层与负样本子采样
子采样保留所有含点击的查询，无点击的查询以比例 $r$ 保留，每个样本乘权重：点击查询为 1，无点击查询为 $1/r$，使期望目标与未采样时一致，细节见[重要性加权](./importance-weighting.md)。校准层是在预测值 $p$ 上再套一个单调函数 $\tau_d(p)$，$d$ 为数据切片：简单版本是 $\tau(p)=\gamma p^\kappa$，用泊松回归学 $\gamma$ 与 $\kappa$；更一般的是分段线性的单调函数，用[保序回归](./isotonic-regression.md)拟合，能显著降低预测值两端的偏差。作者指出，系统存在反馈回路，缺少强假设时无法给出校准效果的理论保证，更多讨论见[校准](../ranking/calibration.md)。
:::

## 公开的数字

- **数据。** Google 搜索广告的 CTR 预估，日志每天数十亿条，系数数十亿个。论文没有给出具体样本数、特征维度、QPS 和模型大小。
- **配置。** $\beta=1$ 通常足够；$\alpha$ 用 progressive validation（先预测再训练的在线损失）调。
- **离线。** 以 FTRL-Proximal 为基线，RDA 的非零系数多 3%、AucLoss（1−AUC）差 0.6%；FOBOS 非零多 38%、AucLoss 持平；OGD-Count（出现次数不足阈值的特征系数固定为零）非零多 216%、AucLoss 持平。RDA 和 FOBOS 在数百万样本的小数据上比，OGD-Count 在全量数据上比。按坐标学习率相比全局学习率使 AucLoss 降低 11.2%，作者称该场景降 1% 就算大。<Badge type="info" text="仅离线" />
- **线上。** 论文没有线上 A/B 结果。
- **成本。** 见上面“深入”：q2.13 编码省 75%，Bloom 过滤省 55% 到 66%。

## 局限与后续

论文也记录了几项没有收益的尝试：激进的特征哈希压不到几十亿维以下而不掉精度，dropout 在稀疏、噪声大的数据上无效甚至有害，特征 bagging 使 AucLoss 变差 0.1% 到 0.6%，特征向量归一化没有正面收益。这些结论针对的是单层的稀疏模型，不能直接搬到深度模型上。

论文只给相对指标，不给线上收益，评估靠 AucLoss、LogLoss 与按国家、主题等切片的对比。深度模型里 Embedding 表同样面临低频特征占内存的问题，见[Embedding 表的准入与淘汰](../ranking/notes/admission-eviction.md)。
