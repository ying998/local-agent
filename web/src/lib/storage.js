/** localStorage 存档：键名沿用旧版，老用户的历史不会丢 */
export const STORAGE_KEY = 'local-agent.convos.v1';
export const MAX_CONVOS = 200;

export function newId() {
  return Date.now().toString(36) + Math.random().toString(36).slice(2, 8);
}

export function loadConvos() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return { convos: [], activeId: null };

    const data = JSON.parse(raw);
    if (!data || !Array.isArray(data.convos)) return { convos: [], activeId: null };

    return {
      // 存档可能是旧版本或被手改过，逐条校验形状
      convos: data.convos.filter(
        (c) => c && typeof c.id === 'string' && Array.isArray(c.messages)
      ),
      activeId: typeof data.activeId === 'string' ? data.activeId : null,
    };
  } catch (err) {
    console.warn('读取历史失败，已忽略：', err);
    return { convos: [], activeId: null };
  }
}

/** 抛错说明配额满了，由调用方提示 */
export function saveConvos(convos, activeId) {
  localStorage.setItem(STORAGE_KEY, JSON.stringify({ convos, activeId }));
}
