alter table public.rounds drop constraint rounds_rule_check;
alter table public.rounds add constraint rounds_rule_check check (rule in ('ROW_OR_COLUMN', 'DIAGONAL', 'FOUR_CORNERS', 'FULL_CARD'));
