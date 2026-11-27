---
title: ESMM
card: true
kind: model
group: 转化预估
org: 阿里
year: 2018
venue: SIGIR 2018
paper: https://arxiv.org/abs/1804.07931
summary: 在曝光空间同时学点击率和点击转化率，二者之积监督转化率塔，避开样本选择偏差。
aliases: [ESMM]
prev: []
---

# ESMM

ESMM（Entire Space Multi-task Model）是阿里团队在 2018 年发表的转化率（CVR）模型。它把“曝光、点击、转化”的序贯关系写成乘法，用全部曝光样本同时训练点击率（CTR）和“点击且转化”的概率（CTCVR）两个目标，点击后的转化率（CVR）作为二者之间的中间变量。它是后面 [AITM](./aitm.md)、[ECAD](./ecad.md) 等转化模型的共同起点，见 [2.7 节](../ranking/conversion.md)。

## 要解决的问题

传统 CVR 模型只在点击样本上训练，却要对所有曝光做推断，论文称之为样本选择偏差（SSB）：训练空间只是推断空间的一小部分。另一个问题是数据稀疏，CVR 样本比 CTR 少 1 到 3 个数量级，论文公开集里只有约 4%。

已有方法各有缺陷：分层估计依赖先验，过采样对采样率敏感，把未点击当负例抽样（AMAN）会使预测系统性偏低，拒绝采样要除以拒绝概率，数值不稳。论文还声明不处理延迟反馈，理由是其系统里转化延迟“slightly acceptable”。

## 结构

用 $x$ 表示曝光特征，$y$ 表示是否点击，$z$ 表示是否转化，转化必须先有点击：

$$
\underbrace{p(y{=}1,z{=}1|x)}_{pCTCVR}=\underbrace{p(y{=}1|x)}_{pCTR}\times\underbrace{p(z{=}1|y{=}1,x)}_{pCVR}
$$

结构上有两个子网络，CVR 塔和 CTR 塔，都是 Embedding 加 MLP，两者共用 Embedding 字典。CTCVR 的输出是两个塔输出的乘积，自己没有参数。损失定义在全部曝光样本上，没有直接的 CVR 损失：

$$
L=\sum_{i=1}^{N} l\big(y_i,\ f(x_i;\theta_{ctr})\big)+\sum_{i=1}^{N} l\big(y_i\&z_i,\ f(x_i;\theta_{ctr})\times f(x_i;\theta_{cvr})\big)
$$

| 符号 | 含义 |
|---|---|
| $N$ | 曝光样本数 |
| $l(\cdot)$ | 交叉熵 |
| $y_i$ | 第 $i$ 次曝光是否点击 |
| $y_i\&z_i$ | 是否既点击又转化 |
| $\theta_{ctr},\theta_{cvr}$ | CTR 塔和 CVR 塔的参数 |

推理时取 CVR 塔的输出作为 pCVR。例如 pCTR 为 0.05、pCVR 为 0.1，则 pCTCVR 为 0.005。CVR 塔只通过乘积项得到监督，所以没有被点击的曝光也在间接地训练它。论文原文把 pCTR 误写成 $p(z{=}1|x)$，应为 $p(y{=}1|x)$。

::: details 深入：用乘法而不用除法
既然 pCVR = pCTCVR / pCTR，可以分别训练 CTR 和 CTCVR 两个模型再相除（论文叫 DIVISION）。但 pCTR 很小，除法在数值上不稳，结果还可能超过 1。ESMM 把 pCVR 当中间变量，三个量一起训练，pCVR 由 sigmoid 输出，必然落在 [0,1]。公开集上 CVR 的 AUC：DIVISION 67.56，不共享 Embedding 的 ESMM-NS 68.25，ESMM 68.56。
:::

::: details 深入：Embedding 共享
Embedding 占网络的大部分参数，需要大量样本才能学好。CTR 任务有全部曝光，样本远多于 CVR。共享之后，CVR 塔间接地从未点击的曝光里学到特征表示。同一组实验里去掉共享（ESMM-NS）CVR 的 AUC 从 68.56 降到 68.25，CTCVR 的 AUC 从 65.32 降到 64.44。
:::

## 公开的数字

- **数据。** 淘宝推荐日志。公开集（后称 Ali-CCP，为全量的 1% 随机采样）有 0.4M 用户、4.3M 商品、84M 曝光、3.4M 点击、18k 转化。全量集 8950M 曝光、324M 点击、1774k 转化。按时间前一半训练，后一半测试。
- **配置。** 所有对照共用同一结构：ReLU，Embedding 18 维，MLP 为 360×200×80×2，Adam。
- **离线。** 公开集 CVR 的 AUC：BASE 66.00，AMAN 65.21，过采样 67.18，UNBIAS 66.65，DIVISION 67.56，ESMM 68.56；CTCVR 的 AUC：BASE 62.07，ESMM 65.32。全量集上 ESMM 比线上主流量的 BASE 模型在 CVR 上高 2.18 个点 AUC（绝对），CTCVR 高 2.32 个点。<Badge type="info" text="仅离线" />
- **线上。** 论文只有离线结果，没有线上 A/B。
- **成本。** 论文没有给出。

## 局限与后续

论文承认没有处理延迟反馈，可与 Chapelle 2014 的方法结合，后者见 [DEFER 与之前的延迟反馈方法](./defer.md)。结论里提出以后要对“请求、曝光、点击、转化”整条链做全局优化。

后续对 ESMM 的批评有几类：乘积结构使 CVR 估计偏高、CTR 与 CVR 被学成近似独立，[ESCM²](./escm2.md) 为此加了 IPS/DR 正则，线上结果有正有负；也有人指出它把所有未点击都当成 CTCVR 的负样本。这些问题的汇总见[ESMM 的已知问题](../ranking/notes/esmm-issues.md)。当转化链更长时，只传标量概率的做法被 [AITM](./aitm.md) 批评为丢掉了向量空间里的信息。
