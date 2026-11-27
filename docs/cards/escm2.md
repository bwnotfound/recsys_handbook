---
title: ESCM²
card: true
kind: model
group: 转化预估
org: 蚂蚁
year: 2022
venue: SIGIR 2022
paper: https://arxiv.org/abs/2204.05125
summary: 在 ESMM 上加 IPS 或 DR 的反事实正则，直接在点击样本上纠正 CVR 估计偏高。
aliases: [ESCM²]
prev: [esmm]
---

# ESCM²

ESCM²（Entire Space Counterfactual Multi-Task Model）是蚂蚁集团在 2022 年发表于 SIGIR 的转化率模型。作者先论证 [ESMM](./esmm.md) 的 CVR 估计偏高，且 CTCVR 任务里 CVR 被学成与点击无关的概率。修正办法是保留 ESMM 的曝光空间训练，再为 CVR 塔额外加一项只在点击样本上计算的 IPS 或 DR 损失。

## 要解决的问题

论文指出 ESMM 有两个问题。第一是固有估计偏差（IEB）：在 CTR 与 CTCVR 的估计相互独立、点击样本的转化率高于曝光空间平均的假设下，用 Jensen 不等式可得 ESMM 的 CVR 期望必然大于真实值。第二是潜在独立先验（PIP）：ESMM 的因果图里没有“点击到转化”这条边，CTCVR 里的 CVR 项实际学成 $P(r{=}1)$，而不是 $P(r{=}1|o{=}1)$。

## 结构

模型有三个任务：CTR 塔、CVR 塔，DR 版本再加一个插补误差塔（imputation tower），三者共享同一张 Embedding 表。论文实验里用 [MMoE](./mmoe.md) 作各塔的骨干。CTCVR 仍是 CTR 与 CVR 输出之积。

![ESCM² 的三塔结构，共享 Embedding 表，CTR 的输出取倒数后作为 CVR 损失的权重](./images/escm2/architecture.png)
*图：ESCM² 的结构。来源：ESCM² 论文。*

总损失为：

$$
\mathcal{L}=\mathcal{L}_{CTR}+\lambda_c\,\mathcal{L}_{CVR}+\lambda_g\,\mathcal{L}_{CTCVR}
$$

| 符号 | 含义 |
|---|---|
| $\mathcal{L}_{CTR}$、$\mathcal{L}_{CTCVR}$ | 与 ESMM 相同，在全部曝光样本上的交叉熵 |
| $\mathcal{L}_{CVR}$ | 反事实风险，只对点击样本有非零项 |
| $\lambda_c,\lambda_g$ | 反事实风险与全局风险的权重 |

ESCM²-IPS 的 CVR 损失用 CTR 塔输出 $\hat o$ 作倾向分：

$$
\mathcal{L}_{CVR}^{IPS}=\frac{1}{|\mathcal{D}|}\sum_{(u,i)\in\mathcal{D}}\frac{o_{u,i}\,\delta(r_{u,i},\hat r_{u,i})}{\hat o_{u,i}}
$$

$\delta$ 是交叉熵，$o$ 是是否点击，$r$ 是是否转化。只有点击样本参与，且点击概率越低的样本权重越大。心算：某条点击样本的 $\hat o=0.1$，它的 CVR 损失权重是 10。

ESCM²-DR 引入插补误差 $\hat\delta$，损失为 $\hat\delta+o\,(\delta-\hat\delta)/\hat o$，另加一项 $o\,\hat e^2/\hat o$ 训练插补塔，$\hat e=\delta-\hat\delta$。

::: details 深入：实现时的三个要点
附录给出的做法有三条。倾向分要截断，论文取阈值 0.1，否则小的 $\hat o$ 会让方差和数值误差很大。$\mathcal{L}_{CVR}$ 对倾向分（CTR 估计）的梯度要停掉，否则 CVR 损失会使 CTR 估计有偏。CTR 估计要尽量准，因为它同时决定权重和 CTCVR，所以 $\lambda_c$ 取 0.1 到 1 的小值，并把 CTR 塔做大。DR 版本用交替训练来稳定。
:::

::: details 深入：为什么 IPS 能解决 IEB
IPS 损失在期望意义上等于曝光空间上的理想损失（论文 Theorem 2，前提是 CTR 估计准确）。由于加权后 CVR 塔学的是“假如点击发生，转化的概率” $P(r{=}1|do(o{=}1))$，对未点击样本是反事实问题，所以 CTCVR 项里的 CVR 不再与点击无关。DR 在倾向分或插补误差任一准确时无偏，代价是多一个塔。
:::

## 公开的数字

- **数据。** 工业集取自蚂蚁某业务 90 天日志，37.73M 用户，训练 61.58M，测试 24.28M，点击 3.73M，转化 0.32M；训练集负样本下采样到曝光、点击、转化约 100:10:1。公开集 Ali-CCP 训练 33.12M，测试 37.64M。
- **配置。** 骨干 MMoE，Embedding 5 维，Adam，学习率 1e-4，权重衰减 1e-3，训练 30 万步，$\lambda_g=1$，$\lambda_c=0.1$，十次随机种子取均值。
- **离线。** CVR 的 AUC（工业集 / Ali-CCP）：ESMM 0.7547 / 0.6071，MTL-IPS 0.7586 / 0.6091，ESCM²-IPS 0.7730 / 0.6163，ESCM²-DR 0.7679 / 0.6142。CTCVR 的 AUC：ESMM 0.8153 / 0.6081，ESCM²-DR 0.8265 / 0.6245。Ali-CCP 上多数差距小于标准差（如 0.6163±0.0151）。偏差实验中，Ali-CCP 测试集 CVR 标签均值 0.0056，ESMM 预测均值 0.0113，ESCM²-IPS 为 0.0060。工业集测试集标签均值 0.0407，ESMM 预测 0.1643，ESCM²-DR 仍有 0.1188。<Badge type="info" text="仅离线" />
- **线上。** 对照组是 ESMM，用户随机分桶，ESCM² 用 IPS 版本。蚂蚁保险场景 1（6 天，约 2.2M UV）订单 +2.84%、保费 +10.85%；场景 2（6 天，约 3.4M UV）订单 +4.26%、保费 +3.88%；五福活动（4 天，约 125k UV）订单 +40.55%、保费 +12.69%。场景 1 的逐日结果波动很大，订单第 1 天 −9.76%，第 4 天 +9.07%。论文没有给显著性检验。
- **成本。** 论文没有给出。

## 局限与后续

作者承认 IPS 和 DR 都依赖准确的 CTR 估计，计划用对抗训练或表示学习替代加权，并把反事实正则扩展到更长的行为链，例如 [ESM²](./esm2.md) 那类带点击后行为的模型。ESMM 已知问题的汇总见 [ESMM 的已知问题](../ranking/notes/esmm-issues.md)。
