<script setup>
import { ref } from 'vue';

const props = defineProps({
  streaming: { type: Boolean, default: false },
});

const emit = defineEmits(['send', 'stop']);

const text = ref('');
const inputEl = ref(null);

function submit() {
  if (props.streaming) return;
  const value = text.value.trim();
  if (!value) return;
  emit('send', value);
  text.value = '';
  resize();
}

function onKeydown(event) {
  if (event.key === 'Enter' && !event.shiftKey) {
    event.preventDefault();
    submit();
  }
}

// 输入框跟着内容长高，到 200px 封顶
function resize() {
  const el = inputEl.value;
  if (!el) return;
  el.style.height = 'auto';
  el.style.height = Math.min(el.scrollHeight, 200) + 'px';
}

function focus() {
  inputEl.value?.focus();
}

defineExpose({ focus });
</script>

<template>
  <footer class="composer">
    <textarea
      ref="inputEl"
      v-model="text"
      placeholder="说点什么…"
      @input="resize"
      @keydown="onKeydown"
    ></textarea>

    <button v-if="streaming" class="stop" @click="emit('stop')">停止</button>
    <button v-else @click="submit">发送</button>
  </footer>
</template>
