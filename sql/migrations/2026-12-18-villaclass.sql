-- Migrazione Studio Esame → VillaClass (phpMyAdmin → oujnlxzw_studio → Importa).
-- Aggiunge solo la tabella dell'agenda: utenti, PIN, materiale e progressi restano invariati.
-- La tabella lab_log (vecchio Laboratorio) resta come archivio e non viene più scritta.
SET NAMES utf8mb4;

CREATE TABLE IF NOT EXISTS agenda_state (
  user_id     INT UNSIGNED NOT NULL PRIMARY KEY,
  data        MEDIUMTEXT   NOT NULL,
  revision    INT UNSIGNED NOT NULL DEFAULT 1,
  updated_at  TIMESTAMP    NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  CONSTRAINT fk_agenda_user FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
