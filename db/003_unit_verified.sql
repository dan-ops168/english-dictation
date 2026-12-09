-- 单元人工核对标记
ALTER TABLE textbook_unit
  ADD COLUMN verified TINYINT NOT NULL DEFAULT 0 COMMENT '1=已人工核对与教材同步' AFTER status,
  ADD COLUMN verified_at DATETIME NULL DEFAULT NULL COMMENT '核对时间' AFTER verified;
