import React, { useState, useCallback, useEffect } from 'react';
import ChatPanel from './components/ChatPanel';
import EditorPanel from './components/EditorPanel';
import PreviewPanel from './components/PreviewPanel';
import { FileNode, UploadedFile, ChatMessage } from './types';
import { runAgent } from './services/geminiService';

const App: React.FC = () => {
    const [fileSystem, setFileSystem] = useState<FileNode | null>(null);
    const [activeFilePath, setActiveFilePath] = useState<string | null>(null);
    const [isLoading, setIsLoading] = useState(false);
    const [currentTask, setCurrentTask] = useState('');
    const [chatHistory, setChatHistory] = useState<ChatMessage[]>([]);
    const [isPreviewMaximized, setIsPreviewMaximized] = useState(false);
    const [htmlContent, setHtmlContent] = useState('');
    const [currentlyProcessingFile, setCurrentlyProcessingFile] = useState<string | null>(null);


    const updateFileSystem = (command: string): string => {
        let path: string | undefined;
        let content: string | undefined;

        const mkdirMatch = command.match(/^mkdir\s*["'](.+?)["']$/);
        const touchMatch = command.match(/^touch\s*["'](.+?)["']$/);
        const echoMatch = command.match(/^echo\s*'([\s\S]*)'\s*>\s*["'](.+?)["']$/);

        if (mkdirMatch) {
            path = mkdirMatch[1];
            setFileSystem(prevFs => {
                if (!prevFs) return { name: path as string, type: 'directory', children: [] };
                // Simplified: assumes we are creating subdirectories in existing ones
                const parts = path!.split('/');
                let current = prevFs;
                for (const part of parts) {
                    if (current.type === 'directory') {
                        let child = current.children?.find(c => c.name === part);
                        if (!child) {
                           child = { name: part, type: 'directory', children: [] };
                           current.children = current.children ? [...current.children, child] : [child];
                        }
                        current = child;
                    }
                }
                return { ...prevFs };
            });
             setCurrentlyProcessingFile(path);
            return `Success: Directory '${path}' created.`;

        } else if (touchMatch) {
            path = touchMatch[1];
            setFileSystem(prevFs => {
                if (!prevFs) return null;
                const parts = path!.split('/');
                const fileName = parts.pop();
                let current = prevFs;
                for(const part of parts) {
                    current = current.children?.find(c => c.name === part) || current;
                }
                if (current.type === 'directory' && fileName) {
                    if (!current.children?.find(c => c.name === fileName)) {
                        current.children = [...(current.children || []), { name: fileName, type: 'file', content: '' }];
                    }
                }
                return { ...prevFs };
            });
            setCurrentlyProcessingFile(path);
            setActiveFilePath(path);
            return `Success: File '${path}' created.`;

        } else if (echoMatch) {
            content = echoMatch[1];
            path = echoMatch[2];
            setFileSystem(prevFs => {
                if (!prevFs) return null;
                const parts = path!.split('/');
                const fileName = parts.pop();
                let current = prevFs;
                 for(const part of parts) {
                    current = current.children?.find(c => c.name === part) || current;
                }
                if (current.type === 'directory' && fileName) {
                    const file = current.children?.find(c => c.name === fileName);
                    if (file && file.type === 'file') {
                        file.content = content;
                    }
                }
                return { ...prevFs };
            });
            setCurrentlyProcessingFile(path);
            setActiveFilePath(path);
            return `Success: Content written to '${path}'.`;
        }

        return `Error: Command not recognized or malformed: ${command}`;
    };

    const generatePreview = useCallback(() => {
        if (!fileSystem) return;

        const findFile = (path: string, root: FileNode): FileNode | null => {
            const parts = path.split('/');
            let current: FileNode | undefined = root;
            for(const part of parts) {
                if(current && current.type === 'directory') {
                    current = current.children?.find(c => c.name === part);
                } else {
                     // check if we are at root
                    if (current?.name === part) return current;
                    return null;
                }
            }
            return current || null;
        }

        const indexHtmlNode = findFile('index.html', fileSystem.children?.find(c => c.name === 'index.html') || fileSystem);

        if (!indexHtmlNode || indexHtmlNode.type !== 'file' || !indexHtmlNode.content) {
            setHtmlContent('<html><body><h1 style="font-family: sans-serif;">index.html not found or is empty.</h1></body></html>');
            return;
        }

        let processedHtml = indexHtmlNode.content;
        
        // Inline CSS
        const cssLinks = processedHtml.match(/<link[^>]+href="([^"]+\.css)"[^>]*>/g) || [];
        for (const link of cssLinks) {
            const hrefMatch = link.match(/href="([^"]+)"/);
            if (hrefMatch) {
                const cssPath = hrefMatch[1];
                const cssFile = findFile(cssPath, fileSystem);
                if (cssFile && cssFile.type === 'file' && cssFile.content) {
                    processedHtml = processedHtml.replace(link, `<style>${cssFile.content}</style>`);
                }
            }
        }

        // Inline JS
        const jsScripts = processedHtml.match(/<script[^>]+src="([^"]+\.js)"[^>]*><\/script>/g) || [];
        for (const scriptTag of jsScripts) {
            const srcMatch = scriptTag.match(/src="([^"]+)"/);
            if (srcMatch) {
                const jsPath = srcMatch[1];
                const jsFile = findFile(jsPath, fileSystem);
                if (jsFile && jsFile.type === 'file' && jsFile.content) {
                    processedHtml = processedHtml.replace(scriptTag, `<script>${jsFile.content}</script>`);
                }
            }
        }
        
        setHtmlContent(processedHtml);
    }, [fileSystem]);

    useEffect(() => {
        generatePreview();
    }, [fileSystem, generatePreview]);

    const handleSendMessage = useCallback(async (prompt: string, files: UploadedFile[]) => {
        setIsLoading(true);
        setCurrentTask('Initializing agent...');
        setFileSystem(null);
        setActiveFilePath(null);
        
        const userMessage: ChatMessage = { role: 'user', text: prompt, files: files.map(f => ({ name: f.name, type: f.type, data: f.data })) };
        const modelThinkingMessage: ChatMessage = { role: 'model', text: '', isThinking: true };

        setChatHistory([userMessage, modelThinkingMessage]);

        try {
            const agent = runAgent(prompt, files);
            for await (const event of agent) {
                if (event.type === 'command') {
                    setCurrentTask(`Executing: ${event.command}`);
                    updateFileSystem(event.command);
                } else if (event.type === 'done') {
                    setChatHistory(prev => {
                        const newHistory = [...prev];
                        const lastMsg = newHistory[newHistory.length - 1];
                        if (lastMsg && lastMsg.role === 'model') {
                            lastMsg.text = event.message;
                            lastMsg.isThinking = false;
                        }
                        return newHistory;
                    });
                    setCurrentTask('Agent finished.');
                    setCurrentlyProcessingFile(null);
                }
            }
        } catch (error) {
            console.error("Agent run failed:", error);
            setCurrentTask('Agent encountered an error.');
            setChatHistory(prev => {
                const newHistory = [...prev];
                const lastMsg = newHistory[newHistory.length - 1];
                if (lastMsg && lastMsg.role === 'model') {
                    // Fix: The 'error' variable in a catch block is of type 'unknown'.
                    // It must be safely converted to a string before being used.
                    lastMsg.text = `An error occurred: ${error instanceof Error ? error.message : String(error)}`;
                    lastMsg.isThinking = false;
                }
                return newHistory;
            });

        } finally {
            setIsLoading(false);
        }
    }, []);

    const handleToggleMaximize = () => {
        setIsPreviewMaximized(prev => !prev);
    };

    return (
        <div className="h-screen bg-black text-white p-4 flex gap-4 overflow-hidden relative bg-grid-cyan-500/[0.2]">
            <div className="absolute pointer-events-none inset-0 flex items-center justify-center bg-black [mask-image:radial-gradient(ellipse_at_center,transparent_20%,black)]"></div>

            <div className={`transition-all duration-500 ${isPreviewMaximized ? 'w-0 opacity-0 p-0' : 'w-1/4'}`}>
                <ChatPanel onSendMessage={handleSendMessage} isLoading={isLoading} currentTask={currentTask} chatHistory={chatHistory} />
            </div>
            <div className={`transition-all duration-500 flex-grow ${isPreviewMaximized ? 'w-0 opacity-0 p-0' : 'w-1/2'}`}>
                <EditorPanel fileSystem={fileSystem} activeFilePath={activeFilePath} onFileSelect={setActiveFilePath} currentlyProcessingFile={currentlyProcessingFile} />
            </div>
            <div className={`transition-all duration-500 ${isPreviewMaximized ? 'w-full h-full' : 'w-1/4 h-full'}`}>
                <PreviewPanel htmlContent={htmlContent} isMaximized={isPreviewMaximized} onToggleMaximize={handleToggleMaximize}/>
            </div>
        </div>
    );
};

export default App;