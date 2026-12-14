-- Escala de dezembro/2026 (PDFs das lojas). F e férias viram folga; 6, 13 e 25 são folga coletiva.
-- Grava só os dias que diferem da folga fixa de cada pessoa. Em outros bancos não faz nada.
WITH esc(usuario, folgas) AS (VALUES
  ('rai.mateus', ARRAY[17,20,22,31]),
  ('robson.antonio', ARRAY[16,19,27,30]),
  ('fernanda.silva', ARRAY[15,17,21]),
  ('marlene.assis', ARRAY[16,20,23,29]),
  ('ivan.junio', ARRAY[17,20,26,27,28,29,30,31]),
  ('andre.luiz', ARRAY[17,20,23,29]),
  ('ana.fonseca', ARRAY[16,20,22,28]),
  ('carla.rafaella', ARRAY[14,17,21]),
  ('joab.fellipe', ARRAY[14,17,22]),
  ('johnatan.diego', ARRAY[15,20,23,29]),
  ('geovana.brandao', ARRAY[16,19,27,30]),
  ('karollyna.amorim', ARRAY[17,20,26]),
  ('luzivania.pereira', ARRAY[17,20,23,29])
), dias AS (
  SELECT u.organization_id, u.id AS user_id, DATE '2026-12-01' + (n - 1) AS dia,
         (n = ANY(e.folgas) OR n IN (6,13,25)) AS folga,
         (EXTRACT(dow FROM DATE '2026-12-01' + (n - 1))::int = ANY(u.folga_dias)) AS fixa
  FROM esc e JOIN users u ON u.username = e.usuario CROSS JOIN generate_series(1,31) n
), limpa AS (
  DELETE FROM escala_excecoes x USING dias d
  WHERE x.user_id = d.user_id AND x.date = d.dia AND d.folga = d.fixa
)
INSERT INTO escala_excecoes (organization_id, user_id, date, tipo)
SELECT organization_id, user_id, dia, (CASE WHEN folga THEN 'folga' ELSE 'trabalho' END) FROM dias WHERE folga <> fixa
ON CONFLICT (user_id, date) DO UPDATE SET tipo = EXCLUDED.tipo;
