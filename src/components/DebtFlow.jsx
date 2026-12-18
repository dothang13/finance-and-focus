import React, { useState, useMemo } from 'react';
import {
  Plus, Search, X, CheckCircle2, Clock, AlertTriangle,
  ArrowUpRight, ArrowDownLeft, Copy, Check, Trash2, Edit2,
  HandCoins, Users, Calendar, Sparkles, RotateCcw, Wallet
} from 'lucide-react';
import confetti from 'canvas-confetti';
import { sound } from '../utils/audio';

const formatVND = (num) => {
  return new Intl.NumberFormat('vi-VN', { style: 'currency', currency: 'VND' }).format(num || 0);
};

const formatCompact = (num) => {
  if (!num) return '0đ';
  if (num >= 1000000) {
    const m = num / 1000000;
    return `${m % 1 === 0 ? m : m.toFixed(1).replace('.0', '')}tr`;
  }
  if (num >= 1000) {
    return `${Math.round(num / 1000)}k`;
  }
  return `${num}đ`;
};

const formatDateVN = (dateStr) => {
  if (!dateStr) return 'Không hẹn';
  try {
    const [y, m, d] = dateStr.split('-');
    return `${d}/${m}/${y}`;
  } catch {
    return dateStr;
  }
};

const getTodayStr = () => {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
};

const addDaysToDate = (baseStr, days) => {
  const base = baseStr ? new Date(baseStr + 'T00:00:00') : new Date();
  base.setDate(base.getDate() + days);
  return `${base.getFullYear()}-${String(base.getMonth() + 1).padStart(2, '0')}-${String(base.getDate()).padStart(2, '0')}`;
};

const getDaysDiff = (dueDateStr) => {
  if (!dueDateStr) return null;
  const today = new Date(getTodayStr() + 'T00:00:00');
  const due = new Date(dueDateStr + 'T00:00:00');
  return Math.round((due - today) / (1000 * 60 * 60 * 24));
};

const formatDots = (val) => {
  const raw = String(val || '').replace(/\D/g, '');
  if (!raw) return '';
  return raw.replace(/\B(?=(\d{3})+(?!\d))/g, '.');
};

const parseDots = (str) => Number(String(str || '').replace(/\./g, '')) || 0;

export default function DebtFlow({ debts, setDebts, transactions, setTransactions }) {
  const [filterTab, setFilterTab] = useState('active'); // 'active' | 'lend' | 'borrow' | 'settled' | 'all'
  const [search, setSearch] = useState('');
  const [selectedPerson, setSelectedPerson] = useState(null);
  const [toast, setToast] = useState('');

  // Add / Edit Modal state
  const [showModal, setShowModal] = useState(false);
  const [editingDebt, setEditingDebt] = useState(null);
  const [type, setType] = useState('lend'); // 'lend' | 'borrow'
  const [person, setPerson] = useState('');
  const [amountStr, setAmountStr] = useState('');
  const [date, setDate] = useState(getTodayStr());
  const [dueDate, setDueDate] = useState('');
  const [note, setNote] = useState('');
  const [fundSource, setFundSource] = useState('wallet'); // 'wallet' | 'savings' | 'none'

  // Payment Modal state
  const [payingDebt, setPayingDebt] = useState(null);
  const [payAmountStr, setPayAmountStr] = useState('');
  const [payDate, setPayDate] = useState(getTodayStr());
  const [payNote, setPayNote] = useState('');
  const [payTarget, setPayTarget] = useState('wallet'); // 'wallet' | 'savings' | 'none'

  const showToastMsg = (msg) => {
    setToast(msg);
    setTimeout(() => setToast(''), 2800);
  };

  // Summary statistics
  const stats = useMemo(() => {
    let totalLending = 0;
    let totalBorrowing = 0;
    let lendCount = 0;
    let borrowCount = 0;
    let overdueCount = 0;
    let dueSoonCount = 0;
    let settledCount = 0;
    const peopleLendMap = {};
    const peopleBorrowMap = {};
    const allPeopleSet = new Set();

    debts.forEach(d => {
      if (d.person) allPeopleSet.add(d.person.trim());
      const remaining = Math.max(0, (Number(d.amount) || 0) - (Number(d.paidAmount) || 0));
      if (d.status === 'settled' || remaining <= 0) {
        settledCount += 1;
        return;
      }

      const diff = getDaysDiff(d.dueDate);
      if (diff !== null) {
        if (diff < 0) overdueCount += 1;
        else if (diff <= 3) dueSoonCount += 1;
      }

      if (d.type === 'lend') {
        totalLending += remaining;
        lendCount += 1;
        const name = (d.person || 'Ẩn danh').trim();
        peopleLendMap[name] = (peopleLendMap[name] || 0) + remaining;
      } else {
        totalBorrowing += remaining;
        borrowCount += 1;
        const name = (d.person || 'Ẩn danh').trim();
        peopleBorrowMap[name] = (peopleBorrowMap[name] || 0) + remaining;
      }
    });

    const topDebtors = Object.entries(peopleLendMap)
      .map(([name, amount]) => ({ name, amount, type: 'lend' }))
      .sort((a, b) => b.amount - a.amount);

    const topCreditors = Object.entries(peopleBorrowMap)
      .map(([name, amount]) => ({ name, amount, type: 'borrow' }))
      .sort((a, b) => b.amount - a.amount);

    return {
      totalLending,
      totalBorrowing,
      netDebt: totalLending - totalBorrowing,
      lendCount,
      borrowCount,
      overdueCount,
      dueSoonCount,
      settledCount,
      topDebtors,
      topCreditors,
      allPeople: Array.from(allPeopleSet)
    };
  }, [debts]);

  // Filtered and sorted debts
  const filteredDebts = useMemo(() => {
    return debts
      .filter(d => {
        const remaining = Math.max(0, (Number(d.amount) || 0) - (Number(d.paidAmount) || 0));
        const isSettled = d.status === 'settled' || remaining <= 0;

        if (filterTab === 'active' && isSettled) return false;
        if (filterTab === 'lend' && (isSettled || d.type !== 'lend')) return false;
        if (filterTab === 'borrow' && (isSettled || d.type !== 'borrow')) return false;
        if (filterTab === 'settled' && !isSettled) return false;

        if (selectedPerson && (d.person || '').trim() !== selectedPerson) return false;

        if (search) {
          const q = search.toLowerCase();
          const matchPerson = (d.person || '').toLowerCase().includes(q);
          const matchNote = (d.note || '').toLowerCase().includes(q);
          if (!matchPerson && !matchNote) return false;
        }
        return true;
      })
      .sort((a, b) => {
        const aSettled = a.status === 'settled' ? 1 : 0;
        const bSettled = b.status === 'settled' ? 1 : 0;
        if (aSettled !== bSettled) return aSettled - bSettled;

        // Overdue / soonest due date first for active items
        if (!aSettled && !bSettled) {
          if (a.dueDate && b.dueDate) {
            const cmpDue = a.dueDate.localeCompare(b.dueDate);
            if (cmpDue !== 0) return cmpDue;
          } else if (a.dueDate) return -1;
          else if (b.dueDate) return 1;
        }

        return (b.date || '').localeCompare(a.date || '');
      });
  }, [debts, filterTab, search, selectedPerson]);

  const openAddModal = (defaultType = 'lend') => {
    sound.playClick();
    setEditingDebt(null);
    setType(defaultType);
    setPerson(selectedPerson || '');
    setAmountStr('');
    setDate(getTodayStr());
    setDueDate('');
    setNote('');
    setFundSource('wallet');
    setShowModal(true);
  };

  const openEditModal = (d) => {
    sound.playClick();
    setEditingDebt(d);
    setType(d.type || 'lend');
    setPerson(d.person || '');
    setAmountStr(formatDots(d.amount));
    setDate(d.date || getTodayStr());
    setDueDate(d.dueDate || '');
    setNote(d.note || '');
    setFundSource(d.fundSource || 'wallet');
    setShowModal(true);
  };

  const handleSaveDebt = (e) => {
    e.preventDefault();
    const numAmount = parseDots(amountStr);
    if (!person.trim() || numAmount <= 0) return;

    sound.playClick();

    if (editingDebt) {
      setDebts(debts.map(d => {
        if (d.id !== editingDebt.id) return d;
        const paid = Number(d.paidAmount) || 0;
        const isSettled = paid >= numAmount;
        return {
          ...d,
          type,
          person: person.trim(),
          amount: numAmount,
          date,
          dueDate,
          note: note.trim(),
          fundSource,
          status: isSettled ? 'settled' : 'active',
          settledAt: isSettled ? (d.settledAt || getTodayStr()) : null
        };
      }));
      showToastMsg(`Đã cập nhật khoản ${type === 'lend' ? 'cho mượn' : 'đi mượn'} với ${person.trim()}`);
    } else {
      const newDebt = {
        id: `debt_${Date.now()}`,
        type,
        person: person.trim(),
        amount: numAmount,
        paidAmount: 0,
        date,
        dueDate,
        note: note.trim(),
        fundSource,
        status: 'active',
        settledAt: null,
        payments: []
      };
      setDebts([newDebt, ...debts]);

      if (fundSource !== 'none' && setTransactions) {
        let tx;
        if (type === 'lend') {
          if (fundSource === 'savings') {
            tx = {
              id: `tx_debt_${Date.now()}`,
              date,
              type: 'Tiết kiệm',
              fundAction: 'withdraw',
              category: 'Rút tiết kiệm cho mượn',
              group: 'Tiết kiệm',
              amount: numAmount,
              method: 'Quỹ tiết kiệm',
              note: `Trích tiết kiệm cho ${person.trim()} mượn${note.trim() ? `: ${note.trim()}` : ''}`
            };
          } else {
            tx = {
              id: `tx_debt_${Date.now()}`,
              date,
              type: 'Chi',
              category: 'Cho mượn / Ứng tiền',
              group: 'Cho mượn',
              amount: numAmount,
              method: 'Chuyển khoản',
              note: `Cho ${person.trim()} mượn${note.trim() ? `: ${note.trim()}` : ''}`
            };
          }
        } else {
          if (fundSource === 'savings') {
            tx = {
              id: `tx_debt_${Date.now()}`,
              date,
              type: 'Tiết kiệm',
              fundAction: 'return',
              category: 'Đi mượn (Vào tiết kiệm)',
              group: 'Tiết kiệm',
              amount: numAmount,
              method: 'Quỹ tiết kiệm',
              note: `Mượn ${person.trim()} cất vào tiết kiệm${note.trim() ? `: ${note.trim()}` : ''}`
            };
          } else {
            tx = {
              id: `tx_debt_${Date.now()}`,
              date,
              type: 'Thu',
              category: 'Đi mượn / Vay tạm',
              group: 'Thu nhập',
              amount: numAmount,
              method: 'Chuyển khoản',
              note: `Mượn ${person.trim()}${note.trim() ? `: ${note.trim()}` : ''}`
            };
          }
        }
        setTransactions([tx, ...(transactions || [])]);
      }

      const sourceLabel = fundSource === 'savings' ? 'Quỹ tiết kiệm' : fundSource === 'wallet' ? 'Số dư khả dụng' : null;
      showToastMsg(
        sourceLabel
          ? `Đã ghi sổ & cập nhật ${sourceLabel}: ${type === 'lend' ? 'Cho' : 'Mượn'} ${person.trim()} ${formatVND(numAmount)}`
          : `Đã ghi sổ ${type === 'lend' ? 'cho mượn' : 'đi mượn'}: ${person.trim()}`
      );
    }

    setShowModal(false);
    setEditingDebt(null);
  };

  const openPayModal = (d) => {
    sound.playClick();
    const remaining = Math.max(0, (Number(d.amount) || 0) - (Number(d.paidAmount) || 0));
    setPayingDebt(d);
    setPayAmountStr(formatDots(remaining));
    setPayDate(getTodayStr());
    setPayNote('');
    // Mặc định hoàn về đúng nguồn lúc trước đã trích (tiết kiệm -> tiết kiệm, ví -> ví)
    setPayTarget(d.fundSource === 'savings' ? 'savings' : d.fundSource === 'none' ? 'wallet' : 'wallet');
  };

  const applyPayment = (debtObj, payNum, pDate, pNote, targetFund) => {
    if (!debtObj || payNum <= 0) return;
    const total = Number(debtObj.amount) || 0;
    const currentPaid = Number(debtObj.paidAmount) || 0;
    const actualPay = Math.min(payNum, Math.max(0, total - currentPaid));
    if (actualPay <= 0) return;

    const newPaid = currentPaid + actualPay;
    const isNowSettled = newPaid >= total;

    const fundLabel = targetFund === 'savings' ? 'Quỹ tiết kiệm' : targetFund === 'wallet' ? 'Số dư khả dụng' : 'Chỉ ghi sổ';
    const paymentRecord = {
      id: `pay_${Date.now()}`,
      amount: actualPay,
      date: pDate || getTodayStr(),
      targetFund,
      note: pNote || (isNowSettled ? `Tất toán → ${fundLabel}` : `Trả một phần → ${fundLabel}`)
    };

    setDebts(debts.map(d => {
      if (d.id !== debtObj.id) return d;
      return {
        ...d,
        paidAmount: newPaid,
        status: isNowSettled ? 'settled' : 'active',
        settledAt: isNowSettled ? (pDate || getTodayStr()) : null,
        payments: [paymentRecord, ...(d.payments || [])]
      };
    }));

    if (targetFund !== 'none' && setTransactions) {
      const isLend = debtObj.type === 'lend';
      let tx;
      if (isLend) {
        if (targetFund === 'savings') {
          tx = {
            id: `tx_pay_${Date.now()}`,
            date: pDate || getTodayStr(),
            type: 'Tiết kiệm',
            fundAction: 'return',
            category: 'Hoàn nợ vào tiết kiệm',
            group: 'Tiết kiệm',
            amount: actualPay,
            method: 'Quỹ tiết kiệm',
            note: `Thu nợ từ ${debtObj.person} → Hoàn quỹ tiết kiệm${pNote ? ` (${pNote})` : ''}`
          };
        } else {
          tx = {
            id: `tx_pay_${Date.now()}`,
            date: pDate || getTodayStr(),
            type: 'Thu',
            category: 'Thu hồi nợ',
            group: 'Thu nhập',
            amount: actualPay,
            method: 'Chuyển khoản',
            note: `Thu nợ từ ${debtObj.person} → Số dư khả dụng${pNote ? ` (${pNote})` : ''}`
          };
        }
      } else {
        if (targetFund === 'savings') {
          tx = {
            id: `tx_pay_${Date.now()}`,
            date: pDate || getTodayStr(),
            type: 'Tiết kiệm',
            fundAction: 'withdraw',
            category: 'Rút tiết kiệm trả nợ',
            group: 'Tiết kiệm',
            amount: actualPay,
            method: 'Quỹ tiết kiệm',
            note: `Trích tiết kiệm trả nợ cho ${debtObj.person}${pNote ? ` (${pNote})` : ''}`
          };
        } else {
          tx = {
            id: `tx_pay_${Date.now()}`,
            date: pDate || getTodayStr(),
            type: 'Chi',
            category: 'Trả nợ',
            group: 'Thiết yếu',
            amount: actualPay,
            method: 'Chuyển khoản',
            note: `Trả nợ cho ${debtObj.person}${pNote ? ` (${pNote})` : ''}`
          };
        }
      }
      setTransactions([tx, ...(transactions || [])]);
    }

    if (isNowSettled) {
      sound.playChime();
      try {
        confetti({
          particleCount: 45,
          spread: 55,
          origin: { y: 0.7 },
          colors: ['#10B981', '#3B82F6', '#A78BFA']
        });
      } catch {
        // ignore if confetti fails
      }
      showToastMsg(
        targetFund === 'none'
          ? `Đã tất toán xong khoản với ${debtObj.person}! 🎉`
          : `Đã tất toán ${debtObj.person} & cập nhật ${fundLabel}! 🎉`
      );
    } else {
      sound.playClick();
      showToastMsg(`Đã ghi nhận ${debtObj.type === 'lend' ? 'thu' : 'trả'} ${formatVND(actualPay)} (${fundLabel})`);
    }
  };

  const handleConfirmPayment = (e) => {
    e.preventDefault();
    const payNum = parseDots(payAmountStr);
    if (!payingDebt || payNum <= 0) return;
    applyPayment(payingDebt, payNum, payDate, payNote, payTarget);
    setPayingDebt(null);
  };

  const handleQuickSettle = (d) => {
    const remaining = Math.max(0, (Number(d.amount) || 0) - (Number(d.paidAmount) || 0));
    if (remaining <= 0) return;
    const defaultTarget = d.fundSource === 'savings' ? 'savings' : 'wallet';
    const targetName = defaultTarget === 'savings' ? 'Quỹ tiết kiệm' : 'Số dư khả dụng';
    const actionText = d.type === 'lend'
      ? `thu đủ ${formatVND(remaining)} từ ${d.person} và hoàn về ${targetName}`
      : `trả đủ ${formatVND(remaining)} cho ${d.person} từ ${targetName}`;
    if (window.confirm(`Xác nhận đã ${actionText}?`)) {
      applyPayment(d, remaining, getTodayStr(), 'Tất toán 100%', defaultTarget);
    }
  };

  const handleReopenDebt = (d) => {
    sound.playClick();
    if (window.confirm(`Mở lại khoản nợ với ${d.person} về trạng thái chưa trả?`)) {
      setDebts(debts.map(item => item.id === d.id ? {
        ...item,
        paidAmount: 0,
        status: 'active',
        settledAt: null,
        payments: []
      } : item));
      showToastMsg(`Đã mở lại khoản với ${d.person}`);
    }
  };

  const handleDeleteDebt = (id) => {
    sound.playClick();
    if (window.confirm('Xoá khoản ghi nợ này khỏi sổ?')) {
      setDebts(debts.filter(d => d.id !== id));
      showToastMsg('Đã xoá khỏi sổ nợ');
    }
  };

  const handleCopyReminder = (d) => {
    sound.playClick();
    const remaining = Math.max(0, (Number(d.amount) || 0) - (Number(d.paidAmount) || 0));
    const reason = d.note ? ` (${d.note})` : '';
    const msg = `Ê ${d.person} ơi, hôm ${formatDateVN(d.date)} bạn có mượn mình ${formatVND(remaining)}${reason}. Khi nào tiện chuyển lại giúp mình với nha, cảm ơn bạn nhiều! 🙏`;
    if (navigator.clipboard && navigator.clipboard.writeText) {
      navigator.clipboard.writeText(msg).then(() => {
        showToastMsg(`Đã copy tin nhắn nhắc ${d.person}! Dán qua Zalo/Mess thôi 😄`);
      }).catch(() => {
        showToastMsg('Không copy được tự động, hãy thử lại nhé.');
      });
    }
  };

  return (
    <div style={{ maxWidth: '1200px', margin: '0 auto', padding: '32px 24px 60px' }}>

      {/* Toast Notification */}
      {toast && (
        <div className="toast-floating">
          <Sparkles size={15} color="var(--accent-emerald)" />
          <span>{toast}</span>
        </div>
      )}

      {/* Top Header & Actions */}
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-end', marginBottom: '24px', flexWrap: 'wrap', gap: '16px' }}>
        <div>
          <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
            <h2 style={{ fontSize: '1.5rem', fontWeight: '700', color: '#FFFFFF', letterSpacing: '-0.025em' }}>
              Sổ nợ & Cho mượn
            </h2>
            {stats.overdueCount > 0 && (
              <span className="badge-pulse-danger">
                <AlertTriangle size={12} />
                {stats.overdueCount} quá hạn
              </span>
            )}
          </div>
          <p style={{ fontSize: '0.85rem', color: 'var(--text-secondary)', marginTop: '4px' }}>
            Ghi chép rõ ràng từng khoản cho mượn & đi mượn • Không lo quên nợ, hỗ trợ trả từng phần & nhắc khéo
          </p>
        </div>

        <div style={{ display: 'flex', gap: '10px', flexWrap: 'wrap' }}>
          <button onClick={() => openAddModal('borrow')} className="btn-ghost" style={{ borderColor: 'rgba(244, 63, 94, 0.3)', color: '#FDA4AF' }}>
            <ArrowDownLeft size={15} />
            <span>Ghi đi mượn</span>
          </button>
          <button onClick={() => openAddModal('lend')} className="btn-solid">
            <Plus size={15} />
            <span>Ghi cho mượn</span>
          </button>
        </div>
      </div>

      {/* 3 KPI Summary Cards */}
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(260px, 1fr))', gap: '16px', marginBottom: '24px' }}>
        
        {/* Lending Card */}
        <div className="zen-card zen-card-emerald" style={{ padding: '20px' }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
            <span style={{ fontSize: '0.76rem', fontWeight: '600', color: 'var(--text-muted)', letterSpacing: '0.04em' }}>
              ĐANG CHO MƯỢN (CHỜ THU)
            </span>
            <div style={{ width: '30px', height: '30px', borderRadius: '8px', background: 'rgba(16, 185, 129, 0.14)', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
              <ArrowUpRight size={16} color="var(--accent-emerald)" />
            </div>
          </div>
          <div className="font-mono" style={{ fontSize: '1.6rem', fontWeight: '700', color: 'var(--accent-emerald)', marginTop: '10px' }}>
            {formatVND(stats.totalLending)}
          </div>
          <div style={{ fontSize: '0.76rem', color: 'var(--text-secondary)', marginTop: '6px' }}>
            {stats.lendCount > 0
              ? `${stats.lendCount} khoản từ ${stats.topDebtors.length} người đang nợ bạn`
              : 'Chưa có ai đang nợ bạn'}
          </div>
        </div>

        {/* Borrowing Card */}
        <div className="zen-card zen-card-rose" style={{ padding: '20px' }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
            <span style={{ fontSize: '0.76rem', fontWeight: '600', color: 'var(--text-muted)', letterSpacing: '0.04em' }}>
              ĐANG ĐI MƯỢN (CẦN TRẢ)
            </span>
            <div style={{ width: '30px', height: '30px', borderRadius: '8px', background: 'rgba(244, 63, 94, 0.14)', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
              <ArrowDownLeft size={16} color="var(--accent-rose)" />
            </div>
          </div>
          <div className="font-mono" style={{ fontSize: '1.6rem', fontWeight: '700', color: '#FDA4AF', marginTop: '10px' }}>
            {formatVND(stats.totalBorrowing)}
          </div>
          <div style={{ fontSize: '0.76rem', color: 'var(--text-secondary)', marginTop: '6px' }}>
            {stats.borrowCount > 0
              ? `${stats.borrowCount} khoản cần trả cho ${stats.topCreditors.length} người`
              : 'Tuyệt vời! Bạn không nợ ai cả'}
          </div>
        </div>

        {/* Health / Overdue Card */}
        <div className={`zen-card ${stats.overdueCount > 0 ? 'zen-card-amber' : 'zen-card-blue'}`} style={{ padding: '20px' }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
            <span style={{ fontSize: '0.76rem', fontWeight: '600', color: 'var(--text-muted)', letterSpacing: '0.04em' }}>
              CÔNG NỢ RÒNG & TIẾN ĐỘ
            </span>
            <div style={{ width: '30px', height: '30px', borderRadius: '8px', background: stats.overdueCount > 0 ? 'rgba(245, 158, 11, 0.15)' : 'rgba(59, 130, 246, 0.14)', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
              {stats.overdueCount > 0 ? <AlertTriangle size={16} color="#F59E0B" /> : <HandCoins size={16} color="#60A5FA" />}
            </div>
          </div>
          <div className="font-mono" style={{ fontSize: '1.6rem', fontWeight: '700', color: stats.netDebt >= 0 ? '#FFFFFF' : '#FDA4AF', marginTop: '10px' }}>
            {stats.netDebt >= 0 ? '+' : ''}{formatVND(stats.netDebt)}
          </div>
          <div style={{ fontSize: '0.76rem', color: 'var(--text-secondary)', marginTop: '6px', display: 'flex', alignItems: 'center', gap: '8px', flexWrap: 'wrap' }}>
            {stats.overdueCount > 0 && (
              <span style={{ color: '#F59E0B', fontWeight: '600' }}>⚠️ {stats.overdueCount} quá hạn</span>
            )}
            {stats.dueSoonCount > 0 && (
              <span style={{ color: '#60A5FA' }}>• {stats.dueSoonCount} sắp đến hạn</span>
            )}
            <span>Đã tất toán: <strong style={{ color: '#FFFFFF' }}>{stats.settledCount}</strong> khoản</span>
          </div>
        </div>

      </div>

      {/* Quick Person Filter Strip (Ai đang nợ mình nhiều nhất) */}
      {(stats.topDebtors.length > 0 || stats.topCreditors.length > 0) && (
        <div className="zen-card" style={{ padding: '14px 18px', marginBottom: '20px' }}>
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: '10px', flexWrap: 'wrap', gap: '8px' }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: '8px', fontSize: '0.78rem', fontWeight: '600', color: 'var(--text-secondary)' }}>
              <Users size={14} color="var(--accent-blue)" />
              <span>Lọc nhanh theo người đang có công nợ:</span>
            </div>
            {selectedPerson && (
              <button
                onClick={() => { sound.playClick(); setSelectedPerson(null); }}
                style={{ background: 'none', border: 'none', color: '#60A5FA', fontSize: '0.75rem', cursor: 'pointer' }}
              >
                Bỏ lọc ({selectedPerson}) ✕
              </button>
            )}
          </div>

          <div style={{ display: 'flex', gap: '8px', flexWrap: 'wrap' }}>
            {stats.topDebtors.map(p => {
              const active = selectedPerson === p.name;
              return (
                <button
                  key={`lend-${p.name}`}
                  onClick={() => { sound.playClick(); setSelectedPerson(active ? null : p.name); }}
                  className="preset-chip"
                  style={{
                    borderColor: active ? 'var(--accent-emerald)' : 'rgba(16, 185, 129, 0.25)',
                    background: active ? 'rgba(16, 185, 129, 0.16)' : 'rgba(16, 185, 129, 0.05)',
                    color: active ? '#FFFFFF' : '#A7F3D0'
                  }}
                >
                  <span>{p.name}</span>
                  <span className="font-mono" style={{ fontWeight: '700', color: 'var(--accent-emerald)' }}>
                    +{formatCompact(p.amount)}
                  </span>
                </button>
              );
            })}

            {stats.topCreditors.map(p => {
              const active = selectedPerson === p.name;
              return (
                <button
                  key={`borrow-${p.name}`}
                  onClick={() => { sound.playClick(); setSelectedPerson(active ? null : p.name); }}
                  className="preset-chip"
                  style={{
                    borderColor: active ? 'var(--accent-rose)' : 'rgba(244, 63, 94, 0.25)',
                    background: active ? 'rgba(244, 63, 94, 0.16)' : 'rgba(244, 63, 94, 0.05)',
                    color: active ? '#FFFFFF' : '#FECDD3'
                  }}
                >
                  <span>Nợ {p.name}</span>
                  <span className="font-mono" style={{ fontWeight: '700', color: 'var(--accent-rose)' }}>
                    -{formatCompact(p.amount)}
                  </span>
                </button>
              );
            })}
          </div>
        </div>
      )}

      {/* Filter Tabs & Search Bar */}
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '12px', marginBottom: '20px', flexWrap: 'wrap' }}>
        <div style={{ display: 'inline-flex', background: 'var(--bg-surface)', padding: '3px', borderRadius: 'var(--radius-md)', border: '1px solid var(--border-subtle)', flexWrap: 'wrap', gap: '2px' }}>
          {[
            { id: 'active', label: `Đang mở (${stats.lendCount + stats.borrowCount})` },
            { id: 'lend', label: `Cho mượn (${stats.lendCount})` },
            { id: 'borrow', label: `Đi mượn (${stats.borrowCount})` },
            { id: 'settled', label: `Đã xong (${stats.settledCount})` },
            { id: 'all', label: 'Tất cả' }
          ].map(tab => (
            <button
              key={tab.id}
              onClick={() => { sound.playClick(); setFilterTab(tab.id); }}
              className={`tab-pill ${filterTab === tab.id ? 'active' : ''}`}
              style={{ fontSize: '0.78rem', padding: '6px 12px' }}
            >
              {tab.label}
            </button>
          ))}
        </div>

        <div style={{ position: 'relative', minWidth: '240px', flex: '1 1 240px', maxWidth: '340px' }}>
          <Search size={15} color="var(--text-muted)" style={{ position: 'absolute', left: '12px', top: '50%', transform: 'translateY(-50%)' }} />
          <input
            type="text"
            className="zen-input"
            placeholder="Tìm theo tên người hoặc ghi chú..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            style={{ paddingLeft: '36px' }}
          />
          {search && (
            <button
              onClick={() => setSearch('')}
              style={{ position: 'absolute', right: '10px', top: '50%', transform: 'translateY(-50%)', background: 'none', border: 'none', color: 'var(--text-muted)', cursor: 'pointer' }}
            >
              <X size={14} />
            </button>
          )}
        </div>
      </div>

      {/* Debt List */}
      {filteredDebts.length === 0 ? (
        <div className="zen-card" style={{ padding: '48px 24px', textAlign: 'center' }}>
          <div style={{ width: '52px', height: '52px', borderRadius: '16px', background: 'rgba(255,255,255,0.05)', border: '1px solid var(--border-subtle)', display: 'inline-flex', alignItems: 'center', justifyContent: 'center', marginBottom: '14px' }}>
            <HandCoins size={24} color="var(--text-muted)" />
          </div>
          <div style={{ fontSize: '1rem', fontWeight: '600', color: '#FFFFFF' }}>
            {debts.length === 0 ? 'Sổ nợ đang trống trơn!' : 'Không tìm thấy khoản nào phù hợp'}
          </div>
          <p style={{ fontSize: '0.82rem', color: 'var(--text-secondary)', marginTop: '6px', maxWidth: '400px', marginInline: 'auto' }}>
            {debts.length === 0
              ? 'Mỗi lần ứng tiền ăn trưa, cho bạn mượn tiền hay vay tạm ai đó, ghi ngay vào đây để không bao giờ quên nhé.'
              : 'Thử đổi bộ lọc hoặc xoá từ khóa tìm kiếm xem sao.'}
          </p>
          {debts.length === 0 && (
            <button onClick={() => openAddModal('lend')} className="btn-solid" style={{ marginTop: '18px' }}>
              <Plus size={15} />
              <span>Ghi khoản cho mượn đầu tiên</span>
            </button>
          )}
        </div>
      ) : (
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(340px, 1fr))', gap: '16px' }}>
          {filteredDebts.map(d => {
            const total = Number(d.amount) || 0;
            const paid = Number(d.paidAmount) || 0;
            const remaining = Math.max(0, total - paid);
            const percent = total > 0 ? Math.min(100, Math.round((paid / total) * 100)) : 0;
            const isSettled = d.status === 'settled' || remaining <= 0;
            const isLend = d.type === 'lend';
            const daysDiff = !isSettled ? getDaysDiff(d.dueDate) : null;
            const isOverdue = daysDiff !== null && daysDiff < 0;
            const isDueToday = daysDiff === 0;
            const isDueSoon = daysDiff !== null && daysDiff > 0 && daysDiff <= 3;

            const initials = (d.person || '?').trim().split(' ').map(w => w[0]).slice(-2).join('').toUpperCase();

            return (
              <div
                key={d.id}
                className={`zen-card ${isOverdue ? 'zen-card-rose' : isSettled ? '' : isLend ? 'zen-card-emerald' : 'zen-card-amber'}`}
                style={{
                  padding: '20px',
                  display: 'flex',
                  flexDirection: 'column',
                  justifyContent: 'space-between',
                  gap: '14px',
                  opacity: isSettled ? 0.72 : 1
                }}
              >
                {/* Top Row: Person + Badges */}
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', gap: '10px' }}>
                  <div style={{ display: 'flex', alignItems: 'center', gap: '12px', minWidth: 0 }}>
                    <div style={{
                      width: '40px',
                      height: '40px',
                      borderRadius: '12px',
                      background: isSettled
                        ? 'rgba(255,255,255,0.08)'
                        : isLend
                        ? 'linear-gradient(135deg, rgba(16,185,129,0.28), rgba(59,130,246,0.22))'
                        : 'linear-gradient(135deg, rgba(244,63,94,0.28), rgba(245,158,11,0.22))',
                      border: '1px solid rgba(255,255,255,0.1)',
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'center',
                      fontWeight: '700',
                      fontSize: '0.85rem',
                      color: '#FFFFFF',
                      flexShrink: 0
                    }}>
                      {initials}
                    </div>
                    <div style={{ minWidth: 0 }}>
                      <div style={{ fontSize: '0.98rem', fontWeight: '600', color: '#FFFFFF', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>
                        {d.person}
                      </div>
                      <div style={{ display: 'flex', alignItems: 'center', gap: '6px', marginTop: '3px', flexWrap: 'wrap' }}>
                        <span style={{
                          fontSize: '0.68rem',
                          fontWeight: '600',
                          padding: '2px 7px',
                          borderRadius: '5px',
                          background: isLend ? 'rgba(16, 185, 129, 0.14)' : 'rgba(244, 63, 94, 0.14)',
                          color: isLend ? '#6EE7B7' : '#FDA4AF'
                        }}>
                          {isLend ? 'Cho mượn' : 'Đi mượn'}
                        </span>

                        {d.fundSource && d.fundSource !== 'none' && (
                          <span style={{
                            fontSize: '0.66rem',
                            fontWeight: '600',
                            padding: '2px 7px',
                            borderRadius: '5px',
                            background: d.fundSource === 'savings' ? 'rgba(167, 139, 250, 0.16)' : 'rgba(59, 130, 246, 0.14)',
                            color: d.fundSource === 'savings' ? '#C4B5FD' : '#93C5FD'
                          }}>
                            {d.fundSource === 'savings' ? '🐖 Quỹ tiết kiệm' : '💳 Ví chi tiêu'}
                          </span>
                        )}

                        {isSettled ? (
                          <span style={{ fontSize: '0.68rem', fontWeight: '600', padding: '2px 7px', borderRadius: '5px', background: 'rgba(16,185,129,0.15)', color: 'var(--accent-emerald)', display: 'inline-flex', alignItems: 'center', gap: '3px' }}>
                            <CheckCircle2 size={11} /> Đã tất toán
                          </span>
                        ) : isOverdue ? (
                          <span style={{ fontSize: '0.68rem', fontWeight: '600', padding: '2px 7px', borderRadius: '5px', background: 'rgba(239,68,68,0.2)', color: '#FCA5A5', display: 'inline-flex', alignItems: 'center', gap: '3px' }}>
                            <AlertTriangle size={11} /> Quá hạn {Math.abs(daysDiff)} ngày
                          </span>
                        ) : isDueToday ? (
                          <span style={{ fontSize: '0.68rem', fontWeight: '600', padding: '2px 7px', borderRadius: '5px', background: 'rgba(245,158,11,0.2)', color: '#FDE68A', display: 'inline-flex', alignItems: 'center', gap: '3px' }}>
                            <Clock size={11} /> Hạn hôm nay
                          </span>
                        ) : isDueSoon ? (
                          <span style={{ fontSize: '0.68rem', fontWeight: '600', padding: '2px 7px', borderRadius: '5px', background: 'rgba(59,130,246,0.18)', color: '#93C5FD', display: 'inline-flex', alignItems: 'center', gap: '3px' }}>
                            <Clock size={11} /> Còn {daysDiff} ngày
                          </span>
                        ) : null}
                      </div>
                    </div>
                  </div>

                  {/* Edit / Delete Icons */}
                  <div style={{ display: 'flex', gap: '4px' }}>
                    <button
                      onClick={() => openEditModal(d)}
                      className="icon-btn-subtle"
                      title="Chỉnh sửa"
                    >
                      <Edit2 size={13} />
                    </button>
                    <button
                      onClick={() => handleDeleteDebt(d.id)}
                      className="icon-btn-subtle icon-btn-danger"
                      title="Xoá khoản này"
                    >
                      <Trash2 size={13} />
                    </button>
                  </div>
                </div>

                {/* Amount & Progress */}
                <div style={{ background: 'rgba(0,0,0,0.22)', padding: '12px 14px', borderRadius: 'var(--radius-md)', border: '1px solid rgba(255,255,255,0.05)' }}>
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'baseline', gap: '8px' }}>
                    <span style={{ fontSize: '0.72rem', color: 'var(--text-muted)' }}>
                      {isSettled ? 'Tổng số tiền' : 'Còn lại'}
                    </span>
                    <span className="font-mono" style={{
                      fontSize: '1.25rem',
                      fontWeight: '700',
                      color: isSettled ? 'var(--text-secondary)' : isLend ? 'var(--accent-emerald)' : '#FDA4AF',
                      textDecoration: isSettled ? 'line-through' : 'none'
                    }}>
                      {formatVND(isSettled ? total : remaining)}
                    </span>
                  </div>

                  {paid > 0 && !isSettled && (
                    <>
                      <div className="progress-bar-track" style={{ marginTop: '8px', height: '5px' }}>
                        <div
                          className="progress-bar-fill"
                          style={{
                            width: `${percent}%`,
                            background: isLend ? 'var(--accent-emerald)' : 'var(--accent-blue)'
                          }}
                        />
                      </div>
                      <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '0.72rem', color: 'var(--text-muted)', marginTop: '5px' }}>
                        <span>Đã trả: <strong className="font-mono" style={{ color: '#FFFFFF' }}>{formatVND(paid)}</strong> ({percent}%)</span>
                        <span>Gốc: {formatVND(total)}</span>
                      </div>
                    </>
                  )}
                </div>

                {/* Metadata & Note */}
                <div style={{ fontSize: '0.78rem', color: 'var(--text-secondary)', display: 'flex', flexDirection: 'column', gap: '5px' }}>
                  {d.note && (
                    <div style={{ color: '#E4E4E7', lineHeight: '1.4' }}>
                      “{d.note}”
                    </div>
                  )}
                  <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '0.73rem', color: 'var(--text-muted)', flexWrap: 'wrap', gap: '6px' }}>
                    <span style={{ display: 'inline-flex', alignItems: 'center', gap: '4px' }}>
                      <Calendar size={12} /> Ngày ghi: {formatDateVN(d.date)}
                    </span>
                    {d.dueDate && (
                      <span style={{ color: isOverdue ? '#FCA5A5' : 'var(--text-muted)' }}>
                        Hẹn trả: {formatDateVN(d.dueDate)}
                      </span>
                    )}
                  </div>
                  {d.payments && d.payments.length > 0 && (
                    <div style={{ marginTop: '4px', paddingTop: '6px', borderTop: '1px dashed rgba(255,255,255,0.08)', fontSize: '0.71rem', color: 'var(--text-muted)' }}>
                      Lần trả gần nhất: <strong style={{ color: '#D4D4D8' }}>{formatVND(d.payments[0].amount)}</strong> ({formatDateVN(d.payments[0].date)})
                      {d.payments.length > 1 ? ` • Tổng ${d.payments.length} đợt` : ''}
                    </div>
                  )}
                </div>

                {/* Action Footer */}
                <div style={{ display: 'flex', gap: '8px', paddingTop: '4px', borderTop: '1px solid var(--border-subtle)', flexWrap: 'wrap' }}>
                  {!isSettled ? (
                    <>
                      <button
                        onClick={() => openPayModal(d)}
                        className="btn-emerald"
                        style={{ flex: 1, padding: '7px 10px', fontSize: '0.78rem' }}
                      >
                        <Wallet size={13} />
                        <span>{isLend ? 'Thu tiền' : 'Trả nợ'}</span>
                      </button>

                      <button
                        onClick={() => handleQuickSettle(d)}
                        className="btn-ghost"
                        style={{ padding: '7px 10px', fontSize: '0.78rem', color: '#FFFFFF' }}
                        title="Đánh dấu đã trả đủ 100%"
                      >
                        <Check size={13} color="var(--accent-emerald)" />
                        <span>Xong</span>
                      </button>

                      {isLend && (
                        <button
                          onClick={() => handleCopyReminder(d)}
                          className="btn-ghost"
                          style={{ padding: '7px 10px', fontSize: '0.78rem' }}
                          title="Copy tin nhắn nhắc khéo gửi Zalo / Messenger"
                        >
                          <Copy size={13} />
                          <span>Nhắc khéo</span>
                        </button>
                      )}
                    </>
                  ) : (
                    <button
                      onClick={() => handleReopenDebt(d)}
                      className="btn-ghost"
                      style={{ width: '100%', padding: '7px 10px', fontSize: '0.76rem' }}
                    >
                      <RotateCcw size={13} />
                      <span>Mở lại khoản này</span>
                    </button>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* ADD / EDIT DEBT MODAL */}
      {showModal && (
        <div className="modal-backdrop" onClick={() => setShowModal(false)}>
          <div className="modal-box" onClick={e => e.stopPropagation()} style={{ padding: '24px' }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '18px' }}>
              <span style={{ fontSize: '1.05rem', fontWeight: '600', color: '#FFFFFF' }}>
                {editingDebt ? 'Cập nhật khoản nợ' : 'Ghi sổ nợ / cho mượn'}
              </span>
              <button onClick={() => setShowModal(false)} className="icon-btn-subtle">
                <X size={16} />
              </button>
            </div>

            <form onSubmit={handleSaveDebt} style={{ display: 'flex', flexDirection: 'column', gap: '14px' }}>
              {/* Type Toggle */}
              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '8px', background: 'var(--bg-app)', padding: '4px', borderRadius: 'var(--radius-md)', border: '1px solid var(--border-subtle)' }}>
                <button
                  type="button"
                  onClick={() => { sound.playClick(); setType('lend'); }}
                  style={{
                    padding: '9px',
                    borderRadius: 'var(--radius-sm)',
                    border: 'none',
                    cursor: 'pointer',
                    fontSize: '0.82rem',
                    fontWeight: '600',
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    gap: '6px',
                    background: type === 'lend' ? 'rgba(16, 185, 129, 0.2)' : 'transparent',
                    color: type === 'lend' ? '#6EE7B7' : 'var(--text-muted)'
                  }}
                >
                  <ArrowUpRight size={15} /> Cho mượn
                </button>
                <button
                  type="button"
                  onClick={() => { sound.playClick(); setType('borrow'); }}
                  style={{
                    padding: '9px',
                    borderRadius: 'var(--radius-sm)',
                    border: 'none',
                    cursor: 'pointer',
                    fontSize: '0.82rem',
                    fontWeight: '600',
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    gap: '6px',
                    background: type === 'borrow' ? 'rgba(244, 63, 94, 0.2)' : 'transparent',
                    color: type === 'borrow' ? '#FDA4AF' : 'var(--text-muted)'
                  }}
                >
                  <ArrowDownLeft size={15} /> Đi mượn
                </button>
              </div>

              {/* Person */}
              <div>
                <label style={{ display: 'block', fontSize: '0.76rem', color: 'var(--text-secondary)', marginBottom: '6px' }}>
                  {type === 'lend' ? 'Tên người mượn tiền *' : 'Tên chủ nợ (người cho bạn mượn) *'}
                </label>
                <input
                  type="text"
                  list="zenith-debt-people"
                  className="zen-input"
                  placeholder="VD: Minh, Hùng, Bạn cùng phòng..."
                  value={person}
                  onChange={e => setPerson(e.target.value)}
                  required
                  autoFocus
                />
                <datalist id="zenith-debt-people">
                  {stats.allPeople.map(name => (
                    <option key={name} value={name} />
                  ))}
                </datalist>
              </div>

              {/* Amount */}
              <div>
                <label style={{ display: 'block', fontSize: '0.76rem', color: 'var(--text-secondary)', marginBottom: '6px' }}>
                  Số tiền (VNĐ) *
                </label>
                <input
                  type="text"
                  inputMode="numeric"
                  className="zen-input font-mono"
                  placeholder="500.000"
                  value={amountStr}
                  onChange={e => setAmountStr(formatDots(e.target.value))}
                  required
                  style={{ fontSize: '1.05rem', fontWeight: '600' }}
                />
                <div style={{ display: 'flex', gap: '6px', marginTop: '6px', flexWrap: 'wrap' }}>
                  {[50000, 100000, 200000, 500000, 1000000].map(val => (
                    <button
                      key={val}
                      type="button"
                      onClick={() => { sound.playClick(); setAmountStr(formatDots(val)); }}
                      className="preset-chip"
                      style={{ padding: '3px 9px', fontSize: '0.72rem' }}
                    >
                      {formatCompact(val)}
                    </button>
                  ))}
                </div>
              </div>

              {/* Dates */}
              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '10px' }}>
                <div>
                  <label style={{ display: 'block', fontSize: '0.76rem', color: 'var(--text-secondary)', marginBottom: '6px' }}>
                    {type === 'lend' ? 'Ngày cho mượn' : 'Ngày đi mượn'}
                  </label>
                  <input
                    type="date"
                    className="zen-input"
                    value={date}
                    onChange={e => setDate(e.target.value)}
                  />
                </div>
                <div>
                  <label style={{ display: 'block', fontSize: '0.76rem', color: 'var(--text-secondary)', marginBottom: '6px' }}>
                    Ngày hẹn trả (tùy chọn)
                  </label>
                  <input
                    type="date"
                    className="zen-input"
                    value={dueDate}
                    onChange={e => setDueDate(e.target.value)}
                  />
                </div>
              </div>

              {/* Quick due date presets */}
              <div style={{ display: 'flex', gap: '6px', flexWrap: 'wrap', marginTop: '-4px' }}>
                <span style={{ fontSize: '0.72rem', color: 'var(--text-muted)', alignSelf: 'center' }}>Hẹn nhanh:</span>
                {[
                  { label: '+3 ngày', days: 3 },
                  { label: '+7 ngày', days: 7 },
                  { label: '+15 ngày', days: 15 },
                  { label: '+30 ngày', days: 30 }
                ].map(p => (
                  <button
                    key={p.days}
                    type="button"
                    onClick={() => { sound.playClick(); setDueDate(addDaysToDate(date, p.days)); }}
                    className="preset-chip"
                    style={{ padding: '3px 8px', fontSize: '0.7rem' }}
                  >
                    {p.label}
                  </button>
                ))}
                {dueDate && (
                  <button
                    type="button"
                    onClick={() => setDueDate('')}
                    className="preset-chip"
                    style={{ padding: '3px 8px', fontSize: '0.7rem', color: '#FDA4AF' }}
                  >
                    Xoá hạn
                  </button>
                )}
              </div>

              {/* Note */}
              <div>
                <label style={{ display: 'block', fontSize: '0.76rem', color: 'var(--text-secondary)', marginBottom: '6px' }}>
                  Ghi chú / Lý do
                </label>
                <input
                  type="text"
                  className="zen-input"
                  placeholder="VD: Ứng tiền ăn lẩu, mượn đóng tiền trọ..."
                  value={note}
                  onChange={e => setNote(e.target.value)}
                />
              </div>

              {/* Fund Source Selector */}
              {!editingDebt && (
                <div>
                  <label style={{ display: 'block', fontSize: '0.76rem', color: 'var(--text-secondary)', marginBottom: '6px' }}>
                    {type === 'lend' ? 'Trích tiền từ nguồn nào?' : 'Cộng tiền đi mượn vào đâu?'}
                  </label>
                  <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: '8px' }}>
                    {[
                      {
                        id: 'wallet',
                        title: '💳 Sổ chi tiêu',
                        sub: type === 'lend' ? 'Trừ số dư khả dụng' : 'Cộng số dư khả dụng',
                        activeBg: 'rgba(59, 130, 246, 0.18)',
                        activeBorder: 'rgba(59, 130, 246, 0.55)',
                        activeColor: '#93C5FD'
                      },
                      {
                        id: 'savings',
                        title: '🐖 Quỹ tiết kiệm',
                        sub: type === 'lend' ? 'Trừ tiền tiết kiệm' : 'Cất vào tiết kiệm',
                        activeBg: 'rgba(167, 139, 250, 0.18)',
                        activeBorder: 'rgba(167, 139, 250, 0.55)',
                        activeColor: '#C4B5FD'
                      },
                      {
                        id: 'none',
                        title: '📝 Chỉ ghi sổ',
                        sub: 'Không đổi số dư',
                        activeBg: 'rgba(255, 255, 255, 0.1)',
                        activeBorder: 'rgba(255, 255, 255, 0.35)',
                        activeColor: '#FFFFFF'
                      }
                    ].map(opt => {
                      const active = fundSource === opt.id;
                      return (
                        <button
                          key={opt.id}
                          type="button"
                          onClick={() => { sound.playClick(); setFundSource(opt.id); }}
                          style={{
                            padding: '9px 8px',
                            borderRadius: 'var(--radius-sm)',
                            border: `1px solid ${active ? opt.activeBorder : 'var(--border-subtle)'}`,
                            background: active ? opt.activeBg : 'rgba(255,255,255,0.02)',
                            color: active ? opt.activeColor : 'var(--text-secondary)',
                            cursor: 'pointer',
                            textAlign: 'left',
                            transition: 'all 0.15s ease'
                          }}
                        >
                          <div style={{ fontSize: '0.76rem', fontWeight: '600', color: active ? '#FFFFFF' : '#D4D4D8' }}>
                            {opt.title}
                          </div>
                          <div style={{ fontSize: '0.66rem', color: active ? opt.activeColor : 'var(--text-muted)', marginTop: '2px', lineHeight: '1.25' }}>
                            {opt.sub}
                          </div>
                        </button>
                      );
                    })}
                  </div>
                </div>
              )}

              <div style={{ display: 'flex', gap: '10px', marginTop: '6px' }}>
                <button type="button" onClick={() => setShowModal(false)} className="btn-ghost" style={{ flex: 1 }}>
                  Huỷ
                </button>
                <button type="submit" className="btn-solid" style={{ flex: 2 }}>
                  {editingDebt ? 'Lưu thay đổi' : 'Lưu vào sổ nợ'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* PAYMENT / SETTLEMENT MODAL */}
      {payingDebt && (
        <div className="modal-backdrop" onClick={() => setPayingDebt(null)}>
          <div className="modal-box" onClick={e => e.stopPropagation()} style={{ padding: '24px' }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '16px' }}>
              <span style={{ fontSize: '1.05rem', fontWeight: '600', color: '#FFFFFF' }}>
                {payingDebt.type === 'lend' ? `Thu nợ từ ${payingDebt.person}` : `Trả nợ cho ${payingDebt.person}`}
              </span>
              <button onClick={() => setPayingDebt(null)} className="icon-btn-subtle">
                <X size={16} />
              </button>
            </div>

            {(() => {
              const rem = Math.max(0, (Number(payingDebt.amount) || 0) - (Number(payingDebt.paidAmount) || 0));
              return (
                <form onSubmit={handleConfirmPayment} style={{ display: 'flex', flexDirection: 'column', gap: '14px' }}>
                  <div style={{ padding: '12px 14px', borderRadius: 'var(--radius-sm)', background: 'rgba(255,255,255,0.03)', border: '1px solid var(--border-subtle)', display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                    <span style={{ fontSize: '0.78rem', color: 'var(--text-secondary)' }}>Số tiền còn thiếu</span>
                    <span className="font-mono" style={{ fontSize: '1.1rem', fontWeight: '700', color: payingDebt.type === 'lend' ? 'var(--accent-emerald)' : '#FDA4AF' }}>
                      {formatVND(rem)}
                    </span>
                  </div>

                  <div>
                    <label style={{ display: 'block', fontSize: '0.76rem', color: 'var(--text-secondary)', marginBottom: '6px' }}>
                      Số tiền {payingDebt.type === 'lend' ? 'nhận được' : 'trả đợt này'} (VNĐ) *
                    </label>
                    <input
                      type="text"
                      inputMode="numeric"
                      className="zen-input font-mono"
                      value={payAmountStr}
                      onChange={e => setPayAmountStr(formatDots(e.target.value))}
                      required
                      autoFocus
                      style={{ fontSize: '1.05rem', fontWeight: '600' }}
                    />
                    <div style={{ display: 'flex', gap: '6px', marginTop: '6px', flexWrap: 'wrap' }}>
                      {[
                        { label: '25%', val: Math.round(rem * 0.25) },
                        { label: '50%', val: Math.round(rem * 0.5) },
                        { label: 'Trả hết 100%', val: rem }
                      ].map(opt => (
                        <button
                          key={opt.label}
                          type="button"
                          onClick={() => { sound.playClick(); setPayAmountStr(formatDots(opt.val)); }}
                          className="preset-chip"
                          style={{ padding: '4px 10px', fontSize: '0.73rem' }}
                        >
                          {opt.label} ({formatCompact(opt.val)})
                        </button>
                      ))}
                    </div>
                  </div>

                  <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '10px' }}>
                    <div>
                      <label style={{ display: 'block', fontSize: '0.76rem', color: 'var(--text-secondary)', marginBottom: '6px' }}>
                        Ngày giao dịch
                      </label>
                      <input
                        type="date"
                        className="zen-input"
                        value={payDate}
                        onChange={e => setPayDate(e.target.value)}
                      />
                    </div>
                    <div>
                      <label style={{ display: 'block', fontSize: '0.76rem', color: 'var(--text-secondary)', marginBottom: '6px' }}>
                        Ghi chú (tùy chọn)
                      </label>
                      <input
                        type="text"
                        className="zen-input"
                        placeholder="VD: Chuyển khoản VCB"
                        value={payNote}
                        onChange={e => setPayNote(e.target.value)}
                      />
                    </div>
                  </div>

                  <div>
                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '6px' }}>
                      <label style={{ fontSize: '0.76rem', color: 'var(--text-secondary)' }}>
                        {payingDebt.type === 'lend' ? 'Hoàn tiền thu được về đâu?' : 'Lấy tiền từ nguồn nào để trả?'}
                      </label>
                      {payingDebt.fundSource && payingDebt.fundSource !== 'none' && (
                        <span style={{ fontSize: '0.68rem', color: 'var(--text-muted)' }}>
                          Nguồn gốc: <strong style={{ color: payingDebt.fundSource === 'savings' ? '#C4B5FD' : '#93C5FD' }}>
                            {payingDebt.fundSource === 'savings' ? 'Quỹ tiết kiệm' : 'Ví chi tiêu'}
                          </strong>
                        </span>
                      )}
                    </div>
                    <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: '8px' }}>
                      {[
                        {
                          id: 'wallet',
                          title: '💳 Số dư khả dụng',
                          sub: payingDebt.type === 'lend' ? 'Cộng vào ví chi tiêu' : 'Trừ ví chi tiêu',
                          activeBg: 'rgba(16, 185, 129, 0.16)',
                          activeBorder: 'rgba(16, 185, 129, 0.55)',
                          activeColor: '#6EE7B7'
                        },
                        {
                          id: 'savings',
                          title: '🐖 Quỹ tiết kiệm',
                          sub: payingDebt.type === 'lend' ? 'Hoàn lại tiết kiệm' : 'Trừ quỹ tiết kiệm',
                          activeBg: 'rgba(167, 139, 250, 0.18)',
                          activeBorder: 'rgba(167, 139, 250, 0.55)',
                          activeColor: '#C4B5FD'
                        },
                        {
                          id: 'none',
                          title: '📝 Chỉ ghi sổ',
                          sub: 'Không đổi số dư',
                          activeBg: 'rgba(255, 255, 255, 0.1)',
                          activeBorder: 'rgba(255, 255, 255, 0.35)',
                          activeColor: '#FFFFFF'
                        }
                      ].map(opt => {
                        const active = payTarget === opt.id;
                        return (
                          <button
                            key={opt.id}
                            type="button"
                            onClick={() => { sound.playClick(); setPayTarget(opt.id); }}
                            style={{
                              padding: '9px 8px',
                              borderRadius: 'var(--radius-sm)',
                              border: `1px solid ${active ? opt.activeBorder : 'var(--border-subtle)'}`,
                              background: active ? opt.activeBg : 'rgba(255,255,255,0.02)',
                              color: active ? opt.activeColor : 'var(--text-secondary)',
                              cursor: 'pointer',
                              textAlign: 'left',
                              transition: 'all 0.15s ease'
                            }}
                          >
                            <div style={{ fontSize: '0.75rem', fontWeight: '600', color: active ? '#FFFFFF' : '#D4D4D8' }}>
                              {opt.title}
                            </div>
                            <div style={{ fontSize: '0.66rem', color: active ? opt.activeColor : 'var(--text-muted)', marginTop: '2px', lineHeight: '1.25' }}>
                              {opt.sub}
                            </div>
                          </button>
                        );
                      })}
                    </div>
                  </div>

                  <div style={{ display: 'flex', gap: '10px', marginTop: '6px' }}>
                    <button type="button" onClick={() => setPayingDebt(null)} className="btn-ghost" style={{ flex: 1 }}>
                      Huỷ
                    </button>
                    <button type="submit" className="btn-emerald" style={{ flex: 2 }}>
                      <CheckCircle2 size={15} />
                      <span>Xác nhận {payingDebt.type === 'lend' ? 'đã thu' : 'đã trả'}</span>
                    </button>
                  </div>
                </form>
              );
            })()}
          </div>
        </div>
      )}

    </div>
  );
}
