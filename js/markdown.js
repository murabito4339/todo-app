/* markdown.js : goals.md の取得・更新チェック・パース */

async function fetchExternalMd() {
  try {
    const res = await fetch('./goals.md', { cache: 'no-store' });
    if (!res.ok) throw new Error('goals.md not found');
    currentMdText = await res.text();
    pendingRemoteMdText = '';
    localStorage.setItem(MD_CACHE_KEY, currentMdText);
    render();
  } catch (err) {
    document.getElementById('task-sections').innerHTML =
      `<p style="color:#FF4B4B;font-weight:bold;">goals.mdの読み込みに失敗しました。Live ServerまたはGitHub Pagesから開いてください。</p>`;
  }
}

async function checkExternalMdUpdate(autoApplyIfNotCustom = true) {
  try {
    const res = await fetch('./goals.md', { cache: 'no-store' });
    if (!res.ok) return;
    const remoteText = await res.text();
    if (remoteText === currentMdText) {
      pendingRemoteMdText = '';
      renderMdUpdateBanner();
      return;
    }
    if (autoApplyIfNotCustom && !state.isCustomMd) {
      currentMdText = remoteText;
      pendingRemoteMdText = '';
      localStorage.setItem(MD_CACHE_KEY, currentMdText);
      render();
    } else {
      pendingRemoteMdText = remoteText;
      renderMdUpdateBanner();
    }
  } catch (e) {}
}

function applyPendingRemoteMd() {
  if (!pendingRemoteMdText) return;
  currentMdText = pendingRemoteMdText;
  pendingRemoteMdText = '';
  state.isCustomMd = false;
  localStorage.setItem(MD_CACHE_KEY, currentMdText);
  saveState();
  render();
}

function dismissPendingRemoteMd() {
  pendingRemoteMdText = '';
  renderMdUpdateBanner();
}

function parseGoalsMd(mdText) {
  const lines = mdText.split('\n');
  let bannerText = '';
  let currentCategory = 'その他';
  let lastParentPriority = 0;
  let lastParentBody = '';
  let lastTask = null;
  let lastParent = null;      // 子タスクをぶら下げる親
  const parsedTasks = [];

  lines.forEach((rawLine) => {
    const trimmed = rawLine.trim();
    if (!trimmed) return;

    if (trimmed.startsWith('**') && trimmed.endsWith('**')) {
      bannerText = trimmed.replace(/\*\*/g, '');
      return;
    }
    if (trimmed.startsWith('## ')) {
      currentCategory = trimmed.slice(3).trim();
      lastTask = null;
      lastParent = null;
      return;
    }

    // チェックボックスのない字下げ行（`  - 説明`）は、直前のタスクの説明として扱う
    const detailMatch = rawLine.match(/^\s{2,}[-*]\s+(?!\[[ xX]\]\s)(.+)$/);
    if (detailMatch && lastTask) {
      const text = detailMatch[1].trim();
      // 「目標: 300ページ」は全体の目標（説明には出さない）
      const goalMatch = text.match(/^目標\s*[:：]\s*(\d+)\s*(.*)$/);
      if (goalMatch) {
        lastTask.goal = { amount: parseInt(goalMatch[1], 10), unit: goalMatch[2].trim() };
        return;
      }
      lastTask.detail = lastTask.detail ? `${lastTask.detail} / ${text}` : text;
      return;
    }

    const taskMatch = rawLine.match(/^(\s*)-\s\[( |x|X)\]\s(.*)$/);
    if (taskMatch) {
      const isSubtask = taskMatch[1].length >= 2;
      const mdChecked = taskMatch[2].toLowerCase() === 'x';
      let body = taskMatch[3].trim();
      let priority = isSubtask ? lastParentPriority : 0;

      const tagMatch = body.match(/^(.*?)\s*\[p([0-4])\]$/i);
      if (tagMatch) {
        priority = parseInt(tagMatch[2], 10);
        body = tagMatch[1].trim();
      } else {
        const pMatch = body.match(/^(.*?)([。．\)\）\s])([0-4])$/);
        if (pMatch) {
          priority = parseInt(pMatch[3], 10);
          const sep = pMatch[2].trim();
          body = (pMatch[1] + sep).trim();
        }
      }

      // 旧「隔日」（1）は「週1」（2）にまとめた
      if (priority === 1) priority = 2;

      if (!isSubtask) {
        lastParentPriority = priority;
        lastParentBody = body;
      }

      const legacyId = `${currentCategory}::${body}`;
      const id = (isSubtask && lastParentBody)
        ? `${currentCategory}::${lastParentBody}::${body}`
        : legacyId;
      if (id !== legacyId && !state.tasks[id] && state.tasks[legacyId]) {
        state.tasks[id] = { ...state.tasks[legacyId] };
      }

      lastTask = {
        id,
        category: currentCategory,
        text: body,
        detail: '',
        priority,
        isSubtask,
        mdChecked,
        children: [],
        isGroup: false
      };
      if (!isSubtask) lastParent = lastTask;
      else if (lastParent) lastParent.children.push(lastTask);
      parsedTasks.push(lastTask);
    }
  });

  // 子タスクを持つタスクは「まとめ」として扱う（自分ではチェックせず、子タスクが全部終わると完了）
  parsedTasks.forEach(t => { t.isGroup = t.children.length > 0; });

  return { bannerText, tasks: parsedTasks };
}
