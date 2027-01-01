CREATE TABLE weekly_summary (
    week_start DATE PRIMARY KEY,
    zone_id VARCHAR(64) NOT NULL,
    status VARCHAR(24) NOT NULL,
    updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP
);
CREATE INDEX idx_operation_kind_time ON study_operation(kind, created_at);
CREATE INDEX idx_verified_time ON game_leaderboard(verified, created_at);
