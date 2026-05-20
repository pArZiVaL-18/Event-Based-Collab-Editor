import { useEffect, useState } from "react";

/**
 * StatusBar — shows room info, connection status, connected peer avatars,
 * and a metrics export button for research data collection.
 */
export default function StatusBar({
    roomId,
    username,
    users,
    isConnected,
    logCount = 0,
    downloadCSV,
    downloadExcel,
    onUsernameChange,
}) {
    const shareUrl = `${window.location.origin}${window.location.pathname}#${roomId}`;
    const [draftUsername, setDraftUsername] = useState(username);
    const [showExportMenu, setShowExportMenu] = useState(false);

    useEffect(() => {
        setDraftUsername(username);
    }, [username]);

    const handleCopy = () => {
        navigator.clipboard.writeText(shareUrl).catch(() => {});
    };

    const commitUsername = () => {
        const normalized = draftUsername.trim();
        const changed = onUsernameChange?.(normalized);

        if (!normalized || changed === false) {
            setDraftUsername(username);
            return;
        }

        setDraftUsername(normalized);
    };

    return (
        <div className="status-bar">
            {/* Left: connection status + room */}
            <div className="status-left">
                <span
                    className={`status-dot ${isConnected ? "connected" : "disconnected"}`}
                />
                <span className="status-label">
                    {isConnected ? "Connected" : "Connecting…"}
                </span>
                <span className="status-divider">|</span>
                <span className="status-room">
                    Room: <strong>{roomId}</strong>
                </span>
                <button
                    className="copy-btn"
                    onClick={handleCopy}
                    title="Copy invite link"
                >
                    <svg
                        width="13"
                        height="13"
                        viewBox="0 0 24 24"
                        fill="none"
                        stroke="currentColor"
                        strokeWidth="2.5"
                    >
                        <rect
                            x="9"
                            y="9"
                            width="13"
                            height="13"
                            rx="2"
                            ry="2"
                        />
                        <path d="M5 15H4a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h9a2 2 0 0 1 2 2v1" />
                    </svg>
                </button>
            </div>

            {/* Right: metrics badge + peer avatars + you */}
            <div className="status-right">
                {/* Metrics export button group with dropup */}
                <div className="metrics-export-group">
                    <button
                        className={`metrics-btn ${logCount > 0 ? "has-logs" : ""}`}
                        onClick={() => setShowExportMenu(!showExportMenu)}
                        title={
                            logCount > 0
                                ? `Export ${logCount} event logs`
                                : "No events logged yet"
                        }
                        disabled={logCount === 0}
                    >
                        <svg
                            width="12"
                            height="12"
                            viewBox="0 0 24 24"
                            fill="none"
                            stroke="currentColor"
                            strokeWidth="2.5"
                        >
                            <path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4" />
                            <polyline points="7 10 12 15 17 10" />
                            <line x1="12" y1="15" x2="12" y2="3" />
                        </svg>
                        <span className="metrics-count">{logCount}</span>
                        <span className="metrics-label">Export</span>
                        <svg
                            className={`chevron-up ${showExportMenu ? "open" : ""}`}
                            width="10"
                            height="10"
                            viewBox="0 0 24 24"
                            fill="none"
                            stroke="currentColor"
                            strokeWidth="2.5"
                        >
                            <polyline points="18 15 12 9 6 15" />
                        </svg>
                    </button>
                    {showExportMenu && logCount > 0 && (
                        <div className="metrics-dropup">
                            <button
                                onClick={() => {
                                    downloadCSV();
                                    setShowExportMenu(false);
                                }}
                            >
                                <span>📄</span> CSV File (.csv)
                            </button>
                            <button
                                onClick={() => {
                                    downloadExcel();
                                    setShowExportMenu(false);
                                }}
                            >
                                <span>📊</span> Excel Sheet (.xls)
                            </button>
                        </div>
                    )}
                </div>

                <span className="status-divider">|</span>
                <label className="status-you-edit">
                    <span className="status-you">You:</span>
                    <input
                        className="status-name-input"
                        value={draftUsername}
                        onChange={(event) =>
                            setDraftUsername(event.target.value)
                        }
                        onBlur={commitUsername}
                        onKeyDown={(event) => {
                            if (event.key === "Enter") {
                                event.currentTarget.blur();
                            }
                            if (event.key === "Escape") {
                                setDraftUsername(username);
                                event.currentTarget.blur();
                            }
                        }}
                        maxLength={32}
                        aria-label="Your display name"
                    />
                </label>
                <span className="status-divider">|</span>
                <div className="peer-avatars">
                    {users.map((u) => (
                        <div
                            key={u.userId}
                            className="peer-avatar"
                            style={{ background: u.color }}
                            title={u.username}
                        >
                            {u.username?.[0] ?? "?"}
                        </div>
                    ))}
                </div>
                <span className="peer-count">
                    {users.length} peer{users.length !== 1 ? "s" : ""}
                </span>
            </div>
        </div>
    );
}
