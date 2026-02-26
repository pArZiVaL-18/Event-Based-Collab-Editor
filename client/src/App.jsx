import { useCollaboration } from './hooks/useCollaboration';
import Editor from './components/Editor';
import StatusBar from './components/StatusBar';

export default function App() {
  const {
    code,
    onCodeChange,
    onCursorChange,
    remoteCursors,
    users,
    roomId,
    username,
    isConnected,
  } = useCollaboration();

  return (
    <div className="app">
      <header className="app-header">
        <div className="app-logo">
          <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="#7c6af7" strokeWidth="2">
            <polyline points="16 18 22 12 16 6" />
            <polyline points="8 6 2 12 8 18" />
          </svg>
          <span>CollabCode</span>
        </div>
        <div className="app-header-right">
          <span className="lang-badge">JavaScript</span>
        </div>
      </header>

      <main className="app-main">
        <Editor
          code={code}
          onCodeChange={onCodeChange}
          onCursorChange={onCursorChange}
          remoteCursors={remoteCursors}
        />
      </main>

      <StatusBar
        roomId={roomId}
        username={username}
        users={users}
        isConnected={isConnected}
      />
    </div>
  );
}
