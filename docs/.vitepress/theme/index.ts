import { h } from 'vue'
import type { Theme } from 'vitepress'
import DefaultTheme from 'vitepress/theme'
import Timeline from './components/Timeline.vue'
import TimelineMatrix from './components/TimelineMatrix.vue'
import BookOutline from './components/BookOutline.vue'
import ChapterMeta from './components/ChapterMeta.vue'
import ImageZoom from './components/ImageZoom.vue'
import Mermaid from './components/Mermaid.vue'
import SourceIndex from './components/SourceIndex.vue'
import CompanyIndex from './components/CompanyIndex.vue'
import './custom.css'

export default {
  extends: DefaultTheme,
  Layout: () =>
    h(DefaultTheme.Layout, null, {
      'doc-before': () => h(ChapterMeta),
      'layout-bottom': () => h(ImageZoom),
    }),
  enhanceApp({ app }) {
    app.component('Timeline', Timeline)
    app.component('TimelineMatrix', TimelineMatrix)
    app.component('BookOutline', BookOutline)
    app.component('Mermaid', Mermaid)
    app.component('SourceIndex', SourceIndex)
    app.component('CompanyIndex', CompanyIndex)
  },
} satisfies Theme
