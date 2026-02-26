/**
 * StatusBar — shows room info, connection status, and connected peer avatars.
 */
export default function StatusBar({ roomId, username, users, isConnected }) {
  const shareUrl = `${window.location.origin}${window.location.pathname}#${roomId}`;

  const handleCopy = () => {
    navigator.clipboard.writeText(shareUrl).catch(() => {});
  };

  return (
    <div className="status-bar">
      {/* Left: connection status + room */}
      <div className="status-left">
        <span className={`status-dot ${isConnected ? 'connected' : 'disconnected'}`} />
        <span className="status-label">{isConnected ? 'Connected' : 'Connecting…'}</span>
        <span className="status-divider">|</span>
        <span className="status-room">Room: <strong>{roomId}</strong></span>
        <button className="copy-btn" onClick={handleCopy} title="Copy invite link">
          <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5">
            <rect x="9" y="9" width="13" height="13" rx="2" ry="2" />
            <path d="M5 15H4a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h9a2 2 0 0 1 2 2v1" />
          </svg>
        </button>
      </div>

      {/* Right: peer avatars + you */}
      <div className="status-right">
        <span className="status-you">You: <strong>{username}</strong></span>
        <span className="status-divider">|</span>
        <div className="peer-avatars">
          {users.map((u) => (
            <div
              key={u.userId}
              className="peer-avatar"
              style={{ background: u.color }}
              title={u.username}
            >
              {u.username[0]}
            </div>
          ))}
        </div>
        <span className="peer-count">{users.length} peer{users.length !== 1 ? 's' : ''}</span>
      </div>
    </div>
  );
}
