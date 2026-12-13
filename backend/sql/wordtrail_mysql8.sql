-- ============================================================================
-- 单词探险队 (Word Trail) - MySQL 8.0 完整数据库初始化脚本 (6张核心关系表)
-- 适用场景：小学低龄(1~2年级新起点早教启蒙)与中年级(3~4年级PEP)多端同步英语学习平台
-- ============================================================================

CREATE DATABASE IF NOT EXISTS `wordtrail`
  DEFAULT CHARACTER SET utf8mb4
  DEFAULT COLLATE utf8mb4_unicode_ci;

USE `wordtrail`;

-- 1. 系统用户表 (支持学生 STUDENT / 教师 TEACHER 角色及 Web/Android/小程序三端标识)
CREATE TABLE IF NOT EXISTS `sys_user` (
    `id` BIGINT NOT NULL AUTO_INCREMENT COMMENT '主键ID',
    `username` VARCHAR(64) NOT NULL COMMENT '登录账号',
    `password_hash` VARCHAR(128) NOT NULL COMMENT 'SHA-256密码摘要',
    `nickname` VARCHAR(64) NOT NULL COMMENT '显示昵称',
    `role` VARCHAR(32) NOT NULL DEFAULT 'STUDENT' COMMENT '角色: STUDENT/TEACHER',
    `grade_label` VARCHAR(64) NOT NULL DEFAULT '一年级(2)班' COMMENT '班级标签',
    `avatar` VARCHAR(32) NOT NULL DEFAULT '🦊' COMMENT '趣味头像Emoji',
    `last_platform` VARCHAR(32) NOT NULL DEFAULT 'WEB' COMMENT '最近登录端: WEB/ANDROID/MINIPROGRAM',
    `created_at` DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP COMMENT '注册时间',
    PRIMARY KEY (`id`),
    UNIQUE KEY `uk_sys_user_username` (`username`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci COMMENT='系统用户表';

-- 2. 多端学习进度与精灵图鉴同步表
CREATE TABLE IF NOT EXISTS `user_study_sync` (
    `user_id` BIGINT NOT NULL COMMENT '关联用户ID',
    `yellow_stars` INT NOT NULL DEFAULT 0 COMMENT '黄星累计数量',
    `rainbow_stars` INT NOT NULL DEFAULT 0 COMMENT '彩虹星累计数量',
    `tarot_json` TEXT NOT NULL COMMENT '收集卡片图鉴JSON',
    `last_platform` VARCHAR(32) NOT NULL DEFAULT 'WEB' COMMENT '最后同步端',
    `updated_at` DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP COMMENT '同步时间',
    PRIMARY KEY (`user_id`),
    CONSTRAINT `fk_sync_user` FOREIGN KEY (`user_id`) REFERENCES `sys_user` (`id`) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci COMMENT='多端学习进度同步表';

-- 3. 跨端闯关荣誉排行榜表
CREATE TABLE IF NOT EXISTS `game_leaderboard` (
    `id` BIGINT NOT NULL AUTO_INCREMENT COMMENT '主键ID',
    `entry_code` VARCHAR(64) NOT NULL COMMENT '榜单记录唯一编码',
    `name` VARCHAR(64) NOT NULL COMMENT '小探险家昵称',
    `avatar` VARCHAR(32) NOT NULL DEFAULT '🦊' COMMENT '头像Emoji',
    `unit_label` VARCHAR(128) NOT NULL COMMENT '闯关单元简称',
    `full_context` VARCHAR(255) NOT NULL COMMENT '教材册次与单元完整描述',
    `difficulty` VARCHAR(32) NOT NULL DEFAULT 'easy' COMMENT '难度: easy/normal/hard',
    `platform` VARCHAR(32) NOT NULL DEFAULT 'WEB' COMMENT '来源终端: WEB/ANDROID/MINIPROGRAM',
    `score` INT NOT NULL DEFAULT 0 COMMENT '闯关得分',
    `max_score` INT NOT NULL DEFAULT 100 COMMENT '满分分值',
    `created_at` DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP COMMENT '上榜时间',
    PRIMARY KEY (`id`),
    UNIQUE KEY `uk_leaderboard_code` (`entry_code`),
    KEY `idx_leaderboard_score` (`score` DESC, `created_at` DESC)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci COMMENT='跨端闯关排行榜表';

-- 4. 学生智能错题本表
CREATE TABLE IF NOT EXISTS `user_wrong_word` (
    `id` BIGINT NOT NULL AUTO_INCREMENT COMMENT '主键ID',
    `username` VARCHAR(64) NOT NULL COMMENT '学生账号',
    `word` VARCHAR(64) NOT NULL COMMENT '英文单词',
    `zh` VARCHAR(128) NOT NULL COMMENT '中文释义',
    `book_name` VARCHAR(128) NOT NULL DEFAULT '一年级上册(新起点)' COMMENT '所属教材册次',
    `unit_name` VARCHAR(128) NOT NULL DEFAULT 'Unit 1 School' COMMENT '所属单元',
    `wrong_count` INT NOT NULL DEFAULT 1 COMMENT '累计答错次数',
    `mastered` TINYINT(1) NOT NULL DEFAULT 0 COMMENT '是否已攻克(0未掌握,1已掌握)',
    `last_wrong_at` DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP COMMENT '最近答错时间',
    PRIMARY KEY (`id`),
    UNIQUE KEY `uk_user_word` (`username`, `word`),
    KEY `idx_wrong_username` (`username`, `mastered`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci COMMENT='学生智能错题本表';

-- 5. 教师自定义拓展词库表
CREATE TABLE IF NOT EXISTS `edu_custom_word` (
    `id` BIGINT NOT NULL AUTO_INCREMENT COMMENT '主键ID',
    `grade_level` VARCHAR(32) NOT NULL COMMENT '适用年级(如一年级/二年级)',
    `book_name` VARCHAR(128) NOT NULL COMMENT '教材名称',
    `unit_name` VARCHAR(128) NOT NULL COMMENT '单元名称',
    `word` VARCHAR(64) NOT NULL COMMENT '英文单词',
    `zh` VARCHAR(128) NOT NULL COMMENT '中文释义',
    `created_by` VARCHAR(64) NOT NULL DEFAULT 'teacher' COMMENT '创建教师账号',
    `created_at` DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP COMMENT '创建时间',
    PRIMARY KEY (`id`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci COMMENT='教师自定义拓展词库表';

-- 6. Spring AOP 系统操作审计日志表
CREATE TABLE IF NOT EXISTS `sys_oper_log` (
    `id` BIGINT NOT NULL AUTO_INCREMENT COMMENT '日志ID',
    `module` VARCHAR(64) NOT NULL COMMENT '业务模块',
    `action` VARCHAR(128) NOT NULL COMMENT '操作内容',
    `method` VARCHAR(128) NOT NULL COMMENT 'Java方法签名',
    `ip` VARCHAR(64) NOT NULL DEFAULT '127.0.0.1' COMMENT '请求IP',
    `username` VARCHAR(64) NOT NULL DEFAULT 'guest' COMMENT '操作人账号',
    `cost_ms` BIGINT NOT NULL DEFAULT 0 COMMENT '执行耗时(毫秒)',
    `created_at` DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP COMMENT '记录时间',
    PRIMARY KEY (`id`),
    KEY `idx_oper_log_time` (`created_at` DESC)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci COMMENT='系统操作审计日志表';

-- ============================================================================
-- 初始化演示种子数据 (默认密码均为 123456，SHA-256 = 8d969eef6ecad3c29a3a629280e686cf0c3f5d5a86aff3ca12020c923adc6c92)
-- ============================================================================
INSERT IGNORE INTO `sys_user` (`id`, `username`, `password_hash`, `nickname`, `role`, `grade_label`, `avatar`, `last_platform`) VALUES
(1, 'xiaoman', '8d969eef6ecad3c29a3a629280e686cf0c3f5d5a86aff3ca12020c923adc6c92', '小满同学', 'STUDENT', '一年级(2)班', '🦊', 'WEB'),
(2, 'lele', '8d969eef6ecad3c29a3a629280e686cf0c3f5d5a86aff3ca12020c923adc6c92', '乐乐同学', 'STUDENT', '二年级(1)班', '🐼', 'MINIPROGRAM'),
(3, 'teacher', '8d969eef6ecad3c29a3a629280e686cf0c3f5d5a86aff3ca12020c923adc6c92', '李老师', 'TEACHER', '小学英语组', '🦉', 'WEB');

INSERT IGNORE INTO `user_study_sync` (`user_id`, `yellow_stars`, `rainbow_stars`, `tarot_json`, `last_platform`) VALUES
(1, 36, 5, '{"0":true,"1":true,"3":true,"5":true}', 'WEB'),
(2, 28, 3, '{"0":true,"2":true,"4":true}', 'MINIPROGRAM');

INSERT IGNORE INTO `game_leaderboard` (`entry_code`, `name`, `avatar`, `unit_label`, `full_context`, `difficulty`, `platform`, `score`, `max_score`) VALUES
('lb_seed_101', '小满同学', '🦊', 'Unit 1 School', '一年级上册(新起点) · Unit 1 School', 'easy', 'WEB', 100, 100),
('lb_seed_102', '乐乐同学', '🐼', 'Unit 4 In the Community', '二年级上册(新起点) · Unit 4 In the Community', 'normal', 'MINIPROGRAM', 96, 100),
('lb_seed_103', '朵朵宝贝', '🐰', 'Unit 3 Animals', '一年级上册(新起点) · Unit 3 Animals', 'easy', 'ANDROID', 95, 100),
('lb_seed_104', '浩浩队长', '🦁', 'Unit 2 Weather', '二年级下册(新起点) · Unit 2 Weather', 'normal', 'WEB', 92, 100),
('lb_seed_105', '糖果小星', '🐱', 'Unit 2 Colours', '三年级上册(PEP) · Unit 2 Colours', 'hard', 'MINIPROGRAM', 90, 100),
('lb_seed_106', '酷酷阿泽', '🐯', 'Unit 4 At the farm', '四年级下册(PEP) · Unit 4 At the farm', 'hard', 'ANDROID', 88, 100);

INSERT IGNORE INTO `user_wrong_word` (`username`, `word`, `zh`, `book_name`, `unit_name`, `wrong_count`, `mastered`) VALUES
('xiaoman', 'pencil', '铅笔', '一年级上册(新起点)', 'Unit 1 School', 3, 0),
('xiaoman', 'ruler', '尺子', '一年级上册(新起点)', 'Unit 1 School', 2, 0),
('xiaoman', 'monkey', '猴子', '一年级上册(新起点)', 'Unit 3 Animals', 2, 0),
('xiaoman', 'apple', '苹果', '一年级上册(新起点)', 'Unit 6 Fruit', 1, 0),
('xiaoman', 'yellow', '黄色', '一年级上册(新起点)', 'Unit 5 Colours', 1, 1),
('guest', 'pencil', '铅笔', '一年级上册(新起点)', 'Unit 1 School', 2, 0),
('guest', 'monkey', '猴子', '一年级上册(新起点)', 'Unit 3 Animals', 1, 0);

INSERT IGNORE INTO `edu_custom_word` (`grade_level`, `book_name`, `unit_name`, `word`, `zh`, `created_by`) VALUES
('一年级', '一年级上册(新起点)', 'Unit 1 School', 'crayon', '蜡笔', 'teacher'),
('二年级', '二年级上册(新起点)', 'Unit 3 My Friends', 'helpful', '乐于助人的', 'teacher');
