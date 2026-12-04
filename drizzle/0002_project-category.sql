ALTER TABLE "projects" ADD COLUMN "category" text DEFAULT 'project' NOT NULL;--> statement-breakpoint
-- Existing rows: the SIEM lab is home-lab practice and the CTF entry is challenge authoring, not projects.
UPDATE "projects" SET "category" = 'lab' WHERE "slug" = 'siem-lab' OR "showcase" = 'siem';--> statement-breakpoint
UPDATE "projects" SET "category" = 'ctf' WHERE "slug" = 'ctf-challenges' OR "showcase" = 'registry';--> statement-breakpoint
-- The old tagline repeated the new section title; replace it only if it was never edited in /admin.
UPDATE "projects"
SET "title" = 'Web exploitation challenges',
    "tagline" = 'Written for the BINUS Cyber Security Community; one ran in CSC CTF Contest 2026.'
WHERE "slug" = 'ctf-challenges'
  AND "title" = 'CTF challenges'
  AND "tagline" = 'Web exploitation challenges built to be broken, but only the intended way.';
