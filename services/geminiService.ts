import { GoogleGenAI, FunctionDeclaration, Type, GenerateContentResponse } from "@google/genai";
import { UploadedFile } from '../types';

// Fix: Initialize GoogleGenAI with API key from environment variables as per guidelines.
const ai = new GoogleGenAI({ apiKey: process.env.API_KEY });

const executeCommandDeclaration: FunctionDeclaration = {
  name: "executeCommand",
  description: "Execute a single, simple shell command to create or modify files for a website. Only supports `mkdir`, `touch`, and `echo`. Use `echo` to write or overwrite file content.",
  parameters: {
    type: Type.OBJECT,
    properties: {
      command: {
        type: Type.STRING,
        description: 'A single command, e.g., `mkdir "src"`, `touch "src/index.html"`, `echo \'<h1>Hello</h1>\' > "src/index.html"`'
      },
    },
    required: ['command']
  }
};

const availableTools = {
  executeCommand: ({ command }: { command: string }) => {
    // This is a placeholder. The actual execution is simulated in the App component.
    return `Simulating execution of: ${command}`;
  }
};

const systemInstruction = `You are a world-class frontend web developer agent. Your goal is to build a complete, functional, and beautiful website based on the user's request.

<Workflow>
1.  **Analyze**: Understand the user's request, including any images provided.
2.  **Plan**: Think step-by-step about the file structure. A standard project has \`index.html\`, \`style.css\`, and \`script.js\`.
3.  **Execute**: Use the \`executeCommand\` tool one command at a time to build the project.
    -   First, create a root directory for the project.
    -   Then, create the necessary files (\`touch\`).
    -   Finally, write the code for each file (\`echo '...' > path/to/file\`).
4.  **Complete**: Once you have written all the files and the project is complete, respond with the final message "PROJECT BUILT SUCCESSFULLY." and nothing else.

<Tool Rules>
-   **One command at a time**: Call the \`executeCommand\` tool for each individual step.
-   **Supported Commands**: You can only use \`mkdir\`, \`touch\`, and \`echo '...' > 'filename'\`. Do not use other commands or variations like \`>>\` or \`&&\`.
-   **Quoting**: ALWAYS wrap file paths and content in quotes (single or double) to handle spaces and special characters. Example: \`echo '<!DOCTYPE html>' > "index.html"\`
-   **Content**: For \`echo\`, ensure the content is properly escaped within the single quotes.
-   **Wait for response**: After calling a tool, wait for the "user" (the tool's simulated result) to respond before issuing the next command.
</Workflow>
`;


export async function* runAgent(prompt: string, files: UploadedFile[]) {
  const history: { role: string; parts: any[] }[] = [];

  const userParts: any[] = [{ text: prompt }];
  for (const file of files) {
    userParts.push({
      inlineData: {
        mimeType: file.type,
        data: file.data
      }
    });
  }

  history.push({
    role: 'user',
    parts: userParts
  });

  while (true) {
    const response: GenerateContentResponse = await ai.models.generateContent({
      model: "gemini-2.5-flash",
      contents: history,
      config: {
        systemInstruction: systemInstruction,
        tools: [{
          functionDeclarations: [executeCommandDeclaration]
        }],
      },
    });

    if (response.functionCalls && response.functionCalls.length > 0) {
      const functionCall = response.functionCalls[0];
      const { name, args } = functionCall;
      
      yield { type: 'command', command: args.command };
      
      const result = availableTools[name as keyof typeof availableTools](args as any);

      history.push({
        role: "model",
        parts: [{ functionCall }],
      });
      // Fix: The role for a function response must be "tool", not "user".
      history.push({
        role: "tool",
        parts: [{
          functionResponse: {
            name: name,
            response: { result: result },
          },
        }],
      });

    } else {
      const text = response.text.trim();
      yield { type: 'done', message: text };
      history.push({
        role: 'model',
        parts: [{ text }]
      });
      break;
    }
  }
}