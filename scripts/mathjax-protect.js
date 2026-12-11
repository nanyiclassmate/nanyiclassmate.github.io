'use strict';

/**
 * Protect LaTeX formulas ($...$ and $$...$$) from being mangled by hexo-renderer-marked
 * (e.g. underscores converted to <em>, double backslashes collapsed to single backslash)
 * on posts/pages that declare `mathjax: true` in front-matter.
 */
const mathStore = new Map();

function escapeHtmlForMath(str) {
  return str
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;');
}

hexo.extend.filter.register('before_post_render', function (data) {
  if (!data || !data.mathjax || !data.content) return data;

  const items = [];
  const key = String(data._id || data.source || Math.random());
  data.__mathProtectKey = key;

  // Temporarily shield fenced code blocks and inline code spans first
  const codeItems = [];
  let content = data.content.replace(/```[\s\S]*?```|`[^`\n]+`/g, (match) => {
    const idx = codeItems.push(match) - 1;
    return `HEXOCODEPROTECT${idx}END`;
  });

  // Protect display math $$...$$
  content = content.replace(/\$\$([\s\S]+?)\$\$/g, (match, tex) => {
    const idx = items.push({ display: true, tex }) - 1;
    return `HEXOMATHBLOCK${idx}END`;
  });

  // Protect inline math $...$ (non-empty, single line, not starting/ending with unescaped $)
  content = content.replace(/\$([^\n$]+?)\$/g, (match, tex) => {
    const idx = items.push({ display: false, tex }) - 1;
    return `HEXOMATHINLINE${idx}END`;
  });

  // Restore code blocks/spans before marked runs
  content = content.replace(/HEXOCODEPROTECT(\d+)END/g, (_, i) => codeItems[Number(i)]);

  mathStore.set(key, items);
  data.content = content;
  return data;
}, 5);

hexo.extend.filter.register('after_post_render', function (data) {
  if (!data || !data.__mathProtectKey) return data;
  const items = mathStore.get(data.__mathProtectKey);
  mathStore.delete(data.__mathProtectKey);
  delete data.__mathProtectKey;
  if (!items || !items.length || !data.content) return data;

  data.content = data.content
    .replace(/HEXOMATHBLOCK(\d+)END/g, (_, i) => {
      const item = items[Number(i)];
      return item ? `$$${escapeHtmlForMath(item.tex)}$$` : _;
    })
    .replace(/HEXOMATHINLINE(\d+)END/g, (_, i) => {
      const item = items[Number(i)];
      return item ? `$${escapeHtmlForMath(item.tex)}$` : _;
    });

  return data;
}, 5);
