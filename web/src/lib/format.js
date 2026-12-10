/** 用第一条用户消息当会话标题 */
export function deriveTitle(messages) {
  for (const message of messages) {
    if (message.role === 'user') {
      const text = String(message.content || '').replace(/\s+/g, ' ').trim();
      if (!text) continue;
      return text.length > 24 ? text.slice(0, 24) + '…' : text;
    }
  }
  return '新会话';
}

const pad = (n) => (n < 10 ? '0' + n : String(n));

/** 今天只显示时分，更早显示「月/日 时:分」 */
export function fmtTime(timestamp) {
  const date = new Date(timestamp || Date.now());
  const now = new Date();
  const sameDay = date.toDateString() === now.toDateString();
  const hm = pad(date.getHours()) + ':' + pad(date.getMinutes());
  if (sameDay) return hm;
  return date.getMonth() + 1 + '/' + date.getDate() + ' ' + hm;
}
