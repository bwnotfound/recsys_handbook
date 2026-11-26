<script setup lang="ts">
/**
 * 全局时间线：年份 × 模块 的矩阵。
 * 数据来自各章节 front matter 的 milestones，章节写完后自动出现在这里。
 */
import { computed, ref } from 'vue'
import { withBase } from 'vitepress'
import { data } from '../milestones.data'

const keyOnly = ref(false)

const rows = computed(() => (keyOnly.value ? data.filter((m) => m.key) : data))

const modules = computed(() => {
  const seen: string[] = []
  for (const m of data) if (!seen.includes(m.module)) seen.push(m.module)
  return seen
})

const years = computed(() => [...new Set(rows.value.map((m) => m.year))].sort((a, b) => a - b))

function cell(year: number, module: string) {
  return rows.value.filter((m) => m.year === year && m.module === module)
}

const chapterCount = computed(() => new Set(data.map((m) => m.url)).size)
</script>

<template>
  <div class="tm">
    <div class="tm-bar">
      <span>已收录 {{ chapterCount }} 章、{{ data.length }} 个节点</span>
      <label class="tm-toggle"><input v-model="keyOnly" type="checkbox" /> 只看里程碑</label>
    </div>
    <div v-if="!data.length" class="tm-empty">还没有章节提供时间线数据。</div>
    <div v-else class="tm-scroll">
      <table>
        <thead>
          <tr>
            <th class="tm-year">年份</th>
            <th v-for="mod in modules" :key="mod">{{ mod }}</th>
          </tr>
        </thead>
        <tbody>
          <tr v-for="y in years" :key="y">
            <td class="tm-year">{{ y }}</td>
            <td v-for="mod in modules" :key="mod">
              <div v-for="m in cell(y, mod)" :key="m.name" class="tm-item">
                <a :href="withBase(m.url)" :class="{ 'is-key': m.key }" :title="m.summary">{{ m.name }}</a>
                <span v-if="m.org" class="tm-org">{{ m.org }}</span>
              </div>
            </td>
          </tr>
        </tbody>
      </table>
    </div>
  </div>
</template>

<style scoped>
.tm-bar {
  display: flex;
  justify-content: space-between;
  align-items: center;
  margin: 16px 0 8px;
  font-size: 13px;
  color: var(--vp-c-text-2);
}
.tm-toggle {
  display: flex;
  align-items: center;
  gap: 6px;
  cursor: pointer;
}
.tm-empty {
  padding: 24px;
  border: 1px dashed var(--vp-c-divider);
  border-radius: 8px;
  color: var(--vp-c-text-2);
  text-align: center;
}
.tm-scroll {
  overflow-x: auto;
}
.tm-scroll table {
  display: table;
  width: 100%;
  margin: 0;
}
.tm-scroll th {
  white-space: nowrap;
  text-align: left;
}
.tm-scroll td {
  vertical-align: top;
}
.tm-year {
  width: 64px;
  font-weight: 600;
  font-variant-numeric: tabular-nums;
  white-space: nowrap;
}
.tm-item {
  line-height: 1.9;
}
.tm-item a {
  font-weight: 500;
  color: var(--vp-c-text-1);
  text-decoration: none;
}
.tm-item a.is-key {
  font-weight: 700;
  color: var(--vp-c-brand-1);
}
.tm-item a:hover {
  text-decoration: underline;
}
.tm-org {
  margin-left: 8px;
  font-size: 12px;
  color: var(--vp-c-text-3);
}
</style>
