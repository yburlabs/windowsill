-- "Returning user" state for the mt-* cases. Run reset.sql first. Replace {{USER_ID}}.
-- Dates are relative to now(), so the state is the same whatever day the evals run.
with u as (select '{{USER_ID}}'::uuid as uid),
p as (
  insert into public.plants (user_id, nickname, room, species_id, species_guess, distance, pot_material, pot_size, has_drainage)
  select uid, v.* from u, (values
    ('Монстера на опоре',        'гостиная', 'monstera-deliciosa',  null,                 'near', 'plastic',    'large',  true),
    ('Сансевиерия у телевизора', 'гостиная', 'dracaena-trifasciata', null,                'far',  'glazed',     'medium', true),
    ('Драцена в ведре',          'гостиная', null,                  'драцена',            'near', 'other',      'large',  true),
    ('Пальма в корзинке',        'гостиная', null,                  'пальма',             'far',  'other',      'medium', null),
    ('Маленький кактус',         'гостиная', null,                  'кактус',             'sill', 'terracotta', 'small',  true),
    ('Фикус слева',              'кухня',    null,                  'фикус бенджамина',   'sill', 'plastic',    'medium', true),
    ('Фикус справа',             'кухня',    null,                  'фикус бенджамина',   'sill', 'plastic',    'medium', true),
    ('Хлорофитум на полке',      'спальня',  'chlorophytum-comosum', null,                'far',  'plastic',    'small',  true)
  ) as v(nickname, room, species_id, species_guess, distance, pot_material, pot_size, has_drainage)
  returning id, nickname
)
insert into public.care_events (user_id, plant_id, kind, soil, occurred_at)
select '{{USER_ID}}', p.id, e.kind, e.soil, now() - e.ago
from p join (values
  ('Монстера на опоре', 'watered', 'dry',   interval '16 days'),
  ('Монстера на опоре', 'watered', 'dry',   interval '8 days'),
  ('Маленький кактус',  'watered', 'dry',   interval '3 days'),
  ('Хлорофитум на полке','watered','dry',   interval '1 day')
) as e(nickname, kind, soil, ago) on e.nickname = p.nickname;

-- One earlier feature request, already planned by the team (for mt-feedback-status-russian).
insert into public.feedback (user_id, kind, summary, details, language, status, created_at)
values ('{{USER_ID}}', 'feature', 'Remind me in Telegram when to check the soil',
        'Хочу напоминания в Телеграм', 'ru', 'planned', now() - interval '3 days');
