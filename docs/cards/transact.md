---
title: TransAct
card: true
kind: model
group: 行为序列
org: Pinterest
year: 2023
venue: KDD 2023
paper: https://arxiv.org/abs/2306.00248
summary: 用 Transformer 编码用户最近 100 个动作，与批量生成的长期用户向量混合进入精排。
aliases: [TransAct]
prev: [din]
---

# TransAct

TransAct 是 Pinterest 在 2023 年发表的实时用户行为模型，用在首页 Homefeed 的精排模型 Pinnability 里。它用一个小型 Transformer 编码用户最近 100 个动作，得到短期兴趣；长期兴趣仍由每天批量生成的用户向量（PinnerFormer）提供。两者一起输入精排，论文称之为实时-批量混合。这个模块也用在 Related Pins、Notifications 和 Search。官方代码为公开的 Transformer 模块。

## 要解决的问题

论文认为已有的序列推荐要么只用实时行为端到端学习，要么只用批量生成的长期表示。长序列会增加取特征和推理的时间，所以实时部分只取最近的行为，长期部分交给批量向量，二者互补。

它与 Alibaba 的 [BST](./bst.md) 最接近，BST 也用 Transformer，并强调行为顺序。论文的结论是位置编码没有太大价值，更有效的是早融合和动作类型 Embedding。

## 结构

Pinnability 是 [Wide&Deep](./wide-deep.md) 结构：类别特征做 Embedding，数值特征做 batch norm，用全秩 [DCN-V2](./dcn-v2.md) 做特征交叉，最后接一组输出头，每个头预测一种动作（点击、repin、hide 等）。损失是带头权重和用户权重的加权交叉熵，

$$
w_h=\sum_{a\in H}M_{h,a}\,y_a
$$

$M$ 是人工设定的标签权重矩阵，$y_a$ 是动作 $a$ 的标签，$w_h$ 是头 $h$ 这一项的权重。例如用户只 hide 一个 pin，则预测 repin 和 click 的两个头都受到较大惩罚（示例中权重为 100）；用户只 repin 时，hide 头的权重为 5，click 头为 0，因为同一个 pin 可以既点击又 repin。

TransAct 的流程如下。

1. 输入：最近 100 个 pin 级动作，按时间倒序，不足补 0。每个动作有时间戳、动作类型和该 pin 的 32 维 PinSage 内容 Embedding。动作类型有自己的 32 维 Embedding，与 PinSage 拼接。
2. 早融合：把候选 pin 的 PinSage Embedding 拼到序列的每一个动作上。每行维度是动作 Embedding 加两个 PinSage，共 96 维。另一种做法是把候选作为序列最后一个元素（与 BST 相同），效果差一些。
3. 编码：标准 Transformer encoder，2 层、1 个头，前馈层隐维 32，dropout 0.1，不加位置编码。
4. 压缩：取输出的前 $K=10$ 列，再拼上全序列的 max pooling，展平成 $(K+1)d$ 维向量，接入 DCN-V2 做交叉。

::: details 深入：随机时间窗口 mask
只盯最近的动作会使推荐落入“兔子洞”，首页多样性下降。训练时每次前向，从 0 到 24 小时均匀采样一个窗口 $T$，把请求时刻之前 $T$ 内的动作在自注意力之前全部遮掉。推理时不用。加入 TransAct 后，曝光多样性（顶层兴趣类别数）下降 2% 到 3%，加上这个 mask 后只降 1%，repin 等指标没有受影响。提高 dropout、随机遮掉固定比例的动作也试过，都以牺牲互动换多样性。
:::

::: details 深入：输出压缩的比较
Transformer 的输出若整体送进 DCN-V2，交叉的复杂度随输入规模平方增长。离线比较（HIT@3 的 repin / hide 相对变化）：只用首列 +7.82% / −11.28%；前 $K$ 列 +9.38% / −14.33%；全部列 +8.86% / −15.70%；仅 max pooling +6.38% / −14.15%；前 $K$ 列加 max pooling +9.41% / −14.86%；全部列加 max pooling +8.67% / −12.64%。论文采用前 $K$ 列加 max pooling，在效果与延迟之间折中，$K=10$。
:::

## 公开的数字

- **数据。** 3 周 Homefeed 曝光日志，前 2 周训练，第 3 周评估。30 亿样本、1.77 亿用户、7.2 亿 pin，按用户状态和标签采样，负样本降采样。论文没有用公开数据集，理由是缺少所需的实时序列特征，也无法做线上实验。
- **配置。** 序列长度 100，Adam，5000 步 warm-up 升到 0.0048，再 cosine 退火，batch 12000。Pinnability 每周从零重训两次。
- **离线。** 指标是 HIT@3（相对不含实时序列的 Pinnability 的变化，repin 越高越好，hide 越低越好），评估数据取自随机打乱位置的小比例会话以消除位置偏差。repin 与 hide：WDL 加平均池化序列 +0.21% / −1.61%，BST 全部动作 +4.41% / +2.33%，BST 仅正向动作 +7.34% / −1.12%（不显著），TransAct +9.40% / −14.86%。去掉 TransAct，repin −8.59%，hide +17.45%。
- **线上。** 对照是没有实时序列特征的 Pinnability，实验组各占 1.5% 的 Homefeed 用户。全体用户：repin 量 +11.0%，hide 量 −10.0%，总使用时长 +2.0%；非核心用户分别是 +17.0%、−10.5%、+1.5%。其他场景：Related Pins repin +2.8%，Search repin +2.3%，通知邮件 CTR +1.4%，推送打开率 +1.9%。
- **成本。** 引入 TransAct 后计算量增加，正文称 65 倍，附录表中 FLOPs 是 1M 到 77M，两处口径不一致。batch 256 时：基线在 CPU 上 22ms、成本 1x；TransAct 在 CPU 上 712ms、成本 32x；TransAct 在 GPU 上 8ms、成本 1x。GPU 服务的优化包括融合 CUDA kernel、合并内存拷贝、使用更大的 batch 和 CUDA Graphs。

## 局限与后续

- **只看近期。** 序列只有 100 条，长期偏好依赖批量向量。
- **增益会衰减。** 不重训时，实验组的增益在两周内逐步下降，因此每周重训两次。
- **A/B 低估。** 全流量上线后增益更大，作者解释为用户行为随之变化形成了正反馈。
- **后续。** 同一团队后来发表了 TransAct V2（CIKM 2025）。
