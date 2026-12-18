import React, { useState, useEffect } from 'react';
import Header from './components/Header';
import Dashboard from './components/Dashboard';
import FinFlow from './components/FinFlow';
import DebtFlow from './components/DebtFlow';
import StudyFlow from './components/StudyFlow';
import SyncModal from './components/SyncModal';
import StreakModal from './components/StreakModal';
import { 
  loadTransactions, saveTransactions,
  loadTasks, saveTasks,
  loadStreak, saveStreak,
  loadDebts, saveDebts
} from './utils/storage';
import { LayoutDashboard, Wallet, HandCoins, BookOpen } from 'lucide-react';
import { sound } from './utils/audio';

export default function App() {
  const [activeTab, setActiveTab] = useState('dashboard'); // 'dashboard' | 'finance' | 'debts' | 'study'
  const [transactions, setTransactions] = useState(loadTransactions);
  const [tasks, setTasks] = useState(loadTasks);
  const [streak, setStreak] = useState(loadStreak);
  const [debts, setDebts] = useState(loadDebts);
  const [isSyncOpen, setIsSyncOpen] = useState(false);
  const [isStreakOpen, setIsStreakOpen] = useState(false);

  useEffect(() => {
    saveTransactions(transactions);
  }, [transactions]);

  useEffect(() => {
    saveTasks(tasks);
  }, [tasks]);

  useEffect(() => {
    saveStreak(streak);
  }, [streak]);

  useEffect(() => {
    saveDebts(debts);
  }, [debts]);

  const activeDebtsCount = debts.filter(d => d.status !== 'settled' && ((Number(d.amount) || 0) - (Number(d.paidAmount) || 0)) > 0).length;

  const handleOpenQuickAdd = () => {
    sound.playClick();
    setActiveTab('finance');
  };

  return (
    <div className="main-wrapper" style={{ minHeight: '100vh', display: 'flex', flexDirection: 'column' }}>
      
      {/* Header */}
      <Header
        onOpenSync={() => setIsSyncOpen(true)}
        onOpenStreak={() => setIsStreakOpen(true)}
        streak={streak}
        activeTab={activeTab}
        setActiveTab={setActiveTab}
        activeDebtsCount={activeDebtsCount}
      />

      {/* Content */}
      <main style={{ flex: 1 }}>
        {activeTab === 'dashboard' && (
          <Dashboard
            transactions={transactions}
            tasks={tasks}
            streak={streak}
            debts={debts}
            setActiveTab={setActiveTab}
            onOpenQuickAdd={handleOpenQuickAdd}
          />
        )}

        {activeTab === 'finance' && (
          <FinFlow
            transactions={transactions}
            setTransactions={setTransactions}
            debts={debts}
          />
        )}

        {activeTab === 'debts' && (
          <DebtFlow
            debts={debts}
            setDebts={setDebts}
            transactions={transactions}
            setTransactions={setTransactions}
          />
        )}

        {activeTab === 'study' && (
          <StudyFlow
            tasks={tasks}
            setTasks={setTasks}
            streak={streak}
            setStreak={setStreak}
          />
        )}
      </main>

      {/* Minimal Footer */}
      <footer style={{
        textAlign: 'center',
        padding: '24px',
        color: 'var(--text-muted)',
        fontSize: '0.75rem',
        borderTop: '1px solid var(--border-subtle)',
        marginTop: 'auto'
      }}>
        <p>Zenith • Finance & Focus System</p>
      </footer>

      {/* Mobile Navigation */}
      <nav className="mobile-nav">
        <button
          onClick={() => { sound.playClick(); setActiveTab('dashboard'); }}
          className={`mobile-nav-btn ${activeTab === 'dashboard' ? 'active' : ''}`}
        >
          <LayoutDashboard size={18} />
          <span>Tổng quan</span>
        </button>

        <button
          onClick={() => { sound.playClick(); setActiveTab('finance'); }}
          className={`mobile-nav-btn ${activeTab === 'finance' ? 'active' : ''}`}
        >
          <Wallet size={18} />
          <span>Tài chính</span>
        </button>

        <button
          onClick={() => { sound.playClick(); setActiveTab('debts'); }}
          className={`mobile-nav-btn ${activeTab === 'debts' ? 'active' : ''}`}
          style={{ position: 'relative' }}
        >
          <HandCoins size={18} />
          <span>Sổ nợ</span>
          {activeDebtsCount > 0 && (
            <span style={{
              position: 'absolute',
              top: '-2px',
              right: '-4px',
              minWidth: '15px',
              height: '15px',
              padding: '0 4px',
              borderRadius: '999px',
              background: 'var(--accent-emerald)',
              color: '#000',
              fontSize: '0.62rem',
              fontWeight: '700',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center'
            }}>
              {activeDebtsCount}
            </span>
          )}
        </button>

        <button
          onClick={() => { sound.playClick(); setActiveTab('study'); }}
          className={`mobile-nav-btn ${activeTab === 'study' ? 'active' : ''}`}
        >
          <BookOpen size={18} />
          <span>Học tập</span>
        </button>
      </nav>

      {/* Sync Modal */}
      {isSyncOpen && (
        <SyncModal
          onClose={() => setIsSyncOpen(false)}
          setTransactions={setTransactions}
          setTasks={setTasks}
          setStreak={setStreak}
          setDebts={setDebts}
        />
      )}

      {/* Streak Calendar Modal */}
      {isStreakOpen && (
        <StreakModal
          streak={streak}
          onClose={() => setIsStreakOpen(false)}
        />
      )}

    </div>
  );
}
