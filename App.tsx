import React, { useState } from 'react';
import { Canvas } from './components/Canvas';
import { Toolbar } from './components/Toolbar';
import { CodeView } from './components/CodeView';

const App: React.FC = () => {
  const [color, setColor] = useState('#1c1917');
  const [minWidth, setMinWidth] = useState(1);
  const [maxWidth, setMaxWidth] = useState(15);
  
  const [clearCount, setClearCount] = useState(0);
  const [undoCount, setUndoCount] = useState(0);
  const [downloadCount, setDownloadCount] = useState(0);
  const [activeTab, setActiveTab] = useState<'canvas' | 'code'>('canvas');

  return (
    <div className="relative w-screen h-screen bg-stone-50 overflow-hidden font-sans">
      <div 
        className="absolute inset-0 opacity-[0.05] pointer-events-none" 
        style={{
            backgroundImage: 'radial-gradient(#000 1.2px, transparent 1.2px)',
            backgroundSize: '24px 24px'
        }}
      />

      <Toolbar 
        color={color}
        setColor={setColor}
        minWidth={minWidth}
        setMinWidth={setMinWidth}
        maxWidth={maxWidth}
        setMaxWidth={setMaxWidth}
        onClear={() => setClearCount(c => c + 1)}
        onUndo={() => setUndoCount(c => c + 1)}
        onDownload={() => setDownloadCount(c => c + 1)}
        activeTab={activeTab}
        setActiveTab={setActiveTab}
      />

      {activeTab === 'canvas' ? (
        <Canvas 
          options={{ color, minWidth, maxWidth, smoothing: 0.5 }}
          triggerClear={clearCount}
          triggerUndo={undoCount}
          triggerDownload={downloadCount}
        />
      ) : (
        <CodeView />
      )}
      
      <div className="absolute bottom-6 left-1/2 -translate-x-1/2 text-stone-400 text-[9px] font-black uppercase tracking-[0.5em] select-none pointer-events-none whitespace-nowrap">
        Precision Calligraphy Engine • InkFlow v2.0
      </div>
    </div>
  );
};

export default App;