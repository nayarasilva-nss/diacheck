-- Trava no banco: um registro não pode apontar para algo de OUTRA empresa.
-- Complementa as conferências do aplicativo: mesmo que uma tela ou ação esqueça de
-- conferir, o banco recusa. Só vale para gravações novas (dados atuais não são mexidos).
-- Vazio (NULL) é sempre aceito; master sem empresa não é conferido.

CREATE OR REPLACE FUNCTION public.trava_mesma_empresa() RETURNS trigger AS $$
DECLARE
  col text := TG_ARGV[0];
  pai text := TG_ARGV[1];
  via_col text := TG_ARGV[2];
  via_tab text := TG_ARGV[3];
  ref_id integer;
  org_filho integer;
  org_pai integer;
BEGIN
  ref_id := NULLIF(to_jsonb(NEW) ->> col, '')::integer;
  IF ref_id IS NULL THEN RETURN NEW; END IF;
  IF via_col IS NULL OR via_col = '' THEN
    org_filho := NULLIF(to_jsonb(NEW) ->> 'organization_id', '')::integer;
  ELSE
    EXECUTE format('select organization_id from %I where id = $1', via_tab)
      INTO org_filho USING NULLIF(to_jsonb(NEW) ->> via_col, '')::integer;
  END IF;
  IF org_filho IS NULL THEN RETURN NEW; END IF;
  EXECUTE format('select organization_id from %I where id = $1', pai) INTO org_pai USING ref_id;
  IF org_pai IS NOT NULL AND org_pai <> org_filho THEN
    RAISE EXCEPTION 'Isolamento entre empresas: % em % aponta para % de outra empresa', col, TG_TABLE_NAME, pai
      USING ERRCODE = '23514';
  END IF;
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;
--> statement-breakpoint
DROP TRIGGER IF EXISTS "trava_checklist_types_assigned_user_id" ON "checklist_types";
--> statement-breakpoint
CREATE TRIGGER "trava_checklist_types_assigned_user_id" BEFORE INSERT OR UPDATE OF "assigned_user_id" ON "checklist_types" FOR EACH ROW EXECUTE FUNCTION public.trava_mesma_empresa('assigned_user_id', 'users', '', '');
--> statement-breakpoint
DROP TRIGGER IF EXISTS "trava_checklist_types_job_function_id" ON "checklist_types";
--> statement-breakpoint
CREATE TRIGGER "trava_checklist_types_job_function_id" BEFORE INSERT OR UPDATE OF "job_function_id" ON "checklist_types" FOR EACH ROW EXECUTE FUNCTION public.trava_mesma_empresa('job_function_id', 'job_functions', '', '');
--> statement-breakpoint
DROP TRIGGER IF EXISTS "trava_history_user_id" ON "history";
--> statement-breakpoint
CREATE TRIGGER "trava_history_user_id" BEFORE INSERT OR UPDATE OF "user_id" ON "history" FOR EACH ROW EXECUTE FUNCTION public.trava_mesma_empresa('user_id', 'users', '', '');
--> statement-breakpoint
DROP TRIGGER IF EXISTS "trava_users_job_function_id" ON "users";
--> statement-breakpoint
CREATE TRIGGER "trava_users_job_function_id" BEFORE INSERT OR UPDATE OF "job_function_id" ON "users" FOR EACH ROW EXECUTE FUNCTION public.trava_mesma_empresa('job_function_id', 'job_functions', '', '');
--> statement-breakpoint
DROP TRIGGER IF EXISTS "trava_users_unit_id" ON "users";
--> statement-breakpoint
CREATE TRIGGER "trava_users_unit_id" BEFORE INSERT OR UPDATE OF "unit_id" ON "users" FOR EACH ROW EXECUTE FUNCTION public.trava_mesma_empresa('unit_id', 'units', '', '');
--> statement-breakpoint
DROP TRIGGER IF EXISTS "trava_filleting_records_unit_id" ON "filleting_records";
--> statement-breakpoint
CREATE TRIGGER "trava_filleting_records_unit_id" BEFORE INSERT OR UPDATE OF "unit_id" ON "filleting_records" FOR EACH ROW EXECUTE FUNCTION public.trava_mesma_empresa('unit_id', 'units', '', '');
--> statement-breakpoint
DROP TRIGGER IF EXISTS "trava_filleting_records_user_id" ON "filleting_records";
--> statement-breakpoint
CREATE TRIGGER "trava_filleting_records_user_id" BEFORE INSERT OR UPDATE OF "user_id" ON "filleting_records" FOR EACH ROW EXECUTE FUNCTION public.trava_mesma_empresa('user_id', 'users', '', '');
--> statement-breakpoint
DROP TRIGGER IF EXISTS "trava_resto_ingesta_records_unit_id" ON "resto_ingesta_records";
--> statement-breakpoint
CREATE TRIGGER "trava_resto_ingesta_records_unit_id" BEFORE INSERT OR UPDATE OF "unit_id" ON "resto_ingesta_records" FOR EACH ROW EXECUTE FUNCTION public.trava_mesma_empresa('unit_id', 'units', '', '');
--> statement-breakpoint
DROP TRIGGER IF EXISTS "trava_resto_ingesta_records_user_id" ON "resto_ingesta_records";
--> statement-breakpoint
CREATE TRIGGER "trava_resto_ingesta_records_user_id" BEFORE INSERT OR UPDATE OF "user_id" ON "resto_ingesta_records" FOR EACH ROW EXECUTE FUNCTION public.trava_mesma_empresa('user_id', 'users', '', '');
--> statement-breakpoint
DROP TRIGGER IF EXISTS "trava_documents_created_by" ON "documents";
--> statement-breakpoint
CREATE TRIGGER "trava_documents_created_by" BEFORE INSERT OR UPDATE OF "created_by" ON "documents" FOR EACH ROW EXECUTE FUNCTION public.trava_mesma_empresa('created_by', 'users', '', '');
--> statement-breakpoint
DROP TRIGGER IF EXISTS "trava_anomalies_unit_id" ON "anomalies";
--> statement-breakpoint
CREATE TRIGGER "trava_anomalies_unit_id" BEFORE INSERT OR UPDATE OF "unit_id" ON "anomalies" FOR EACH ROW EXECUTE FUNCTION public.trava_mesma_empresa('unit_id', 'units', '', '');
--> statement-breakpoint
DROP TRIGGER IF EXISTS "trava_anomalies_user_id" ON "anomalies";
--> statement-breakpoint
CREATE TRIGGER "trava_anomalies_user_id" BEFORE INSERT OR UPDATE OF "user_id" ON "anomalies" FOR EACH ROW EXECUTE FUNCTION public.trava_mesma_empresa('user_id', 'users', '', '');
--> statement-breakpoint
DROP TRIGGER IF EXISTS "trava_shift_log_pendencias_shift_log_id" ON "shift_log_pendencias";
--> statement-breakpoint
CREATE TRIGGER "trava_shift_log_pendencias_shift_log_id" BEFORE INSERT OR UPDATE OF "shift_log_id" ON "shift_log_pendencias" FOR EACH ROW EXECUTE FUNCTION public.trava_mesma_empresa('shift_log_id', 'shift_logs', '', '');
--> statement-breakpoint
DROP TRIGGER IF EXISTS "trava_shift_logs_unit_id" ON "shift_logs";
--> statement-breakpoint
CREATE TRIGGER "trava_shift_logs_unit_id" BEFORE INSERT OR UPDATE OF "unit_id" ON "shift_logs" FOR EACH ROW EXECUTE FUNCTION public.trava_mesma_empresa('unit_id', 'units', '', '');
--> statement-breakpoint
DROP TRIGGER IF EXISTS "trava_shift_logs_user_id" ON "shift_logs";
--> statement-breakpoint
CREATE TRIGGER "trava_shift_logs_user_id" BEFORE INSERT OR UPDATE OF "user_id" ON "shift_logs" FOR EACH ROW EXECUTE FUNCTION public.trava_mesma_empresa('user_id', 'users', '', '');
--> statement-breakpoint
DROP TRIGGER IF EXISTS "trava_catalog_items_category_id" ON "catalog_items";
--> statement-breakpoint
CREATE TRIGGER "trava_catalog_items_category_id" BEFORE INSERT OR UPDATE OF "category_id" ON "catalog_items" FOR EACH ROW EXECUTE FUNCTION public.trava_mesma_empresa('category_id', 'catalog_categories', '', '');
--> statement-breakpoint
DROP TRIGGER IF EXISTS "trava_requisicoes_conferido_por_id" ON "requisicoes";
--> statement-breakpoint
CREATE TRIGGER "trava_requisicoes_conferido_por_id" BEFORE INSERT OR UPDATE OF "conferido_por_id" ON "requisicoes" FOR EACH ROW EXECUTE FUNCTION public.trava_mesma_empresa('conferido_por_id', 'users', '', '');
--> statement-breakpoint
DROP TRIGGER IF EXISTS "trava_requisicoes_recebido_por_id" ON "requisicoes";
--> statement-breakpoint
CREATE TRIGGER "trava_requisicoes_recebido_por_id" BEFORE INSERT OR UPDATE OF "recebido_por_id" ON "requisicoes" FOR EACH ROW EXECUTE FUNCTION public.trava_mesma_empresa('recebido_por_id', 'users', '', '');
--> statement-breakpoint
DROP TRIGGER IF EXISTS "trava_requisicoes_related_requisicao_id" ON "requisicoes";
--> statement-breakpoint
CREATE TRIGGER "trava_requisicoes_related_requisicao_id" BEFORE INSERT OR UPDATE OF "related_requisicao_id" ON "requisicoes" FOR EACH ROW EXECUTE FUNCTION public.trava_mesma_empresa('related_requisicao_id', 'requisicoes', '', '');
--> statement-breakpoint
DROP TRIGGER IF EXISTS "trava_requisicoes_requester_id" ON "requisicoes";
--> statement-breakpoint
CREATE TRIGGER "trava_requisicoes_requester_id" BEFORE INSERT OR UPDATE OF "requester_id" ON "requisicoes" FOR EACH ROW EXECUTE FUNCTION public.trava_mesma_empresa('requester_id', 'users', '', '');
--> statement-breakpoint
DROP TRIGGER IF EXISTS "trava_requisicoes_unit_id" ON "requisicoes";
--> statement-breakpoint
CREATE TRIGGER "trava_requisicoes_unit_id" BEFORE INSERT OR UPDATE OF "unit_id" ON "requisicoes" FOR EACH ROW EXECUTE FUNCTION public.trava_mesma_empresa('unit_id', 'units', '', '');
--> statement-breakpoint
DROP TRIGGER IF EXISTS "trava_delivery_error_records_unit_id" ON "delivery_error_records";
--> statement-breakpoint
CREATE TRIGGER "trava_delivery_error_records_unit_id" BEFORE INSERT OR UPDATE OF "unit_id" ON "delivery_error_records" FOR EACH ROW EXECUTE FUNCTION public.trava_mesma_empresa('unit_id', 'units', '', '');
--> statement-breakpoint
DROP TRIGGER IF EXISTS "trava_delivery_error_records_user_id" ON "delivery_error_records";
--> statement-breakpoint
CREATE TRIGGER "trava_delivery_error_records_user_id" BEFORE INSERT OR UPDATE OF "user_id" ON "delivery_error_records" FOR EACH ROW EXECUTE FUNCTION public.trava_mesma_empresa('user_id', 'users', '', '');
--> statement-breakpoint
DROP TRIGGER IF EXISTS "trava_utensil_breakage_records_unit_id" ON "utensil_breakage_records";
--> statement-breakpoint
CREATE TRIGGER "trava_utensil_breakage_records_unit_id" BEFORE INSERT OR UPDATE OF "unit_id" ON "utensil_breakage_records" FOR EACH ROW EXECUTE FUNCTION public.trava_mesma_empresa('unit_id', 'units', '', '');
--> statement-breakpoint
DROP TRIGGER IF EXISTS "trava_utensil_breakage_records_user_id" ON "utensil_breakage_records";
--> statement-breakpoint
CREATE TRIGGER "trava_utensil_breakage_records_user_id" BEFORE INSERT OR UPDATE OF "user_id" ON "utensil_breakage_records" FOR EACH ROW EXECUTE FUNCTION public.trava_mesma_empresa('user_id', 'users', '', '');
--> statement-breakpoint
DROP TRIGGER IF EXISTS "trava_solicitacoes_requester_id" ON "solicitacoes";
--> statement-breakpoint
CREATE TRIGGER "trava_solicitacoes_requester_id" BEFORE INSERT OR UPDATE OF "requester_id" ON "solicitacoes" FOR EACH ROW EXECUTE FUNCTION public.trava_mesma_empresa('requester_id', 'users', '', '');
--> statement-breakpoint
DROP TRIGGER IF EXISTS "trava_solicitacoes_unit_id" ON "solicitacoes";
--> statement-breakpoint
CREATE TRIGGER "trava_solicitacoes_unit_id" BEFORE INSERT OR UPDATE OF "unit_id" ON "solicitacoes" FOR EACH ROW EXECUTE FUNCTION public.trava_mesma_empresa('unit_id', 'units', '', '');
--> statement-breakpoint
DROP TRIGGER IF EXISTS "trava_form_submissions_form_definition_id" ON "form_submissions";
--> statement-breakpoint
CREATE TRIGGER "trava_form_submissions_form_definition_id" BEFORE INSERT OR UPDATE OF "form_definition_id" ON "form_submissions" FOR EACH ROW EXECUTE FUNCTION public.trava_mesma_empresa('form_definition_id', 'form_definitions', '', '');
--> statement-breakpoint
DROP TRIGGER IF EXISTS "trava_form_submissions_unit_id" ON "form_submissions";
--> statement-breakpoint
CREATE TRIGGER "trava_form_submissions_unit_id" BEFORE INSERT OR UPDATE OF "unit_id" ON "form_submissions" FOR EACH ROW EXECUTE FUNCTION public.trava_mesma_empresa('unit_id', 'units', '', '');
--> statement-breakpoint
DROP TRIGGER IF EXISTS "trava_form_submissions_user_id" ON "form_submissions";
--> statement-breakpoint
CREATE TRIGGER "trava_form_submissions_user_id" BEFORE INSERT OR UPDATE OF "user_id" ON "form_submissions" FOR EACH ROW EXECUTE FUNCTION public.trava_mesma_empresa('user_id', 'users', '', '');
--> statement-breakpoint
DROP TRIGGER IF EXISTS "trava_audits_auditor_id" ON "audits";
--> statement-breakpoint
CREATE TRIGGER "trava_audits_auditor_id" BEFORE INSERT OR UPDATE OF "auditor_id" ON "audits" FOR EACH ROW EXECUTE FUNCTION public.trava_mesma_empresa('auditor_id', 'users', '', '');
--> statement-breakpoint
DROP TRIGGER IF EXISTS "trava_audits_co_auditor_id" ON "audits";
--> statement-breakpoint
CREATE TRIGGER "trava_audits_co_auditor_id" BEFORE INSERT OR UPDATE OF "co_auditor_id" ON "audits" FOR EACH ROW EXECUTE FUNCTION public.trava_mesma_empresa('co_auditor_id', 'users', '', '');
--> statement-breakpoint
DROP TRIGGER IF EXISTS "trava_audits_unit_id" ON "audits";
--> statement-breakpoint
CREATE TRIGGER "trava_audits_unit_id" BEFORE INSERT OR UPDATE OF "unit_id" ON "audits" FOR EACH ROW EXECUTE FUNCTION public.trava_mesma_empresa('unit_id', 'units', '', '');
--> statement-breakpoint
DROP TRIGGER IF EXISTS "trava_escala_excecoes_user_id" ON "escala_excecoes";
--> statement-breakpoint
CREATE TRIGGER "trava_escala_excecoes_user_id" BEFORE INSERT OR UPDATE OF "user_id" ON "escala_excecoes" FOR EACH ROW EXECUTE FUNCTION public.trava_mesma_empresa('user_id', 'users', '', '');
--> statement-breakpoint
DROP TRIGGER IF EXISTS "trava_push_inscricoes_user_id" ON "push_inscricoes";
--> statement-breakpoint
CREATE TRIGGER "trava_push_inscricoes_user_id" BEFORE INSERT OR UPDATE OF "user_id" ON "push_inscricoes" FOR EACH ROW EXECUTE FUNCTION public.trava_mesma_empresa('user_id', 'users', '', '');
--> statement-breakpoint
DROP TRIGGER IF EXISTS "trava_rotinas_pessoais_user_id" ON "rotinas_pessoais";
--> statement-breakpoint
CREATE TRIGGER "trava_rotinas_pessoais_user_id" BEFORE INSERT OR UPDATE OF "user_id" ON "rotinas_pessoais" FOR EACH ROW EXECUTE FUNCTION public.trava_mesma_empresa('user_id', 'users', '', '');
--> statement-breakpoint
DROP TRIGGER IF EXISTS "trava_fechamentos_dia_user_id" ON "fechamentos_dia";
--> statement-breakpoint
CREATE TRIGGER "trava_fechamentos_dia_user_id" BEFORE INSERT OR UPDATE OF "user_id" ON "fechamentos_dia" FOR EACH ROW EXECUTE FUNCTION public.trava_mesma_empresa('user_id', 'users', '', '');
--> statement-breakpoint
DROP TRIGGER IF EXISTS "trava_planos_acao_criado_por_id" ON "planos_acao";
--> statement-breakpoint
CREATE TRIGGER "trava_planos_acao_criado_por_id" BEFORE INSERT OR UPDATE OF "criado_por_id" ON "planos_acao" FOR EACH ROW EXECUTE FUNCTION public.trava_mesma_empresa('criado_por_id', 'users', '', '');
--> statement-breakpoint
DROP TRIGGER IF EXISTS "trava_planos_acao_plano_origem_id" ON "planos_acao";
--> statement-breakpoint
CREATE TRIGGER "trava_planos_acao_plano_origem_id" BEFORE INSERT OR UPDATE OF "plano_origem_id" ON "planos_acao" FOR EACH ROW EXECUTE FUNCTION public.trava_mesma_empresa('plano_origem_id', 'planos_acao', '', '');
--> statement-breakpoint
DROP TRIGGER IF EXISTS "trava_support_tickets_opened_by_id" ON "support_tickets";
--> statement-breakpoint
CREATE TRIGGER "trava_support_tickets_opened_by_id" BEFORE INSERT OR UPDATE OF "opened_by_id" ON "support_tickets" FOR EACH ROW EXECUTE FUNCTION public.trava_mesma_empresa('opened_by_id', 'users', '', '');
--> statement-breakpoint
DROP TRIGGER IF EXISTS "trava_support_tickets_user_id" ON "support_tickets";
--> statement-breakpoint
CREATE TRIGGER "trava_support_tickets_user_id" BEFORE INSERT OR UPDATE OF "user_id" ON "support_tickets" FOR EACH ROW EXECUTE FUNCTION public.trava_mesma_empresa('user_id', 'users', '', '');
--> statement-breakpoint
DROP TRIGGER IF EXISTS "trava_agenda_eventos_created_by_id" ON "agenda_eventos";
--> statement-breakpoint
CREATE TRIGGER "trava_agenda_eventos_created_by_id" BEFORE INSERT OR UPDATE OF "created_by_id" ON "agenda_eventos" FOR EACH ROW EXECUTE FUNCTION public.trava_mesma_empresa('created_by_id', 'users', '', '');
--> statement-breakpoint
DROP TRIGGER IF EXISTS "trava_agenda_eventos_unit_id" ON "agenda_eventos";
--> statement-breakpoint
CREATE TRIGGER "trava_agenda_eventos_unit_id" BEFORE INSERT OR UPDATE OF "unit_id" ON "agenda_eventos" FOR EACH ROW EXECUTE FUNCTION public.trava_mesma_empresa('unit_id', 'units', '', '');
--> statement-breakpoint
DROP TRIGGER IF EXISTS "trava_checklist_completions_user_id" ON "checklist_completions";
--> statement-breakpoint
CREATE TRIGGER "trava_checklist_completions_user_id" BEFORE INSERT OR UPDATE OF "user_id", "checklist_type_id" ON "checklist_completions" FOR EACH ROW EXECUTE FUNCTION public.trava_mesma_empresa('user_id', 'users', 'checklist_type_id', 'checklist_types');
--> statement-breakpoint
DROP TRIGGER IF EXISTS "trava_checklist_completions_unit_id" ON "checklist_completions";
--> statement-breakpoint
CREATE TRIGGER "trava_checklist_completions_unit_id" BEFORE INSERT OR UPDATE OF "unit_id", "checklist_type_id" ON "checklist_completions" FOR EACH ROW EXECUTE FUNCTION public.trava_mesma_empresa('unit_id', 'units', 'checklist_type_id', 'checklist_types');
--> statement-breakpoint
DROP TRIGGER IF EXISTS "trava_checklist_type_items_owner_user_id" ON "checklist_type_items";
--> statement-breakpoint
CREATE TRIGGER "trava_checklist_type_items_owner_user_id" BEFORE INSERT OR UPDATE OF "owner_user_id", "checklist_type_id" ON "checklist_type_items" FOR EACH ROW EXECUTE FUNCTION public.trava_mesma_empresa('owner_user_id', 'users', 'checklist_type_id', 'checklist_types');
--> statement-breakpoint
DROP TRIGGER IF EXISTS "trava_checklist_type_users_user_id" ON "checklist_type_users";
--> statement-breakpoint
CREATE TRIGGER "trava_checklist_type_users_user_id" BEFORE INSERT OR UPDATE OF "user_id", "checklist_type_id" ON "checklist_type_users" FOR EACH ROW EXECUTE FUNCTION public.trava_mesma_empresa('user_id', 'users', 'checklist_type_id', 'checklist_types');
--> statement-breakpoint
DROP TRIGGER IF EXISTS "trava_checklist_type_prerequisites_requires_checklist_type_i" ON "checklist_type_prerequisites";
--> statement-breakpoint
CREATE TRIGGER "trava_checklist_type_prerequisites_requires_checklist_type_i" BEFORE INSERT OR UPDATE OF "requires_checklist_type_id", "checklist_type_id" ON "checklist_type_prerequisites" FOR EACH ROW EXECUTE FUNCTION public.trava_mesma_empresa('requires_checklist_type_id', 'checklist_types', 'checklist_type_id', 'checklist_types');
--> statement-breakpoint
DROP TRIGGER IF EXISTS "trava_requisicao_itens_catalog_item_id" ON "requisicao_itens";
--> statement-breakpoint
CREATE TRIGGER "trava_requisicao_itens_catalog_item_id" BEFORE INSERT OR UPDATE OF "catalog_item_id", "requisicao_id" ON "requisicao_itens" FOR EACH ROW EXECUTE FUNCTION public.trava_mesma_empresa('catalog_item_id', 'catalog_items', 'requisicao_id', 'requisicoes');
--> statement-breakpoint
DROP TRIGGER IF EXISTS "trava_plano_acoes_responsavel_id" ON "plano_acoes";
--> statement-breakpoint
CREATE TRIGGER "trava_plano_acoes_responsavel_id" BEFORE INSERT OR UPDATE OF "responsavel_id", "plano_id" ON "plano_acoes" FOR EACH ROW EXECUTE FUNCTION public.trava_mesma_empresa('responsavel_id', 'users', 'plano_id', 'planos_acao');
--> statement-breakpoint
DROP TRIGGER IF EXISTS "trava_agenda_pessoas_user_id" ON "agenda_pessoas";
--> statement-breakpoint
CREATE TRIGGER "trava_agenda_pessoas_user_id" BEFORE INSERT OR UPDATE OF "user_id", "evento_id" ON "agenda_pessoas" FOR EACH ROW EXECUTE FUNCTION public.trava_mesma_empresa('user_id', 'users', 'evento_id', 'agenda_eventos');
--> statement-breakpoint
DROP TRIGGER IF EXISTS "trava_solicitacao_itens_aprovado_por_id" ON "solicitacao_itens";
--> statement-breakpoint
CREATE TRIGGER "trava_solicitacao_itens_aprovado_por_id" BEFORE INSERT OR UPDATE OF "aprovado_por_id", "solicitacao_id" ON "solicitacao_itens" FOR EACH ROW EXECUTE FUNCTION public.trava_mesma_empresa('aprovado_por_id', 'users', 'solicitacao_id', 'solicitacoes');
--> statement-breakpoint
DROP TRIGGER IF EXISTS "trava_support_ticket_messages_author_id" ON "support_ticket_messages";
--> statement-breakpoint
CREATE TRIGGER "trava_support_ticket_messages_author_id" BEFORE INSERT OR UPDATE OF "author_id", "ticket_id" ON "support_ticket_messages" FOR EACH ROW EXECUTE FUNCTION public.trava_mesma_empresa('author_id', 'users', 'ticket_id', 'support_tickets');
--> statement-breakpoint
