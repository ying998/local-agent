/** 后端只有两个接口，集中放在这里，组件里不出现魔法字符串 */

export async function fetchHealth() {
  const res = await fetch('/api/health');
  if (!res.ok) throw new Error('HTTP ' + res.status);
  return res.json();
}

/**
 * 流式对话。每收到一段文字就回调一次 onDelta(text)。
 * @param {{messages: Array<{role: string, content: string}>}} payload
 * @param {AbortSignal} signal
 * @param {(delta: string) => void} onDelta
 */
export async function streamChat(payload, signal, onDelta) {
  const res = await fetch('/api/chat', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(payload),
    signal,
  });

  if (!res.ok) {
    const data = await res.json().catch(() => ({ error: 'HTTP ' + res.status }));
    throw new Error(data.error || 'HTTP ' + res.status);
  }

  const reader = res.body.getReader();
  const decoder = new TextDecoder();
  let buffer = '';

  for (;;) {
    const step = await reader.read();
    if (step.done) break;

    // stream: true 让 TextDecoder 自己处理「半个汉字被切在两次 read 之间」
    buffer += decoder.decode(step.value, { stream: true });

    // SSE 事件之间用空行分隔
    const events = buffer.split('\n\n');
    buffer = events.pop(); // 最后一段可能是半包，留到下一轮

    for (const event of events) {
      for (const line of event.split('\n')) {
        if (!line.startsWith('data:')) continue;

        const data = line.slice(5).trim();
        if (data === '[DONE]') continue;

        try {
          const json = JSON.parse(data);
          if (json.error) throw new Error(json.error);
          const delta = json.choices?.[0]?.delta?.content;
          if (delta) onDelta(delta);
        } catch (err) {
          // 半包 JSON 直接跳过；真正的上游 error 才往上抛
          if (err instanceof SyntaxError) continue;
          throw err;
        }
      }
    }
  }
}
