-- Esercitazioni dei docenti (file HTML). Non serve importarla a mano: api/resources.php crea la tabella al primo uso.
SET NAMES utf8mb4;
CREATE TABLE IF NOT EXISTS resources (
  id          INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  user_id     INT UNSIGNED NOT NULL,
  subject     VARCHAR(50)  NOT NULL DEFAULT '',
  title       VARCHAR(150) NOT NULL,
  html        MEDIUMTEXT   NOT NULL,
  created_at  TIMESTAMP    NOT NULL DEFAULT CURRENT_TIMESTAMP,
  INDEX idx_user (user_id),
  CONSTRAINT fk_res_html_user FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
