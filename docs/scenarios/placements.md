---
title: 推荐点位全景：从首页到支付成功页
module: 场景 · 推荐点位全景
verified: '2026-12'
milestones:
  - year: 2015
    name: 按行构造首页
    org: Netflix
    venue: 技术博客
    link: https://netflixtechblog.com/learning-a-personalized-homepage-aa8ec670359a
    summary: 逐行选取内容。选下一行时，考虑前面已经出现的影片。
  - year: 2021
    name: 详情页模块排序
    org: eBay
    venue: arXiv
    link: https://arxiv.org/pdf/2108.05891
    summary: 用页面上的点击和购买等信号学习模块顺序。
  - year: 2022
    name: 门店与横滑栏混排
    org: DoorDash
    venue: 工程博客
    link: https://careersatdoordash.com/blog/homepage-recommendation-with-exploitation-and-exploration/
    summary: 让单店和包含多家店的横滑栏在同一页竞争。
  - year: 2026
    name: GenPage
    org: Netflix
    venue: 技术博客
    link: https://netflixtechblog.com/genpage-towards-end-to-end-generative-homepage-construction-at-netflix-77146fba8a08
    summary: 逐步生成首页，把已经排好的部分作为后续生成条件。
    adoption: emerging
---

# 推荐点位全景：从首页到支付成功页

::: tip 本章要点
推荐点位是产品中留给推荐结果的一处位置。描述它时，把用户刚做过什么、系统这一步能替他选什么、选错会妨碍哪件事写清楚。同一个页面上的两个位置，答案也可能不同。
:::

周六早晨，一个人打开购物应用。首页推了一台咖啡机，他点进去，又看了两款，选了一台放进购物车。付款以后，订单下面还在推第一台。

四次展示的都是咖啡机。第一次猜中了兴趣，第二次帮他比较，第三次可能动摇了刚做好的决定，第四次大概只会让他怀疑自己买贵了。

## 沿着一次购买看点位

下表按用户手头的事分类。各行是常见的设计选择，一款产品未必全有。比如京东[公开的即时零售案例][jj]只列了四类流量场域，文中提到的三十多个推荐位没有逐一公布。

| 位置 | 到这里已经知道什么 | 这一步可以选什么 |
|---|---|---|
| 首页快捷入口，俗称金刚位 | 时间、地点、常用功能 | 出行、买菜等入口及先后次序 |
| 首页为你推荐 | 过去的兴趣，这次来意还不明朗 | 商品、内容、店铺 |
| 横幅、活动弹窗 | 活动资格、近期触达 | 活动、素材，也可以不弹 |
| 附近、特价等频道 | 用户选了地理范围或价格主题 | 范围内的店、商品或专题 |
| 搜索框、搜索发现 | 可能还没有输入 | 可以点击的查询词 |
| 输入联想、无结果页 | 前缀或完整查询 | 补全、纠错、可替代的需求 |
| 详情页 | 当前看的商品 | 同类比较、配件、服务 |
| 门店页 | 已选店铺及地址 | 店内商品、套餐 |
| 购物车 | 已选集合、数量、金额 | 补漏、搭配、凑单 |
| 结算前 | 用户已主动去付款 | 最后一次可跳过的加购 |
| 支付成功页 | 刚刚买了什么 | 安装、耗材、下一段行程 |
| 订单页、个人中心 | 历史交易和进行中的任务 | 再来一单、继续办理 |
| 券中心、会员页 | 资格、已有权益 | 选哪张券或展示哪项权益 |
| 站外通知 | 系统有消息，用户还没打开应用 | 是否打扰、发什么、何时发 |

营销推荐可以出现在表里的好几行。给活动换一张图，改的是表达方式。给用户多发五元券，改的是成交条件。哪怕两者占用同一个横幅，后者还得算[补贴的增量收益](./marketing.md)。

搜索框也有类似的区别。用户还没打字时，推荐“咖啡豆”可能是个好主意。已经输入“咖啡机清”以后，补成“咖啡机清洁剂”更合适。只用搜索词的点击率评价这两个位置，会奖励那些让用户多点几次才能找到商品的设计。

## 时间线

<Timeline />

## 一整页该怎样排

首页有一栏“常买的店”，另有一栏“半小时送达”。假设前者展示甲、乙、丙，后者展示甲、乙、丁。两栏各自的预估点击率都很高。问题是，第二栏最有把握吸引人的两家店，用户刚才已经看到了。

Netflix 在 [2015 年的文章][a]里讨论过这个问题。先把一行影片选好，再选下一行时给已经出现过的内容打折。这样做的一个缺点是，第一行可能把后面几行最有吸引力的影片全用掉了。多往后看一两行再决定第一行，计算量也会跟着增加。到 [GenPage][genpage]，已经选过的行和条目成了模型的输入，模型一步一步把页面填出来。这样可以学习行与行之间的搭配，训练时仍然得决定，怎样才算一张好首页。

[DoorDash][aa]还碰到一个尺寸问题。一家店只占一个位置，一排店能左右滑动，两者怎么比？他们把一家店当作只有一个成员的横滑栏。举例说，若每家店都有一个距离特征，三家店的栏可以放三个距离，单店放一个，其余位置补齐。模型可以同时看到栏里有哪些店以及它们的顺序。

在详情页上，[eBay][page]把静态配置换成个性化模块排序。论文表 5 里，只看点击率会挑中第二列，提升 2.61%。第三列的点击率提升 2.48%，购买率（PTR）却提升了 7.34%，高于第二列的 4.89%。这些是各方案相对基线的变化，表中没有检验两列之间的差异。

## 多放一栏究竟多卖了多少

想在结算前加一页“有没有忘买的”。[Instacart 的产品文档][ins]里就有这样的页面，顾客从购物车前往结算时可以加购，也可以跳过。

假设随机分组后，每组有一万人点了去结算。旧版有八千人付款，平均每单 100 元。新版只有七千九百人付款，平均每单 101 元。加购栏能列出不少归因订单，结算入口的人均成交额却从 80 元降到了 79.79 元。少成交的一百单抵掉了加购收益。

如果这个页面只在新版本里存在，实验分母就得往前找，找到两组都有的“去结算”动作。只比较看过加购栏的人，旧版根本找不到对应的人。<Badge type="warning" text="判断" />

## 与精排的关系

同样是用户和商品，详情页还需要当前商品，购物车需要一组已选商品，门店页需要门店及在售范围。记录样本时最好留下当时的上下文。用最终订单反推结算前购物车，恰好会把模型要预测的那件商品放进输入。点位间怎样共享模型，见[多场景建模](../ranking/multi-scenario.md)。

## 小结

| 手头的问题 | 可以接着读 |
|---|---|
| 看了这个，接着推什么 | [替代与互补](./related-items.md)、[购物篮](./basket.md) |
| 先选店还是先选货 | [层级推荐](./store-item.md) |
| 买完以后隔多久再推 | [复购与补货](./repeat-purchase.md) |
| 主动给用户一个理由回来 | [营销推荐](./marketing.md)、[Push](./push.md) |

**自测**

1. “首页”“附近”“商品卡”三个词能否唯一确定一个推荐任务？
2. 在首页多加一个横滑栏，原来下方栏目的点击减少，怎样分辨原因？

::: details 参考答案
1. 还要知道用户主动选了附近频道，还是首页自动插入附近商品，以及推荐能否改变整栏的位置。
2. 按入组用户比较原栏目的可见人数、可见以后的点击和整页结果。单看可见后的点击率会受滚动深度变化影响。若要分清位置和内容，可以固定位置换内容，另做一组固定内容换位置。
:::

## 参考

论文：

- [eBay，Page-level Optimization of e-Commerce Item Recommendations][page]

文章：

- [Netflix，Learning a Personalized Homepage][a]
- [DoorDash，Homepage Recommendation with Exploitation and Exploration][aa]
- [京东，京东 LBS 推荐算法实践][jj]
- [Instacart，Checkout aisle page][ins]
- [Netflix，GenPage][genpage]

[page]: https://arxiv.org/pdf/2108.05891
[a]: https://netflixtechblog.com/learning-a-personalized-homepage-aa8ec670359a
[aa]: https://careersatdoordash.com/blog/homepage-recommendation-with-exploitation-and-exploration/
[jj]: https://segmentfault.com/a/1190000043632802
[ins]: https://docs.instacart.com/storefront/cart_and_checkout/checkout_aisle_page/
[genpage]: https://netflixtechblog.com/genpage-towards-end-to-end-generative-homepage-construction-at-netflix-77146fba8a08
