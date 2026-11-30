---
title: 拍卖与计费的最小必要知识
module: 场景 · 广告
note: true
verified: '2026-11'
---

# 拍卖与计费的最小必要知识

本文是 [7.7 广告](../ads.md) 的延伸专题。拍卖机制不是本书的方向，这里只写读懂 7.7 需要的部分：排序和扣费怎样分开，预估值在其中起什么作用。

## 要回答的问题

广告的排序分里有出价。广告主出了价，是不是就按这个价扣钱？预估值偏了，受影响的是谁？

## 排序和扣费是两件事

最常见的一种规则是广义二价（GSP）：按“出价乘以预估点击率”排序，赢家付的钱是刚好能压过下一名的价格。Edelman 等人 2007 年的[论文][eos]是这套机制的标准参考。

按点击出价时，赢家每次点击的扣费是

$$
\text{扣费}=\frac{\text{下一名的出价}\times\text{下一名的预估点击率}}{\text{自己的预估点击率}}
$$

例如三个广告争一个位置。

| 广告 | 出价（元/点击） | 预估点击率 | 排序分 |
|---|---|---|---|
| 甲 | 2 | 5% | 0.10 |
| 乙 | 4 | 2% | 0.08 |
| 丙 | 10 | 0.5% | 0.05 |

甲的出价最低，排序分最高，赢得展示。它每次点击付 0.08 ÷ 5% = 1.6 元，低于自己的出价 2 元。丙出价最高，因为预估点击率低而排在最后。

从这个例子可以看到预估值的两个作用。

- 预估点击率决定谁赢。甲如果被低估成 3%，排序分是 0.06，输给乙。
- 自己的预估值在扣费公式的分母上。甲如果被高估成 8%，仍然赢，每次点击只付 0.08 ÷ 8% = 1 元。真实的点击率还是 5%，平台每次展示的收入从 0.08 元降到 0.05 元。

高估一个广告的点击率，平台可能把展示给错对象，也可能少收钱。

按转化出价时多一层折算：每次点击的出价等于目标成本乘以预估转化率，再进入上面的规则。预估转化率的偏差怎样传到广告主的成本，见[校准误差的业务后果](../../ranking/notes/calibration-business.md)里的例子。

## 为什么不直接按出价扣

按自己的出价扣费叫一价。1997 年出现的按点击付费的搜索广告用的是一价。广告主可以随时改出价，会不停地互相试探，价格很不稳定。2002 年 Google 推出按点击付费的广告系统时采用了广义二价，Yahoo 后来也改用它。

二价也不能让广告主如实出价。上面那篇论文证明，有多个位置时，在广义二价下说真话不是均衡。例如两个位置的点击量是 200 和 100，三个广告主每次点击的价值是 10 元、8 元和 2 元。都按真实价值出价时，第一名拿到 200 次点击，每次付 8 元，赚 400 元。它如果把出价压到 8 元以下，退到第二位，每次只付 2 元，赚 800 元。

能让说真话成为最优策略的规则是 VCG：每个赢家付的钱等于它的出现给其他人造成的损失。同一个例子里，没有第一名时，另外两人得到的总价值是 200 × 8 + 100 × 2 = 1800 元；有它时是 100 × 8 = 800 元。第一名付 1000 元，折合每次点击 5 元。按 Varian 和 Harris 2014 年[文章][vcg]的说法，Facebook 的广告拍卖用的是 VCG。搜索广告没有换成 VCG，上面那篇论文给的理由是它很难向广告主解释，切换也有成本。

2019 年以后，程序化交易里一价又成为主流，Google 的广告交易平台在这一年[宣布][gam]改用一价。一价之下，出价的一方要自己估计最低出多少能赢，这叫出价削减（bid shading）。Verizon Media 的[论文][shading]介绍了他们上线的做法，广告主的投入产出比提升 2.4% 到 8.6%。

## 底价

平台可以给每次拍卖设一个最低价，低于它的出价不参与。底价太低收入少，太高位置卖不出去。Ostrovsky 和 Schwarz 在 Yahoo 做过[实地实验][reserve]，用按理论计算的底价替换原来统一的底价。

## 对物品推荐的含义

物品推荐没有扣费，这些规则用不上。可以带走的是一个区分：排序分决定谁被展示，展示以后怎样结算可以是另一套规则。多业务混排时各业务的分数怎样换算成可比的量，是相近的问题，见 [1.3 节](../../pipeline/re-ranking.md)。<Badge type="warning" text="判断" />

## 参考

- [Internet Advertising and the Generalized Second-Price Auction][eos]，Edelman、Ostrovsky、Schwarz，American Economic Review 2007
- [The VCG Auction in Theory and Practice][vcg]，Varian、Harris，American Economic Review 2014
- [Reserve Prices in Internet Advertising Auctions: A Field Experiment][reserve]，Ostrovsky、Schwarz，EC 2011
- [An Efficient Deep Distribution Network for Bid Shading in First-Price Auctions][shading]，Verizon Media，KDD 2021
- Google，[Simplifying programmatic: first price auctions for Google Ad Manager][gam]，2019 年
- Luke look 广告算法，[广告算法入门（12）：拍卖机制][luke12]，2026 年。在同一组数字下比较一价、二价和 VCG 的讲法来自这篇文章，本文的数字例子是重新构造的。

[eos]: https://doi.org/10.1257/aer.97.1.242
[vcg]: https://doi.org/10.1257/aer.104.5.442
[reserve]: https://doi.org/10.1145/1993574.1993585
[shading]: https://arxiv.org/abs/2107.06650
[gam]: https://blog.google/products/admanager/simplifying-programmatic-first-price-auctions-google-ad-manager/
[luke12]: https://mp.weixin.qq.com/s/4QJpOInFXnTuUBMVEsEsCw
