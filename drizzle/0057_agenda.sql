CREATE TABLE "agenda_eventos" (
	"id" serial PRIMARY KEY NOT NULL,
	"organization_id" integer NOT NULL,
	"created_by_id" integer NOT NULL,
	"titulo" varchar(160) NOT NULL,
	"detalhe" text DEFAULT '' NOT NULL,
	"local" varchar(160) DEFAULT '' NOT NULL,
	"date" date NOT NULL,
	"hora" varchar(5),
	"alcance" varchar(10) NOT NULL,
	"unit_id" integer,
	"repete" varchar(10) DEFAULT 'nao' NOT NULL,
	"created_at" timestamp DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "agenda_pessoas" (
	"evento_id" integer NOT NULL,
	"user_id" integer NOT NULL
);
--> statement-breakpoint
ALTER TABLE "agenda_eventos" ADD CONSTRAINT "agenda_eventos_organization_id_organizations_id_fk" FOREIGN KEY ("organization_id") REFERENCES "public"."organizations"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "agenda_eventos" ADD CONSTRAINT "agenda_eventos_created_by_id_users_id_fk" FOREIGN KEY ("created_by_id") REFERENCES "public"."users"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "agenda_eventos" ADD CONSTRAINT "agenda_eventos_unit_id_units_id_fk" FOREIGN KEY ("unit_id") REFERENCES "public"."units"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "agenda_pessoas" ADD CONSTRAINT "agenda_pessoas_evento_id_agenda_eventos_id_fk" FOREIGN KEY ("evento_id") REFERENCES "public"."agenda_eventos"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "agenda_pessoas" ADD CONSTRAINT "agenda_pessoas_user_id_users_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."users"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
CREATE UNIQUE INDEX "agenda_pessoas_idx" ON "agenda_pessoas" USING btree ("evento_id","user_id");