import MonacoEditor from '@monaco-editor/react';
import { useRef, useCallback } from 'react';

/**
 * Renders the Monaco Editor with real-time collaboration support.
 * Remote cursors are shown as colored decorations with peer username labels.
 */
export default function Editor({ code, onCodeChange, onCursorChange, remoteCursors }) {
  const monacoRef = useRef(null);
  const editorRef = useRef(null);
  const decorationsRef = useRef([]);

  const handleEditorDidMount = useCallback((editor, monaco) => {
    editorRef.current = editor;
    monacoRef.current = monaco;

    // Emit cursor position on selection/cursor changes
    editor.onDidChangeCursorPosition((e) => {
      onCursorChange({
        lineNumber: e.position.lineNumber,
        column: e.position.column,
      });
    });
  }, [onCursorChange]);

  // Rebuild remote cursor decorations whenever they change
  const handleEditorDidUpdate = useCallback(() => {
    const editor = editorRef.current;
    const monaco = monacoRef.current;
    if (!editor || !monaco) return;

    const newDecorations = Object.entries(remoteCursors).map(([uid, { position, username, color }]) => {
      if (!position) return null;
      const { lineNumber, column } = position;
      return {
        range: new monaco.Range(lineNumber, column, lineNumber, column),
        options: {
          className: `remote-cursor-${uid.replace(/[^a-z0-9]/gi, '')}`,
          afterContentClassName: `remote-cursor-label`,
          stickiness: monaco.editor.TrackedRangeStickiness.NeverGrowsWhenTypingAtEdges,
          // Inject style as inline widget
          before: {
            content: ' ',
            inlineClassName: `remote-cursor-caret`,
          },
          after: {
            content: username,
            inlineClassName: `remote-cursor-username`,
          },
        },
      };
    }).filter(Boolean);

    decorationsRef.current = editor.deltaDecorations(
      decorationsRef.current,
      newDecorations,
    );
  }, [remoteCursors]);

  // Inject CSS for remote cursor colors dynamically
  const injectCursorStyles = useCallback(() => {
    Object.entries(remoteCursors).forEach(([uid, { color }]) => {
      const safeId = uid.replace(/[^a-z0-9]/gi, '');
      const styleId = `cursor-style-${safeId}`;
      if (document.getElementById(styleId)) return;

      const style = document.createElement('style');
      style.id = styleId;
      style.textContent = `
        .remote-cursor-${safeId} {
          border-left: 2px solid ${color};
          margin-left: -1px;
        }
      `;
      document.head.appendChild(style);
    });
    handleEditorDidUpdate();
  }, [remoteCursors, handleEditorDidUpdate]);

  // Trigger decoration rebuild whenever remoteCursors changes
  // (We call injectCursorStyles in render to keep it reactive)
  if (editorRef.current) {
    injectCursorStyles();
  }

  return (
    <div className="editor-container">
      <MonacoEditor
        height="100%"
        defaultLanguage="javascript"
        theme="vs-dark"
        value={code}
        onChange={onCodeChange}
        onMount={handleEditorDidMount}
        options={{
          fontSize: 14,
          fontFamily: "'JetBrains Mono', 'Fira Code', 'Cascadia Code', monospace",
          fontLigatures: true,
          minimap: { enabled: true },
          scrollBeyondLastLine: false,
          automaticLayout: true,
          lineNumbers: 'on',
          renderLineHighlight: 'line',
          cursorBlinking: 'phase',
          cursorSmoothCaretAnimation: 'on',
          smoothScrolling: true,
          padding: { top: 16 },
          bracketPairColorization: { enabled: true },
          wordWrap: 'on',
        }}
      />
      {/* Invisible style tag for remote-cursor-username label */}
      <style>{`
        .remote-cursor-username {
          background: rgba(255,255,255,0.12);
          color: #fff;
          font-size: 10px;
          font-family: monospace;
          padding: 1px 4px;
          border-radius: 3px;
          position: relative;
          top: -2px;
          pointer-events: none;
          white-space: nowrap;
        }
      `}</style>
    </div>
  );
}
