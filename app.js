// 学习计划 PWA —— 数据全部存在 localStorage，不上传任何服务器
const KEY = 'studyplan.v1';

const defaultState = {
  goals: ['', '', ''],
  tasks: [],
  checkins: {},   // { 'YYYY-MM-DD': '备注' }
  draft: '',      // 今天没打卡时输入的备注草稿
};

let state = load();

function load() {
  try {
    const raw = localStorage.getItem(KEY);
    if (!raw) return { ...defaultState };
    const data = JSON.parse(raw);
    return { ...defaultState, ...data, goals: (data.goals || []).concat(['', '', '']).slice(0, 3) };
  } catch (e) {
    return { ...defaultState };
  }
}

function save() {
  localStorage.setItem(KEY, JSON.stringify(state));
}

function pad(n) { return n < 10 ? '0' + n : '' + n; }

function isoDate(d) {
  return d.getFullYear() + '-' + pad(d.getMonth() + 1) + '-' + pad(d.getDate());
}

function todayISO() { return isoDate(new Date()); }

const WEEK = ['星期日', '星期一', '星期二', '星期三', '星期四', '星期五', '星期六'];

// ---------- 渲染 ----------

function renderDate() {
  const d = new Date();
  document.getElementById('today').textContent =
    d.getFullYear() + ' 年 ' + (d.getMonth() + 1) + ' 月 ' + d.getDate() + ' 日 · ' + WEEK[d.getDay()];
}

function streakCount() {
  const d = new Date();
  d.setHours(0, 0, 0, 0);
  const has = (dt) => state.checkins[isoDate(dt)] !== undefined;
  let count = 0;
  if (!has(d)) {
    d.setDate(d.getDate() - 1);
    if (!has(d)) return 0;
  }
  while (has(d)) {
    count++;
    d.setDate(d.getDate() - 1);
  }
  return count;
}

function renderStreak() {
  document.getElementById('streak-num').textContent = streakCount();

  const d = new Date();
  const ym = d.getFullYear() + '-' + pad(d.getMonth() + 1);
  const monthDays = Object.keys(state.checkins).filter((k) => k.startsWith(ym)).length;
  const elapsed = d.getDate();
  document.getElementById('month-count').textContent = monthDays;
  document.getElementById('month-rate').textContent =
    '本月完成率 ' + Math.round((monthDays / elapsed) * 100) + '%';
}

function renderCheckinButton() {
  const btn = document.getElementById('btn-checkin');
  const done = state.checkins[todayISO()] !== undefined;
  btn.textContent = done ? '今日已打卡 ✓（再点一次取消）' : '今日打卡';
  btn.classList.toggle('done', done);
  const noteEl = document.getElementById('note');
  if (done) noteEl.value = state.checkins[todayISO()] || '';
}

function renderGoals() {
  const box = document.getElementById('goals');
  box.innerHTML = '';
  state.goals.forEach((text, i) => {
    const row = document.createElement('div');
    row.className = 'goal-row';

    const idx = document.createElement('span');
    idx.className = 'goal-index';
    idx.textContent = i + 1;

    const input = document.createElement('input');
    input.type = 'text';
    input.maxLength = 60;
    input.placeholder = ['第一个目标', '第二个目标', '第三个目标'][i];
    input.value = text;
    input.addEventListener('input', () => {
      state.goals[i] = input.value;
      save();
    });

    row.appendChild(idx);
    row.appendChild(input);
    box.appendChild(row);
  });
}

function renderTasks() {
  const list = document.getElementById('task-list');
  const empty = document.getElementById('task-empty');
  list.innerHTML = '';

  if (state.tasks.length === 0) {
    empty.hidden = false;
    return;
  }
  empty.hidden = true;

  state.tasks.forEach((task) => {
    const li = document.createElement('li');
    li.className = 'task-item';

    const cb = document.createElement('input');
    cb.type = 'checkbox';
    cb.checked = !!task.done;
    cb.addEventListener('change', () => {
      task.done = cb.checked;
      save();
      renderTasks();
    });

    const title = document.createElement('span');
    title.className = 'task-title' + (task.done ? ' done' : '');
    title.textContent = task.title;

    const chip = document.createElement('span');
    chip.className = 'chip' + (task.priority === '高' ? ' high' : task.priority === '低' ? ' low' : '');
    chip.textContent = task.priority;

    const del = document.createElement('button');
    del.className = 'del';
    del.textContent = '×';
    del.title = '删除';
    del.addEventListener('click', () => {
      state.tasks = state.tasks.filter((t) => t.id !== task.id);
      save();
      renderTasks();
    });

    li.appendChild(cb);
    li.appendChild(title);
    li.appendChild(chip);
    li.appendChild(del);
    list.appendChild(li);
  });
}

function renderAll() {
  renderDate();
  renderStreak();
  renderCheckinButton();
  renderGoals();
  renderTasks();
}

// ---------- 交互 ----------

function addTask() {
  const input = document.getElementById('task-input');
  const title = input.value.trim();
  if (!title) return;
  state.tasks.push({
    id: Date.now() + '-' + Math.random().toString(36).slice(2, 7),
    title: title,
    priority: document.getElementById('task-priority').value,
    done: false,
    created: todayISO(),
  });
  input.value = '';
  save();
  renderTasks();
}

function toggleCheckin() {
  const today = todayISO();
  const note = document.getElementById('note').value.trim();
  if (state.checkins[today] !== undefined) {
    delete state.checkins[today];
  } else {
    state.checkins[today] = note;
  }
  save();
  renderCheckinButton();
  renderStreak();
}

function exportData() {
  const blob = new Blob([JSON.stringify(state, null, 2)], { type: 'application/json' });
  const a = document.createElement('a');
  a.href = URL.createObjectURL(blob);
  a.download = 'study-plan-' + todayISO() + '.json';
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 2000);
}

function importData(file) {
  const reader = new FileReader();
  reader.onload = () => {
    try {
      const data = JSON.parse(reader.result);
      if (!data || typeof data !== 'object') throw new Error('格式不对');
      state = { ...defaultState, ...data, goals: (data.goals || []).concat(['', '', '']).slice(0, 3) };
      save();
      renderAll();
      alert('导入成功');
    } catch (e) {
      alert('导入失败：不是有效的备份文件');
    }
  };
  reader.readAsText(file);
}

function resetAll() {
  if (!confirm('清空后无法恢复（建议先导出备份），确定继续？')) return;
  state = { ...defaultState };
  save();
  document.getElementById('note').value = '';
  renderAll();
}

// ---------- 绑定 ----------

document.getElementById('btn-checkin').addEventListener('click', toggleCheckin);
document.getElementById('btn-add').addEventListener('click', addTask);
document.getElementById('task-input').addEventListener('keydown', (e) => {
  if (e.key === 'Enter') addTask();
});

document.getElementById('note').addEventListener('input', (e) => {
  const today = todayISO();
  if (state.checkins[today] !== undefined) {
    state.checkins[today] = e.target.value;
    save();
  }
});

const sheet = document.getElementById('sheet');
document.getElementById('btn-menu').addEventListener('click', () => { sheet.hidden = false; });
document.getElementById('btn-close').addEventListener('click', () => { sheet.hidden = true; });
sheet.addEventListener('click', (e) => { if (e.target === sheet) sheet.hidden = true; });

document.getElementById('btn-export').addEventListener('click', exportData);
document.getElementById('btn-import').addEventListener('click', () => {
  document.getElementById('file-import').click();
});
document.getElementById('file-import').addEventListener('change', (e) => {
  if (e.target.files && e.target.files[0]) importData(e.target.files[0]);
});
document.getElementById('btn-reset').addEventListener('click', resetAll);

renderAll();

// 离线缓存（装到桌面后断网也能开）
if ('serviceWorker' in navigator) {
  window.addEventListener('load', () => {
    navigator.serviceWorker.register('sw.js').catch(() => {});
  });
}
