-- ============================================================
-- 打印版解锁与兑换码（MySQL 5.7）
-- 说明：免费可看词表、听写；付费解锁打印版式。
-- 兑换码按商品固定，不限设备；支持后台轮换并回收旧权限。
-- ============================================================

SET NAMES utf8mb4;

CREATE TABLE IF NOT EXISTS app_subject (
  id           BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
  token_hash   CHAR(64)        NOT NULL COMMENT '设备 token 的 SHA-256',
  status       TINYINT         NOT NULL DEFAULT 1 COMMENT '1=正常 0=停用',
  created_at   DATETIME        NOT NULL DEFAULT CURRENT_TIMESTAMP,
  last_seen_at DATETIME        DEFAULT NULL,
  PRIMARY KEY (id),
  UNIQUE KEY uk_token_hash (token_hash)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COMMENT='匿名设备身份';

CREATE TABLE IF NOT EXISTS sale_item (
  id             BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
  scope_mode     ENUM('book','all') NOT NULL COMMENT 'book=单册 all=全站',
  book_code      VARCHAR(64)     NOT NULL DEFAULT '' COMMENT '全站商品为空',
  title          VARCHAR(128)    NOT NULL,
  price_cents    INT             NOT NULL DEFAULT 0 COMMENT '展示价格，0=不显示',
  shop_url       VARCHAR(255)    NOT NULL DEFAULT '' COMMENT '小红书店铺/商品链接',
  active_code_id BIGINT UNSIGNED DEFAULT NULL COMMENT '当前生效兑换码',
  created_at     DATETIME        NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at     DATETIME        NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (id),
  UNIQUE KEY uk_scope (scope_mode, book_code),
  KEY idx_active_code (active_code_id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COMMENT='售卖项';

CREATE TABLE IF NOT EXISTS access_code (
  id              BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
  sale_item_id    BIGINT UNSIGNED NOT NULL,
  code_hash       CHAR(64)        NOT NULL COMMENT '规范化兑换码的 HMAC-SHA256',
  code_cipher     TEXT            NOT NULL COMMENT 'AES-256-GCM 密文，仅后台解密展示',
  version         INT             NOT NULL DEFAULT 1,
  status          ENUM('active','disabled') NOT NULL DEFAULT 'active',
  redeem_count    INT             NOT NULL DEFAULT 0,
  rotated_from_id BIGINT UNSIGNED DEFAULT NULL,
  created_at      DATETIME        NOT NULL DEFAULT CURRENT_TIMESTAMP,
  disabled_at     DATETIME        DEFAULT NULL,
  PRIMARY KEY (id),
  UNIQUE KEY uk_code_hash (code_hash),
  KEY idx_sale_status (sale_item_id, status)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COMMENT='固定兑换码历史';

CREATE TABLE IF NOT EXISTS entitlement (
  id             BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
  subject_id     BIGINT UNSIGNED NOT NULL,
  sale_item_id   BIGINT UNSIGNED NOT NULL,
  access_code_id BIGINT UNSIGNED NOT NULL,
  scope_mode     ENUM('book','all') NOT NULL,
  book_code      VARCHAR(64)     NOT NULL DEFAULT '',
  status         ENUM('active','revoked') NOT NULL DEFAULT 'active',
  created_at     DATETIME        NOT NULL DEFAULT CURRENT_TIMESTAMP,
  revoked_at     DATETIME        DEFAULT NULL,
  PRIMARY KEY (id),
  UNIQUE KEY uk_subject_code (subject_id, access_code_id),
  KEY idx_subject_status (subject_id, status),
  KEY idx_access_code (access_code_id, status),
  KEY idx_scope (scope_mode, book_code, status)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COMMENT='设备已解锁权限';

CREATE TABLE IF NOT EXISTS usage_log (
  id             BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
  subject_id     BIGINT UNSIGNED DEFAULT NULL,
  action         VARCHAR(24)     NOT NULL COMMENT 'redeem/print/rotate/disable/sync',
  sale_item_id   BIGINT UNSIGNED DEFAULT NULL,
  access_code_id BIGINT UNSIGNED DEFAULT NULL,
  book_code      VARCHAR(64)     DEFAULT NULL,
  meta_json      JSON            DEFAULT NULL,
  ip             VARCHAR(45)     DEFAULT NULL,
  ua             VARCHAR(255)    DEFAULT NULL,
  created_at     DATETIME        NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (id),
  KEY idx_action_time (action, created_at),
  KEY idx_subject (subject_id, created_at)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COMMENT='兑换与打印日志';

-- 初始化售卖项：已有教材 + 全站
INSERT IGNORE INTO sale_item (scope_mode, book_code, title)
SELECT 'book', book_code, MAX(book_name)
FROM textbook_unit
WHERE status = 1
GROUP BY book_code;

INSERT IGNORE INTO sale_item (scope_mode, book_code, title)
VALUES ('all', '', '全站永久打印解锁');
