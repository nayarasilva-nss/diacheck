-- Medidas numa linguagem só (15/12/2026, a Nay: "grama vira kg e ml vira litro"): o que estava em g passa a kg e o que
-- estava em ml passa a L — no catálogo (o fator do ERP acompanha: 1 kg = 1000 g) e nas linhas de requisição (a
-- quantidade ÷ 1000). O tipo catalog_unit_measure continua aceitando g e ml; o aplicativo não oferece mais (lib/medidas.ts).
UPDATE catalog_items SET unit_measure = 'kg', erp_fator = erp_fator * 1000 WHERE unit_measure = 'g';--> statement-breakpoint
UPDATE catalog_items SET unit_measure = 'L', erp_fator = erp_fator * 1000 WHERE unit_measure = 'ml';--> statement-breakpoint
UPDATE requisicao_itens SET unidade_medida = 'kg', qtd_pedida = round(qtd_pedida / 1000, 3),
       qtd_conferida = round(qtd_conferida / 1000, 3), qtd_recebida = round(qtd_recebida / 1000, 3)
 WHERE unidade_medida = 'g';--> statement-breakpoint
UPDATE requisicao_itens SET unidade_medida = 'L', qtd_pedida = round(qtd_pedida / 1000, 3),
       qtd_conferida = round(qtd_conferida / 1000, 3), qtd_recebida = round(qtd_recebida / 1000, 3)
 WHERE unidade_medida = 'ml';
