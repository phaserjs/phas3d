import React from 'react';
import Editor from '@monaco-editor/react';

//  Read-only Monaco viewer for the active example's source. Lives inside
//  `ExampleHost` and is mounted lazily (only when the user flips the
//  Game/Code toggle), so the Monaco bundle does not load on the home page.
//  The editor is configured to look like a syntax-highlighted listing
//  rather than an editable IDE: minimap and word wrap off, line numbers
//  on, the readonly flag locks input, and we strip context menu items
//  that imply editability.
export default function CodePanel ({ source, language = 'javascript', filename }) {
    return (
        <div className="code-panel">
            {filename && (
                <div className="code-panel-filename">
                    <code>{filename}</code>
                </div>
            )}
            <Editor
                height="100%"
                defaultLanguage={language}
                language={language}
                theme="vs-dark"
                value={source}
                options={{
                    readOnly: true,
                    domReadOnly: true,
                    automaticLayout: true,
                    minimap: { enabled: false },
                    fontSize: 12,
                    fontFamily: 'ui-monospace, Menlo, Consolas, monospace',
                    lineNumbers: 'on',
                    scrollBeyondLastLine: false,
                    smoothScrolling: true,
                    renderLineHighlight: 'all',
                    wordWrap: 'off',
                    contextmenu: false,
                    folding: true,
                    glyphMargin: false,
                    bracketPairColorization: { enabled: true }
                }}
            />
        </div>
    );
}
