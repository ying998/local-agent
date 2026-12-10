<script setup>
import { useConversations } from '../composables/useConversations.js';
import { fmtTime } from '../lib/format.js';

const emit = defineEmits(['new-chat', 'select', 'remove']);

const { sortedConvos, activeId } = useConversations();
</script>

<template>
  <aside class="side">
    <div class="side-head">
      会话
      <button class="ghost" @click="emit('new-chat')">＋ 新会话</button>
    </div>

    <div class="convo-list">
      <div v-if="!sortedConvos.length" class="empty-tip">
        还没有历史会话。发一条消息就会自动记录。
      </div>

      <div
        v-for="convo in sortedConvos"
        :key="convo.id"
        class="convo"
        :class="{ active: convo.id === activeId }"
        @click="emit('select', convo.id)"
      >
        <span class="title">{{ convo.title || '新会话' }}</span>
        <span class="time">
          {{ fmtTime(convo.updatedAt || convo.createdAt) }} ·
          {{ convo.messages.length ? convo.messages.length + ' 条' : '空' }}
        </span>
        <button
          class="del"
          title="删除这条会话"
          @click.stop="emit('remove', convo.id)"
        >
          ×
        </button>
      </div>
    </div>
  </aside>
</template>
