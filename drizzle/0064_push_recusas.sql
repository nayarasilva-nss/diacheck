ALTER TABLE "push_inscricoes" ADD COLUMN "recusas" integer DEFAULT 0 NOT NULL;--> statement-breakpoint
ALTER TABLE "push_inscricoes" ADD COLUMN "ultimo_erro" varchar(120);