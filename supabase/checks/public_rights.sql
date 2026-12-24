-- Read-only. One row per problem; no rows = visitors and users hold only the
-- rights that the website uses, and a new table or function is closed. The list
-- of allowed rights is in the function (20261224180000_default_rights.sql).
select problem, object from public.public_rights_problems();
