import { computed, ref } from 'vue';
import { streamChat } from '../lib/api.js';
import { useConversations } from './useConversations.js';

const { activeConvo, createConvo, appendMessage } = useConversations();

const streaming = ref(false);
const streamText = ref(''); // 流式过程中先放这里，结束才写进会话，避免每个字都落盘
let controller = null;

const canSend = computed(() => !streaming.value);

async function send(text) {
  const content = String(text == null ? '' : text).trim();
  if (!content || streaming.value) return;

  const convo = activeConvo.value || createConvo();
  appendMessage(convo, 'user', content);

  streaming.value = true;
  streamText.value = '';
  controller = new AbortController();

  try {
    await streamChat({ messages: convo.messages }, controller.signal, (delta) => {
      streamText.value += delta;
    });
  } catch (err) {
    if (err.name === 'AbortError') {
      streamText.value += '\n\n_（已停止）_';
    } else {
      streamText.value += '\n\n**出错了：** ' + err.message;
    }
  } finally {
    // 有内容才落库；被停止时也保留已经生成的部分
    if (streamText.value) appendMessage(convo, 'assistant', streamText.value);
    streaming.value = false;
    streamText.value = '';
    controller = null;
  }
}

function stop() {
  if (controller) controller.abort();
}

export function useChat() {
  return { streaming, streamText, canSend, send, stop };
}
