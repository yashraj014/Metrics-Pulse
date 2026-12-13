-- Migration 011: Add plan tier and updated_at to users
ALTER TABLE users 
ADD COLUMN IF NOT EXISTS plan VARCHAR(50) NOT NULL DEFAULT 'developer';

ALTER TABLE users 
ADD COLUMN IF NOT EXISTS updated_at TIMESTAMPTZ NOT NULL DEFAULT now();
