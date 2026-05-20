import { useRef, useEffect } from 'react';
import { useCollaboration } from './hooks/useCollaboration';
import { useMetrics } from './hooks/useMetrics';
import socket from './socket';
import Editor from './components/Editor';
import StatusBar from './components/StatusBar';

export default function App() {
  const {
      code,
      onCodeChange,
      onCursorChange,
      onUsernameChange,
      remoteCursors,
      users,
      roomId,
      username,
      userId,
      isConnected,
  } = useCollaboration();

  // Keep a ref to the latest peer count so the metrics hook's socket event
  // handlers always see the current value without closing over stale state.
  const peerCountRef = useRef(users.length);
  useEffect(() => {
    peerCountRef.current = users.length;
  }, [users]);

  const { logCount, downloadCSV, downloadExcel } = useMetrics(socket, {
    userId,
    username,
    users,
    peerCount: users.length,
  });

  return (
      <div className="app">
          <header className="app-header">
              <div className="app-logo">
                  <svg
                      width="20"
                      height="20"
                      viewBox="0 0 24 24"
                      fill="none"
                      stroke="#7c6af7"
                      strokeWidth="2"
                  >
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
              onUsernameChange={onUsernameChange}
              users={users}
              isConnected={isConnected}
              logCount={logCount}
              downloadCSV={downloadCSV}
              downloadExcel={downloadExcel}
          />
      </div>
  );
}
