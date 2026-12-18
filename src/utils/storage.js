const STORAGE_KEY_TRANSACTIONS = 'zenith_transactions';
const STORAGE_KEY_TASKS = 'zenith_tasks';
const STORAGE_KEY_STREAK = 'zenith_streak';
const STORAGE_KEY_STUDY_LOG = 'zenith_study_log';
const STORAGE_KEY_VOCAB_LIST = 'zenith_vocab_list';
const STORAGE_KEY_BUDGET_PLAN = 'zenith_saved_budget_plan';
const STORAGE_KEY_DEBTS = 'zenith_debts';
const STORAGE_KEY_DATA_VERSION = 'zenith_data_version';
const CURRENT_DATA_VERSION = 'v3_super_app';

export const INITIAL_TRANSACTIONS = [];

export const INITIAL_TASKS = [];

export const INITIAL_DEBTS = [];

export const INITIAL_STREAK = {
  currentStreak: 0,
  bestStreak: 0,
  kanjiVocabCount: 0,
  studyMinutesToday: 0,
  dailyGoalMinutes: 90
};

export const INITIAL_STUDY_LOG = [];

export const INITIAL_VOCAB_LIST = [];

// Tự động xoá cache dữ liệu mẫu cũ trên trình duyệt để bắt đầu sạch sẽ
try {
  const currentVer = localStorage.getItem(STORAGE_KEY_DATA_VERSION);
  if (currentVer !== CURRENT_DATA_VERSION) {
    localStorage.removeItem(STORAGE_KEY_TRANSACTIONS);
    localStorage.removeItem(STORAGE_KEY_TASKS);
    localStorage.removeItem(STORAGE_KEY_STREAK);
    localStorage.removeItem(STORAGE_KEY_STUDY_LOG);
    localStorage.removeItem(STORAGE_KEY_VOCAB_LIST);
    localStorage.setItem(STORAGE_KEY_DATA_VERSION, CURRENT_DATA_VERSION);
  }
} catch {
  // ignore in non-browser or restricted environments
}

export const loadTransactions = () => {
  try {
    const raw = localStorage.getItem(STORAGE_KEY_TRANSACTIONS);
    const list = raw ? JSON.parse(raw) : INITIAL_TRANSACTIONS;
    // Tự động dọn các giao dịch nợ tự sinh từ phiên bản cũ để không làm lệch sổ tháng
    return Array.isArray(list)
      ? list.filter(t => !t?.id || (!String(t.id).startsWith('tx_debt_') && !String(t.id).startsWith('tx_pay_')))
      : INITIAL_TRANSACTIONS;
  } catch (e) {
    return INITIAL_TRANSACTIONS;
  }
};

export const computeDebtAdjustments = (debts = []) => {
  let walletDelta = 0;
  let savingsDelta = 0;
  let lendingFromSavings = 0;
  let lendingFromWallet = 0;

  (debts || []).forEach(d => {
    const total = Number(d.amount) || 0;
    const paid = Number(d.paidAmount) || 0;
    const remaining = d.status === 'settled' ? 0 : Math.max(0, total - paid);
    const src = d.fundSource || 'none';

    if (remaining > 0) {
      if (d.type === 'lend') {
        if (src === 'savings') {
          savingsDelta -= remaining;
          lendingFromSavings += remaining;
        } else if (src === 'wallet') {
          walletDelta -= remaining;
          lendingFromWallet += remaining;
        }
      } else if (d.type === 'borrow') {
        if (src === 'savings') savingsDelta += remaining;
        else if (src === 'wallet') walletDelta += remaining;
      }
    }

    (d.payments || []).forEach(p => {
      const pAmt = Number(p.amount) || 0;
      const target = p.targetFund || src;
      if (pAmt <= 0 || target === src) return;

      if (d.type === 'lend') {
        if (src === 'savings') savingsDelta -= pAmt;
        else if (src === 'wallet') walletDelta -= pAmt;

        if (target === 'savings') savingsDelta += pAmt;
        else if (target === 'wallet') walletDelta += pAmt;
      } else if (d.type === 'borrow') {
        if (src === 'savings') savingsDelta += pAmt;
        else if (src === 'wallet') walletDelta += pAmt;

        if (target === 'savings') savingsDelta -= pAmt;
        else if (target === 'wallet') walletDelta -= pAmt;
      }
    });
  });

  return { walletDelta, savingsDelta, lendingFromSavings, lendingFromWallet };
};

export const saveTransactions = (data) => {
  try {
    localStorage.setItem(STORAGE_KEY_TRANSACTIONS, JSON.stringify(data));
  } catch (e) {
    console.error('Failed to save transactions:', e);
  }
};

export const loadTasks = () => {
  try {
    const raw = localStorage.getItem(STORAGE_KEY_TASKS);
    return raw ? JSON.parse(raw) : INITIAL_TASKS;
  } catch (e) {
    return INITIAL_TASKS;
  }
};

export const saveTasks = (data) => {
  try {
    localStorage.setItem(STORAGE_KEY_TASKS, JSON.stringify(data));
  } catch (e) {
    console.error('Failed to save tasks:', e);
  }
};

export const loadStreak = () => {
  try {
    const raw = localStorage.getItem(STORAGE_KEY_STREAK);
    return raw ? JSON.parse(raw) : INITIAL_STREAK;
  } catch (e) {
    return INITIAL_STREAK;
  }
};

export const saveStreak = (data) => {
  try {
    localStorage.setItem(STORAGE_KEY_STREAK, JSON.stringify(data));
  } catch (e) {
    console.error('Failed to save streak:', e);
  }
};

export const loadStudyLog = () => {
  try {
    const raw = localStorage.getItem(STORAGE_KEY_STUDY_LOG);
    return raw ? JSON.parse(raw) : INITIAL_STUDY_LOG;
  } catch (e) {
    return INITIAL_STUDY_LOG;
  }
};

export const saveStudyLog = (data) => {
  try {
    localStorage.setItem(STORAGE_KEY_STUDY_LOG, JSON.stringify(data));
  } catch (err) {
    console.error('Failed to save study log:', err);
  }
};

export const loadVocabList = () => {
  try {
    const raw = localStorage.getItem(STORAGE_KEY_VOCAB_LIST);
    return raw ? JSON.parse(raw) : INITIAL_VOCAB_LIST;
  } catch {
    return INITIAL_VOCAB_LIST;
  }
};

export const saveVocabList = (data) => {
  try {
    localStorage.setItem(STORAGE_KEY_VOCAB_LIST, JSON.stringify(data));
  } catch (err) {
    console.error('Failed to save vocab list:', err);
  }
};

export const loadSavedBudgetPlan = () => {
  try {
    const raw = localStorage.getItem(STORAGE_KEY_BUDGET_PLAN);
    return raw ? JSON.parse(raw) : null;
  } catch {
    return null;
  }
};

export const saveSavedBudgetPlan = (plan) => {
  try {
    localStorage.setItem(STORAGE_KEY_BUDGET_PLAN, JSON.stringify(plan));
  } catch (err) {
    console.error('Failed to save budget plan:', err);
  }
};

export const deleteSavedBudgetPlan = () => {
  try {
    localStorage.removeItem(STORAGE_KEY_BUDGET_PLAN);
  } catch {}
};

export const loadDebts = () => {
  try {
    const raw = localStorage.getItem(STORAGE_KEY_DEBTS);
    return raw ? JSON.parse(raw) : INITIAL_DEBTS;
  } catch {
    return INITIAL_DEBTS;
  }
};

export const saveDebts = (data) => {
  try {
    localStorage.setItem(STORAGE_KEY_DEBTS, JSON.stringify(data));
  } catch (err) {
    console.error('Failed to save debts:', err);
  }
};

export const exportAllData = () => {
  const data = {
    appName: 'Zenith',
    exportedAt: new Date().toISOString(),
    transactions: loadTransactions(),
    tasks: loadTasks(),
    streak: loadStreak(),
    studyLog: loadStudyLog(),
    vocabList: loadVocabList(),
    savedBudgetPlan: loadSavedBudgetPlan(),
    debts: loadDebts()
  };
  return JSON.stringify(data, null, 2);
};

export const importAllData = (jsonString) => {
  try {
    const parsed = JSON.parse(jsonString);
    if (parsed.transactions) saveTransactions(parsed.transactions);
    if (parsed.tasks) saveTasks(parsed.tasks);
    if (parsed.streak) saveStreak(parsed.streak);
    if (parsed.studyLog) saveStudyLog(parsed.studyLog);
    if (parsed.vocabList) saveVocabList(parsed.vocabList);
    if (parsed.savedBudgetPlan) saveSavedBudgetPlan(parsed.savedBudgetPlan);
    if (parsed.debts) saveDebts(parsed.debts);
    return true;
  } catch {
    return false;
  }
};
