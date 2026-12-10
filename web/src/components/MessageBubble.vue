<script setup>
import { computed, ref } from 'vue';
import { parseBlocks } from '../lib/markdown.js';

const props = defineProps({
  role: { type: String, required: true },
  content: { type: String, default: '' },
});

// 只有文本片段用 v-html（内部已转义），代码块走模板，复制按钮才是真的
const blocks = computed(() => parseBlocks(props.content));

const copiedIndex = ref(-1);

/** 老浏览器 / 非 HTTPS 下没有 navigator.clipboard，退回到选中 + execCommand */
function fallbackCopy(code) {
  const area = document.createElement('textarea');
  area.value = code;
  area.style.position = 'fixed';
  area.style.opacity = '0';
  document.body.appendChild(area);
  area.select();
  try {
    document.execCommand && document.execCommand('copy');
  } finally {
    document.body.removeChild(area);
  }
}

async function copy(code, index) {
  try {
    if (navigator.clipboard && navigator.clipboard.writeText) {
      await navigator.clipboard.writeText(code);
    } else {
      fallbackCopy(code);
    }
    copiedIndex.value = index;
    setTimeout(() => {
      if (copiedIndex.value === index) copiedIndex.value = -1;
    }, 1200);
  } catch (err) {
    console.warn('复制失败：', err);
  }
}
</script>

<template>
  <div class="msg" :class="role">
    <template v-for="(block, index) in blocks" :key="index">
      <pre v-if="block.type === 'code'">
        <button class="copy" @click="copy(block.code, index)">
          {{ copiedIndex === index ? '已复制' : '复制' }}
        </button>
        <code>{{ block.code }}</code>
      </pre>
      <div v-else class="text" v-html="block.html"></div>
    </template>
  </div>
</template>
