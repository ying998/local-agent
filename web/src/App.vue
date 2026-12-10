<script setup>
import { onMounted, ref } from 'vue';
import ConversationList from './components/ConversationList.vue';
import MessageList from './components/MessageList.vue';
import ChatInput from './components/ChatInput.vue';
import { useConversations } from './composables/useConversations.js';
import { useChat } from './composables/useChat.js';
import { fetchHealth } from './lib/api.js';

const { messages, activeId, storageFull, openConvo, createConvo, deleteConvo, bootstrap } =
  useConversations();
const { streaming, streamText, send, stop } = useChat();

const model = ref('');
const hasKey = ref(false);
const healthError = ref('');
const inputRef = ref(null);

onMounted(async () => {
  bootstrap();

  try {
    const data = await fetchHealth();
    model.value = data.model || '';
    hasKey.value = Boolean(data.hasKey);
  } catch (err) {
    healthError.value = '后端未连接';
  }
});

function onNewChat() {
  if (streaming.value) stop();
  createConvo();
  inputRef.value?.focus();
}

function onSelect(id) {
  if (id === activeId.value) return;
  if (streaming.value) stop(); // 切换会话时中断正在生成的回复
  openConvo(id);
}

function onSend(text) {
  send(text);
}
</script>

<template>
  <ConversationList
    @new-chat="onNewChat"
    @select="onSelect"
    @remove="deleteConvo"
  />

  <main class="main">
    <header>
      本地智能体
      <small class="meta">
        <template v-if="healthError">{{ healthError }}</template>
        <template v-else>
          {{ hasKey ? '●' : '○ 未配置 Key ·' }} {{ model || '连接中…' }}
        </template>
      </small>
      <small v-if="storageFull" class="warn">⚠ 本地存档已满，新对话可能不会被保存</small>
    </header>

    <MessageList
      :messages="messages"
      :streaming="streaming"
      :stream-text="streamText"
    />

    <div class="hint">Enter 发送，Shift+Enter 换行 · 对话自动保存在本机浏览器</div>

    <ChatInput
      ref="inputRef"
      :streaming="streaming"
      @send="onSend"
      @stop="stop"
    />
  </main>
</template>
