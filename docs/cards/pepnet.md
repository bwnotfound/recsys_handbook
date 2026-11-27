---
title: PEPNet
card: true
kind: model
group: 多场景
org: 快手
year: 2023
venue: KDD 2023
paper: https://arxiv.org/abs/2302.01115
summary: 用先验信息生成门控，缩放 Embedding 和多任务塔的每层隐层，同时处理多域与多任务。
aliases: [PEPNet]
prev: [star]
---

# PEPNet

PEPNet（Parameter and Embedding Personalized Network）是快手在 2023 年 2 月公开的多域多任务推荐模块。它用先验信息（域标识、用户、物品、作者等特征）生成取值在 0 到 2 之间的门控向量，一路缩放 Embedding，一路缩放各任务塔每层的隐层，可以接在任意主干上。它部署在快手 App，日服务 3 亿多用户。

## 要解决的问题

快手有双列发现页、精选页、单列沉浸页等多个页面，每个页面又有点赞、关注、转发、不喜欢、点击、有效播放等多个互动目标。论文把这种情况叫“imperfectly double seesaw”：不同域的特征语义和重要性不同，不同任务的标签稀疏度和相互依赖也不同。

只做多域的方法（如 [STAR](./star.md)）不处理任务之间的依赖，只做多任务的方法（[MMoE](./mmoe.md)、[PLE](./ple.md)）不处理域之间的特征差异。论文还提到，把先验信息直接放在输入层，信号经过很深的网络到达顶层时“the effect becomes extremely weak”，所以要把先验注入到合适的位置。

## 结构

共享的 Embedding 先经 EPNet 缩放，再进入主干和各任务的 DNN 塔，塔的每一层再由 PPNet 缩放，最后用 Sigmoid 输出各域各任务的得分。损失是各任务的二值交叉熵。

![PEPNet 的整体结构](./images/pepnet/pepnet_framework.svg)
*图：PEPNet 的结构，左上为 Gate NU，下方为 EPNet 与 PPNet 的输入。来源：PEPNet 论文。*

两个网络共用同一个基本单元 Gate NU，来自语音识别的 LHUC，由两层网络组成：

$$
\mathbf x'=\mathrm{ReLU}(\mathbf x\mathbf W+\mathbf b),\qquad \boldsymbol\delta=\gamma\cdot\mathrm{Sigmoid}(\mathbf x'\mathbf W'+\mathbf b')
$$

$\mathbf x$ 是先验信息的拼接，$\boldsymbol\delta\in[0,\gamma]$ 是门控，$\gamma=2$。EPNet 的输入是域标识和域内统计特征（如各域内的用户行为数、物品曝光数），再拼上共享 Embedding $\mathbf E$，输出 $\boldsymbol\delta_{domain}$，缩放后得到 $\mathbf O_{ep}=\boldsymbol\delta_{domain}\otimes\mathbf E$。PPNet 的输入是用户、物品、作者侧特征的 Embedding，拼上 $\mathbf O_{ep}$，输出的 $\boldsymbol\delta_{task}$ 被切成 $T$ 份，逐层乘到 $T$ 个任务塔的隐层上：$\mathbf O^{(l)}_{pp}=\boldsymbol\delta^{(l)}_{task}\otimes\mathbf H^{(l)}$。

| 符号 | 含义 |
|---|---|
| $\boldsymbol\delta$ | Gate NU 输出的门控向量 |
| $\mathbf E$ | 共享 Embedding |
| $\mathbf H^{(l)}$ | 任务塔第 $l$ 层的隐层 |
| $\otimes$ | 逐元素乘 |

门网络对拼接进来的 $\mathbf E$ 和 $\mathbf O_{ep}$ 都停梯度，门只学习调制，不改动主干 Embedding 的更新。

::: details 深入：Gate NU 的取值范围与停梯度
Sigmoid 的输出乘以 2，门控落在 (0,2)，初始接近 1，相当于恒等映射，对主干的干扰小。超参实验里 $\gamma=2$ 最好，原文的解释是输出以 1 为中心，缩放的两个方向较平衡。超参实验还比较了三种输入处理：不加输入、加输入但回传梯度、加输入并停梯度，最后一种最好。
:::

::: details 深入：工程上的三项配套
论文的 2.3 节写了三项工程做法。一是全局共享 Embedding 表 GSET，用特征分数而不是 LRU/LFU 淘汰，防止低频特征反复进出，把显存控制在阈值以下。二是在线同步：DNN 参数每个 pass 全量同步，Embedding 限制每个特征的同步数量，并设置过期时间，只同步更新频繁的。三是 Embedding 与 DNN 分开优化，Embedding 用 AdaGrad，学习率 0.05，DNN 用 Adam，学习率 5.0e-06。
:::

## 公开的数字

- **数据。** 快手三个页面、六个任务，2022 年 9 月 11 日至 22 日共 12 天，前 10 天训练、第 11 天验证、最后一天测试。样本数分别为 4804 万、6835 万、7820 万。
- **配置。** Embedding 40 维，两层 [100, 64] 的网络，Adam，学习率 0.001，batch 1024，结果取 5 次平均。所有基线也把 EPNet、PPNet 用到的先验作为 Embedding 层的额外输入。
- **离线。** 对照 [DeepFM](./wide-deep.md)、DCNv2、MMoE、PLE 和自造的多域变体。增益集中在稀疏任务：域 A 的关注任务 AUC 为 0.8258，DCNv2 为 0.8102。点击任务上 PEPNet 不是最优，域 A 点击 AUC 为 0.6957，DeepFM 为 0.6998。消融结果只有图，没有数字。
- **线上。** 对照组是线上的此前最优模型，论文没有给出流量比例和时长。三个页面的 Watch Time 分别 +1.25%、+1.93%、+2.12%，Like +1.08% 到 +2.11%，Follow +1.43% 到 +2.23%。快手内部 Watch Time +0.1% 即视为有效提升。

## 局限与后续

论文没有单列局限。它的离线数据集较小，用户为 7.6 万到 11 万，且做过过滤。

后来的评价主要来自大主干路线：[MTFM](./mtfm.md) 的对比里，STAR 和 PEPNet 不如只用单场景数据的生成式排序模型。MDL 批评场景信号只作用于模型浅处的门和头。各类注入位置的比较见[场景信息注入在哪里最有效](../ranking/notes/scenario-injection.md)，整体脉络见[多场景与多域建模](../ranking/multi-scenario.md)。
