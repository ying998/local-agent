import { computed, ref, watch } from 'vue';
import { deriveTitle } from '../lib/format.js';
import { loadConvos, saveConvos, newId, MAX_CONVOS } from '../lib/storage.js';

/**
 * 会话状态 + 本地存档，整体是一份全局单例。
 * 页面只有一份数据，所以不需要 Pinia，一个模块级 ref 就够了。
 */
const initial = loadConvos();

const convos = ref(initial.convos);
const activeId = ref(initial.activeId);
const storageFull = ref(false);

/** 按更新时间倒序，给侧栏用 */
const sortedConvos = computed(() =>
  convos.value
    .slice()
    .sort((a, b) => (b.updatedAt || 0) - (a.updatedAt || 0))
);

const activeConvo = computed(
  () => convos.value.find((c) => c.id === activeId.value) || null
);

const messages = computed(() => activeConvo.value?.messages ?? []);

/** 任一字段变化就落盘 */
watch(
  [convos, activeId],
  () => {
    try {
      saveConvos(convos.value, activeId.value);
      storageFull.value = false;
    } catch (err) {
      console.warn('保存历史失败：', err);
      storageFull.value = true; // 配额满了（约 5MB），提示但不打断对话
    }
  },
  { deep: true }
);

function createConvo() {
  const convo = {
    id: newId(),
    title: '新会话',
    createdAt: Date.now(),
    updatedAt: Date.now(),
    messages: [],
  };

  convos.value.unshift(convo);

  // 超出上限就丢掉最久没动的
  if (convos.value.length > MAX_CONVOS) {
    convos.value = sortedConvos.value.slice(0, MAX_CONVOS);
  }

  activeId.value = convo.id;
  return convo;
}

function openConvo(id) {
  if (!convos.value.some((c) => c.id === id)) return;
  activeId.value = id;
}

function deleteConvo(id) {
  const target = convos.value.find((c) => c.id === id);
  if (!target) return;

  const label = target.title || '这条会话';
  if (!window.confirm('删除「' + label + '」？删除后无法恢复。')) return;

  convos.value = convos.value.filter((c) => c.id !== id);

  // 删的是当前会话：切到最近一条，没有就新建
  if (activeId.value === id) {
    const next = sortedConvos.value[0];
    if (next) activeId.value = next.id;
    else createConvo();
  }
}

function appendMessage(convo, role, content) {
  convo.messages.push({ role, content });
  convo.updatedAt = Date.now();
  if (!convo.title || convo.title === '新会话') {
    convo.title = deriveTitle(convo.messages);
  }
}

/** 首次进入：没有记录当前会话时，打开最近一条；一条都没有就建个新的 */
function bootstrap() {
  if (!convos.value.length) {
    createConvo();
    return;
  }
  if (!activeConvo.value) {
    activeId.value = sortedConvos.value[0].id;
  }
}

export function useConversations() {
  return {
    convos,
    sortedConvos,
    activeId,
    activeConvo,
    messages,
    storageFull,
    createConvo,
    openConvo,
    deleteConvo,
    appendMessage,
    bootstrap,
  };
}
