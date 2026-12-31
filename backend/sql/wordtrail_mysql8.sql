-- 仅创建空库。表、约束及旧数据升级由 Spring 启动时的 Flyway 迁移统一管理。
CREATE DATABASE IF NOT EXISTS `wordtrail`
  DEFAULT CHARACTER SET utf8mb4
  DEFAULT COLLATE utf8mb4_unicode_ci;
