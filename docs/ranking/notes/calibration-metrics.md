---
title: 校准指标的算法与陷阱
module: 精排 · 校准
note: true
verified: '2026-11'
---

# 校准指标的算法与陷阱

本文是 [2.9 校准](../calibration.md) 的延伸专题。

## 要回答的问题

常用的几个校准指标各自怎么算，什么情况下会给出误导的结论。

## 四个指标

### PCOC

预估值之和除以实际值之和，见[正文](../calibration.md)。问题是分组之间的偏差会抵消。

### ECE

把样本按预估值分成若干个桶，每个桶里比较预估的均值和实际的均值，再按桶内样本量加权平均。

$$
\mathrm{ECE} = \sum_{b=1}^{B} \frac{n_b}{n}\,\big|\,\bar{y}_b - \bar{p}_b\,\big|
$$

$B$ 是桶数，$n_b$ 是第 $b$ 个桶的样本数，$n$ 是总样本数，$\bar{y}_b$ 和 $\bar{p}_b$ 是桶内实际标签和预估值的均值。

它有两个问题。

- **常数预测能得高分。** 对所有样本都输出整体的平均转化率，全部样本落进同一个桶，桶内预估均值等于实际均值，ECE 接近 0。Field-aware 校准的论文指出了这一点，AdaCalib 因此不用 ECE。
- **对桶数敏感。** 各篇论文用的桶数不同，有 15 桶的，有 100 桶的。Meta 的一篇论文指出分桶的误差估计随分桶方式变化很大，而且有噪声下限，完美校准的模型算出来也不是 0。

### Field-RCE

按某个字段的取值分组，每组算相对误差，再按样本量加权。

$$
\text{Field-RCE} = \frac{1}{|D|} \sum_{z} N_z \cdot \frac{\big|\sum_{i \in D_z} (y_i - \hat{p}_i)\big|}{\sum_{i \in D_z} (y_i + \epsilon)}
$$

$z$ 是字段的一个取值，例如一个品类或一个广告主。$D_z$ 是该取值下的样本，$N_z$ 是样本数，$|D|$ 是总样本数。$\epsilon$ 是一个小常数，防止分母为零。

常数预测骗不了它，因为各组的实际转化率不同。它的问题是：

- 结果取决于选哪个字段。
- 样本少的取值噪声大。
- 不同数据集之间不能比较。提出它的论文里，同一个方法在一个数据集上是 4.59%，在另一个上是 3.66%，不校准时分别是 7.46% 和 28.55%。

### ECCE

Meta 提出的不分桶的指标。样本按预估值从小到大排序，逐个累加“实际值减预估值”，看累计偏差离零最远的地方有多远。

$$
C_k = \frac{1}{n} \sum_{j \le k} (y_j - \hat{p}_j), \qquad \mathrm{ECCE} = \max_k |C_k|
$$

$y_j$ 和 $\hat{p}_j$ 是排序后第 $j$ 个样本的标签和预估值。

它不需要选桶数。

## 对照

| 指标 | 能发现什么 | 会被什么骗 |
|---|---|---|
| PCOC | 整体偏高或偏低 | 分组之间相互抵消 |
| ECE | 不同预估值区间的偏差 | 常数预测；桶数的选择 |
| Field-RCE | 某个字段各取值上的偏差 | 稀疏取值的噪声；字段的选择 |
| ECCE | 同 ECE，不依赖分桶 | 同样看不到字段维度的偏差 |

阿里内部还用一类指标：按自定义的规则把样本分成若干簇，每簇算 PCOC，再汇总偏离 1 的程度，可以给某些维度更高的权重。公式在图片里，我没有读到。

## 实践上怎么用

资料明确支持的：监控时既要按预估值的区间看，也要按业务字段看，两类指标一起用。

下面是我的推断。<Badge type="warning" text="判断" /> 想知道某个维度上是否准确，可以用以品类或商家为字段的 Field-RCE，同时看每个取值的样本量，避免结果被大量样本稀少的取值主导。

## 存疑

- Field-RCE 的公式在两篇论文里略有差别，分母是否加 $\epsilon$ 不一致。

## 参考

- [Field-aware Calibration][field]，arXiv 2019
- [Metrics of calibration for probabilistic predictions][ecce]，Meta，JMLR 2022
- [On Calibration of Modern Neural Networks][guo]，ICML 2017
- [AdaCalib][adacalib]，阿里，SIGIR 2022

[field]: https://arxiv.org/abs/1905.10713
[ecce]: https://arxiv.org/abs/2205.09680
[guo]: https://arxiv.org/abs/1706.04599
[adacalib]: https://arxiv.org/abs/2205.07295
