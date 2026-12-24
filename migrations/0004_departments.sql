-- Departments: a second level above collections (docs/store-departments.md §3,
-- owner request 2026-12-18). Everything starts hidden; the owner flips a
-- department to active in admin only after a real product lands in it and,
-- for the regulated departments, counsel has signed off.
--
-- Down note: D1 migrations do not roll back automatically. To undo this file
-- by hand, in order: DELETE FROM collections WHERE <new collection ids>;
-- UPDATE collections SET department_id is not removable without rebuilding
-- the table, so instead drop the two indexes below, ALTER TABLE collections
-- DROP COLUMN department_id, ALTER TABLE products DROP COLUMN
-- allowed_states / export_note / manufacturer (in that order), and
-- DROP TABLE departments. country_of_origin is NOT dropped: it arrived in
-- 0003_store_complete.sql, before this migration.
--
-- Products: allowed_states is a JSON array of US state codes. Per
-- docs/defense-mission.md §3 an empty array means no restriction outside
-- Defense & Protection, and ships nowhere inside it. export_note records any
-- export-control note on the item; manufacturer is recorded for supply-chain
-- checks (docs/store-departments.md §5). country_of_origin already exists
-- from 0003, so it is deliberately not re-added here (SQLite would error).

CREATE TABLE departments (
  id TEXT PRIMARY KEY,
  handle TEXT UNIQUE NOT NULL,
  title TEXT NOT NULL,
  description TEXT NOT NULL DEFAULT '',
  sort INTEGER NOT NULL DEFAULT 0,
  status TEXT NOT NULL DEFAULT 'hidden' CHECK (status IN ('hidden', 'active'))
);

ALTER TABLE collections ADD COLUMN department_id TEXT REFERENCES departments(id);

ALTER TABLE products ADD COLUMN allowed_states TEXT NOT NULL DEFAULT '[]';
ALTER TABLE products ADD COLUMN export_note TEXT NOT NULL DEFAULT '';
ALTER TABLE products ADD COLUMN manufacturer TEXT;

CREATE INDEX departments_status_sort_idx ON departments (status, sort);
CREATE INDEX collections_department_idx ON collections (department_id, sort);
-- A handle may appear at most once within a department. The global UNIQUE on
-- collections.handle from 0001 is stricter still and stays in force.
CREATE UNIQUE INDEX collections_department_handle_idx ON collections (department_id, handle);

-- The ten departments from docs/store-departments.md §2, all hidden, sort 1..10.
-- Descriptions are the section 2 "what goes in it" scope lines, not marketing
-- copy, and the Defense description states the passive-and-protective rule
-- from docs/defense-mission.md §3.
INSERT INTO departments (id, handle, title, description, sort, status) VALUES
  ('dept_electronics', 'electronics', 'Electronics', 'Finished consumer electronics', 1, 'hidden'),
  ('dept_maker_lab', 'maker-lab', 'Maker Lab', 'ESP32 and other dev boards, sensors, breakouts, kits, prototyping', 2, 'hidden'),
  ('dept_comms_rf', 'comms-rf', 'Comms & RF', 'Receive-only SDRs, antennas, LoRa/Meshtastic nodes, licensed-band radios (GMRS, amateur) with the licence notes', 3, 'hidden'),
  ('dept_field_power', 'field-power', 'Field & Power', 'Rugged EDC, lights, cases, portable power, solar, batteries', 4, 'hidden'),
  ('dept_security_privacy', 'security-privacy', 'Security & Privacy', 'Hardware security keys, Faraday bags, RFID shielding, privacy screens, secure storage', 5, 'hidden'),
  ('dept_software', 'software', 'Software', 'Patriotronix apps, firmware and digital downloads', 6, 'hidden'),
  ('dept_apparel', 'apparel', 'Apparel', 'Branded clothing and headwear', 7, 'hidden'),
  ('dept_home_decor', 'home-decor', 'Home & Decor', 'Branded and circuit-themed home goods', 8, 'hidden'),
  ('dept_arts', 'arts', 'Arts', 'Prints, PCB art, posters, stickers', 9, 'hidden'),
  ('dept_defense_protection', 'defense-protection', 'Defense & Protection', 'Passive and protective only: receive-only drone detection and alerting, body armor, helmets, eye and hearing protection, medical kits. US addresses only, with per-item state allowlists.', 10, 'hidden');

-- The six existing shelves from 0001 become collections in Electronics and
-- Maker Lab, as listed in section 2. Their ids, handles and sort stay put.
UPDATE collections SET department_id = 'dept_electronics'
  WHERE id IN ('col_pc', 'col_iot', 'col_audio');
UPDATE collections SET department_id = 'dept_maker_lab'
  WHERE id IN ('col_dev', 'col_robotics', 'col_tools');

-- New collections from section 2. Handles are unique (globally, per 0001, and
-- therefore within each department). Descriptions stay empty: the brief gives
-- no per-collection copy, and none is invented here.
INSERT INTO collections (id, handle, title, description, sort, department_id) VALUES
  ('col_kits_learning', 'kits-learning', 'Kits & learning', '', 7, 'dept_maker_lab'),
  ('col_sdr_receivers', 'sdr-receivers', 'SDR & receivers', '', 8, 'dept_comms_rf'),
  ('col_mesh_lora', 'mesh-lora', 'Mesh & LoRa', '', 9, 'dept_comms_rf'),
  ('col_antennas_cabling', 'antennas-cabling', 'Antennas & cabling', '', 10, 'dept_comms_rf'),
  ('col_everyday_carry', 'everyday-carry', 'Everyday carry', '', 11, 'dept_field_power'),
  ('col_portable_power_solar', 'portable-power-solar', 'Portable power & solar', '', 12, 'dept_field_power'),
  ('col_rugged_cases', 'rugged-cases', 'Rugged cases', '', 13, 'dept_field_power'),
  ('col_hardware_keys', 'hardware-keys', 'Hardware keys', '', 14, 'dept_security_privacy'),
  ('col_signal_shielding', 'signal-shielding', 'Signal shielding', '', 15, 'dept_security_privacy'),
  ('col_secure_storage', 'secure-storage', 'Secure storage', '', 16, 'dept_security_privacy'),
  ('col_apps_tools', 'apps-tools', 'Apps & tools', '', 17, 'dept_software'),
  ('col_firmware', 'firmware', 'Firmware', '', 18, 'dept_software'),
  ('col_digital_downloads', 'digital-downloads', 'Digital downloads', '', 19, 'dept_software'),
  ('col_apparel_tees_tops', 'tees-tops', 'Tees & tops', '', 20, 'dept_apparel'),
  ('col_apparel_outerwear', 'outerwear', 'Outerwear', '', 21, 'dept_apparel'),
  ('col_apparel_headwear', 'headwear', 'Headwear', '', 22, 'dept_apparel'),
  ('col_home_desk_workspace', 'desk-workspace', 'Desk & workspace', '', 23, 'dept_home_decor'),
  ('col_home_wall_decor', 'wall-decor', 'Wall & decor', '', 24, 'dept_home_decor'),
  ('col_home_drinkware', 'drinkware', 'Drinkware', '', 25, 'dept_home_decor'),
  ('col_arts_prints_posters', 'prints-posters', 'Prints & posters', '', 26, 'dept_arts'),
  ('col_arts_pcb_art', 'pcb-art', 'PCB art', '', 27, 'dept_arts'),
  ('col_arts_stickers_patches', 'stickers-patches', 'Stickers & patches', '', 28, 'dept_arts'),
  ('col_defense_drone_detection', 'drone-detection', 'Drone detection', '', 29, 'dept_defense_protection'),
  ('col_defense_armor_helmets', 'armor-helmets', 'Armor & helmets', '', 30, 'dept_defense_protection'),
  ('col_defense_eye_hearing', 'eye-hearing', 'Eye & hearing', '', 31, 'dept_defense_protection'),
  ('col_defense_medical', 'medical', 'Medical', '', 32, 'dept_defense_protection');
