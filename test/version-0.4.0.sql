-- The database of version 0.4.0 with invented data. A test and the simulated phones open it with the newest version.
CREATE TABLE projects (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    type TEXT NOT NULL,
    name TEXT NOT NULL,
    colour INTEGER NOT NULL,
    start_day INTEGER NOT NULL,
    end_day INTEGER NOT NULL,
    finished_when TEXT NOT NULL,
    confirmed_on INTEGER,
    deleted_on INTEGER,
    details TEXT
  );
  CREATE TABLE tasks (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    project_id INTEGER NOT NULL,
    title TEXT NOT NULL,
    contribution INTEGER,
    day INTEGER,
    repeat INTEGER NOT NULL,
    planned_times INTEGER NOT NULL,
    priority INTEGER NOT NULL,
    habit_id INTEGER,
    result_name TEXT,
    standard REAL,
    reached INTEGER,
    result REAL,
    done_on INTEGER,
    share_when_done INTEGER,
    earned INTEGER,
    deleted_on INTEGER,
    details TEXT
  );
  CREATE TABLE settings (name TEXT PRIMARY KEY NOT NULL, value TEXT NOT NULL);
ALTER TABLE tasks ADD COLUMN due_day INTEGER;
  UPDATE tasks SET due_day = day WHERE repeat = 0 AND habit_id IS NULL;
  UPDATE tasks SET day = NULL WHERE done_on IS NULL;
ALTER TABLE tasks ADD COLUMN times_a_week INTEGER;
INSERT INTO projects (id, type, name, colour, start_day, end_day, finished_when) VALUES (1, 'custom', 'Old course', 1, 20900, 40000, 'I pass');
INSERT INTO projects (id, type, name, colour, start_day, end_day, finished_when) VALUES (2, 'custom', 'Stay strong', 0, 20900, 40000, 'I can do 10 pull-ups');
INSERT INTO tasks (id, project_id, title, repeat, planned_times, priority, done_on, day, due_day, share_when_done, earned) VALUES (1, 1, 'Test 1', 0, 0, 1, 20910, 20910, 20911, 50000, 50000);
INSERT INTO tasks (id, project_id, title, repeat, planned_times, priority, due_day) VALUES (2, 1, 'Test 2', 0, 0, 0, 39000);
INSERT INTO tasks (id, project_id, title, repeat, planned_times, priority, times_a_week, contribution) VALUES (3, 2, 'Gym', 0, 100, 0, 3, 0);
INSERT INTO tasks (id, project_id, title, repeat, planned_times, priority, habit_id, done_on, earned) VALUES (4, 2, '', 0, 0, 0, 3, 20912, 0);
PRAGMA user_version = 3;
