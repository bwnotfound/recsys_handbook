---
title: TIGER
card: true
kind: model
group: 生成式推荐
org: Google
year: 2023
venue: NeurIPS 2023
paper: https://arxiv.org/abs/2305.05065
summary: 用残差量化给物品生成语义 ID，让 Transformer 自回归地生成下一个物品的 ID，替代向量检索。
aliases: [TIGER]
prev: []
---

# TIGER

TIGER（Transformer Index for GEnerative Recommenders）是 Google 在 2023 年 5 月公开的生成式召回方法（论文题为 Recommender Systems with Generative Retrieval）。它先把每个物品的内容向量量化成一组离散码字，称为语义 ID，再训练一个编码器-解码器 Transformer，按用户历史生成下一个物品的语义 ID，用 Transformer 的参数充当索引，不再建 ANN 索引。它是后来[语义 ID](../generative/semantic-id.md) 与[端到端生成式推荐](../generative/end-to-end.md)的起点。论文只有公开数据集上的离线结果。

## 要解决的问题

常规召回把查询和候选编码到同一个向量空间，为全部物品建向量索引，再用近似最近邻检索。序列推荐模型（GRU4Rec、SASRec、BERT4Rec 等）也是学习高维物品向量再做内积检索。论文指出的问题有三点：随机的原子物品 ID 不含语义，相似物品之间无法共享知识；新物品没有训练样本，难以被召回；物品库到十亿量级时，每个物品一个 Embedding 占用大量内存。

## 结构

分两个阶段。第一阶段给每个物品生成语义 ID：用 Sentence-T5 把标题、价格、品牌、类别拼成的句子编码成 768 维内容向量，经 RQ-VAE 得到 3 个码字，再对冲突的物品追加第 4 位序号。第二阶段把每个用户的交互按时间排序，展开成码字序列，前面加一个用户 ID token（哈希到 2000 个 token 之一），训练编码器-解码器预测下一物品的 4 个码字，损失是逐码字的交叉熵。推理时用 beam search 解码出若干个语义 ID，再查表换成物品。词表包含 1024（256 乘 4）个物品码字和 2000 个用户 token。

冲突处理只做一次：RQ-VAE 训练完以后检测冲突，对共享前 3 位的物品追加序号，如 (7,1,4,0) 与 (7,1,4,1)，没有冲突也记 0。语义 ID 到物品、物品到语义 ID 的两张查找表此后冻结，每个物品 4 个 8 位整数。

::: details 深入：RQ-VAE 残差量化
编码器 $\mathcal E$ 把内容向量映射成 $\boldsymbol z=\mathcal E(\boldsymbol x)$，初始残差 $\boldsymbol r_0=\boldsymbol z$。第 $d$ 层有码本 $\mathcal C_d$，取最近的码字，并把剩下的差量交给下一层：

$$
c_d=\arg\min_k\|\boldsymbol r_d-\boldsymbol e_k\|,\qquad \boldsymbol r_{d+1}=\boldsymbol r_d-\boldsymbol e_{c_d},\qquad \hat{\boldsymbol z}=\sum_{d=0}^{m-1}\boldsymbol e_{c_d}
$$

$\hat{\boldsymbol z}$ 送入解码器重建 $\hat{\boldsymbol x}$。损失为

$$
\mathcal L=\|\boldsymbol x-\hat{\boldsymbol x}\|^2+\sum_{d}\Big(\|\mathrm{sg}[\boldsymbol r_d]-\boldsymbol e_{c_d}\|^2+\beta\|\boldsymbol r_d-\mathrm{sg}[\boldsymbol e_{c_d}]\|^2\Big)
$$

| 符号 | 含义 |
|---|---|
| $\boldsymbol r_d$ | 第 $d$ 层输入的残差 |
| $\boldsymbol e_{c_d}$ | 第 $d$ 层选中的码字向量 |
| $\mathrm{sg}$ | 停梯度 |
| $\beta$ | 承诺项权重，取 0.25 |

第一项重建输入，第二项更新码本，第三项约束编码器输出靠近码字。每层用独立码本，因为残差的范数逐层变小，各层粒度不同。由粗到细量化，使共享前缀的物品语义相近：论文在 Beauty 数据上看到首码字对应粗类目（如头发护理），后面的码字对应细类目。防码本塌缩的做法是用第一个训练 batch 做 k-means，以聚类中心初始化码本，并训练 20k 个 epoch，使码本利用率达到 80% 以上。
:::

::: details 深入：冷启动与多样性
冷启动：训练时去掉 5% 的测试物品，用训练好的 RQ-VAE 给这些未见物品生成语义 ID。模型预测出 4 个码字后，除匹配到的已见物品，再把前 3 位相同的未见物品加入候选，超参 $\epsilon$ 限制候选中未见物品的最大占比。在 $\epsilon\ge0.1$ 时优于语义向量最近邻基线，数值只在图里。多样性：解码时用温度采样，因为语义 ID 有层次，可以在首码字采样（换类目）或在后面的码字采样（类目内变化）。温度 1.0、1.5、2.0 时 Entropy@10 分别为 0.76、1.14、1.38。
:::

## 公开的数字

- **数据。** Amazon 评论的三个类别：Beauty（2.2 万用户、1.2 万物品）、Sports and Outdoors（3.6 万、1.8 万）、Toys and Games（1.9 万、1.2 万）。过滤评论少于 5 条的用户。
- **配置。** RQ-VAE：编码器 512、256、128，隐表示 32 维，每层码本 256 个码字。序列模型：编码器与解码器各 4 层，6 个头，每头 64 维，约 1300 万参数，T5X 实现，训练 20 万步。
- **离线。** <Badge type="info" text="仅离线" /> Recall@5 / NDCG@5 在 Beauty 上为 0.0454 / 0.0321，最强基线 SASRec 为 0.0387 / 0.0249；Sports 为 0.0264 / 0.0181，最强基线 S3-Rec 为 0.0251 / 0.0161；Toys 为 0.0521 / 0.0371，最强基线 SASRec 为 0.0463 / 0.0306。相对最强基线的提升在 0.15% 到 29.04% 之间，Beauty 的 Recall@10 只比 S3-Rec 高 0.0001。基线数字取自 S3-Rec 论文，P5 为作者重跑。ID 消融（Beauty，Recall@5）：随机 ID 0.0296，LSH 0.0379，RQ-VAE 0.0454。
- **线上。** 论文没有线上实验。
- **成本。** 论文只说推理比 ANN 贵，因为要做 beam search，没有给出 beam 大小和时延。解码 top-10 时无效 ID 占 0.1% 到 1.6%。

## 局限与后续

作者承认推理成本高于 ANN，会生成不对应任何物品的无效 ID，可以增大 beam 后过滤，或做前缀匹配。ID 空间 $256^4$ 约 43 亿，论文写成 4 万亿，是笔误。数据集只有一两万个物品，亿级物品库上的效果论文没有验证。

后来的工作在语义 ID 上加入协同信号：LETTER 加协同对齐与码本多样性，[QARM](./qarm.md) 先对齐再量化，快手的 [OneRec](./onerec.md) 改用残差 K-means，使码字分布更均匀。这些变化见[语义 ID 与物品的 token 化](../generative/semantic-id.md)。
