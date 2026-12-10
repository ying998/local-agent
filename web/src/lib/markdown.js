/**
 * 极简 Markdown：只支持围栏代码块、行内代码、粗体。
 * 原则：先做 HTML 转义再套标签，任何情况下都不会把模型输出当标签执行。
 */

const ESCAPES = { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' };

export function escapeHtml(input) {
  return String(input == null ? '' : input).replace(/[&<>"']/g, (ch) => ESCAPES[ch]);
}

/** 行内标记：转义 -> `code` -> **bold** */
export function renderInline(text) {
  return escapeHtml(text)
    .replace(/`([^`]+)`/g, '<code>$1</code>')
    .replace(/\*\*([^*]+)\*\*/g, '<strong>$1</strong>');
}

/**
 * 把整段文本切成「普通文本」和「代码块」两种片段，交给模板用 v-if 渲染。
 * 这样复制按钮可以是真正的 Vue 组件，而不是塞进 v-html 里点不到的标签。
 *
 * @returns {{ type: 'text', html: string } | { type: 'code', lang: string, code: string }[]}
 */
export function parseBlocks(text) {
  const raw = String(text == null ? '' : text);
  const parts = raw.split(/```/);
  const blocks = [];

  parts.forEach((segment, index) => {
    if (index % 2 === 1) {
      // 代码块：第一行可能是语言标记（js、bash…），没有就整段当代码
      const newline = segment.indexOf('\n');
      let lang = '';
      let code = segment;
      if (newline >= 0) {
        lang = segment.slice(0, newline).trim();
        code = segment.slice(newline + 1);
      }
      blocks.push({ type: 'code', lang, code: code.replace(/\n$/, '') });
      return;
    }
    if (segment) blocks.push({ type: 'text', html: renderInline(segment) });
  });

  return blocks;
}
