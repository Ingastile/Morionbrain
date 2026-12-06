// Онбординг: 2 экрана — приветствие и создание первой доски.
import { useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { ArrowRight, Brain, Map, CheckSquare, Calendar, PenTool } from 'lucide-react';
import { useBoardsStore } from '../stores/boardsStore';
import { useSettingsStore } from '../stores/settingsStore';
import { BOARD_COLORS } from '../utils';

export function Onboarding() {
  const [step, setStep] = useState(0);
  const [name, setName] = useState('Мои проекты');
  const [color, setColor] = useState(BOARD_COLORS[0]);
  const [userName, setUserName] = useState('');
  const createBoard = useBoardsStore((s) => s.createBoard);
  const updateSettings = useSettingsStore((s) => s.update);

  const finish = async () => {
    const boardName = name.trim() || 'Моя доска';
    const boards = useBoardsStore.getState();
    const initialBoard = boards.boards[0];
    if (initialBoard) {
      await boards.renameBoard(initialBoard.id, boardName);
      await boards.setBoardColor(initialBoard.id, color);
      boards.setCurrent(initialBoard.id);
    } else {
      await createBoard(boardName, color);
    }
    await updateSettings({ onboarded: true, userName: userName.trim() || 'Пользователь' });
  };

  return (
    <div className="h-screen w-screen flex items-center justify-center bg-app p-4">
      <AnimatePresence mode="wait">
        {step === 0 && (
          <motion.div key="s0" className="card-panel max-w-md w-full p-8 text-center"
            initial={{ opacity: 0, y: 16 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -16 }}>
            <div className="w-16 h-16 rounded-2xl bg-accent mx-auto flex items-center justify-center text-white mb-4">
              <Brain size={30} />
            </div>
            <h1 className="text-xl font-bold mb-2">Второй мозг</h1>
            <p className="text-sm text-dim mb-5">
              Майндкарта, заметки, задачи, календарь, рисование и файлы — всё локально,
              офлайн, на вашем устройстве.
            </p>
            <div className="flex justify-center gap-4 text-dim mb-6">
              <span className="flex flex-col items-center gap-1 text-[11px]"><Map size={18} />Доски</span>
              <span className="flex flex-col items-center gap-1 text-[11px]"><CheckSquare size={18} />Задачи</span>
              <span className="flex flex-col items-center gap-1 text-[11px]"><Calendar size={18} />Календарь</span>
              <span className="flex flex-col items-center gap-1 text-[11px]"><PenTool size={18} />Рисунки</span>
            </div>
            <label className="block text-left text-xs text-dim mb-4">Как вас зовут?
              <input className="input mt-1" title="Ваше имя" placeholder="Например, Аня"
                value={userName} onChange={(e) => setUserName(e.target.value)} />
            </label>
            <button type="button" className="btn-primary w-full" title="Перейти к созданию доски"
              onClick={() => setStep(1)}>
              Начать <ArrowRight size={16} />
            </button>
          </motion.div>
        )}
        {step === 1 && (
          <motion.div key="s1" className="card-panel max-w-md w-full p-8"
            initial={{ opacity: 0, y: 16 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -16 }}>
            <h2 className="text-lg font-bold mb-1">Первая доска</h2>
            <p className="text-sm text-dim mb-4">Доска — это бесконечное поле для карточек и связей.</p>
            <label className="block text-xs text-dim mb-3">Название доски
              <input className="input mt-1" title="Название первой доски" value={name}
                onChange={(e) => setName(e.target.value)} autoFocus />
            </label>
            <div className="text-xs text-dim mb-1.5">Цвет</div>
            <div className="flex gap-2 mb-6">
              {BOARD_COLORS.map((c) => (
                <button key={c} type="button" title={`Цвет ${c}`}
                  className="w-8 h-8 rounded-full"
                  style={{ background: c, outline: color === c ? '3px solid var(--text)' : 'none', outlineOffset: 2 }}
                  onClick={() => setColor(c)} />
              ))}
            </div>
            <button type="button" className="btn-primary w-full" title="Создать доску и войти"
              onClick={() => void finish()}>
              Создать доску <ArrowRight size={16} />
            </button>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
