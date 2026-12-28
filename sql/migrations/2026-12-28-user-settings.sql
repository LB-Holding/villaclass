-- Non serve importarla a mano: api/bootstrap.php crea la tabella al primo uso.
SET NAMES utf8mb4;
-- Lingua predefinita e ruolo amministratore. Separata da users, che è condivisa con Ryan AI.
CREATE TABLE IF NOT EXISTS user_settings (
  user_id   INT UNSIGNED NOT NULL PRIMARY KEY,
  language  CHAR(2)      NULL,                 -- it | de | en; NULL = mai impostata
  is_admin  TINYINT(1)   NOT NULL DEFAULT 0,   -- 1 = può gestire gli utenti
  CONSTRAINT fk_settings_user FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
