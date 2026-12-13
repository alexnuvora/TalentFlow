-- Give every application question a stable id.
--
-- Some vacancies (for example the dual-fuel heating engineer role) store application_questions without
-- an id on each question. The application form and the submit-application function both key answers by
-- question id, so every question shared the key "undefined": typing in the first question filled in all
-- of the others, and the stored answers were meaningless.
--
-- The form and function now fall back to the same positional ids (q1, q2, ...) when a question has no
-- id, so this migration is not required for the fix to work. It makes the stored data consistent with it,
-- so anything reading answers by question id sees the same keys the form wrote. Existing ids are kept.
-- No application has been submitted for the affected vacancy, so there are no stored answers to migrate.

update public.jobs j
set application_questions = (
  select jsonb_agg(
    case when jsonb_typeof(t.q) = 'object' and not (t.q ? 'id')
         then t.q || jsonb_build_object('id', 'q' || t.ord)
         else t.q end
    order by t.ord)
  from jsonb_array_elements(j.application_questions) with ordinality as t(q, ord)
)
where jsonb_typeof(j.application_questions) = 'array'
  and exists (
    select 1 from jsonb_array_elements(j.application_questions) e(q)
    where jsonb_typeof(e.q) = 'object' and not (e.q ? 'id')
  );
