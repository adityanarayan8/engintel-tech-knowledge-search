CREATE TABLE "components" (
	"id" serial PRIMARY KEY NOT NULL,
	"name" text NOT NULL,
	CONSTRAINT "components_name_unique" UNIQUE("name")
);
--> statement-breakpoint
CREATE TABLE "disciplines" (
	"id" serial PRIMARY KEY NOT NULL,
	"name" text NOT NULL,
	CONSTRAINT "disciplines_name_unique" UNIQUE("name")
);
--> statement-breakpoint
CREATE TABLE "documents" (
	"id" serial PRIMARY KEY NOT NULL,
	"external_id" text NOT NULL,
	"title" text NOT NULL,
	"abstract" text NOT NULL,
	"source" text NOT NULL,
	"source_url" text,
	"publication_year" integer,
	"discipline_id" integer,
	"material_id" integer,
	"component_id" integer,
	"failure_mode_id" integer,
	"embedding" vector(384),
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "documents_year_range" CHECK ("documents"."publication_year" between 1900 and 2100)
);
--> statement-breakpoint
CREATE TABLE "failure_modes" (
	"id" serial PRIMARY KEY NOT NULL,
	"name" text NOT NULL,
	CONSTRAINT "failure_modes_name_unique" UNIQUE("name")
);
--> statement-breakpoint
CREATE TABLE "materials" (
	"id" serial PRIMARY KEY NOT NULL,
	"name" text NOT NULL,
	CONSTRAINT "materials_name_unique" UNIQUE("name")
);
--> statement-breakpoint
ALTER TABLE "documents" ADD CONSTRAINT "documents_discipline_id_disciplines_id_fk" FOREIGN KEY ("discipline_id") REFERENCES "public"."disciplines"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "documents" ADD CONSTRAINT "documents_material_id_materials_id_fk" FOREIGN KEY ("material_id") REFERENCES "public"."materials"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "documents" ADD CONSTRAINT "documents_component_id_components_id_fk" FOREIGN KEY ("component_id") REFERENCES "public"."components"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "documents" ADD CONSTRAINT "documents_failure_mode_id_failure_modes_id_fk" FOREIGN KEY ("failure_mode_id") REFERENCES "public"."failure_modes"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
CREATE UNIQUE INDEX "documents_external_id_key" ON "documents" USING btree ("external_id");--> statement-breakpoint
CREATE INDEX "documents_discipline_idx" ON "documents" USING btree ("discipline_id");--> statement-breakpoint
CREATE INDEX "documents_material_idx" ON "documents" USING btree ("material_id");--> statement-breakpoint
CREATE INDEX "documents_component_idx" ON "documents" USING btree ("component_id");--> statement-breakpoint
CREATE INDEX "documents_failure_mode_idx" ON "documents" USING btree ("failure_mode_id");--> statement-breakpoint
CREATE INDEX "documents_year_idx" ON "documents" USING btree ("publication_year");
