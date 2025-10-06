
export interface FileNode {
  name: string;
  type: 'file' | 'directory';
  content?: string;
  children?: FileNode[];
}

export interface ChatMessage {
  role: 'user' | 'model' | 'system';
  text: string;
  files?: { name: string; type: string; data: string }[];
  isThinking?: boolean;
}

export interface UploadedFile {
    name: string;
    type: string;
    data: string; // base64
}
