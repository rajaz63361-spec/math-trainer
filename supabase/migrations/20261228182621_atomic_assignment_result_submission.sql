create or replace function public.submit_assignment_result(
  p_assignment_student_id uuid,
  p_correct_count integer,
  p_total_count integer,
  p_duration_seconds integer
)
returns jsonb
language plpgsql
security invoker
set search_path = ''
as $function$
declare
  v_student_id uuid;
  v_status text;
  v_question_count integer;
  v_result_id uuid;
begin
  if auth.uid() is null then
    raise exception 'Authentication required';
  end if;

  if p_correct_count is null
     or p_total_count is null
     or p_duration_seconds is null
     or p_total_count < 1
     or p_correct_count < 0
     or p_correct_count > p_total_count
     or p_duration_seconds < 0 then
    raise exception 'Invalid result values';
  end if;

  select s.student_id, s.status, a.question_count
    into v_student_id, v_status, v_question_count
  from public.assignment_students as s
  join public.assignments as a on a.id = s.assignment_id
  where s.id = p_assignment_student_id
  for update of s;

  if not found or v_student_id <> auth.uid() then
    raise exception 'Assignment not found for this student';
  end if;

  if v_status not in ('started', 'completed') then
    raise exception 'Assignment has not been started';
  end if;

  if p_total_count <> v_question_count then
    raise exception 'Submitted question count does not match the assignment';
  end if;

  insert into public.results (
    assignment_student_id,
    correct_count,
    total_count,
    duration_seconds,
    completed_at
  )
  values (
    p_assignment_student_id,
    p_correct_count,
    p_total_count,
    p_duration_seconds,
    pg_catalog.now()
  )
  on conflict (assignment_student_id) do nothing
  returning id into v_result_id;

  if v_result_id is null then
    select r.id into v_result_id
    from public.results as r
    where r.assignment_student_id = p_assignment_student_id;

    if v_result_id is null then
      raise exception 'Result could not be confirmed';
    end if;
  end if;

  update public.assignment_students
  set status = 'completed'
  where id = p_assignment_student_id
    and student_id = auth.uid()
  returning status into v_status;

  if v_status <> 'completed' then
    raise exception 'Assignment completion could not be confirmed';
  end if;

  return pg_catalog.jsonb_build_object(
    'success', true,
    'assignment_student_id', p_assignment_student_id,
    'result_id', v_result_id,
    'status', 'completed'
  );
end;
$function$;

revoke all on function public.submit_assignment_result(uuid, integer, integer, integer) from public, anon, authenticated;
grant execute on function public.submit_assignment_result(uuid, integer, integer, integer) to authenticated;
