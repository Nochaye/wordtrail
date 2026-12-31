CREATE TABLE study_operation (
    user_id BIGINT NOT NULL,
    operation_id VARCHAR(64) NOT NULL,
    kind VARCHAR(16) NOT NULL,
    request_json TEXT NOT NULL,
    receipt_json TEXT NOT NULL,
    created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
    PRIMARY KEY (user_id, operation_id),
    FOREIGN KEY (user_id) REFERENCES sys_user(id) ON DELETE CASCADE
);

CREATE TABLE study_round (
    id VARCHAR(36) PRIMARY KEY,
    user_id BIGINT NOT NULL,
    version VARCHAR(32) NOT NULL,
    unit_label VARCHAR(128) NOT NULL,
    full_context VARCHAR(255) NOT NULL,
    difficulty VARCHAR(32) NOT NULL,
    platform VARCHAR(32) NOT NULL,
    questions TEXT NOT NULL,
    answers TEXT,
    score INT,
    max_score INT NOT NULL,
    entry_code VARCHAR(64) UNIQUE,
    created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (user_id) REFERENCES sys_user(id) ON DELETE CASCADE
);
