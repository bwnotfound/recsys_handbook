---
title: 未归类的发现
---

# 未归类的发现

调研中遇到的、不适合放进某一章但值得知道的工作、数据和文章，按主题暂存在这里。每条一两句话，附出处。合适的条目以后可能移入正文或延伸专题。

标了“未核实”的条目只看到摘要或转述，使用前请读原文。

## Embedding 与特征

- **协同过滤里的维度可以加到很大。** 一篇 2025 年的[学术论文][cf-dim]在协同过滤模型上把维度加到三万多。有的数据集上效果随维度对数增长，有的出现两个峰。作者认为效果下降的原因是噪声。这与精排里“加大维度没有收益”的结论不矛盾：两类模型的结构和数据都不同，不能互相外推。
- **按行量化和按表剪枝。** 快手的 [SHARK][shark] 对 Embedding 表做剪枝和逐行量化，在短视频、电商和广告模型上线，减少了内存。
- **行内再剪枝。** Meta 的 [FIITED][fiited] 在训练中按“访问频次乘以梯度大小”剪掉 Embedding 行内的部分维度。工业模型上剪掉一半以上，效果损失很小。只有原型，没有上线的报告。
- **按频次分配哈希。** Twitter 的[做法][twitter-hash]是让出现最多的十来万个 ID 独占一行，其余的用两次哈希。模型缩小到原来的八分之一左右，离线指标几乎不变。

## 特征交叉与主干

- **固定参数量时交叉层不输 MLP。** [DCN-V2](../cards/dcn-v2.md) 的附录里，参数量相同的条件下，5 层的交叉网络好于同参数的 ReLU 网络。分配模型容量时可以参考。
- **稀疏 MoE 的专门写法。** [TokenMixer-Large](../cards/rankmixer.md) 里按 token 区分的稀疏 MoE，只激活一半专家时几乎不损失效果。普通的稀疏 MoE 在同样的参数量下低 0.10%。
- **统一主干不一定赢。** Pinterest 的 [ML-DCN][mldcn] 论文画了 AUC 与计算量的关系，在他们的点击率数据上，几种统一主干没有超过改进后的 DCN。
- **推理优化的逐项收益。** [OneTrans](../cards/onetrans.md) 的一张表把 [KV cache](../cards/user-side-reuse.md)、FlashAttention、混合精度各自的收益分开列出。
- **衡量 scaling 效率的指标。** [Kunlun](../cards/kunlun.md) 把“指标对计算量对数的斜率”与历史基线的斜率之比定义为 scaling 效率。可以用来比较自己的不同结构。
- **梯度截断的作用可能很小。** [OneRank][onerank] 的消融里，去掉任务之间的梯度截断，AUC 只从 0.8463 变为 0.8460。

## 行为序列

- **同一页的曝光作为上下文。** 淘宝搜索的 [RACP][racp] 把用户看过的每一页（点击的和没点击的）作为一个整体放进序列。这是把曝光放进序列并有线上结果的少数例子之一。
- **为什么 [DIN](../cards/din.md) 学不到时间。** [TIN](../cards/tin.md) 的论文里有一张热图，显示行为的语义与时间之间的相关性。它直观地说明了只把时间作为普通特征时模型学不到什么。
- **序列是最重要的一类用户特征。** Pinterest [转化模型][dhen]的特征消融里，行为序列的贡献最大，预训练的用户向量不能替代它。
- **长序列的专用算子。** [TransAct V2][transact2] 为近邻检索和注意力写了融合的 GPU 算子，并用固定的内存池减少分配开销。

## 转化与校准

- **[ESMM](../cards/esmm.md) 为什么不处理延迟。** [ESMM][esmm] 的论文说明，在它的业务里转化的延迟“尚可接受”。它只解决样本选择的问题。
- **给未点击的样本打软标签。** 阿里的 [UKD][ukd] 用一个教师模型给未点击的样本生成转化的软标签，并用不确定性做正则。论文也报告相除的做法不如联合建模。
- **天级训练的标签修正。** [UDFLC][udflc] 针对每天批量训练的模型做延迟反馈的标签修正。未核实细节。
- **正例无标签学习的损失不如对数损失。** Twitter 那篇提出 [FNW](../cards/fnw.md) 的[论文][fnw]也比较了这类损失，离线不如普通的对数损失。
- **[保序回归](../cards/isotonic-regression.md)的桶数。** LinkedIn 的 [Isotonic Layer](../cards/isotonic-layer.md) 论文里，正文和代码给出的桶宽不一致，换算成桶数相差几倍。复现时要自己试。
- **校准器里组均值的平滑。** 快手的 [UMC][umc] 用指数滑动平均平滑各组的均值，系数取 0.95 最好。
- **对比损失的增量很小。** 腾讯那篇排序损失的[论文][tencent-rank]也试了对比形式的损失，AUC 从 0.81321 到 0.81340。

## 偏差与评估

- **无偏排序学习在真实数据上的表现。** 2024 年的一篇[论文][ultr]在百度公开的搜索数据上复现了几种标准方法。它们改善了点击的预测，但没有稳定地改善排序效果。
- **内容创作者一侧的实验干扰。** 抖音的一篇[论文][douyin]处理创作者侧实验里的干扰，提出了修正的估计量。
- **CUPED 的五个问题。** 字节 2026 年的[论文][cuped5]讨论多个实验组、两阶段抽样等情况下 CUPED 的估计和方差。论文称简单的方差估计可能严重误导。
- **把排序策略当作干预。** 快手的 [HMUM][hmum] 把不同的排序策略看作不同的干预，为每个用户选策略。线上收益很小，没有显著性检验。
- **随机实验数据太少时怎么补。** 一篇网约车折扣的[论文][rct-fusion]里，随机实验只占 0.65% 的流量。它从观测数据里匹配出相似的样本来扩充，线上利润 +0.41%。

## 探索与冷启动

- **预测下一个会互动的用户。** 抖音的 [Next-User Retrieval][next-user] 用最近与某个新物品互动过的用户序列，生成下一批可能感兴趣的用户。线上互动 +7%，创作者的发布量也有提升。
- **探索放在哪个位置。** 一篇流媒体平台的[论文][where]讨论把探索放在成本低、触达广的页面位置。两个线上实验都不显著，思路可以参考。

## 本地生活

下面几篇是 [7.2 节](../scenarios/local-services.md)没有展开的外卖推荐工作，都有线上结果。

- **StEN。** 饿了么的[论文][sten]用时空信息增强点击率模型，线上点击率 +1.6%，订单量 +2.1%。
- **DSAIN。** 美团的[论文][dsain]把用户所处的情境（时间、地点、天气等）与行为的交互单独建模，线上点击率 +2.70%，GMV +2.16%。
- **CSPM。** 饿了么搜索的[论文][cspm]用对比学习建模时空偏好。3 公里以内、办公和夜间时段的查询提升最大。
- **用 LLM 做跨品类的迁移。** DoorDash 的[论文][mindgap]用 LLM 把餐厅订单的行为迁移到杂货等新品类。线上只有影子流量的结果，不是真实的业务收益。

## 生成式推荐

- **扩散模型补全缺失的特征。** 抖音音乐的 [AsymDiffRec][asymdiff]（CIKM 2025）把样本里缺失的特征当作噪声，用扩散过程生成去噪以后的表示，接在排序模型上。线上活跃天数 +0.131%，使用时长 +0.166%。扩散模型用于推荐的公开工作里，有线上结果的很少。
- **大语言模型做小样本的预算分配。** [DARA][dara]（WWW 2026）处理历史数据很少的广告主的预算分配。它用强化学习微调过的大语言模型，先根据少量样例给出初始方案，再根据反馈细调。只有离线实验，属于出价方向。

## 未核实的线索

- DoorDash 的一篇博客报告线上 AUC 比离线低 4%，主要原因是特征有一到两天的延迟，修复以后差距缩小到 0.76%。
- Whatnot 的博客报告把排序特征从每天更新改成每小时更新，延迟超过 24 小时的那一档损失约 1% 的 GMV。

这两条都只看到转述，与 [3.3 节](../data-training/consistency.md)和[序列的实时性](../ranking/notes/sequence-freshness.md)有关。

[cf-dim]: https://arxiv.org/abs/2509.15709
[shark]: https://arxiv.org/abs/2308.09395
[fiited]: https://arxiv.org/abs/2401.04408
[twitter-hash]: https://arxiv.org/abs/2007.14523
[dcnv2]: https://arxiv.org/abs/2008.13535
[tml]: https://arxiv.org/abs/2602.06563
[mldcn]: https://arxiv.org/abs/2602.09194
[onetrans]: https://arxiv.org/abs/2510.26104
[kunlun]: https://arxiv.org/abs/2602.10016
[onerank]: https://arxiv.org/abs/2606.16838
[racp]: https://arxiv.org/abs/2203.15542
[tin]: https://arxiv.org/abs/2308.08487
[dhen]: https://arxiv.org/abs/2504.08169
[transact2]: https://arxiv.org/abs/2506.02267
[esmm]: https://arxiv.org/abs/1804.07931
[ukd]: https://arxiv.org/abs/2201.08024
[udflc]: https://arxiv.org/abs/2307.12756
[fnw]: https://arxiv.org/abs/1907.06558
[isotonic]: https://arxiv.org/abs/2603.06589
[umc]: https://arxiv.org/abs/2504.14243
[tencent-rank]: https://arxiv.org/abs/2403.14144
[ultr]: https://arxiv.org/abs/2404.02543
[douyin]: https://arxiv.org/abs/2305.02542
[cuped5]: https://arxiv.org/abs/2606.18750
[hmum]: https://arxiv.org/abs/2511.18997
[rct-fusion]: https://arxiv.org/abs/2509.18148
[next-user]: https://arxiv.org/abs/2506.15267
[where]: https://arxiv.org/abs/2512.14733
[sten]: https://arxiv.org/abs/2209.09427
[dsain]: https://arxiv.org/abs/2604.12298
[cspm]: https://arxiv.org/abs/2308.08446
[mindgap]: https://arxiv.org/abs/2606.06779
[asymdiff]: https://arxiv.org/abs/2508.12706
[dara]: https://arxiv.org/abs/2601.14711
