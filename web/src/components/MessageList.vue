<script setup>
import { nextTick, ref, watch } from 'vue';
import MessageBubble from './MessageBubble.vue';

const props = defineProps({
  messages: { type: Array, default: () => [] },
  streaming: { type: Boolean, default: false },
  streamText: { type: String, default: '' },
});

const listEl = ref(null);

// 新消息、以及流式输出的每个字，都滚到底
watch(
  () => [props.messages.length, props.streamText],
  async () => {
    await nextTick();
    if (listEl.value) listEl.value.scrollTop = listEl.value.scrollHeight;
  }
);
</script>

<template>
  <div ref="listEl" class="list">
    <MessageBubble
      v-for="(message, index) in messages"
      :key="index"
      :role="message.role"
      :content="message.content"
    />

    <MessageBubble
      v-if="streaming"
      role="assistant"
      :content="streamText || '…'"
    />
  </div>
</template>
