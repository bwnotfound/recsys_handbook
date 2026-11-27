---
title: DFN
card: true
kind: model
group: 行为序列
org: 腾讯
year: 2020
venue: IJCAI 2020
paper: https://ijcai.org/proceedings/2020/349
summary: 把点击、曝光未点击、点击不喜欢三类反馈分别做成序列，用点击和不喜欢去噪未点击，并给不喜欢加大损失权重。
aliases: [DFN, Deep Feedback Network]
prev: [din]
---

# DFN

DFN（Deep Feedback Network）是腾讯微信团队在 IJCAI 2020 发表的模型，用于微信看一看。它把用户的历史反馈分成三条序列：点击、曝光后未点击、点了“不喜欢”，每条序列单独过 Transformer，再用点击和不喜欢这两种可靠但稀少的反馈，去筛选量大但噪声多的未点击序列。它是行为序列里引入负反馈的代表工作。

## 要解决的问题

多数排序模型只用点击这一种隐式正反馈，优化 CTR 目标时只看用户喜欢什么，论文认为这会让结果同质化、短视。负反馈有两种。显式的不喜欢按钮精确，但很少，在这个系统里只占全部反馈的 0.15%。曝光未点击很多，但原因各异，未点击不等于不喜欢，曝光的物品本身是系统精选的，也可能包含用户的兴趣。论文把这称为质量与数量的两难。已有做法要么忽略负反馈，要么把未点击直接当成负样本。

## 结构

模型由反馈交互模块和特征交互模块组成。三条序列分别是点击、不喜欢、未点击，长度都不超过 30。

**内部交互。** 每条序列的行为向量由物品 Embedding 与位置 Embedding 投影得到。把目标物品放在序列最前面，做多头自注意力，输出对全部位置做平均池化，得到这类反馈的向量。点击、不喜欢、未点击各用一个结构相同、超参按类型设置的 Transformer，得到 $\mathbf{f}_c$、$\mathbf{f}_d$、$\mathbf{f}_u$。这一步让目标物品与同类反馈里的每条行为交互。

**外部交互。** 用 $\mathbf{f}_d$ 和 $\mathbf{f}_c$ 作为指导，对未点击序列做两次普通注意力：

$$
\mathbf{f}_{ud}=\sum_{i=1}^{n_3}\alpha_i\mathbf{u}_i,\quad \alpha_i=\frac{f(\mathbf{f}_d,\mathbf{u}_i)}{\sum_{j}f(\mathbf{f}_d,\mathbf{u}_j)},\quad f(\mathbf{a},\mathbf{b})=\mathrm{MLP}\big(\mathrm{concat}(\mathbf{a},\mathbf{b},\mathbf{a}-\mathbf{b},\mathbf{a}\odot\mathbf{b})\big)
$$

| 符号 | 含义 |
|---|---|
| $\mathbf{u}_i$ | 未点击序列的第 $i$ 个行为向量，共 $n_3$ 个 |
| $\mathbf{f}_d$ | 不喜欢序列经 Transformer 得到的向量 |
| $\mathbf{f}_{ud}$ | 未点击里与不喜欢相近的部分，代表用户真正不想要的 |
| $f(\cdot)$ | 打分函数，两层 MLP，输入是两个向量、差和逐元素积 |

把 $\mathbf{f}_d$ 换成 $\mathbf{f}_c$ 得到 $\mathbf{f}_{uc}$，用来找出未点击里用户其实喜欢的部分。权重是打分除以总和，不做指数。最终的反馈特征是五个向量 $\{\mathbf{f}_c,\mathbf{f}_d,\mathbf{f}_u,\mathbf{f}_{uc},\mathbf{f}_{ud}\}$，论文称前两个是强信号，其余是弱信号。

**特征交互。** 用户画像、物品和上下文特征分成 47 个 field。反馈特征与这些特征一起进入 Wide、[FM](./fm.md) 和 Deep 三个并行部分，输出拼接后接一个 sigmoid，沿用了 [Wide&Deep](./wide-deep.md) 与 DeepFM 的做法。

**损失。** 只有一个输出 $p(x)$。点击样本用 $\log p$，未点击和不喜欢样本都用 $\log(1-p)$，三类各有权重：

$$
L=-\frac{1}{N}\Big(\lambda_c\sum_{S_c}\log p(x)+\lambda_u\sum_{S_u}\log(1-p(x))+\lambda_d\sum_{S_d}\log(1-p(x))\Big)
$$

$S_c$、$S_u$、$S_d$ 分别是点击、未点击、不喜欢样本集，权重比 $\lambda_c:\lambda_u:\lambda_d=1:1:10$。预测不喜欢的概率时直接用 $1-p(x)$。

::: details 深入：不喜欢损失的权重
不喜欢样本稀少，权重放大到 10 倍，让模型认真学它。论文扫了 $\lambda_d$：CTR 的 AUC 在 10 时最高，过低或过高都下降，说明不喜欢既要作特征也要作损失，但权重太大会伤害对正向偏好的学习。不喜欢预测的 AUC 随 $\lambda_d$ 增大持续上升，增速逐渐放缓。论文取 10，理由是更关心 CTR。
:::

## 公开的数字

- **数据。** 自建的 MultiFeed，取自微信看一看，4.48 亿条行为，2030 万用户，310 万物品，点击 6600 万，不喜欢 65 万，未点击 3.81 亿。前几天做训练，其余做测试。
- **配置。** 每个特征的 Embedding 为 64 维，Deep 部分 MLP 为 32 和 16，Adam，batch 64。多头数、Transformer 层数论文没有给出。
- **离线。** CTR 预测的 AUC，对照都使用同样的反馈特征：FM 0.7591，Wide&Deep 0.7728，DeepFM 0.7718，DCN 0.7735，[DIN](./din.md) 0.7797，AutoInt 0.7726，DFN 0.7898。消融：不用反馈 0.7742，只用点击 0.7824，加上内部交互 0.7879，再加外部交互 0.7898。不喜欢预测的 AUC：DIN 0.7147，DIN 加上不喜欢损失 0.7749，DFN 0.8804。
- **线上。** 微信看一看约 87 万用户的 A/B，对照是 DIN，其他模块不变。CTR 提升 1.17%，列表级 CTR 提升 0.65%，平均使用时长提升 0.52%，不喜欢率下降 33.17%。论文只报相对变化，没有绝对值，没有给实验时长，也没有说是否全量。
- **成本。** 论文没有给出时延和资源开销。

## 局限与后续

不喜欢样本只占 0.15%，论文自己也承认负反馈太少。线上的不喜欢率下降要和离线表对着看：给 DIN 加上不喜欢损失，不喜欢预测的 AUC 就从 0.7147 升到 0.7749，所以 DFN 与 DIN 在这项指标上的差距，一部分来自损失而非结构。论文只在自建的数据集上做了离线实验，没有公开数据集的结果。后来的 [TransAct](./transact.md) 把行为类型直接放进 token，[TIN](./tin.md) 处理时间信息，思路见[序列的 token 里放什么，时间怎么编码](../ranking/notes/token-content-time.md)。多种反馈如何组织，见[多种行为怎么建模](../ranking/notes/multi-behavior.md)。
