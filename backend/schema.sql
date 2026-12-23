-- Run as MySQL root:  mysql -u root -p < schema.sql
CREATE DATABASE IF NOT EXISTS eventdb CHARACTER SET utf8mb4;
CREATE USER IF NOT EXISTS 'flaskuser'@'localhost' IDENTIFIED BY 'admin';
GRANT ALL PRIVILEGES ON eventdb.* TO 'flaskuser'@'localhost';
FLUSH PRIVILEGES;
USE eventdb;

CREATE TABLE IF NOT EXISTS users (
  id INT AUTO_INCREMENT PRIMARY KEY,
  name VARCHAR(100) NOT NULL,
  email VARCHAR(150) NOT NULL UNIQUE,
  password_hash VARCHAR(255) NOT NULL,
  phone VARCHAR(20),
  role ENUM('admin','user') NOT NULL DEFAULT 'user',
  account_status ENUM('active','inactive') NOT NULL DEFAULT 'inactive',
  otp VARCHAR(10),
  otp_expiry DATETIME,
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS events (
  id INT AUTO_INCREMENT PRIMARY KEY,
  owner_id INT NOT NULL,
  title VARCHAR(150) NOT NULL,
  description TEXT,
  event_type VARCHAR(50) DEFAULT 'Other',
  venue VARCHAR(200),
  event_date DATE NOT NULL,
  budget DECIMAL(12,2) NOT NULL DEFAULT 0,
  status ENUM('planned','ongoing','completed','cancelled') NOT NULL DEFAULT 'planned',
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  FOREIGN KEY (owner_id) REFERENCES users(id) ON DELETE CASCADE
);

CREATE TABLE IF NOT EXISTS guests (
  id INT AUTO_INCREMENT PRIMARY KEY,
  event_id INT NOT NULL,
  name VARCHAR(100) NOT NULL,
  email VARCHAR(150),
  phone VARCHAR(20),
  rsvp ENUM('pending','accepted','declined') NOT NULL DEFAULT 'pending',
  FOREIGN KEY (event_id) REFERENCES events(id) ON DELETE CASCADE
);

CREATE TABLE IF NOT EXISTS tasks (
  id INT AUTO_INCREMENT PRIMARY KEY,
  event_id INT NOT NULL,
  title VARCHAR(200) NOT NULL,
  assigned_to VARCHAR(100),
  due_date DATE,
  status ENUM('todo','in_progress','done') NOT NULL DEFAULT 'todo',
  FOREIGN KEY (event_id) REFERENCES events(id) ON DELETE CASCADE
);

CREATE TABLE IF NOT EXISTS expenses (
  id INT AUTO_INCREMENT PRIMARY KEY,
  event_id INT NOT NULL,
  description VARCHAR(200) NOT NULL,
  category VARCHAR(50) DEFAULT 'General',
  amount DECIMAL(12,2) NOT NULL,
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  FOREIGN KEY (event_id) REFERENCES events(id) ON DELETE CASCADE
);
