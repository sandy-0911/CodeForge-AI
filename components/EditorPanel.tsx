
import React, { useState } from 'react';
import { FileNode } from '../types';
import { FileIcon, FolderIcon } from './icons';

interface EditorPanelProps {
  fileSystem: FileNode | null;
  activeFilePath: string | null;
  onFileSelect: (path: string) => void;
  currentlyProcessingFile: string | null;
}

const FileTree: React.FC<{
  node: FileNode;
  onFileSelect: (path: string) => void;
  activeFilePath: string | null;
  path: string;
  level: number;
  currentlyProcessingFile: string | null;
}> = ({ node, onFileSelect, activeFilePath, path, level, currentlyProcessingFile }) => {
  const [isOpen, setIsOpen] = useState(true);
  const currentPath = path ? `${path}/${node.name}` : node.name;
  const isDirectory = node.type === 'directory';
  const isActive = activeFilePath === currentPath;
  const isProcessing = currentlyProcessingFile === currentPath;

  const handleSelect = () => {
    if (isDirectory) {
      setIsOpen(!isOpen);
    } else {
      onFileSelect(currentPath);
    }
  };

  return (
    <div>
      <div
        onClick={handleSelect}
        style={{ paddingLeft: `${level * 1.25}rem` }}
        className={`flex items-center gap-2 py-1 cursor-pointer hover:bg-cyan-500/10 rounded-sm
                    ${isActive ? 'bg-cyan-500/20 text-cyan-200' : 'text-cyan-400'}
                    ${isProcessing ? 'animate-pulse bg-lime-500/20' : ''}`}
      >
        {isDirectory ? <FolderIcon className="w-5 h-5" /> : <FileIcon className="w-5 h-5" />}
        <span>{node.name}</span>
        {isProcessing && <span className="text-xs text-lime-300">(building...)</span>}
      </div>
      {isDirectory && isOpen && node.children && (
        <div>
          {node.children.map((child) => (
            <FileTree
              key={child.name}
              node={child}
              onFileSelect={onFileSelect}
              activeFilePath={activeFilePath}
              path={currentPath}
              level={level + 1}
              currentlyProcessingFile={currentlyProcessingFile}
            />
          ))}
        </div>
      )}
    </div>
  );
};

const EditorPanel: React.FC<EditorPanelProps> = ({ fileSystem, activeFilePath, onFileSelect, currentlyProcessingFile }) => {
  const getFileContent = (path: string | null): string => {
    if (!path || !fileSystem) return "Select a file to view its content.";
    const parts = path.split('/');
    let currentNode: FileNode | undefined = fileSystem;
    
    // Start from index 1 because parts[0] is the root directory name which is the initial currentNode
    for (let i = 1; i < parts.length; i++) {
        if (currentNode?.type === 'directory' && currentNode.children) {
            currentNode = currentNode.children.find(child => child.name === parts[i]);
        } else {
            return "File not found.";
        }
    }
    return currentNode?.content || "";
  };
  
  const content = getFileContent(activeFilePath);

  return (
    <div className="flex flex-col h-full bg-black bg-opacity-40 backdrop-blur-md border border-cyan-500/30 rounded-lg shadow-[0_0_15px_rgba(0,255,255,0.2)]">
      <h2 className="font-display text-2xl text-cyan-300 p-4 border-b border-cyan-500/30 flex-shrink-0">File System</h2>
      <div className="flex-grow flex">
        <div className="w-1/3 border-r border-cyan-500/30 p-2 overflow-y-auto">
          {fileSystem && <FileTree node={fileSystem} onFileSelect={onFileSelect} activeFilePath={activeFilePath} path="" level={0} currentlyProcessingFile={currentlyProcessingFile} />}
        </div>
        <div className="w-2/3 flex flex-col">
          <div className="p-2 border-b border-cyan-500/30 text-lime-300 font-mono text-sm flex-shrink-0">
            {activeFilePath || 'No file selected'}
          </div>
          <div className="flex-grow overflow-y-auto">
            <pre className="text-cyan-200 p-4 text-sm whitespace-pre-wrap break-words">{content}</pre>
          </div>
        </div>
      </div>
    </div>
  );
};

export default EditorPanel;
