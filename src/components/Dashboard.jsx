import React, { useMemo } from 'react';
import { sound } from '../utils/audio';
import { ArrowRight, Plus, Clock, HandCoins, AlertTriangle } from 'lucide-react';
import { computeDebtAdjustments } from '../utils/storage';
import ExpenseDonutChart from './ExpenseDonutChart';

export default function Dashboard({ transactions, tasks, streak, debts = [], setActiveTab, onOpenQuickAdd }) {
  const today = new Date();
  const currentMonthNum = today.getMonth() + 1;
  const currentMonthPrefix = `${today.getFullYear()}-${String(currentMonthNum).padStart(2, '0')}`;

  const fin = useMemo(() => {
    let allTimeIncome = 0;
    let allTimeExpense = 0;
    let allTimeSavings = 0;
    let allTimeSpendable = 0;

    let thisMonthIncome = 0;
    let thisMonthExpense = 0;
    let thisMonthSavings = 0;
    let thisMonthSpendable = 0;

    transactions.forEach(t => {
      const a = Number(t.amount) || 0;
      const isThisMonth = t.date && t.date.startsWith(currentMonthPrefix);

      if (t.type === 'Thu') {
        allTimeIncome += a;
        allTimeSpendable += a;
        if (isThisMonth) {
          thisMonthIncome += a;
          thisMonthSpendable += a;
        }
      } else if (t.type === 'Chi') {
        allTimeExpense += a;
        allTimeSpendable -= a;
        if (isThisMonth) {
          thisMonthExpense += a;
          thisMonthSpendable -= a;
        }
      } else if (t.type === 'Tiết kiệm') {
        if (t.fundAction === 'withdraw') {
          allTimeSavings -= a;
          if (isThisMonth) thisMonthSavings -= a;
        } else if (t.fundAction === 'return') {
          allTimeSavings += a;
          if (isThisMonth) thisMonthSavings += a;
        } else {
          allTimeSavings += a;
          allTimeSpendable -= a;
          if (isThisMonth) {
            thisMonthSavings += a;
            thisMonthSpendable -= a;
          }
        }
      }
    });

    const { walletDelta, savingsDelta, lendingFromSavings, lendingFromWallet } = computeDebtAdjustments(debts);
    const adjustedAllTimeSpendable = allTimeSpendable + walletDelta;
    const adjustedAllTimeSavings = allTimeSavings + savingsDelta;
    const monthRate = thisMonthIncome > 0 ? Math.round((thisMonthSavings / thisMonthIncome) * 100) : 0;

    // Tính hạn mức chi tiêu an toàn mỗi ngày cho các ngày còn lại trong tháng
    const lastDayOfMonth = new Date(today.getFullYear(), today.getMonth() + 1, 0).getDate();
    const daysRemaining = Math.max(1, lastDayOfMonth - today.getDate() + 1);
    const dailyBudgetRemaining = thisMonthSpendable > 0 ? Math.round(thisMonthSpendable / daysRemaining) : 0;

    return {
      allTimeIncome,
      allTimeExpense,
      allTimeSavings: adjustedAllTimeSavings,
      allTimeSpendable: adjustedAllTimeSpendable,
      allTimeNet: adjustedAllTimeSpendable + adjustedAllTimeSavings,
      lendingFromSavings,
      lendingFromWallet,
      thisMonthIncome,
      thisMonthExpense,
      thisMonthSavings,
      thisMonthSpendable,
      thisMonthNet: thisMonthIncome - thisMonthExpense,
      daysRemaining,
      dailyBudgetRemaining,
      rate: monthRate
    };
  }, [transactions, debts, currentMonthPrefix, today]);

  const thisMonthTransactions = useMemo(() => {
    return transactions.filter(t => t.date && t.date.startsWith(currentMonthPrefix));
  }, [transactions, currentMonthPrefix]);

  const debtSummary = useMemo(() => {
    let lending = 0;
    let borrowing = 0;
    let lendingCount = 0;
    let borrowingCount = 0;
    let overdueCount = 0;
    const todayStr = `${today.getFullYear()}-${String(today.getMonth() + 1).padStart(2, '0')}-${String(today.getDate()).padStart(2, '0')}`;

    debts.forEach(d => {
      const rem = Math.max(0, (Number(d.amount) || 0) - (Number(d.paidAmount) || 0));
      if (d.status === 'settled' || rem <= 0) return;
      if (d.dueDate && d.dueDate < todayStr) overdueCount += 1;
      if (d.type === 'lend') {
        lending += rem;
        lendingCount += 1;
      } else {
        borrowing += rem;
        borrowingCount += 1;
      }
    });

    return { lending, borrowing, lendingCount, borrowingCount, overdueCount, totalActive: lendingCount + borrowingCount };
  }, [debts, today]);

  const formatVND = (num) => {
    return new Intl.NumberFormat('vi-VN', { style: 'currency', currency: 'VND' }).format(num);
  };

  const completedCount = tasks.filter(t => t.completed).length;

  return (
    <div style={{ maxWidth: '1200px', margin: '0 auto', padding: '32px 24px 60px' }}>
      
      {/* Top Banner */}
      <div style={{ marginBottom: '28px', display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '16px' }}>
        <h1 style={{ fontSize: '1.55rem', fontWeight: '700', letterSpacing: '-0.025em', color: '#FFFFFF' }}>
          Tổng quan
        </h1>

        <div style={{ display: 'flex', gap: '10px', flexWrap: 'wrap' }}>
          <button onClick={onOpenQuickAdd} className="btn-solid">
            <Plus size={15} />
            <span>Thêm giao dịch</span>
          </button>
          <button onClick={() => { sound.playClick(); setActiveTab('debts'); }} className="btn-ghost">
            <HandCoins size={15} color="var(--accent-emerald)" />
            <span>Sổ nợ{debtSummary.totalActive > 0 ? ` (${debtSummary.totalActive})` : ''}</span>
          </button>
          <button onClick={() => { sound.playClick(); setActiveTab('study'); }} className="btn-ghost">
            <Clock size={15} />
            <span>Học tập</span>
          </button>
        </div>
      </div>

      {/* 4 Summary Blocks */}
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(230px, 1fr))', gap: '16px', marginBottom: '20px' }}>
        
        <div
          onClick={() => { sound.playClick(); setActiveTab('finance'); }}
          className="zen-card zen-card-emerald"
          style={{ padding: '20px', cursor: 'pointer' }}
        >
          <div style={{ fontSize: '0.75rem', color: 'var(--text-muted)', fontWeight: '600', letterSpacing: '0.03em' }}>
            SỐ DƯ KHẢ DỤNG
          </div>
          <div className="font-mono" style={{ fontSize: '1.55rem', fontWeight: '700', color: fin.allTimeSpendable >= 0 ? '#FFFFFF' : 'var(--accent-rose)', marginTop: '8px' }}>
            {formatVND(fin.allTimeSpendable)}
          </div>
          <div style={{ fontSize: '0.76rem', color: 'var(--text-secondary)', marginTop: '6px' }}>
            {fin.thisMonthSpendable > 0
              ? <span>~<strong className="font-mono" style={{ color: 'var(--accent-emerald)' }}>{formatVND(fin.dailyBudgetRemaining)}</strong> / ngày</span>
              : <span>Thu T{currentMonthNum}: <strong className="font-mono" style={{ color: '#60A5FA' }}>{formatVND(fin.thisMonthIncome)}</strong></span>}
          </div>
        </div>

        <div
          onClick={() => { sound.playClick(); setActiveTab('finance'); }}
          className="zen-card zen-card-violet"
          style={{ padding: '20px', cursor: 'pointer' }}
        >
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
            <div style={{ fontSize: '0.75rem', color: 'var(--text-muted)', fontWeight: '600', letterSpacing: '0.03em' }}>
              SỔ TIẾT KIỆM
            </div>
            {fin.rate > 0 && (
              <span className="font-mono" style={{ fontSize: '0.7rem', padding: '1px 6px', borderRadius: '4px', background: 'rgba(167, 139, 250, 0.16)', color: '#C4B5FD', fontWeight: '600' }}>
                {fin.rate}%
              </span>
            )}
          </div>
          <div className="font-mono" style={{ fontSize: '1.55rem', fontWeight: '700', color: '#C4B5FD', marginTop: '8px' }}>
            {formatVND(fin.allTimeSavings)}
          </div>
          <div style={{ fontSize: '0.76rem', color: 'var(--text-secondary)', marginTop: '6px' }}>
            {fin.lendingFromSavings > 0 ? (
              <span>Cho mượn: <strong className="font-mono" style={{ color: '#F59E0B' }}>-{formatVND(fin.lendingFromSavings)}</strong></span>
            ) : (
              <span>Tháng {currentMonthNum}: <strong className="font-mono" style={{ color: '#FFFFFF' }}>+{formatVND(fin.thisMonthSavings)}</strong></span>
            )}
          </div>
        </div>

        <div
          onClick={() => { sound.playClick(); setActiveTab('finance'); }}
          className="zen-card zen-card-rose"
          style={{ padding: '20px', cursor: 'pointer' }}
        >
          <div style={{ fontSize: '0.75rem', color: 'var(--text-muted)', fontWeight: '600', letterSpacing: '0.03em' }}>
            CHI TIÊU THÁNG {currentMonthNum}
          </div>
          <div className="font-mono" style={{ fontSize: '1.55rem', fontWeight: '700', color: '#FB7185', marginTop: '8px' }}>
            {formatVND(fin.thisMonthExpense)}
          </div>
          <div style={{ fontSize: '0.76rem', color: 'var(--text-secondary)', marginTop: '6px' }}>
            {fin.thisMonthSpendable >= 0 ? (
              <span>Dư T{currentMonthNum}: <strong className="font-mono" style={{ color: 'var(--accent-emerald)' }}>+{formatVND(fin.thisMonthSpendable)}</strong></span>
            ) : (
              <span>Âm T{currentMonthNum}: <strong className="font-mono" style={{ color: '#FB7185' }}>-{formatVND(Math.abs(fin.thisMonthSpendable))}</strong></span>
            )}
          </div>
        </div>

        <div
          onClick={() => { sound.playClick(); setActiveTab('study'); }}
          className="zen-card zen-card-blue"
          style={{ padding: '20px', cursor: 'pointer' }}
        >
          <div style={{ fontSize: '0.75rem', color: 'var(--text-muted)', fontWeight: '600', letterSpacing: '0.03em' }}>
            HỌC TẬP HÔM NAY
          </div>
          <div className="font-mono" style={{ fontSize: '1.55rem', fontWeight: '700', color: '#FFFFFF', marginTop: '8px' }}>
            {streak?.studyMinutesToday ?? 0}m
            <span style={{ fontSize: '0.85rem', fontWeight: '500', color: 'var(--text-muted)' }}> / {streak?.dailyGoalMinutes ?? 90}m</span>
          </div>
          <div style={{ fontSize: '0.76rem', color: 'var(--text-secondary)', marginTop: '6px' }}>
            Mục tiêu: <strong className="font-mono" style={{ color: 'var(--accent-emerald)' }}>{completedCount}/{tasks.length}</strong> • Chuỗi {streak?.currentStreak ?? 0}d
          </div>
        </div>

      </div>

      {/* Debt & Loan Quick Reminder Banner */}
      <div
        onClick={() => { sound.playClick(); setActiveTab('debts'); }}
        className={`zen-card ${debtSummary.overdueCount > 0 ? 'zen-card-amber' : ''}`}
        style={{
          padding: '16px 20px',
          marginBottom: '28px',
          cursor: 'pointer',
          display: 'flex',
          justifyContent: 'space-between',
          alignItems: 'center',
          flexWrap: 'wrap',
          gap: '14px'
        }}
      >
        <div style={{ display: 'flex', alignItems: 'center', gap: '14px' }}>
          <div style={{
            width: '40px',
            height: '40px',
            borderRadius: '12px',
            background: debtSummary.overdueCount > 0 ? 'rgba(245, 158, 11, 0.16)' : 'rgba(16, 185, 129, 0.14)',
            border: debtSummary.overdueCount > 0 ? '1px solid rgba(245, 158, 11, 0.3)' : '1px solid rgba(16, 185, 129, 0.25)',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            flexShrink: 0
          }}>
            {debtSummary.overdueCount > 0 ? <AlertTriangle size={18} color="#F59E0B" /> : <HandCoins size={18} color="var(--accent-emerald)" />}
          </div>
          <div>
            <div style={{ fontSize: '0.9rem', fontWeight: '600', color: '#FFFFFF', display: 'flex', alignItems: 'center', gap: '8px', flexWrap: 'wrap' }}>
              <span>Sổ nợ & Cho mượn</span>
              {debtSummary.overdueCount > 0 && (
                <span className="badge-pulse-danger">{debtSummary.overdueCount} khoản quá hạn</span>
              )}
            </div>
            <div style={{ fontSize: '0.78rem', color: 'var(--text-secondary)', marginTop: '3px', display: 'flex', gap: '14px', flexWrap: 'wrap' }}>
              <span>
                Đang cho mượn: <strong className="font-mono" style={{ color: 'var(--accent-emerald)' }}>{formatVND(debtSummary.lending)}</strong> ({debtSummary.lendingCount})
              </span>
              <span>•</span>
              <span>
                Đang đi mượn: <strong className="font-mono" style={{ color: '#FDA4AF' }}>{formatVND(debtSummary.borrowing)}</strong> ({debtSummary.borrowingCount})
              </span>
            </div>
          </div>
        </div>

        <div style={{ display: 'inline-flex', alignItems: 'center', gap: '6px', fontSize: '0.8rem', fontWeight: '500', color: 'var(--accent-emerald)' }}>
          <span>Mở sổ nợ</span>
          <ArrowRight size={15} />
        </div>
      </div>

      {/* Spending Breakdown & Donut Chart (Current Month Priority) */}
      <ExpenseDonutChart
        transactions={thisMonthTransactions.length > 0 ? thisMonthTransactions : transactions}
      />

      {/* Dual Columns */}
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(360px, 1fr))', gap: '24px' }}>
        
        {/* Left: Recent Transactions */}
        <div className="zen-card" style={{ padding: '24px' }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '16px' }}>
            <span style={{ fontSize: '0.95rem', fontWeight: '600', color: '#FFFFFF' }}>Giao dịch gần đây</span>
            <button
              onClick={() => { sound.playClick(); setActiveTab('finance'); }}
              style={{ background: 'none', border: 'none', color: 'var(--text-secondary)', fontSize: '0.8rem', cursor: 'pointer', display: 'flex', alignItems: 'center', gap: '4px' }}
            >
              <span>Xem tất cả</span>
              <ArrowRight size={13} />
            </button>
          </div>

          <div style={{ display: 'flex', flexDirection: 'column' }}>
            {transactions.length === 0 ? (
              <div style={{ color: 'var(--text-muted)', fontSize: '0.82rem', padding: '24px 0', textAlign: 'center' }}>
                Chưa có giao dịch nào được ghi nhận.
              </div>
            ) : (
              transactions.slice(0, 4).map(t => (
                <div
                  key={t.id}
                  style={{
                    display: 'flex',
                    justifyContent: 'space-between',
                    alignItems: 'center',
                    padding: '10px 0',
                    borderBottom: '1px solid var(--border-subtle)',
                    fontSize: '0.82rem'
                  }}
                >
                  <div>
                    <div style={{ color: '#FFFFFF', fontWeight: '500' }}>{t.category}</div>
                    <div style={{ color: 'var(--text-muted)', fontSize: '0.72rem', marginTop: '2px' }}>{t.date} • {t.method}</div>
                  </div>
                  <span className="font-mono" style={{
                    fontWeight: '600',
                    color: t.type === 'Thu' ? 'var(--accent-emerald)' : t.type === 'Tiết kiệm' ? '#A78BFA' : '#FFFFFF'
                  }}>
                    {t.type === 'Thu' ? '+' : '-'}{formatVND(t.amount)}
                  </span>
                </div>
              ))
            )}
          </div>
        </div>

        {/* Right: Today's Tasks */}
        <div className="zen-card" style={{ padding: '24px' }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '16px' }}>
            <span style={{ fontSize: '0.95rem', fontWeight: '600', color: '#FFFFFF' }}>Nhiệm vụ trọng tâm</span>
            <button
              onClick={() => { sound.playClick(); setActiveTab('study'); }}
              style={{ background: 'none', border: 'none', color: 'var(--text-secondary)', fontSize: '0.8rem', cursor: 'pointer', display: 'flex', alignItems: 'center', gap: '4px' }}
            >
              <span>Phòng học</span>
              <ArrowRight size={13} />
            </button>
          </div>

          <div style={{ display: 'flex', flexDirection: 'column' }}>
            {tasks.length === 0 ? (
              <div style={{ color: 'var(--text-muted)', fontSize: '0.82rem', padding: '24px 0', textAlign: 'center' }}>
                Chưa có nhiệm vụ nào hôm nay.
              </div>
            ) : (
              tasks.slice(0, 4).map(t => {
                const label = t.lang === 'ja' ? '🇯🇵 Nhật N3' : t.lang === 'en' ? '🇬🇧 Tiếng Anh' : t.lang === 'deep' ? '⚡ Deep Work' : '📌 Cá nhân';
                return (
                  <div
                    key={t.id}
                    style={{
                      display: 'flex',
                      justifyContent: 'space-between',
                      alignItems: 'center',
                      padding: '10px 0',
                      borderBottom: '1px solid var(--border-subtle)',
                      fontSize: '0.82rem'
                    }}
                  >
                    <div>
                      <div style={{ color: t.completed ? 'var(--text-faint)' : '#FFFFFF', textDecoration: t.completed ? 'line-through' : 'none' }}>
                        {t.title}
                      </div>
                      <div style={{ color: 'var(--text-muted)', fontSize: '0.72rem', marginTop: '2px' }}>
                        {label} • {t.durationMin} phút
                      </div>
                    </div>
                    <span style={{ fontSize: '0.75rem', color: t.completed ? 'var(--accent-emerald)' : 'var(--text-muted)' }}>
                      {t.completed ? 'Đã xong' : 'Chưa'}
                    </span>
                  </div>
                );
              })
            )}
          </div>
        </div>

      </div>

    </div>
  );
}
