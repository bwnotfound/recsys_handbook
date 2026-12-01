---
title: 特征交叉
module: 精排 · 特征交叉
depth: deep
verified: '2026-11'
milestones:
  - year: 2010
    name: FM
    org: Rendle
    venue: ICDM 2010
    link: https://dl.acm.org/doi/10.1109/ICDM.2010.127
    summary: 每个特征学一个隐向量，用两个隐向量的内积表示这对特征的交叉。
    adoption: mainstream
    key: true
  - year: 2016
    name: Wide&Deep
    org: Google
    venue: DLRS 2016
    link: https://arxiv.org/abs/1606.07792
    summary: 人工交叉特征加线性模型负责记忆，DNN 负责泛化，联合训练。Google Play 上线。
    adoption: mainstream
    key: true
  - year: 2017
    name: DeepFM
    org: 华为
    venue: IJCAI 2017
    link: https://arxiv.org/abs/1703.04247
    summary: 用 FM 替换线性部分，与 DNN 共享 Embedding，不再需要人工交叉。
    adoption: mainstream
  - year: 2020
    name: DCN-V2
    org: Google
    venue: WWW 2021
    link: https://arxiv.org/abs/2008.13535
    summary: 每层把当前表示与原始输入逐元素相乘。提供低秩版本以控制成本，多家公司采用。
    adoption: mainstream
    key: true
  - year: 2020
    name: BARS
    org: 华为
    venue: CIKM 2021
    link: https://arxiv.org/abs/2009.05794
    summary: 在公开数据集上重新评测 24 个模型，发现各模型的差距比论文里报告的小。
  - year: 2020
    name: CAN
    org: 阿里
    venue: WSDM 2022
    link: https://arxiv.org/abs/2011.05625
    summary: 专门建模候选物品与用户行为之间的交叉。阿里展示广告 CTR 提升超过 11%。
    adoption: deployed
    key: true
  - year: 2021
    name: MaskNet
    org: 微博
    venue: DLP-KDD 2021
    link: https://arxiv.org/abs/2102.07619
    summary: 由样本自身生成一组系数，逐元素乘到 Embedding 和隐层上。
    adoption: deployed
  - year: 2024
    name: Wukong
    org: Meta
    venue: ICML 2024
    link: https://arxiv.org/abs/2403.02545
    summary: 把 FM 堆叠成可以加深加宽的主干，交叉结构开始承担整个模型的容量。
  - year: 2025
    name: RankMixer
    org: 字节
    venue: CIKM 2025
    venueUnverified: true
    link: https://arxiv.org/abs/2507.15551
    summary: 特征切成 token 后在统一主干里交互，原先零散的交叉模块被替换。
    adoption: mainstream
---

# 特征交叉

::: tip 本章要点
- 特征交叉指两个或多个特征组合后才有的信息，例如“用户所在城市”与“商品类目”的组合。MLP 理论上能学到交叉，实际效率不高，所以需要专门的结构帮助它。
- 各种方法的区别在于把多少先验写进结构。人工交叉、[FM](../cards/fm.md)、DCN 明确规定了哪些特征怎样相乘；MLP 和后来的统一主干则交给数据和算力去学。
- 工业上长期使用的是计算便宜的那几种，如 [DCN-V2](../cards/dcn-v2.md) 的低秩版本。模型规模小时显式交叉结构划算，主干足够大以后它的收益趋近于零。
:::

## 为什么需要专门的结构

单个特征提供的信息有限。“周五晚上”和“火锅店”分开看都很普通，组合起来才对预估有用。早期的做法是人工把两个特征拼成一个新特征，代价是组合数量爆炸，而且训练数据里没出现过的组合学不到。

FM 用隐向量解决这两个问题。

$$
\hat{y}=w_0+\sum_{i} w_i x_i+\sum_{i<j}\langle \mathbf{v}_i,\mathbf{v}_j\rangle\,x_i x_j
$$

| 符号 | 含义 |
|---|---|
| $x_i$ | 第 $i$ 个特征的取值，离散特征出现为 1，否则为 0 |
| $w_0$、$w_i$ | 偏置和一阶权重，与逻辑回归相同 |
| $\mathbf{v}_i$ | 第 $i$ 个特征的隐向量 |
| $\langle \mathbf{v}_i,\mathbf{v}_j\rangle$ | 两个隐向量的内积，作为这一对特征的交叉权重 |

每个特征只学一个向量，任意两个特征的交叉权重由内积得到。没有一起出现过的两个特征，只要各自出现过，也能算出交叉权重。

有了 DNN 以后，为什么还要显式的交叉结构？业界的普遍看法是 MLP 学习特征之间的乘法关系效率很低，需要很多参数和数据。<Badge type="tip" text="共识" /> 后面的工作都围绕一个问题展开：把多少关于交叉的先验写进结构，多少留给通用的网络自己学。

## 时间线

<Timeline />

## 演进过程

下图是本章各种做法之间的演进关系。箭头上写的是后一种做法针对的问题。

```mermaid
flowchart TD
  M["人工交叉特征<br/>加线性模型"] -->|"组合数量爆炸，<br/>没见过的组合学不到"| FM["FM、FFM<br/>隐向量的内积"]
  FM -->|"只能表达二阶交叉"| WD["Wide&Deep、DeepFM<br/>显式部分加 DNN"]
  WD -->|"高阶交叉只能靠 DNN<br/>隐式地学"| DCN["DCN-V2<br/>网络里显式的高阶交叉"]
  DCN -->|"通用交叉层的收益有限"| CAN["CAN<br/>候选与行为之间的交叉"]
  DCN -->|"交叉只是 MLP 旁边的模块，<br/>难以放大"| TOK["Wukong、RankMixer<br/>交叉结构成为主干"]
```

### 因子分解：FM 与 FFM（2010–2016）

[FM][fm] 之后，FFM 让每个特征针对不同的特征域使用不同的隐向量，在 Criteo 等点击率比赛中获胜，也有用于线上广告系统的[报告][ffm]。它的参数量随特征域数量成倍增长。腾讯广告的一篇[论文][tencent-ads]提到，FFM 因为空间开销大，在工业界并没有被广泛部署。

这一阶段只能表达二阶交叉。

### 显式加隐式：Wide&Deep 与 DeepFM（2016–2017）

[Wide&Deep](../cards/wide-deep.md) 把两种做法并在一起训练。线性部分使用人工交叉特征，记住训练数据里出现过的具体组合。DNN 部分通过 Embedding 泛化到没见过的组合。在 Google Play 上，它的安装率比只用线性部分高 3.9%，比只用 DNN 高 1%。

[DeepFM][deepfm] 用 FM 替换了线性部分，两部分共享同一套 Embedding，人工交叉特征不再需要。它的会议版本没有线上实验，后来的[扩展版][deepfm-ext]报告了在华为应用市场的结果，对照组是逻辑回归。

### 显式的高阶结构：DCN-V2 与 MaskNet（2017–2021）

这一阶段出现了很多在网络里显式构造高阶交叉的结构，在工业界留下来的主要是 DCN-V2。

![DCN-V2 的交叉层](./images/feature-interaction/dcn-v2-cross-layer.png)
*图 1：DCN-V2 的一层交叉。当前层的表示经过线性变换后，与原始输入逐元素相乘，再加上当前层的表示。来源：DCN-V2 论文。*

$$
\mathbf{x}_{l+1}=\mathbf{x}_0\odot(W_l\,\mathbf{x}_l+\mathbf{b}_l)+\mathbf{x}_l
$$

| 符号 | 含义 |
|---|---|
| $\mathbf{x}_0$ | 原始输入，即所有特征 Embedding 拼接成的向量 |
| $\mathbf{x}_l$ | 第 $l$ 层的输出 |
| $W_l$、$\mathbf{b}_l$ | 第 $l$ 层的权重矩阵和偏置 |
| $\odot$ | 逐元素相乘 |

每过一层，表示里就多乘一次原始输入，交叉的阶数加一。[DCN-V2][dcnv2] 的论文说，第一版 DCN 在大规模生产环境里表达力不足，第二版把权重从向量换成了矩阵。矩阵的参数量大，论文同时给出低秩分解的版本，秩取输入维度的四分之一时精度与完整版本持平。论文的经验是交叉层用一到两层，再多收益就不明显了。LinkedIn、Pinterest、Snap 的排序模型都用了它或它的变体。

::: info 延伸专题
层数、秩、专家数的敏感性，串联还是并联，各家公开的配置和成本，见 [DCN-V2 的工程取值](./notes/dcn-v2-settings.md)。
:::

[MaskNet](../cards/masknet.md) 的做法是由样本自身生成一组系数，逐元素乘到 Embedding 和隐层上。原论文只有离线实验，部署证据来自其他公司。Twitter 开源的排序模型用了并行的 MaskNet，Pinterest 的[广告转化模型][dhen]把它作为其中一层。

同期的 xDeepFM 和 AutoInt 在学术界影响很大，但论文只用了公开数据集，没有看到规模化部署的报告。 <Badge type="info" text="仅离线" />用自注意力做特征交叉的工业版本是 Google Play 的 [Hiformer][hiformer]。

### 反思与分化（2020–2023）

华为的 [BARS][bars] 在公开数据集上用统一的设置重新评测了 24 个模型，跑了七千多次实验，结论是很多模型之间的差距比原论文报告的小。DCN-V2 的作者也在论文里承认，充分调优的 DNN 是很难超过的基线。

::: info 延伸专题
公开基准上各结构的具体差距、随机波动的大小、生产环境按成本的对比，见[显式交叉结构比调好的 MLP 强多少](./notes/explicit-vs-mlp.md)。较早的模型现在是否还在线上，见 [FM、Wide 侧、GBDT+LR 是否还在使用](./notes/legacy-models.md)。
:::

工业界这时转向了另一种交叉：候选物品与用户行为之间的交叉。阿里的 [CAN](../cards/can.md) 把候选物品的 Embedding 变形成一个很小的 MLP 的参数，再把它作用在用户的每一条历史行为上，相当于为每个候选单独学一个处理用户行为的函数。在阿里展示广告的两个场景，CTR 分别提升 11.4% 和 12.5%。这是公开报告里线上收益最大的交叉类工作之一。<Badge type="warning" text="判断" />

::: info 延伸专题
笛卡尔积特征与 CAN 的消融、统计类交叉特征去掉以后的损失，见[人工交叉特征与模型自动交叉](./notes/manual-cross-features.md)。
:::

### 交叉结构成为主干（2024 以后）

[Wukong](../cards/wukong.md) 把 FM 堆叠起来，通过加深加宽来放大模型。[RankMixer](../cards/rankmixer.md) 把特征切成 token，在统一的主干里交互。到这一步，交叉不再是 MLP 旁边的一个辅助模块，它成了模型的主体。这部分在 [2.12 节](./scaling.md)展开。

::: info 延伸专题
不同特征使用各自的参数能带来多少收益，见[每个特征独立的参数值多少](./notes/per-token-params.md)。
:::

## 显式交叉结构的收益有多大

这个问题在不同条件下答案不同。

| 来源 | 条件 | 结论 |
|---|---|---|
| BARS | 公开数据集，24 个模型 | 各模型差距比预期小 |
| [Google 搜索广告][factory] | 生产模型，按成本比较 | 低秩 DCN-V2 提升 0.18%，训练成本增加 3%；把 DNN 加宽一倍提升 0.13%，训练成本增加 36% |
| TokenMixer-Large | 主干逐步加大 | DCN 的增益在 1.5 亿参数时为 0.09%，5 亿时为 0.04%，7 亿时为 0 |

在公开数据集上，调好的 MLP 和复杂的交叉结构差不多。在生产规模上按同等成本比较，便宜的显式交叉比单纯加宽 MLP 划算。主干足够大以后，独立的交叉模块不再有收益。<Badge type="warning" text="判断" />

## 实践评价

::: warning 说明
表中“落地情况”取自论文和官方资料。“主要问题”是我根据公开资料的归纳。
:::

| 做法 | 落地情况 | 主要问题 |
|---|---|---|
| FM、FFM | 早期广泛使用，FM 至今作为组件存在 | 只到二阶；FFM 参数量大 |
| Wide&Deep、DeepFM | Google Play、华为应用市场；长期作为默认基线 | Wide 部分依赖人工交叉 |
| DCN-V2（低秩） | Google、LinkedIn、Pinterest、Snap | 完整版本计算量大，需要用低秩版本 |
| MaskNet | Twitter、Pinterest 的模型里作为一层 | 原论文无线上实验 |
| 候选与行为的交叉（CAN） | 阿里展示广告 | 要对每个候选和每条行为计算，开销随序列长度增长 |
| 统一主干（RankMixer 等） | 字节、Meta、腾讯广告 | 依赖 GPU 和足够的数据量 |

另外有几点经验。

复杂结构要先和调好的简单基线比较。Airbnb 在一篇[经验总结][airbnb]里写到，他们起步时尝试复杂的定制结构，没有成功，最后上线的是两个隐层的 DNN 加十倍的数据。

结构能否上线常常取决于计算成本。从业者的公开文章里有 DCN-V2 离线有提升但因计算量翻倍而[没有上线][shuige]的记录，也有 xDeepFM 因线上耗时没有部署的记录。

显式交叉会加重 Embedding 的坍缩。腾讯的[论文][collapse]发现这一点后，让每个特征使用[多套 Embedding](../cards/multi-embedding.md)，朋友圈广告点击率模型的 GMV 提升 3.9%。

把自注意力直接用在含义各不相同的特征上效果不好。RankMixer 的实验里，用自注意力替换它的混合操作，AUC 略降，计算量增加七成。

## 对以完单为目标的物品 Feed 的参考

::: tip 说明
这一节是根据公开资料做的推断，不了解你们系统的具体约束。
:::

候选与用户行为之间的交叉，可能比加深通用的交叉层更值得投入。这类工作公开的线上收益比较一致，CAN 和 [2.4 节](./sequence-basics.md)的 [TIN](../cards/tin.md) 都是例子。<Badge type="warning" text="判断" />

转化标签稀疏，模型不宜一开始就做得很复杂。可以从调好的 MLP 加一两层低秩 DCN-V2 开始。Pinterest 和 Snap 公开的转化模型都使用这一类模块。<Badge type="warning" text="判断" />

统计类的交叉特征不要轻易去掉。美团 [MTGR](../cards/mtgr.md) 在小规模版本上的消融显示，去掉用户对候选的历史点击率这类人工统计特征后，效果低于原有模型。这类特征在转化场景里往往直接携带了转化率的历史信息，详见 [2.2 节](./features-embedding.md)。

## 尚未解决的问题

中等规模的业务应该继续用 DCN-V2 这类模块，还是换成统一主干，没有明确的分界。Pinterest 在 2026 年的 [ML-DCN][mldcn] 论文里说，单纯加大 DCN-V2 和 MaskNet 的收益迅速递减，他们的选择是改进交叉层本身，而不是换主干。

统一主干在公开数据集上难以复现工业界报告的优势。2026 年的一项[评测][unirank]比较了 15 个统一模型，没有哪一个在所有数据集上都占优。这使得学术评测对工业选型的参考价值有限。

## 小结

| 阶段 | 时间 | 代表工作 | 做法 |
|---|---|---|---|
| 因子分解 | 2010–2016 | FM、FFM | 隐向量内积表示二阶交叉 |
| 显式加隐式 | 2016–2017 | Wide&Deep、DeepFM | 线性或 FM 部分与 DNN 并行 |
| 显式高阶结构 | 2017–2021 | DCN-V2、MaskNet | 在网络里显式构造乘法 |
| 反思与分化 | 2020–2023 | BARS、CAN | 重新评测；转向候选与行为的交叉 |
| 成为主干 | 2024 以后 | Wukong、RankMixer | 交叉结构承担整个模型的容量 |

**自测**

1. FM 怎样给没有一起出现过的两个特征算出交叉权重？
2. DCN-V2 的交叉层里，为什么每层都要乘原始输入？
3. 显式交叉结构在什么条件下划算，什么条件下不再有收益？

::: details 参考答案
1. 每个特征各学一个隐向量，交叉权重是两个隐向量的内积。只要两个特征各自出现过，就有隐向量可用。
2. 每乘一次原始输入，交叉的阶数加一。堆叠多层就得到高阶交叉。
3. 模型规模不大时，便宜的显式交叉比加宽 MLP 划算。主干足够大以后，独立交叉模块的增益趋近于零。
:::

## 参考

论文：

- [Factorization Machines][fm]，ICDM 2010
- [Field-aware Factorization Machines in a Real-world Online Advertising System][ffm]，arXiv 2017
- [Wide & Deep Learning for Recommender Systems][wd]，DLRS 2016
- [DeepFM][deepfm]，IJCAI 2017；[扩展版][deepfm-ext]，arXiv 2018
- [DCN V2][dcnv2]：Improved Deep & Cross Network and Practical Lessons for Web-scale Learning to Rank Systems，WWW 2021
- [BARS][bars]：Open Benchmarking for Click-Through Rate Prediction，CIKM 2021
- [CAN][can]：Feature Co-Action for Click-Through Rate Prediction，WSDM 2022
- [MaskNet][masknet]，DLP-KDD 2021
- [On the Factory Floor][factory]：ML Engineering for Industrial-Scale Ads Recommendation Models，Google，2022
- [Hiformer][hiformer]，arXiv 2023
- [Ads Recommendation in a Collapsed and Entangled World][tencent-ads]，KDD 2024
- [On the Embedding Collapse when Scaling up Recommendation Models][collapse]，ICML 2024
- [Wukong][wukong]，ICML 2024
- [DHEN 在广告转化预估中的实践][dhen]，Pinterest，WWW 2025
- [RankMixer][rankmixer]，CIKM 2025
- [ML-DCN][mldcn]，Pinterest，arXiv 2026
- [Applying Deep Learning To Airbnb Search][airbnb]，arXiv 2018

文章：

- Snap Engineering，[Machine Learning for Snapchat Ad Ranking][snap]，2022 年。介绍转化多任务模型里 DCN 的用法，以及拆分用户塔和广告塔来降低推理成本。
- Twitter，[heavy ranker 说明文档][twitter]。开源的排序模型，使用并行的 MaskNet。文档注明与线上模型可能有差异。

[fm]: https://dl.acm.org/doi/10.1109/ICDM.2010.127
[ffm]: https://arxiv.org/abs/1701.04099
[wd]: https://arxiv.org/abs/1606.07792
[deepfm]: https://arxiv.org/abs/1703.04247
[deepfm-ext]: https://arxiv.org/abs/1804.04950
[dcnv2]: https://arxiv.org/abs/2008.13535
[bars]: https://arxiv.org/abs/2009.05794
[can]: https://arxiv.org/abs/2011.05625
[masknet]: https://arxiv.org/abs/2102.07619
[factory]: https://arxiv.org/abs/2209.05310
[hiformer]: https://arxiv.org/abs/2311.05884
[tencent-ads]: https://arxiv.org/abs/2403.00793
[collapse]: https://arxiv.org/abs/2310.04400
[wukong]: https://arxiv.org/abs/2403.02545
[dhen]: https://arxiv.org/abs/2504.08169
[rankmixer]: https://arxiv.org/abs/2507.15551
[mldcn]: https://arxiv.org/abs/2602.09194
[airbnb]: https://arxiv.org/abs/1810.09591
[unirank]: https://arxiv.org/abs/2607.19987
[shuige]: https://blog.csdn.net/xixiaoyaoww/article/details/121759811
[snap]: https://eng.snap.com/machine-learning-snap-ad-ranking
[twitter]: https://github.com/twitter/the-algorithm-ml/blob/main/projects/home/recap/README.md
