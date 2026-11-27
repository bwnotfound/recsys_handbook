---
title: Wide&Deep 与 DeepFM
card: true
kind: model
group: 特征交叉
org: Google、华为
year: 2016
venue: DLRS 2016；DeepFM 为 IJCAI 2017
paper: https://arxiv.org/abs/1606.07792
summary: 线性模型加交叉特征负责记忆，深度网络负责泛化，两部分联合训练；DeepFM 用 FM 替换线性部分。
aliases: [Wide&Deep, DeepFM]
prev: [fm]
---

# Wide&Deep 与 DeepFM

Wide&Deep 是 Google 在 2016 年公开的排序模型，用在 Google Play 的应用推荐上。它把一个带交叉特征的线性模型（wide）和一个带嵌入的前馈网络（deep）放在同一个损失下联合训练。DeepFM 是华为诺亚方舟实验室与哈工大在 2017 年提出的改进，用 [FM](./fm.md) 代替 wide 部分，并让两部分共用嵌入。这两篇是深度 CTR 模型里“低阶加高阶”写法的起点，见 [2.3 节](../ranking/feature-interaction.md)。

## 要解决的问题

Wide&Deep 论文把问题分成记忆和泛化。逻辑回归加交叉特征，例如“已安装 Netflix 且曝光 Pandora”，能记住历史上共现过的组合，但没见过的组合没法推广，要推广就得人工造粒度更粗的特征。嵌入模型可以推广到没见过的组合。可是当用户偏好特殊、物品小众，查询与物品的矩阵稀疏且高秩时，稠密嵌入会给所有配对都打出非零分，推荐出不太相关的物品。线性交叉特征可以用少得多的参数记住这些例外。

DeepFM 论文批评的是 Wide&Deep 的 wide 部分仍要专家设计交叉特征，并且 wide 和 deep 的输入不同。FNN 要先用 FM 预训练，PNN 的乘积层连到第一隐层的全部神经元，两者都忽略低阶交互。

## 结构

### Wide&Deep

wide 部分是 $w^\top[x,\phi(x)]$，其中交叉特征 $\phi_k(x)=\prod_i x_i^{c_{ki}}$，$c_{ki}\in\{0,1\}$，对二值特征相当于若干个特征同时为 1 才取 1。deep 部分把每个类别特征查成嵌入（维度在 10 到 100 量级），与连续特征拼接，送入 ReLU 前馈层。两部分的对数几率相加，共用一个逻辑损失：

$$
P(Y=1\mid x)=\sigma\big(w_{wide}^\top[x,\phi(x)]+w_{deep}^\top a^{(l_f)}+b\big)
$$

| 符号 | 含义 |
|---|---|
| $\phi(x)$ | 人工设计的交叉特征 |
| $a^{(l_f)}$ | deep 部分最后一个隐层的输出 |
| $w_{wide},w_{deep}$ | 两部分的权重 |

论文强调这是联合训练，不是集成。集成中各模型分别训练，每个都得足够大；联合训练时 wide 只需用少量交叉特征补 deep 的不足。梯度同时回传给两部分，wide 用带 L1 的 [FTRL](./ftrl.md)，deep 用 AdaGrad。

Google Play 的配置：wide 部分只有“用户已安装的应用 × 曝光的应用”这一组交叉。deep 部分每个类别特征 32 维嵌入，与连续特征拼成约 1200 维，过 3 层 ReLU。连续特征按累积分布分位数归一化到 [0,1]。

### DeepFM

FM 的隐向量同时当作 deep 部分的嵌入，两部分输入相同，不需要人工交叉：

$$
\hat y=\mathrm{sigmoid}(y_{FM}+y_{DNN})
$$

| 符号 | 含义 |
|---|---|
| $y_{FM}$ | 一阶项加二阶内积项，与 FM 相同 |
| $y_{DNN}$ | 把各域的嵌入拼起来送入前馈网络的输出 |

![DeepFM 的整体结构](./images/wide-deep/architecture-deepfm.png)
*图：FM 层与隐层共用稠密嵌入，输出相加。来源：DeepFM 论文。*

各域的取值个数不同，嵌入长度都取 $k$。论文没有单独写损失公式，报告 AUC 与 Logloss。

::: details 深入：联合训练与共享嵌入分别带来什么
Wide&Deep 里 wide 与 deep 只在输出处相加，嵌入不共享。DeepFM 的对照实验把 wide 换成 FM 但不共享嵌入（FM&DNN），Criteo 上 AUC 为 0.7850，低于 DeepFM 的 0.8007，也低于 LR&DNN 的 0.7981。论文据此认为共享嵌入使低阶与高阶两路的梯度共同塑造表示。这个对照用的是作者自己实现的简化版 Wide&Deep，两部分共用优化器，没有使用 Google 的开源版本。
:::

::: details 深入：Wide&Deep 的温启动
训练样本超过 5000 亿条，每来一批新数据都从头训练太慢。做法是用上一版模型的嵌入和线性部分权重初始化新模型，上线前先做一次 dry run，并与上一版比较质量。
:::

## 公开的数字

- **配置。** Wide&Deep 训练样本超过 5000 亿条。DeepFM 在 Criteo 上用 400-400-400 的网络，dropout 0.5，Adam，FM 隐维度 10。
- **离线（Wide&Deep）。** Google Play 上 AUC：wide 0.726，deep 0.722，Wide&Deep 0.728。
- **线上（Wide&Deep）。** 3 周的 A/B，各取 1% 用户，对照是上一版 wide-only 的 LR（交叉特征很丰富）。应用安装率：deep-only +2.9%，Wide&Deep +3.9%，相对对照；Wide&Deep 比 deep-only 还高约 1%，这两个差距论文标为统计显著。作者说离线 AUC 差距小而线上差距大，可能因为线上能给出新的探索性推荐。
- **离线（DeepFM）。** Criteo 上 AUC：LR 0.7686，FM 0.7892，PNN* 0.7987，DeepFM 0.8007；某公司应用商店游戏中心的 10 亿条记录上，LR 0.8640，DeepFM 0.8715。<Badge type="info" text="仅离线" />
- **成本。** Wide&Deep 在线打分，整批 200 个候选单线程 31 ms，拆成小批多线程后 14 ms（含服务开销）；峰值每秒给超过 1000 万个应用打分。

## 局限与后续

Wide&Deep 的交叉特征要人工设计。DeepFM 没有线上实验，它借用 Wide&Deep 的线上 3.9% 来说明小幅离线提升有价值，这并不是它自己的证据。[DCN-V2](./dcn-v2.md) 的论文把 DeepFM 概括为二阶 FM 加 DNN，Criteo 上它的 AUC 为 0.8099，与调好的 DNN（0.8098）几乎相同。独立重调之后各模型差距很小，见[显式交叉结构比调好的 MLP 强多少](../ranking/notes/explicit-vs-mlp.md)。wide 一路在 LinkedIn 等广告模型里仍有保留，见[人工交叉特征与模型自动交叉](../ranking/notes/manual-cross-features.md)。
