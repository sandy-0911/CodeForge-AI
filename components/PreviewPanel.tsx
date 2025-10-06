
import React from 'react';
import { MaximizeIcon, MinimizeIcon } from './icons';

interface PreviewPanelProps {
  htmlContent: string;
  isMaximized: boolean;
  onToggleMaximize: () => void;
}

const PreviewPanel: React.FC<PreviewPanelProps> = ({ htmlContent, isMaximized, onToggleMaximize }) => {
  return (
    <div className="flex flex-col h-full bg-black bg-opacity-40 backdrop-blur-md border border-cyan-500/30 rounded-lg shadow-[0_0_15px_rgba(0,255,255,0.2)]">
      <div className="flex justify-between items-center p-4 border-b border-cyan-500/30 flex-shrink-0">
        <h2 className="font-display text-2xl text-cyan-300">Live Preview</h2>
        <button onClick={onToggleMaximize} className="p-2 text-cyan-300 hover:text-cyan-100 hover:bg-cyan-500/20 rounded-md transition-colors">
            {isMaximized ? <MinimizeIcon className="w-6 h-6" /> : <MaximizeIcon className="w-6 h-6" />}
        </button>
      </div>
      <div className="flex-grow bg-white">
        <iframe
          srcDoc={htmlContent}
          title="Live Preview"
          className="w-full h-full border-0"
          sandbox="allow-scripts allow-same-origin"
        />
      </div>
    </div>
  );
};

export default PreviewPanel;
