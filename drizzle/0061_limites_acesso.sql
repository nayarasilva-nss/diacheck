CREATE TABLE "limites_acesso" (
	"chave" varchar(200) PRIMARY KEY NOT NULL,
	"contagem" integer DEFAULT 0 NOT NULL,
	"expira_em" timestamp with time zone NOT NULL
);
