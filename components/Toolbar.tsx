import React from 'react';
import { Download, Code, RotateCcw, Trash2, PenTool } from 'lucide-react';

interface ToolbarProps {
  color: string;
  setColor: (c: string) => void;
  minWidth: number;
  setMinWidth: (w: number) => void;
  maxWidth: number;
  setMaxWidth: (w: number) => void;
  onClear: () => void;
  onUndo: () => void;
  onDownload: () => void;
  activeTab: 'canvas' | 'code';
  setActiveTab: (tab: 'canvas' | 'code') => void;
}

const COLORS = [
  '#1c1917', // Stone 900
  '#292524', // Stone 800
  '#dc2626', // Red
  '#2563eb', // Blue
  '#16a34a', // Green
  '#ea580c', // Orange
  '#7c3aed', // Violet
];

export const Toolbar: React.FC<ToolbarProps> = ({
  color,
  setColor,
  minWidth,
  setMinWidth,
  maxWidth,
  setMaxWidth,
  onClear,
  onUndo,
  onDownload,
  activeTab,
  setActiveTab
}) => {
  return (
    <div className="fixed top-6 left-1/2 -translate-x-1/2 z-40 flex flex-col md:flex-row items-center gap-4 bg-white/95 backdrop-blur-md shadow-2xl border border-stone-200 rounded-3xl p-4 transition-all duration-300">
      
      {/* View Switcher Tabs */}
      <div className="flex bg-stone-100 p-1 rounded-xl mr-2">
          <button 
            onClick={() => setActiveTab('canvas')}
            className={`flex items-center gap-2 px-4 py-2 rounded-lg text-sm font-semibold transition-all ${
                activeTab === 'canvas' ? 'bg-white shadow-sm text-stone-900' : 'text-stone-500 hover:text-stone-700'
            }`}
          >
              <PenTool size={16} />
              <span>Canvas</span>
          </button>
          <button 
            onClick={() => setActiveTab('code')}
            className={`flex items-center gap-2 px-4 py-2 rounded-lg text-sm font-semibold transition-all ${
                activeTab === 'code' ? 'bg-white shadow-sm text-stone-900' : 'text-stone-500 hover:text-stone-700'
            }`}
          >
              <Code size={16} />
              <span>Kotlin</span>
          </button>
      </div>

      <div className="h-8 w-px bg-stone-200 hidden md:block"></div>

      <div className="flex items-center gap-2 pr-4 border-r border-stone-200">
        {COLORS.map((c) => (
          <button
            key={c}
            onClick={() => setColor(c)}
            className={`w-7 h-7 rounded-full border-2 transition-transform hover:scale-120 ${
              color === c ? 'border-stone-900 scale-110' : 'border-transparent'
            }`}
            style={{ backgroundColor: c }}
          />
        ))}
        <div className="relative group ml-1">
            <input 
                type="color" 
                value={color}
                onChange={(e) => setColor(e.target.value)}
                className="w-7 h-7 rounded-full overflow-hidden opacity-0 absolute cursor-pointer"
            />
            <div className="w-7 h-7 rounded-full bg-gradient-to-tr from-blue-400 to-pink-400 border-2 border-transparent group-hover:scale-110 transition-transform pointer-events-none" />
        </div>
      </div>

      <div className="flex flex-col gap-1 pr-4 border-r border-stone-200 w-32">
        <div className="flex justify-between text-[9px] text-stone-500 font-bold uppercase tracking-widest">
            <span>Size</span>
            <span>{maxWidth}px</span>
        </div>
        <input
          type="range"
          min="1"
          max="40"
          step="0.5"
          value={maxWidth}
          onChange={(e) => setMaxWidth(Number(e.target.value))}
          className="w-full h-1 bg-stone-200 rounded-lg appearance-none cursor-pointer accent-stone-800"
        />
      </div>

      <div className="flex items-center gap-1">
        <button onClick={onUndo} className="p-2 text-stone-600 hover:text-stone-900 hover:bg-stone-100 rounded-lg" title="Undo"><RotateCcw size={18} /></button>
        <button onClick={onClear} className="p-2 text-red-500 hover:text-red-700 hover:bg-red-50 rounded-lg" title="Clear"><Trash2 size={18} /></button>
        <div className="w-px h-6 bg-stone-200 mx-1"></div>
        <button
            onClick={onDownload}
            className="flex items-center gap-2 ml-1 px-4 py-2 bg-stone-900 text-white rounded-xl hover:bg-stone-800 transition-colors shadow-lg shadow-stone-200 font-bold text-sm"
        >
            <Download size={14} />
            <span>Export</span>
        </button>
      </div>
    </div>
  );
};