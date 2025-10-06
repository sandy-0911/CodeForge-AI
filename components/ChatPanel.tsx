
import React, { useState, useRef, ChangeEvent } from 'react';
import { UploadedFile, ChatMessage } from '../types';
import { PaperclipIcon, SendIcon, XCircleIcon, BotIcon, UserIcon } from './icons';

interface ChatPanelProps {
  onSendMessage: (prompt: string, files: UploadedFile[]) => void;
  isLoading: boolean;
  currentTask: string;
  chatHistory: ChatMessage[];
}

const ChatPanel: React.FC<ChatPanelProps> = ({ onSendMessage, isLoading, currentTask, chatHistory }) => {
  const [prompt, setPrompt] = useState('');
  const [files, setFiles] = useState<UploadedFile[]>([]);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const handleFileChange = (e: ChangeEvent<HTMLInputElement>) => {
    if (e.target.files) {
      const newFiles = Array.from(e.target.files);
      const filePromises = newFiles.map(file => {
        return new Promise<UploadedFile>((resolve, reject) => {
          const reader = new FileReader();
          reader.onload = (event) => {
            if (event.target && typeof event.target.result === 'string') {
                const base64Data = event.target.result.split(',')[1];
                resolve({ name: file.name, type: file.type, data: base64Data });
            } else {
                reject(new Error('Failed to read file'));
            }
          };
          reader.onerror = reject;
          reader.readAsDataURL(file);
        });
      });

      Promise.all(filePromises).then(uploadedFiles => {
        setFiles(prev => [...prev, ...uploadedFiles]);
      });
    }
  };
  
  const handleRemoveFile = (index: number) => {
      setFiles(prev => prev.filter((_, i) => i !== index));
  };

  const handleSend = () => {
    if ((prompt.trim() || files.length > 0) && !isLoading) {
      onSendMessage(prompt, files);
      setPrompt('');
      setFiles([]);
    }
  };

  return (
    <div className="flex flex-col h-full bg-black bg-opacity-40 backdrop-blur-md border border-cyan-500/30 rounded-lg shadow-[0_0_15px_rgba(0,255,255,0.2)] p-4">
      <h2 className="font-display text-2xl text-cyan-300 mb-4 border-b border-cyan-500/30 pb-2">Control Deck</h2>
      
      <div className="flex-grow overflow-y-auto pr-2 space-y-4">
        {chatHistory.map((msg, index) => (
          <div key={index} className={`flex items-start gap-3 ${msg.role === 'user' ? 'justify-end' : ''}`}>
            {msg.role === 'model' && <BotIcon className="w-8 h-8 text-cyan-400 flex-shrink-0 mt-1" />}
            <div className={`max-w-md p-3 rounded-lg ${msg.role === 'user' ? 'bg-fuchsia-500/20 text-fuchsia-200' : 'bg-cyan-500/20 text-cyan-200'}`}>
              <p className="whitespace-pre-wrap">{msg.text}</p>
              {msg.files && msg.files.length > 0 && (
                <div className="mt-2 text-sm text-fuchsia-300">
                  Attached {msg.files.length} file(s): {msg.files.map(f => f.name).join(', ')}
                </div>
              )}
               {msg.isThinking && (
                 <div className="flex items-center gap-2 mt-2">
                    <div className="w-2 h-2 bg-cyan-300 rounded-full animate-pulse"></div>
                    <div className="w-2 h-2 bg-cyan-300 rounded-full animate-pulse delay-75"></div>
                    <div className="w-2 h-2 bg-cyan-300 rounded-full animate-pulse delay-150"></div>
                 </div>
               )}
            </div>
            {msg.role === 'user' && <UserIcon className="w-8 h-8 text-fuchsia-400 flex-shrink-0 mt-1" />}
          </div>
        ))}
      </div>

      <div className="mt-4 border-t border-cyan-500/30 pt-4">
        {isLoading && (
          <div className="text-lime-300 mb-2 animate-pulse font-mono text-sm">
            <p>STATUS: AGENT ACTIVE</p>
            <p>&gt; {currentTask}</p>
          </div>
        )}

        <div className="bg-black/50 border border-cyan-500/50 rounded-lg p-2 flex items-end gap-2">
          <button
            onClick={() => fileInputRef.current?.click()}
            className="p-2 text-cyan-300 hover:text-cyan-100 hover:bg-cyan-500/20 rounded-md transition-colors"
          >
            <PaperclipIcon className="w-6 h-6" />
          </button>
          <textarea
            value={prompt}
            onChange={(e) => setPrompt(e.target.value)}
            onKeyDown={(e) => { if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); handleSend(); } }}
            placeholder="Describe the website you want to build..."
            className="flex-grow bg-transparent text-cyan-200 placeholder-cyan-700 resize-none focus:outline-none max-h-32"
            rows={1}
            disabled={isLoading}
          />
          <button
            onClick={handleSend}
            disabled={isLoading || (!prompt.trim() && files.length === 0)}
            className="p-2 bg-cyan-500 text-black rounded-md transition-all hover:bg-cyan-400 hover:shadow-[0_0_10px_rgba(0,255,255,0.5)] disabled:bg-gray-700 disabled:text-gray-400 disabled:cursor-not-allowed"
          >
            <SendIcon className="w-6 h-6" />
          </button>
          <input type="file" multiple ref={fileInputRef} onChange={handleFileChange} className="hidden" accept="image/*" />
        </div>
        {files.length > 0 && (
            <div className="mt-2 flex flex-wrap gap-2">
                {files.map((file, index) => (
                    <div key={index} className="bg-fuchsia-500/20 text-fuchsia-200 text-xs px-2 py-1 rounded-full flex items-center gap-2">
                        <span>{file.name}</span>
                        <button onClick={() => handleRemoveFile(index)} className="hover:text-white">
                            <XCircleIcon className="w-4 h-4" />
                        </button>
                    </div>
                ))}
            </div>
        )}
      </div>
    </div>
  );
};

export default ChatPanel;
