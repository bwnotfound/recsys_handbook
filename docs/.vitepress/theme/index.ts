import { defineComponent, h } from 'vue'
import { useData, type Theme } from 'vitepress'
import DefaultTheme from 'vitepress/theme'
import Timeline from './components/Timeline.vue'
import TimelineMatrix from './components/TimelineMatrix.vue'
import BookOutline from './components/BookOutline.vue'
import ChapterMeta from './components/ChapterMeta.vue'
import ImageZoom from './components/ImageZoom.vue'
import Mermaid from './components/Mermaid.vue'
import SourceIndex from './components/SourceIndex.vue'
import CompanyIndex from './components/CompanyIndex.vue'
import CardIndex from './components/CardIndex.vue'
import CardMeta from './components/CardMeta.vue'
import CardFooter from './components/CardFooter.vue'
import CardPanel from './components/CardPanel.vue'
import './custom.css'

/** 卡片页面在正文前后各多一块：页眉信息和关系区。其余页面不显示。 */
const Layout = defineComponent({
  setup() {
    const { frontmatter } = useData()
    return () =>
      h(DefaultTheme.Layout, null, {
        'doc-before': () => (frontmatter.value.card ? h(CardMeta) : h(ChapterMeta)),
        'doc-after': () => (frontmatter.value.card ? h(CardFooter) : null),
        'layout-bottom': () => [h(ImageZoom), h(CardPanel)],
      })
  },
})

export default {
  extends: DefaultTheme,
  Layout,
  enhanceApp({ app }) {
    app.component('Timeline', Timeline)
    app.component('TimelineMatrix', TimelineMatrix)
    app.component('BookOutline', BookOutline)
    app.component('Mermaid', Mermaid)
    app.component('SourceIndex', SourceIndex)
    app.component('CompanyIndex', CompanyIndex)
    app.component('CardIndex', CardIndex)
  },
} satisfies Theme
